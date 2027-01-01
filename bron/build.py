"""Voegt app.html, data.js, lettertype, bibliotheek en kaart samen tot voorbeeld/index.html.

Gebruik: python bron/build.py
"""
import base64
import json
import re
import sys
from pathlib import Path

BRON = Path(__file__).resolve().parent
ROOT = BRON.parent


def lees(pad):
    return pad.read_text(encoding="utf-8")


kaart = lees(ROOT / "kaart" / "nl.json")
data = lees(BRON / "data.js")

bekend = {g["properties"]["p"] for g in json.loads(kaart)["objects"]["pc4"]["geometries"]}
gebruikt = set(re.findall(r"'(\d{4})'", data))
if gebruikt - bekend:
    sys.exit(f"Onbekende postcodes in data.js: {sorted(gebruikt - bekend)}")

html = lees(BRON / "app.html")
for teken, inhoud in {
    "__LETTERTYPE__": base64.b64encode((BRON / "gabarito.woff2").read_bytes()).decode(),
    "__TOPOJSON__": lees(BRON / "topojson-client.min.js"),
    "__DATA__": data,
    "__KAART__": kaart,
}.items():
    if html.count(teken) != 1:
        sys.exit(f"{teken} moet precies 1 keer in app.html staan")
    html = html.replace(teken, inhoud)

uit = ROOT / "voorbeeld" / "index.html"
uit.parent.mkdir(exist_ok=True)
uit.write_text(html, encoding="utf-8", newline="\n")
print(f"{uit.relative_to(ROOT)}: {uit.stat().st_size // 1024} kB")
