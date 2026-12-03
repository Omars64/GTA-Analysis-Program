"""Device passkeys with expiring, single-use ceremonies and durable credentials."""
import base64
import hashlib
import json
import os
import re
import secrets
import time
from urllib.parse import urlsplit

from flask import Blueprint, abort, jsonify, request, session
from webauthn import (generate_registration_options, generate_authentication_options,
                      verify_registration_response, verify_authentication_response, options_to_json)
from webauthn.helpers.structs import (AuthenticatorSelectionCriteria, ResidentKeyRequirement,
                                     UserVerificationRequirement, PublicKeyCredentialDescriptor)


def encode(value):
    return base64.urlsafe_b64encode(value).decode().rstrip("=")


def decode(value):
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def install_passkeys(app, get_store, body):
    routes = Blueprint("passkeys", __name__, url_prefix="/api/auth")

    def origin():
        if os.getenv("VERCEL") == "1" or os.getenv("GTA_CLOUD") == "1":
            return os.getenv("GTA_PUBLIC_ORIGIN", "https://gta-analysis-program.vercel.app").rstrip("/")
        hostname = urlsplit(request.host_url).hostname
        if hostname not in {"localhost", "127.0.0.1"}:
            abort(400, "Use localhost or the configured public HTTPS origin for passkeys.")
        return request.host_url.rstrip("/")

    def rp():
        return urlsplit(origin()).hostname

    def fresh_login():
        if not session.get("authenticated") or time.time() - session.get("auth_time", 0) > 300:
            abort(403, "Sign out and sign in again before managing passkeys.")

    def throttle():
        address = request.headers.get("X-Forwarded-For", request.remote_addr or "") if os.getenv("VERCEL") == "1" else request.remote_addr
        key = hashlib.sha256(str(address).encode()).hexdigest()
        def count(previous):
            if not previous or previous["until"] < time.time():
                return {"until": time.time() + 60, "count": 1}
            if previous["count"] >= 60:
                abort(429, "Too many authentication requests. Try again in a minute.")
            return {**previous, "count": previous["count"] + 1}
        get_store().mutate("auth-rate", key, count)

    def credentials():
        return get_store().get("auth", "passkeys", {}) or {}

    def challenge(kind, value):
        token = secrets.token_urlsafe(32)
        get_store().put("auth-challenge", token, {"kind": kind, "challenge": encode(value),
            "origin": origin(), "rp": rp(), "until": time.time() + 300})
        session["passkey_" + kind] = token

    def consume(kind):
        token = session.pop("passkey_" + kind, "")
        captured = []
        def take(value):
            if not value or value["kind"] != kind or value["until"] < time.time():
                abort(400, "This passkey request expired or was already used. Try again.")
            if value["origin"] != origin() or value["rp"] != rp():
                abort(400, "Passkey origin does not match.")
            captured.append(value)
            return None
        get_store().mutate("auth-challenge", token, take)
        return captured[0]

    @routes.get("/passkeys")
    def list_passkeys():
        return jsonify(items=[{"id": key, "name": value["name"], "created_at": value["created_at"]}
            for key, value in credentials().items() if value["rp"] == rp()])

    @routes.post("/passkeys/register/options")
    def register_options():
        fresh_login()
        identity = get_store().mutate("auth", "identity", lambda value: value or encode(secrets.token_bytes(32)))
        current = credentials()
        if len(current) >= 20:
            abort(400, "Remove an unused passkey before adding another.")
        options = generate_registration_options(rp_id=rp(), rp_name="GTA Intel",
            user_id=decode(identity), user_name="GTA Intel owner", user_display_name="GTA Intel",
            authenticator_selection=AuthenticatorSelectionCriteria(
                resident_key=ResidentKeyRequirement.REQUIRED,
                user_verification=UserVerificationRequirement.REQUIRED),
            exclude_credentials=[PublicKeyCredentialDescriptor(id=decode(key))
                for key, value in current.items() if value["rp"] == rp()])
        challenge("register", options.challenge)
        return jsonify(json.loads(options_to_json(options)))

    @routes.post("/passkeys/register/verify")
    def register_verify():
        fresh_login()
        payload = body()
        name = payload.get("name", "My device")
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= 80:
            abort(400, "Name this passkey using 1–80 characters.")
        expected = consume("register")
        try:
            verified = verify_registration_response(credential=payload.get("credential", {}),
                expected_challenge=decode(expected["challenge"]), expected_rp_id=expected["rp"],
                expected_origin=expected["origin"], require_user_verification=True)
        except Exception:
            abort(400, "The passkey could not be verified. Start registration again.")
        key = encode(verified.credential_id)
        def save(current):
            current = current or {}
            if key in current or len(current) >= 20:
                abort(409, "The passkey is already registered or the passkey limit was reached.")
            return {**current, key: {"public_key": encode(verified.credential_public_key),
                "sign_count": verified.sign_count, "rp": expected["rp"], "name": name.strip(),
                "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}}
        get_store().mutate("auth", "passkeys", save, {})
        return jsonify(registered=True), 201

    @routes.delete("/passkeys/<credential_id>")
    def remove_passkey(credential_id):
        fresh_login()
        def remove(current):
            current = current or {}
            if credential_id not in current:
                abort(404, "Passkey not found.")
            return {key: value for key, value in current.items() if key != credential_id}
        get_store().mutate("auth", "passkeys", remove, {})
        return jsonify(removed=True)

    @routes.post("/passkeys/login/options")
    def login_options():
        throttle()
        options = generate_authentication_options(rp_id=rp(),
            user_verification=UserVerificationRequirement.REQUIRED)
        challenge("login", options.challenge)
        return jsonify(json.loads(options_to_json(options)))

    @routes.post("/passkeys/login/verify")
    def login_verify():
        throttle()
        payload = body().get("credential", {})
        expected = consume("login")
        def verify(current):
            key = payload.get("id") if isinstance(payload, dict) else None
            credential = (current or {}).get(key)
            if not credential or credential["rp"] != expected["rp"]:
                abort(400, "This passkey is not registered for GTA Intel.")
            try:
                verified = verify_authentication_response(credential=payload,
                    expected_challenge=decode(expected["challenge"]), expected_rp_id=expected["rp"],
                    expected_origin=expected["origin"], credential_public_key=decode(credential["public_key"]),
                    credential_current_sign_count=credential["sign_count"], require_user_verification=True)
            except Exception:
                abort(400, "The passkey signature could not be verified. Try again.")
            return {**current, key: {**credential, "sign_count": verified.new_sign_count}}
        get_store().mutate("auth", "passkeys", verify, {})
        session.clear()
        session.update(authenticated=True, auth_time=time.time(), auth_method="passkey")
        return jsonify(authenticated=True, required=True)

    def ticket_value(ticket_id):
        value = get_store().get("auth-device", ticket_id)
        if not value or value["until"] < time.time():
            abort(400, "This Android sign-in request expired. Start again in the app.")
        return value

    @routes.post("/device/start")
    def device_start():
        throttle()
        ticket_id, secret = secrets.token_hex(16), secrets.token_urlsafe(32)
        code = str(secrets.randbelow(900000) + 100000)
        get_store().put("auth-device", ticket_id, {"secret": hashlib.sha256(secret.encode()).hexdigest(),
            "until": time.time() + 300, "approved": False, "code": code})
        return jsonify(id=ticket_id, secret=secret, code=code, expires_in=300)

    @routes.get("/device/<ticket_id>")
    def device_details(ticket_id):
        value = ticket_value(ticket_id)
        return jsonify(code=value["code"], expires_at=value["until"])

    @routes.post("/device/<ticket_id>/approve")
    def device_approve(ticket_id):
        fresh_login()
        payload = body()
        def approve(value):
            if not value or value["until"] < time.time():
                abort(400, "The Android sign-in request expired.")
            if not secrets.compare_digest(str(payload.get("code", "")), value["code"]):
                abort(400, "The sign-in code does not match.")
            return {**value, "approved": True}
        get_store().mutate("auth-device", ticket_id, approve)
        return jsonify(approved=True)

    @routes.post("/device/claim")
    def device_claim():
        payload = body()
        ticket_id, secret = payload.get("id"), payload.get("secret")
        if not isinstance(ticket_id, str) or not re.fullmatch("[a-f0-9]{32}", ticket_id) or not isinstance(secret, str):
            abort(400, "Invalid Android sign-in request.")
        approved = []
        def claim(value):
            if not value or value["until"] < time.time():
                abort(400, "Android sign-in expired or was already completed.")
            if not secrets.compare_digest(hashlib.sha256(secret.encode()).hexdigest(), value["secret"]):
                abort(403, "Invalid Android sign-in secret.")
            if not value["approved"]:
                return value
            approved.append(True)
            return None
        get_store().mutate("auth-device", ticket_id, claim)
        if not approved:
            return jsonify(pending=True), 202
        session.clear()
        session.update(authenticated=True, auth_time=time.time(), auth_method="passkey-handoff")
        return jsonify(authenticated=True, required=True)

    app.register_blueprint(routes)
