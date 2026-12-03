"""Serve the compiled review build with an isolated local database and sample scans."""
import argparse
from datetime import datetime
import json
import os
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"
SAMPLE_ARTICLE = """
<article>
  <h1>Sample GTA Online weekly briefing</h1>
  <h2>Discounts</h2>
  <ul><li>Pegassi Zentorno — 30% off</li><li>Nightclub renovations — 25% off</li>
    <li>Truffade Adder — 20% off</li><li>Garage properties — 25% off</li>
    <li>Vehicle upgrades — 15% off</li></ul>
  <h2>Bonuses</h2>
  <ul><li>3x GTA$ and RP on Community Series</li><li>2x GTA$ on Nightclub sales</li></ul>
  <h2>Businesses</h2>
  <ul><li>Nightclub — collect daily safe income</li><li>Acid Lab — resupply and sell stock</li></ul>
  <h2>Missions</h2>
  <ul><li>First Dose — complete the mission series</li><li>Cluckin' Bell Farm Raid — play the finale</li></ul>
  <h2>Podium Vehicle</h2><p>Ocelot Jugular</p>
  <h2>Prize Ride</h2><p>Pegassi Toreador</p>
</article>
"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--port", type=int, default=5178)
    args = cli.parse_args()
    if not (DIST / "index.html").is_file():
        cli.error("Build the frontend first with npm run build -- --mode review.")

    runtime = ROOT / "backend" / "runtime" / "verification" / "review-poc"
    runtime.mkdir(parents=True, exist_ok=True)
    tempfile.tempdir = str(runtime)
    for key in ("DATABASE_URL", "SMTP_USERNAME", "SMTP_PASSWORD", "EMAIL_TO", "CRON_SECRET"):
        os.environ.pop(key, None)
    os.environ.update(VERCEL="0", GTA_CLOUD="0", GTA_DATA_DIR=str(runtime),
                      GTA_APP_PASSWORD="review-preview", GTA_SESSION_SECRET="local-isolated-poc-v1")
    sys.path.insert(0, str(ROOT / "backend"))

    from bs4 import BeautifulSoup
    from flask import jsonify, request, send_from_directory
    from app import app, manager
    import config
    import news
    import scan_pipeline
    import vehicle_intelligence
    import vehicle_profiles
    from gta_weekly_scraper import gta_week_window_from_date, now_kw, parse_weekly_soup
    from vehicle_directory import find_model

    origin = f"http://127.0.0.1:{args.port}"
    source_url = f"{origin}/review/source"
    config.DEFAULTS["source_urls"] = ["https://www.rockstargames.com/newswire"]
    scan_pipeline.resolve_source = lambda _: (source_url, "Sample GTA Online weekly briefing")
    scan_pipeline.parse_weekly_generic = lambda url: parse_weekly_soup(BeautifulSoup(SAMPLE_ARTICLE, "html.parser"), url)
    scan_pipeline._week_for_url = lambda _: gta_week_window_from_date(now_kw())
    scan_pipeline.collect_article_images = lambda _: []

    def sample_image(name, article_images, entry=None):
        item = find_model(name)
        return (item["image_url"], "photo-archive") if item else (None, "placeholder")

    vehicle_intelligence.resolve_image = sample_image
    specs_path = ROOT / "backend" / "data" / "review_specs.json"
    sample_specs = json.loads(specs_path.read_text(encoding="utf-8")) if specs_path.exists() else {}
    vehicle_profiles.get_profile = lambda name: sample_specs.get(vehicle_intelligence._norm(name), {"name": name, "available": False})
    app.view_functions["news_index"] = lambda: jsonify(items=[], source_url=news.NEWSWIRE, stale=False)

    @app.before_request
    def protect_review_actions():
        if (request.path.startswith("/api/cron/") or
                request.method == "POST" and (request.path in {"/api/notifications/send", "/api/crew/send"}
                                               or request.path.endswith("/email"))):
            return jsonify(error="Delivery is disabled in the review workspace."), 409
        if request.path in {"/api/runs", "/api/gta-weekly/run"} and request.method == "POST":
            data = request.get_json(silent=True)
            if isinstance(data, dict) and data.get("sendEmail"):
                return jsonify(error="Delivery is disabled in the review workspace."), 409

    @app.get("/review/source")
    def review_source():
        return "<!doctype html><title>Sample GTA Intelligence review source</title>" + SAMPLE_ARTICLE

    @app.get("/")
    @app.get("/<path:path>")
    def assets(path=""):
        if path.startswith("api/"):
            return jsonify(error="Unknown API route."), 404
        if path and (DIST / path).is_file():
            return send_from_directory(DIST, path)
        if path in {"", "sign-in", "workspace", "history", "vehicles", "hub", "settings"}:
            return send_from_directory(DIST, "index.html")
        return "", 404

    manager.resume_local()
    app.run(host="127.0.0.1", port=args.port, debug=False, threaded=True)


if __name__ == "__main__":
    main()
