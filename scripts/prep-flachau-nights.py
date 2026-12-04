"""Nights per resident for every Salzburg municipality, from Land Salzburg's tourism report.

Usage: python3 -I scripts/prep-flachau-nights.py <statistik-tourismus_2024-25.txt> <out.json>

The input is `pdftotext -layout` of
https://www.salzburg.gv.at/fileadmin/Dateien/Statistik/Tourismus/statistik-tourismus_2024-25.pdf

1. Table 1.9 (overnight stays by municipality, tourism year) gives the list of municipalities
   and their total nights. Its first six rows are the state and its five districts.
2. Table 1.11 (tourism intensity) gives nights per resident in winter and in summer
   (columns "Übern. / E"). It also lists tourism regions; only names found in 1.9 are kept.
1.11 has no row for a handful of small municipalities; they are written out under notInTable.
"""

import json
import re
import sys

text_path, out_path = sys.argv[1:3]
lines = open(text_path, encoding='utf-8').read().split('\n')

DISTRICTS = {'Salzburg', 'Flachgau', 'Tennengau', 'Pongau', 'Pinzgau', 'Lungau'}
NUM = r'[\d.]+'


def to_int(s):
    return int(s.replace('.', ''))


def section(start, end):
    """Lines from the table heading `start` to the next heading `end` (body, not contents page)."""
    i = next(n for n, l in enumerate(lines) if l.strip().startswith(start) and '....' not in l)
    j = next(n for n in range(i + 1, len(lines)) if lines[n].strip().startswith(end) and '....' not in lines[n])
    return lines[i:j]


# Table 1.9: [rank] name, arrivals, nights, change, then five shares and length of stay.
row_19 = re.compile(rf'^\s*(?:\d+\s+)?(\S.*?\S)\s+({NUM})\s+({NUM})\s+[+-]?[\d,]+\s+\d+\s+\d+\s+\d+\s+\d+\s+[\d,]+')
nights = {}
# The table ends with cross-municipality tourism associations: those are not municipalities.
for line in section('1.9 ', 'Gemeindeübergreifende Tourismusverbände'):
    m = row_19.match(line)
    if m:
        name = re.sub(r'\s+', ' ', m.group(1))
        if name in nights:
            raise SystemExit(f'1.9: {name} appears twice')
        nights[name] = to_int(m.group(3))
# pdftotext splits "Flachgau" into "Flac hgau" in this table.
if 'Flac hgau' in nights:
    nights['Flachgau'] = nights.pop('Flac hgau')
missing_districts = sorted(DISTRICTS - set(nights))
if missing_districts:
    raise SystemExit(f'1.9: district rows not found: {missing_districts}')
for d in DISTRICTS:
    del nights[d]

# pdftotext breaks some names in 1.11 ("Saalbac h-Hinterglemm"), and 1.9 shortens a few.
LONG = {'St. Meer': 'Steinernen Meer', 'Großven.': 'Großvenediger', 'Tennengeb.': 'Tennengebirge'}


def squash(name):
    for short, full in LONG.items():
        name = name.replace(short, full)
    return re.sub(r'\s+', '', name)


# Table 1.11: name, nights per ha, winter share, beds/100 res., nights/res., summer share,
# beds/100 res., nights/res., then a month.
row_111 = re.compile(rf'^\s*(?:\d+\s+)?(\S.*?\S)' + rf'\s+({NUM})' * 7 + r'\s+\S')
intensity = {}
for line in section('1.11 ', '2.1 '):
    m = row_111.match(line)
    if m:
        intensity[squash(m.group(1))] = {'winter': to_int(m.group(5)), 'summer': to_int(m.group(8))}

# A few municipalities have no row in 1.11. They are listed in the output, not dropped silently.
towns, absent = [], []
for n in sorted(nights):
    if squash(n) not in intensity:
        absent.append(n)
        continue
    i = intensity[squash(n)]
    towns.append({'name': n, 'nights': nights[n], **i, 'perResident': i['winter'] + i['summer']})
if len(absent) > 5:
    raise SystemExit(f'{len(absent)} municipalities missing from 1.11, parsing is probably broken: {absent}')

json.dump({'season': 'Tourism year November 2024 to October 2025', 'towns': towns, 'notInTable': absent},
          open(out_path, 'w'), ensure_ascii=False, indent=1)
print(f'{len(towns)} municipalities; not in table 1.11: {absent}')
for t in sorted(towns, key=lambda t: -t['perResident'])[:8]:
    print(t)
print(next(t for t in towns if t['name'] == 'Flachau'))
