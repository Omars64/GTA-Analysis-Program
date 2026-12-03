"""Durable garage assignments with idempotent additions and legacy preservation."""
import re
import uuid

from flask import Blueprint, abort, jsonify
from vehicle_directory import model_catalog, find_model


def install_garages(app, get_store, body, get_workspace):
    routes = Blueprint("garages", __name__, url_prefix="/api/garages")

    def initial():
        legacy = get_workspace().get("garage", [])
        cars = []
        for index, name in enumerate(legacy):
            item = find_model(name)
            cars.append({"instanceId": "legacy-" + str(index), "id": item["id"] if item else None,
                "name": item["model_name"] if item else name, "brand": item["manufacturer"] if item else "",
                "type": item["vehicle_class"] if item else "", "legacy": True})
        return {"garages": [{"id": "legacy", "name": "Unassigned vehicles", "vehicles": cars}] if cars else []}

    @routes.get("")
    def list_garages():
        return jsonify(get_store().get("garage-storage", "private") or initial())

    @routes.post("/vehicles")
    def add_vehicle():
        payload = body()
        name, model, request_id = payload.get("garageName"), payload.get("modelId"), payload.get("requestId")
        if not isinstance(name, str) or not 1 <= len(name.strip()) <= 80:
            abort(400, "Enter a garage name using 1–80 characters.")
        if not isinstance(request_id, str) or not re.fullmatch("[a-f0-9-]{32,36}", request_id):
            abort(400, "A valid request ID is required.")
        item = model_catalog().get(model) if isinstance(model, str) else None
        if not item:
            abort(400, "Choose a vehicle from the catalog.")
        name = re.sub(r"\s+", " ", name.strip())
        def add(current):
            current = current or initial()
            garages = current["garages"]
            if any(car["instanceId"] == request_id for garage in garages for car in garage["vehicles"]):
                return current
            target = next((garage for garage in garages if garage["name"].casefold() == name.casefold()), None)
            if not target:
                if len(garages) >= 200:
                    abort(400, "The garage limit has been reached.")
                target = {"id": uuid.uuid4().hex, "name": name, "vehicles": []}
                garages.append(target)
            if len(target["vehicles"]) >= 100:
                abort(400, "A garage can contain up to 100 recorded vehicles.")
            target["vehicles"].append({"instanceId": request_id, "id": item["id"],
                "name": item["model_name"], "brand": item["manufacturer"] or "Unbranded",
                "type": item["vehicle_class"], "image": item["image_url"], "seats": item["seats"]})
            return current
        return jsonify(get_store().mutate("garage-storage", "private", add)), 201

    app.register_blueprint(routes)
