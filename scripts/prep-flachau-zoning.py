"""Flachau's zoning plan (Flächenwidmung) for the map, and the zone each building stands in.

Usage: python3 -I scripts/prep-flachau-zoning.py <zoning folder> static/data/flachau-buildings.json static/data/flachau-zoning.json

The zoning folder holds the pages written by scripts/fetch-flachau-zoning.sh (Land Salzburg, SAGIS,
INSPIRE land use service, layer Flaechenwidmung). The download box also catches neighbouring
municipalities; a polygon is Flachau's when most of its corners lie inside the municipal boundary.
Each building takes the zone that holds the middle of its outline. Buildings that land in no zone,
or in more than one, are counted and printed, not hidden.
"""

import glob
import json
import sys
from collections import Counter

zoning_dir, buildings_path, out_path = sys.argv[1:4]

# Official names from the service's legend, grouped for the map.
GROUP = {
    'BAEW': 'living', 'BARW': 'living', 'BAFW': 'living', 'BAKG': 'living', 'BALK': 'living', 'BADG': 'living',
    'BAZG': 'tourism', 'BABG': 'tourism',
    'BABE': 'business', 'BAGG': 'business', 'BAIG': 'business', 'BAHB': 'business', 'BAHE': 'business',
    'BAHF': 'business', 'BAHC': 'business', 'BAHV': 'business',
    'BASF': 'special',
    'GLLG': 'rural',
    'GLKG': 'green', 'GLEG': 'green', 'GLCA': 'green', 'GLSP': 'green', 'GLSC': 'green', 'GLMG': 'green',
    'GLFH': 'green', 'GLGG': 'green', 'GLOL': 'green', 'GLIM': 'green', 'GLGB': 'green', 'GLLP': 'green',
    'GLAP': 'green', 'GLSA': 'green', 'GLWA': 'green', 'GLSO': 'green',
    'VEGM': 'traffic', 'VEBL': 'traffic', 'VESO': 'traffic', 'VEPP': 'traffic', 'VEEB': 'traffic', 'VEFP': 'traffic',
    'UNNU': 'layered',
}


# Official names, verbatim from the service's legend (drawingInfo of layer 0).
LABEL = {
    'BAEW': 'Erweiterte Wohngebiete', 'BARW': 'Reine Wohngebiete', 'BAFW': 'Förderbarer Wohnbau',
    'BAKG': 'Kerngebiete', 'BALK': 'Ländliche Kerngebiete', 'BADG': 'Dorfgebiete', 'BABE': 'Betriebsgebiete',
    'BAGG': 'Gewerbegebiete', 'BAIG': 'Industriegebiete', 'BAZG': 'Zweitwohnungsgebiete',
    'BAHB': 'Bau-, Möbel- oder Gartenmärkte', 'BAHE': 'Einkaufszentren', 'BAHF': 'Fachmärkte',
    'BAHC': 'C+C Märkte', 'BAHV': 'Verbrauchermärkte', 'BABG': 'Gebiete für Beherbergungsgroßbetriebe',
    'BASF': 'Sonderflächen', 'VEGM': 'Wichtige Verkehrsflächen der Gemeinde', 'VEBL': 'Bundes- und Landesstraßen',
    'VESO': 'Sonstige Straßen von überörtlicher Bedeutung', 'VEPP': 'Verkehrsflächen - Parkplätze',
    'VEEB': 'Eisenbahnen und deren Betriebsanlagen', 'VEFP': 'Flugplätze', 'GLLG': 'Ländliche Gebiete',
    'GLKG': 'Kleingartengebiete', 'GLEG': 'Erholungsgebiete', 'GLCA': 'Campingplätze',
    'GLSP': 'Gebiete für Sportanlagen, Spielplätze, Freibäder', 'GLSC': 'Schipisten',
    'GLMG': 'Materialgewinnungsstätten und dazugehörige Materiallagerstätten', 'GLFH': 'Friedhöfe',
    'GLGG': 'Größere Gewässer', 'GLOL': 'Ödland', 'GLIM': 'Immisionsschutzstreifen', 'GLGB': 'Abstandsflächen',
    'GLLP': 'Lagerplätze', 'GLAP': 'Ablagerungsplätze', 'GLSA': 'Solaranlagen', 'GLWA': 'Windkraftanlage',
    'GLSO': 'Sonstige nicht als Bauland oder Verkehrsflächen ausgewiesene Flächen',
    'UNNU': 'Unterschiedliche Nutzungsarten und Widmungen für übereinander liegende Ebenen',
}
if set(LABEL) != set(GROUP):
    raise SystemExit(f'Codes with a group but no name, or the reverse: {set(LABEL) ^ set(GROUP)}')

