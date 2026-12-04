"""Which tourism board listings stand on farm land (Ländliche Gebiete), and are they farm stays?

Usage: python3 -I scripts/check-flachau-farmstays.py <listings folder> static/data/flachau-buildings.json static/data/flachau-zoning.json <out.csv>

The listings folder is what scripts/fetch-flachau-listings.sh writes. Each page carries schema.org
LodgingBusiness data with a name, address and map point. A listing is put on a building when its
point is inside the outline or within 40 m of it, the same rule as scripts/match-flachau-stays.py.
Listings without a map point cannot be placed here (the map file keeps no addresses) and are counted.

Evidence that a listing is a farm stay, kept apart so none is mistaken for another:
- folder: the tourism board files it under "bauernhof";
- text:   its page mentions a farm (Bauernhof, Urlaub am Bauernhof, Landwirtschaft, ...);
- name:   its name has a farm-style ending (-hof, -gut, -bauer, -lehen). Weak: hotels use them too.
"""

import csv
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

pages_dir, buildings_path, zoning_path, out_path = sys.argv[1:5]

LAT0 = 47.3
KX = 111195 * math.cos(math.radians(LAT0))


def metres(lon, lat):
    return ((lon - 13.4) * KX, (lat - LAT0) * 111195)


def inside(pt, ring):
    x, y = pt
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def gap(pt, ring):
    if inside(pt, ring):
        return 0.0
    best = math.inf
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        dx, dy = x2 - x1, y2 - y1
        t = max(0, min(1, ((pt[0] - x1) * dx + (pt[1] - y1) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(pt[0] - x1 - t * dx, pt[1] - y1 - t * dy))
    return best


def lodging(html):
    for block in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html, re.S):
        data = json.loads(block)
        if isinstance(data, dict) and data.get('@type') == 'LodgingBusiness':
            return data
    return None


FARM_TEXT = re.compile(r'bauernhof|urlaub am bauernhof|landwirtschaft|bergbauern|biobauern|kühe|stall\b', re.I)
FARM_NAME = re.compile(r'(hof|gut|bauer|lehen)\b', re.I)

buildings = json.load(open(buildings_path))['buildings']
under = json.load(open(zoning_path))['under']
if len(under) != len(buildings):
    raise SystemExit(f'Zoning covers {len(under)} buildings, the map has {len(buildings)}')
rings = [[metres(x, y) for x, y in b['ring']] for b in buildings]
boxes = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r)) for r in rings]

pages = sorted(Path(pages_dir).glob('*--*.html'))
if not pages:
    raise SystemExit(f'No listing pages in {pages_dir}')

rows, skipped = [], Counter()
for page in pages:
    folder = page.name.split('--', 1)[0]
    html = page.read_text(encoding='utf-8')
    data = lodging(html)
    if data is None:
        skipped['no LodgingBusiness data'] += 1
        continue
    geo = data.get('geo')
    if not geo:
        skipped['no map point'] += 1
        continue
    pt = metres(float(geo['longitude']), float(geo['latitude']))
    near = [i for i, (x0, y0, x1, y1) in enumerate(boxes)
            if x0 - 40 <= pt[0] <= x1 + 40 and y0 - 40 <= pt[1] <= y1 + 40]
    if not near:
        skipped['no building within 40 m'] += 1
        continue
    i = min(near, key=lambda j: gap(pt, rings[j]))
    if gap(pt, rings[i]) > 40:
        skipped['no building within 40 m'] += 1
        continue
    # Only the page's own description counts as text evidence, not menus shared by every page.
    description = data.get('description') or ''
    rows.append({
        'name': data['name'],
        'folder': folder,
        'address': data['address']['streetAddress'],
        'building': i,
        'stay_on_map': buildings[i]['stay'] or 'none',
        'zone': under[i] or 'no zone',
        'folder_bauernhof': folder == 'bauernhof',
        'text_farm': bool(FARM_TEXT.search(description)),
        'name_farm': bool(FARM_NAME.search(data['name'])),
        'page': page.name,
    })

with open(out_path, 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(sorted(rows, key=lambda r: (r['zone'], r['name'])))

print(f'{len(pages)} pages: {len(rows)} placed on a building, not placed: {dict(skipped)}')
rural = [r for r in rows if r['zone'] == 'GLLG']
other = [r for r in rows if r['zone'] != 'GLLG']
rural_buildings = {r['building'] for r in rural}
mapped_rural_flats = {i for i, b in enumerate(buildings) if b['stay'] == 'apartment' and under[i] == 'GLLG'}
print(f'{len(rural)} listings on farm land, in {len(rural_buildings)} buildings '
      f'({len(rural_buildings & mapped_rural_flats)} of the map\'s {len(mapped_rural_flats)} holiday-let buildings on farm land)')
for label, group in (('on farm land', rural), ('elsewhere', other)):
    n = len(group)
    if n == 0:
        continue
    print(f'  {label}: {n} listings; filed as bauernhof {sum(r["folder_bauernhof"] for r in group)}, '
          f'page text mentions a farm {sum(r["text_farm"] for r in group)}, '
          f'farm-style name {sum(r["name_farm"] for r in group)}, '
          f'any of the first two {sum(r["folder_bauernhof"] or r["text_farm"] for r in group)}')
print('folders on farm land', dict(Counter(r['folder'] for r in rural).most_common()))
