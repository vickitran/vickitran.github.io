"""Matches the Flachau tourism board's accommodation listings to OpenStreetMap buildings by address.

Usage: python3 -I scripts/match-flachau-stays.py <pages dir> <overpass buildings.json> <out.json>

Each listing page carries schema.org LodgingBusiness data with a street address and coordinates.
1. Address: street and house number equal a building's addr:street and addr:housenumber.
   The listing's coordinates must then lie within 250 m of that building, or it is flagged.
2. Otherwise coordinates: the building containing the point, or the nearest within 40 m.
Every listing that matches neither is written out with the reason, so nothing disappears silently.
"""

import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

pages_dir, buildings_path, out_path = sys.argv[1:4]

# Tourism board URL folder -> map group. A folder missing here stops the script.
KIND = {
    'hotel': 'hotel',
    'hotel-garni': 'hotel',
    'aparthotel': 'hotel',
    'gasthof': 'hotel',
    'berghotel-berggasthof': 'hotel',
    'pension': 'hotel',
    'fruehstueckspension': 'hotel',
    'jugendherberge': 'hotel',
    'huette-schutzhuette': 'hotel',
    'ferienwohnung-appartement': 'apartment',
    'ferienhaus': 'apartment',
    'privatzimmer': 'apartment',
    'bauernhof': 'apartment',
    'page': None,  # mixed: flats, a caravan pitch, an association; type not stated
}


def norm_street(s):
    s = unicodedata.normalize('NFC', s).lower().strip()
    s = s.replace('ß', 'ss').replace('str.', 'strasse')
    return re.sub(r'[\s\-.]+', '', s)


def split_address(addr):
    addr = re.sub(r'\s*/\s*top\s*\d+\w*', '', addr.split(',')[0], flags=re.I)
    m = re.match(r'^(.*?)[\s,]+(\d+\s*[a-z]?(?:\s*/\s*\d+)?)\s*$', addr.strip(), re.I)
    if not m:
        return None
    return norm_street(m.group(1)), re.sub(r'\s', '', m.group(2)).lower()


def lodging(html):
    for block in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html, re.S):
        data = json.loads(block)
        if data.get('@type') == 'LodgingBusiness':
            return data
    return None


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
    """Distance in metres from a point to a building outline (0 if inside)."""
    if inside(pt, ring):
        return 0.0
    best = math.inf
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        dx, dy = x2 - x1, y2 - y1
        t = max(0, min(1, ((pt[0] - x1) * dx + (pt[1] - y1) * dy) / (dx * dx + dy * dy or 1)))
        best = min(best, math.hypot(pt[0] - x1 - t * dx, pt[1] - y1 - t * dy))
    return best


# Buildings by address. Several buildings can share an address; keep all of them.
osm = json.load(open(buildings_path))['elements']
rings = {el['id']: [metres(p['lon'], p['lat']) for p in el['geometry']]
         for el in osm if 'building' in el.get('tags', {})}
by_address = defaultdict(list)
for el in osm:
    t = el.get('tags', {})
    if 'building' in t and 'addr:housenumber' in t and 'addr:street' in t:
        by_address[(norm_street(t['addr:street']), t['addr:housenumber'].replace(' ', '').lower())].append(el['id'])

listings, unmatched = [], []
for page in sorted(Path(pages_dir).glob('*.html')):
    html = page.read_text(encoding='utf-8')
    folder = re.search(r'/unterkuenfte/([^/]+)/' + re.escape(page.name), html)
    if not folder:
        raise SystemExit(f'{page.name}: own URL not found in page')
    if folder.group(1) not in KIND:
        raise SystemExit(f'{page.name}: unknown type folder {folder.group(1)!r}: add it to KIND')
    if KIND[folder.group(1)] is None:
        unmatched.append({'page': page.name, 'why': 'tourism board gives no type'})
        continue
    data = lodging(html)
    if data is None:
        unmatched.append({'page': page.name, 'why': 'no LodgingBusiness data'})
        continue
    street = data['address']['streetAddress']
    # Some listings carry no coordinates: those can only match by address.
    geo = data.get('geo')
    pt = metres(float(geo['longitude']), float(geo['latitude'])) if geo else None
    entry = {'page': page.name, 'name': data['name'], 'kind': KIND[folder.group(1)], 'address': street}
    key = split_address(street)
    if key is not None and key in by_address:
        ways = by_address[key]
        if pt is None:
            listings.append({**entry, 'ways': ways, 'by': 'address only', 'metres': None})
            continue
        off = min(gap(pt, rings[w]) for w in ways)
        if off > 250:
            unmatched.append({**entry, 'why': f'address found but coordinates {off:.0f} m away'})
        else:
            listings.append({**entry, 'ways': ways, 'by': 'address', 'metres': round(off)})
        continue
    if pt is None:
        unmatched.append({**entry, 'why': 'address not mapped and no coordinates'})
        continue
    near = min(rings, key=lambda w: gap(pt, rings[w]))
    off = gap(pt, rings[near])
    if off <= 40:
        listings.append({**entry, 'ways': [near], 'by': 'coordinates', 'metres': round(off)})
    else:
        why = 'no house number' if key is None else 'address not mapped'
        unmatched.append({**entry, 'why': f'{why}; nearest building {off:.0f} m from its point'})

# A building takes the kind of its listings; hotel wins over apartment if both are there.
rank = {'hotel': 0, 'apartment': 1}
stays = {}
for l in listings:
    for way in l['ways']:
        if way not in stays or rank[l['kind']] < rank[stays[way]]:
            stays[way] = l['kind']

json.dump({'stays': stays, 'matched': listings, 'unmatched': unmatched},
          open(out_path, 'w'), ensure_ascii=False, indent=1)
total = len(listings) + len(unmatched)
print(f'{total} listings: {len(listings)} matched to {len(stays)} buildings, {len(unmatched)} unmatched')
print('matched by kind', Counter(l['kind'] for l in listings))
print('matched by', Counter(l['by'] for l in listings), 'median metres', sorted(l['metres'] for l in listings if l['metres'] is not None)[len(listings) // 2 - 1])
print('buildings by kind', Counter(stays.values()))
print('unmatched reasons', Counter(u['why'] for u in unmatched))
