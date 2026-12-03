"""Signed WebAuthn ceremonies and durable garage regressions."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import secrets
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
import uuid
from datetime import datetime

import cbor2
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import hashes

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import app as api_module
import workspace_features
from passkeys import encode, decode
from storage import Store
import scan_pipeline
from weekly_video import get_video


class DeviceAndGarageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.store = Store(url="", path=Path(self.temp.name) / "test.sqlite3")
        for module in (api_module, workspace_features):
            context = patch.object(module, "store", self.store)
            context.start(); self.addCleanup(context.stop)
        context = patch.object(api_module, "password", "test-passkey-password")
        context.start(); self.addCleanup(context.stop)
        context = patch.dict(os.environ, {"VERCEL": "0", "GTA_CLOUD": "0"})
        context.start(); self.addCleanup(context.stop)
        api_module.app.config.update(TESTING=True, SESSION_COOKIE_SECURE=False)
        self.client = api_module.app.test_client()
        self.private = ec.generate_private_key(ec.SECP256R1())
        self.credential_id = secrets.token_bytes(32)

    def login(self, client=None):
        response = (client or self.client).post("/api/session", json={"password": "test-passkey-password"})
        self.assertEqual(response.status_code, 200)

    def ceremony(self, kind, challenge, origin="http://localhost", counter=0, verified=True):
        client_data = json.dumps({"type": "webauthn." + kind, "challenge": challenge,
                                  "origin": origin, "crossOrigin": False}).encode()
        flags = 1 | (4 if verified else 0)
        auth = hashlib.sha256(b"localhost").digest() + bytes([flags | (64 if kind == "create" else 0)]) + counter.to_bytes(4, "big")
        if kind == "create":
            numbers = self.private.public_key().public_numbers()
            cose = {1: 2, 3: -7, -1: 1, -2: numbers.x.to_bytes(32, "big"), -3: numbers.y.to_bytes(32, "big")}
            auth += bytes(16) + len(self.credential_id).to_bytes(2, "big") + self.credential_id + cbor2.dumps(cose)
            response = {"attestationObject": encode(cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": auth}))}
        else:
            signed = self.private.sign(auth + hashlib.sha256(client_data).digest(), ec.ECDSA(hashes.SHA256()))
            response = {"authenticatorData": encode(auth), "signature": encode(signed)}
        response["clientDataJSON"] = encode(client_data)
        return {"id": encode(self.credential_id), "rawId": encode(self.credential_id), "type": "public-key",
                "response": response, "clientExtensionResults": {}}

    def register(self):
        self.login()
        options = self.client.post("/api/auth/passkeys/register/options", json={}).json
        response = self.client.post("/api/auth/passkeys/register/verify", json={
            "name": "Test device", "credential": self.ceremony("create", options["challenge"])})
        self.assertEqual(response.status_code, 201, response.json)

    def test_signed_passkey_login_and_replay(self):
        self.register()
        self.client.delete("/api/session")
        options = self.client.post("/api/auth/passkeys/login/options", json={}).json
        payload = {"credential": self.ceremony("get", options["challenge"], counter=1)}
        self.assertEqual(self.client.post("/api/auth/passkeys/login/verify", json=payload).status_code, 200)
        self.assertTrue(self.client.get("/api/session").json["authenticated"])
        self.assertEqual(self.client.post("/api/auth/passkeys/login/verify", json=payload).status_code, 400)
        self.assertEqual(self.store.get("auth", "passkeys")[encode(self.credential_id)]["sign_count"], 1)

    def test_wrong_origin_missing_uv_and_expired_challenges(self):
        self.register(); self.client.delete("/api/session")
        for origin, verified in [("https://evil.example", True), ("http://localhost", False)]:
            options = self.client.post("/api/auth/passkeys/login/options", json={}).json
            payload = {"credential": self.ceremony("get", options["challenge"], origin=origin, verified=verified)}
            self.assertEqual(self.client.post("/api/auth/passkeys/login/verify", json=payload).status_code, 400)
            self.assertFalse(self.client.get("/api/session").json["authenticated"])
        options = self.client.post("/api/auth/passkeys/login/options", json={}).json
        with self.client.session_transaction() as session:
            key = session["passkey_login"]
        value = self.store.get("auth-challenge", key)
        self.store.put("auth-challenge", key, {**value, "until": time.time() - 1})
        response = self.client.post("/api/auth/passkeys/login/verify", json={"credential": self.ceremony("get", options["challenge"])})
        self.assertEqual(response.status_code, 400)

    def test_enrollment_requires_recent_sign_in_and_removal(self):
        self.assertEqual(self.client.post("/api/auth/passkeys/register/options", json={}).status_code, 401)
        self.register()
        with self.client.session_transaction() as session:
            session["auth_time"] = time.time() - 600
        self.assertEqual(self.client.delete("/api/auth/passkeys/" + encode(self.credential_id)).status_code, 403)
        self.login()
        self.assertEqual(self.client.delete("/api/auth/passkeys/" + encode(self.credential_id)).status_code, 200)
        self.assertEqual(self.client.get("/api/auth/passkeys").json["items"], [])

    def test_android_handoff_is_bound_to_secret_and_consumed_once(self):
        ticket = self.client.post("/api/auth/device/start", json={}).json
        browser = api_module.app.test_client()
        self.login(browser)
        self.assertEqual(browser.post(f"/api/auth/device/{ticket['id']}/approve", json={"code": "000000"}).status_code, 400)
        self.assertEqual(browser.post(f"/api/auth/device/{ticket['id']}/approve", json={"code": ticket["code"]}).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/device/claim", json={"id": ticket["id"], "secret": "wrong"}).status_code, 403)
        payload = {"id": ticket["id"], "secret": ticket["secret"]}
        self.assertEqual(self.client.post("/api/auth/device/claim", json=payload).status_code, 200)
        self.assertTrue(self.client.get("/api/session").json["authenticated"])
        self.assertEqual(self.client.post("/api/auth/device/claim", json=payload).status_code, 400)

    def test_garage_idempotency_validation_and_legacy_migration(self):
        self.login()
        self.store.put("workspace", "private", {"garage": ["Pegassi Zentorno", "An old custom vehicle name"]})
        payload = {"modelId": "banshee2", "garageName": "  Eclipse   Towers ", "requestId": str(uuid.uuid4())}
        first = self.client.post("/api/garages/vehicles", json=payload)
        self.assertEqual(first.status_code, 201, first.json)
        second = self.client.post("/api/garages/vehicles", json=payload)
        self.assertEqual(first.json, second.json)
        self.client.post("/api/garages/vehicles", json={**payload, "requestId": str(uuid.uuid4()), "modelId": "banshee3", "garageName": "eclipse towers"})
        garages = self.client.get("/api/garages").json["garages"]
        self.assertEqual(len(garages), 2)
        self.assertEqual(len(garages[0]["vehicles"]), 2)
        self.assertEqual(len(garages[1]["vehicles"]), 2)
        self.assertEqual(garages[1]["name"], "Eclipse Towers")
        self.assertEqual(self.client.post("/api/garages/vehicles", json={**payload, "modelId": "unknown"}).status_code, 400)

    def test_parallel_garage_additions_preserve_every_vehicle(self):
        def add(index):
            client = api_module.app.test_client(); self.login(client)
            return client.post("/api/garages/vehicles", json={"modelId": "banshee2", "garageName": "Shared garage", "requestId": str(uuid.uuid4())}).status_code
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            self.assertEqual(list(pool.map(add, range(10))), [201] * 10)
        self.assertEqual(len(self.store.get("garage-storage", "private")["garages"][0]["vehicles"]), 10)

    def test_saved_plan_is_private_deduplicated_and_persistent(self):
        self.assertEqual(self.client.get('/api/plan/items').status_code, 401)
        self.login()
        payload = {'title': 'Buy a Banshee 900R', 'source': 'Vehicle directory'}
        first = self.client.post('/api/plan/items', json=payload).json
        self.assertEqual(self.client.post('/api/plan/items', json=payload).json, first)
        item_id = first['items'][0]['id']
        response = self.client.put('/api/plan/items/' + item_id, json={'done': True})
        self.assertTrue(response.json['items'][0]['done'])
        self.assertTrue(self.client.get('/api/plan/items').json['items'][0]['done'])
        self.assertEqual(self.client.put('/api/plan/items/' + item_id, json={'done': 'yes'}).status_code, 400)

    def test_weekly_video_accepts_matching_date_and_rejects_undated_claim(self):
        from unittest.mock import Mock
        feed = """<feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="http://www.youtube.com/xml/schemas/2015">
        <entry><title>GTA Online Weekly Update December 3 2026</title><published>2026-12-03T10:00:00Z</published><yt:videoId>abcdefghijk</yt:videoId></entry></feed>"""
        response = Mock(content=feed.encode())
        report = {"week_start": "2026-12-03", "week_end": "2026-12-09"}
        with patch("weekly_video.requests.get", return_value=response):
            self.assertEqual(get_video(report, self.store)["item"]["url"], "https://www.youtube.com/watch?v=abcdefghijk")
        self.store.put("weekly-video", "2026-12-03:2026-12-09", None)
        response.content = feed.replace("December 3 2026", "December 10 2026").encode()
        with patch("weekly_video.requests.get", return_value=response):
            self.assertIsNone(get_video(report, self.store)["item"])

    def test_normalization_prefers_current_period_over_a_future_preview(self):
        source = {"url": "https://example.com/current", "provider": "Test", "label": "Current"}
        def entry(period, item):
            return {"source": source, "week": period, "images": [], "rows": [{"category": "Bonuses", "item": item, "details": "Double rewards"}]}
        state = {"phase": "normalize", "warnings": [], "extracted": [
            entry(["2026-12-03", "2026-12-09"], "Current activity"),
            entry(["2026-12-10", "2026-12-16"], "Future preview")]}
        with patch("scan_pipeline.now_kw", return_value=datetime(2026, 12, 3, 14)):
            normalized, _ = scan_pipeline.advance("period-test", state, {}, lambda *args: None, lambda: False)
        self.assertEqual(normalized["dataset"]["week_start"], "2026-12-03")
        self.assertEqual(normalized["dataset"]["row_count"], 1)
        self.assertEqual(normalized["dataset"]["items"][0]["item"], "Current activity")

    def test_conflicting_podium_claims_are_explicit(self):
        def entry(name, host):
            return {'source': {'url': 'https://' + host, 'provider': host, 'label': host},
                    'week': ['2026-12-03', '2026-12-09'], 'images': [],
                    'rows': [{'category': 'Podium Vehicle', 'item': name, 'details': ''}]}
        state = {'phase': 'normalize', 'warnings': [], 'extracted': [entry('Everon', 'a.example'), entry('Grotti Itali GTO', 'b.example')]}
        with patch('scan_pipeline.now_kw', return_value=datetime(2026, 12, 3, 14)):
            normalized, _ = scan_pipeline.advance('conflict-test', state, {}, lambda *args: None, lambda: False)
        self.assertTrue(any('different Podium Vehicle claims' in warning for warning in normalized['dataset']['warnings']))
        self.assertEqual(len(normalized['dataset']['sections']['Podium Vehicle']), 2)
