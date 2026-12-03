"""Discover dated weekly briefings from a fixed creator's public YouTube feed."""
from datetime import date, datetime, timedelta
import re
import time
import xml.etree.ElementTree as ET

import requests

CHANNEL_ID = "UCX292p1BuBWa0vu_vfZOafg"
CHANNEL_URL = f"https://www.youtube.com/channel/{CHANNEL_ID}/videos"


def get_video(report, store):
    start = date.fromisoformat(report["week_start"])
    end = date.fromisoformat(report["week_end"])
    cache_key = start.isoformat() + ":" + end.isoformat()
    cached = store.get("weekly-video", cache_key)
    if cached and cached["until"] > time.time():
        return cached["result"]
    result = {"item": None, "channel_url": CHANNEL_URL, "creator": "GRAVESIGHT",
              "week_start": start.isoformat(), "week_end": end.isoformat(),
              "message": "A video matching this report period has not been verified."}
    try:
        response = requests.get(f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}", timeout=10, allow_redirects=False)
        response.raise_for_status()
        if len(response.content) > 2_000_000:
            raise ValueError("Unexpectedly large feed.")
        namespace = {"atom": "http://www.w3.org/2005/Atom", "media": "http://search.yahoo.com/mrss/",
                     "yt": "http://www.youtube.com/xml/schemas/2015"}
        root = ET.fromstring(response.content)
        for entry in root.findall("atom:entry", namespace):
            title = entry.findtext("atom:title", "", namespace)
            published = entry.findtext("atom:published", "", namespace)
            description = entry.findtext("media:group/media:description", "", namespace)
            video_id = entry.findtext("yt:videoId", "", namespace)
            if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id):
                continue
            published_date = datetime.fromisoformat(published.replace("Z", "+00:00")).date()
            words = title.lower()
            if "gta" not in words or "weekly" not in words or "update" not in words:
                continue
            if not start - timedelta(days=1) <= published_date <= end:
                continue
            text = (title + " " + description).lower()
            date_patterns = [re.escape(start.isoformat()),
                rf"\b{start.day}(?:st|nd|rd|th)?\s+{start.strftime('%B').lower()}\b",
                rf"\b{start.strftime('%B').lower()}\s+0?{start.day}(?:st|nd|rd|th)?\b",
                rf"\b{start.strftime('%b').lower()}\.?\s+0?{start.day}\b"]
            if not any(re.search(pattern, text) for pattern in date_patterns):
                continue
            result.update(item={"title": title, "url": f"https://www.youtube.com/watch?v={video_id}",
                                "published_at": published, "creator": "GRAVESIGHT"},
                          message="Published during the update period, with the report start date in its title or description.")
            break
    except Exception:
        result["message"] = "The creator feed is unavailable. Open the channel to check its latest uploads."
    store.put("weekly-video", cache_key, {"until": time.time() + 1800, "result": result})
    return result
