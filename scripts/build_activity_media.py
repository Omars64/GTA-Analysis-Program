"""Index attributed GTA Online thumbnails from downloaded reference pages."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
from bs4 import BeautifulSoup

DIRECTORIES = {
    "properties": "https://www.gtabase.com/gta-online/property-types/",
    "contact": "https://www.gtabase.com/gta-online/jobs/contact-missions/",
    "heists": "https://www.gtabase.com/gta-online/jobs/heists/",
}
EXACT_PROPERTIES = [
    [
        "Acid Lab",
        "https://www.gtabase.com/igallery/8801-8900/gtaonline-lossantosdrugwars-screenshot-10-8860-360.jpg",
        "https://www.gtabase.com/grand-theft-auto-v/properties-gta-online/acid-lab",
    ],
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    records = list(EXACT_PROPERTIES)
    for name, url in DIRECTORIES.items():
        soup = BeautifulSoup((args.directory / f"{name}.html").read_text(encoding="utf-8"), "html.parser")
        for image in soup.select("img[alt]"):
            subject = image["alt"].strip()
            raw = image.get("data-src") or image.get("src")
            if not subject or not raw or not re.search(r"_320x\d+\.(?:avif|jpg|webp|png)$", raw):
                continue
            asset = urljoin(url, raw)
            parsed = urlsplit(asset)
            if parsed.hostname == "www.gtabase.com" and parsed.scheme == "https":
                records.append([subject, asset, url])
    target = Path(__file__).resolve().parents[1] / "frontend/src/data/activity-media.json"
    target.write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Indexed {len(records)} GTA Online activity and property reference images.")


if __name__ == "__main__":
    main()
