"""Model-keyed GTA V/Online catalog and photo candidates."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote
from vehicle_intelligence import _norm

DATA_SOURCE = "https://github.com/DurtyFree/gta-v-data-dumps"
PHOTO_SOURCE = "https://github.com/MericcaN41/gta5carimages"
PHOTO_BASE = "https://raw.githubusercontent.com/MericcaN41/gta5carimages/master/images/"
CFX_SOURCE = "https://docs.fivem.net/docs/game-references/vehicle-references/vehicle-models/"
CFX_PHOTO_BASE = "https://docs-backend.fivem.net/vehicles/"
LOCAL_PHOTOS = {"adder", "jugular", "toreador", "zentorno"}


@lru_cache(maxsize=1)
def model_catalog():
    path = Path(__file__).with_name("data") / "review_vehicles.json"
    entries = json.loads(path.read_text(encoding="utf-8"))
    items = {}
    for model, name, maker, vehicle_class, seats, photo, cfx in entries:
        label = f"{maker} {name}" if maker and not _norm(name).startswith(_norm(maker) + " ") else name
        images = []
        if model in LOCAL_PHOTOS:
            images.append(f"/review/vehicles/{model}.png")
        if cfx:
            images.append(f"{CFX_PHOTO_BASE}{model}.webp")
        if photo:
            images.append(PHOTO_BASE + quote(photo))
        items[model] = {
            "id": model, "name": label, "model_name": name, "manufacturer": maker,
            "vehicle_class": vehicle_class, "image_url": images[0] if images else None,
            "image_urls": images, "seats": seats,
        }
    return items


@lru_cache(maxsize=1)
def model_names():
    index = {}
    for item in model_catalog().values():
        for name in {_norm(item["name"]), _norm(item["model_name"])}:
            index.setdefault(name, []).append(item)
    return index


def find_model(name):
    matches = model_names().get(_norm(name), [])
    return matches[0] if len(matches) == 1 else None


def report_vehicle_images(report):
    if not report or not report.get("vehicles"):
        return report
    vehicles = []
    for item in report["vehicles"]:
        match = find_model(item["name"])
        if match and match["image_url"]:
            item = {**item, "backup_image_urls": match["image_urls"]}
        vehicles.append(item)
    return {**report, "vehicles": vehicles}


def search_directory(query="", manufacturer="", limit=24, page=1):
    catalog = model_catalog()
    q = _norm(query)
    maker = _norm(manufacturer)
    items = catalog.values()
    if maker:
        items = [item for item in items if _norm(item["manufacturer"]) == maker]
    if q:
        items = [item for item in items if all(token in _norm(item["name"] + " " + item["id"]) for token in q.split())]
    items = sorted(items, key=lambda row: (not row["image_url"], row["name"].casefold(), row["id"]))
    makers = sorted({item["manufacturer"] for item in catalog.values() if item["manufacturer"]}, key=str.casefold)
    start = (page - 1) * limit
    return {"items": items[start:start + limit], "total": len(items), "manufacturers": makers,
            "source_url": DATA_SOURCE, "photo_source_url": PHOTO_SOURCE, "cfx_source_url": CFX_SOURCE,
            "page": page, "page_size": limit}
