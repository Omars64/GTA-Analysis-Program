"""Build the compact review catalog from local copies of the two public indexes."""
import argparse
import json
from pathlib import Path
import re

from bs4 import BeautifulSoup


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("vehicle_data")
    parser.add_argument("photo_tree")
    parser.add_argument("cfx_index")
    args = parser.parse_args()
    tree = read(args.photo_tree)
    if tree.get("truncated"):
        raise ValueError("The photo index is incomplete.")
    photos = {Path(item["path"]).stem: item["path"] for item in tree["tree"]
              if item["type"] == "blob" and Path(item["path"]).suffix.lower() in {".png", ".jpg", ".webp"}}
    cfx = set()
    soup = BeautifulSoup(Path(args.cfx_index).read_bytes(), "html.parser")
    for image in soup.select("img[src]"):
        match = re.fullmatch(r"https://docs-backend\.fivem\.net/vehicles/([a-z0-9_]+)\.webp", image["src"])
        if match:
            cfx.add(match[1])
    classes = {
        0: "Compacts", 1: "Sedans", 2: "SUVs", 3: "Coupes", 4: "Muscle", 5: "Sports Classics",
        6: "Sports", 7: "Super", 8: "Motorcycles", 9: "Off-Road", 10: "Industrial", 11: "Utility",
        12: "Vans", 13: "Cycles", 14: "Boats", 15: "Helicopters", 16: "Planes", 17: "Service",
        18: "Emergency", 19: "Military", 20: "Commercial", 21: "Trains", 22: "Open Wheel",
    }
    rows = []
    for vehicle in read(args.vehicle_data):
        model = vehicle["Name"].lower()
        name = (vehicle.get("DisplayName") or {}).get("English") or model
        maker = (vehicle.get("ManufacturerDisplayName") or {}).get("English")
        rows.append([model, name, maker, classes.get(vehicle.get("ClassId"), "Other"),
                     vehicle.get("Seats"), photos.get(model), model in cfx])
    destination = Path(__file__).resolve().parents[1] / "backend" / "data" / "review_vehicles.json"
    content = json.dumps(sorted(rows), ensure_ascii=False, separators=(",", ":")) + "\n"
    destination.write_text(content, encoding="utf-8")
    frontend = destination.parents[2] / "frontend" / "src" / "data" / "vehicle-catalog.json"
    frontend.write_text(content, encoding="utf-8")
    covered = sum(bool(row[-1] or row[-2]) for row in rows)
    print(f"{len(rows)} models, {covered} with a photo match; {sum(row[-1] for row in rows)} from Cfx")


if __name__ == "__main__":
    main()
