"""Associate report items with explicitly described photos from their sources."""
import re
from urllib.parse import unquote, urlsplit

from vehicle_directory import find_model
from vehicle_intelligence import _norm, clean_vehicle_name


def _candidate(image_url, source_url, label):
    if not image_url:
        return None
    if not image_url.startswith("/review/vehicles/") and urlsplit(image_url).scheme != "https":
        return None
    return {"url": image_url, "source_url": source_url, "label": label}


def attach_report_media(rows, images_by_source):
    """Use image alt text, explicit captions or the filename, never nearby generic text."""
    for row in rows:
        name = clean_vehicle_name(row["item"])
        models = find_model(name)
        candidates = []
        if models:
            for image_url in models["image_urls"]:
                source_url = ("https://docs.fivem.net/docs/game-references/vehicle-references/vehicle-models/"
                              if "docs-backend.fivem.net" in image_url else "https://github.com/MericcaN41/gta5carimages")
                candidates.append(_candidate(image_url, source_url, "Vehicle reference photo"))
        key = _norm(re.sub(r"^(?:complete|play|buy|purchase)\s+", "", name, flags=re.I))
        if len(key) >= 5:
            for source_url in row.get("source_urls", []):
                for image in images_by_source.get(source_url, []):
                    path = unquote(urlsplit(image["url"]).path).rsplit("/", 1)[-1]
                    cues = [image.get("caption"), image.get("alt"), path]
                    if any(f" {key} " in f" {_norm(cue)} " for cue in cues):
                        candidates.append(_candidate(image["url"], source_url, "Source article image"))
        photos = {candidate["url"]: candidate for candidate in candidates if candidate}
        if photos:
            row["image_sources"] = list(photos.values())[:5]