DRAWN = {'living', 'tourism', 'special', 'business'}


def inside(pt, ring):
    x, y = pt
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def in_rings(pt, rings):
    """Even-odd over all rings, so holes count as outside."""
    return sum(inside(pt, r) for r in rings) % 2 == 1


def centroid(ring):
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        f = x1 * y2 - x2 * y1
        a += f
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    if a == 0:
        raise SystemExit(f'Building outline with no area: {ring[:3]}')
    return cx / (3 * a), cy / (3 * a)


def bbox(rings):
    xs = [p[0] for r in rings for p in r]
    ys = [p[1] for r in rings for p in r]
    return min(xs), min(ys), max(xs), max(ys)


features = []
for path in sorted(glob.glob(f'{zoning_dir}/zoning-*.geojson')):
    features += json.load(open(path))['features']
if not features:
    raise SystemExit(f'No zoning pages in {zoning_dir}')
ids = [f['properties']['OBJECTID'] for f in features]
if len(ids) != len(set(ids)):
    raise SystemExit('The same polygon came twice: the pages overlap')

data = json.load(open(buildings_path))
boundary = data['boundary']

zones = []
for f in features:
    code = f['properties']['specificLandUse'].rsplit('/', 1)[-1]
    if code not in GROUP:
        raise SystemExit(f'Unknown zoning code {code}: add it to GROUP')
    geom = f['geometry']
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    rings = [r for poly in polys for r in poly]
    corners = [p for r in rings for p in r]
    share = sum(in_rings(p, boundary) for p in corners) / len(corners)
    if share > 0.5:
        zones.append({'code': code, 'group': GROUP[code], 'rings': rings, 'box': bbox(rings)})

# The zone under each building, in the same order as the buildings file.
under, misses, doubles = [], 0, 0
for b in data['buildings']:
    pt = centroid(b['ring'])
    hits = [z for z in zones if z['box'][0] <= pt[0] <= z['box'][2] and z['box'][1] <= pt[1] <= z['box'][3]
            and in_rings(pt, z['rings'])]
    # UNNU marks stacked uses on top of another zone; prefer the zone below when both are there.
    plain = [z for z in hits if z['code'] != 'UNNU']
    if len(plain) > 1:
        doubles += 1
    if not hits:
        misses += 1
        under.append(None)
    else:
        under.append((plain or hits)[0]['code'])

json.dump({
    'source': 'Land Salzburg, SAGIS, Flächenwidmung (INSPIRE land use service)',
    # Only building land is drawn; green land and roads stay the plain ground colour.
    'zones': [{'code': z['code'], 'group': z['group'],
               'rings': [[[round(x, 5), round(y, 5)] for x, y in r] for r in z['rings']]}
              for z in zones if z['group'] in DRAWN],
    'under': under,
    'groups': GROUP,
    'labels': LABEL,
}, open(out_path, 'w'), ensure_ascii=False, separators=(',', ':'))

print(f'{len(features)} polygons downloaded, {len(zones)} are Flachau\'s')
print('zones by group', Counter(z['group'] for z in zones))
print(f'{len(under)} buildings: {misses} in no zone, {doubles} in more than one plain zone')
kinds = Counter()
for b, code in zip(data['buildings'], under):
    kinds[(b['stay'] or 'none', GROUP[code] if code else 'no zone')] += 1
for stay in ('hotel', 'apartment', 'none'):
    print(stay, {g: n for (s, g), n in sorted(kinds.items()) if s == stay})
codes = Counter((b['stay'] or 'none', code) for b, code in zip(data['buildings'], under))
print('hotel codes', {c: n for (s, c), n in codes.most_common() if s == 'hotel'})
print('apartment codes', {c: n for (s, c), n in codes.most_common() if s == 'apartment'})
print('unlisted codes', {c: n for (s, c), n in codes.most_common() if s == 'none'})
