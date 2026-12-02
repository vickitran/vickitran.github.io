// Turns a raw Overpass download into the small file FlachauBuildings.svelte reads.
// Usage: node scripts/prep-flachau-buildings.mjs <overpass.json> <stays.json> static/data/flachau-buildings.json
// stays.json comes from scripts/match-flachau-stays.py (tourism board listings matched to buildings).
// Anything unexpected stops the script: a map with silently missing buildings looks fine and is wrong.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const BOUNDARY_ID = 541132; // Flachau, ref:at:gkz 50408

const [, , inPath, staysPath, outPath] = process.argv;
if (!inPath || !staysPath || !outPath)
	throw new Error('Usage: prep-flachau-buildings.mjs <in.json> <stays.json> <out.json>');

const raw = JSON.parse(readFileSync(inPath, 'utf8'));
const matches = JSON.parse(readFileSync(staysPath, 'utf8'));
const stays = new Map(Object.entries(matches.stays).map(([id, kind]) => [Number(id), kind]));
const point = ({ lon, lat }) => [+lon.toFixed(6), +lat.toFixed(6)];
const line = (el) => {
	if (el.geometry.some((p) => p === null))
		throw new Error(`${el.type} ${el.id} has missing points`);
	return el.geometry.map(point);
};

// 85% of these buildings are tagged only building=yes, so use cannot be mapped. Whether one
// carries a house number can: it separates homes and hotels from most sheds and garages.
const groupOf = (el) => ('addr:housenumber' in el.tags ? 'numbered' : 'unnumbered');

// The boundary arrives as separate ways: join them end to end into closed rings.
function stitch(relation) {
	const open = relation.members
		.filter((m) => m.type === 'way' && m.role === 'outer')
		.map((m) => m.geometry.map(point));
	const same = (a, b) => a[0] === b[0] && a[1] === b[1];
	const rings = [];
	while (open.length) {
		const ring = open.shift();
		while (!same(ring[0], ring[ring.length - 1])) {
			const end = ring[ring.length - 1];
			const i = open.findIndex((w) => same(w[0], end) || same(w[w.length - 1], end));
			if (i === -1) throw new Error('Boundary does not close');
			const [next] = open.splice(i, 1);
			ring.push(...(same(next[0], end) ? next : next.reverse()).slice(1));
		}
		rings.push(ring);
	}
	if (!rings.length) throw new Error('Boundary has no outer ways');
	return rings;
}

const buildings = [];
const lifts = [];
const rivers = [];
const roads = [];
let boundary = null;

for (const el of raw.elements) {
	if (el.type === 'relation') {
		if (el.id !== BOUNDARY_ID) throw new Error(`Unexpected relation ${el.id}`);
		boundary = stitch(el);
	} else if (el.tags.building) {
		const ring = line(el);
		if (ring.length < 4) throw new Error(`Building way ${el.id} is not an area`);
		buildings.push({ group: groupOf(el), stay: stays.has(el.id) ? stays.get(el.id) : null, ring });
		stays.delete(el.id);
	} else if (el.tags.aerialway) {
		if (!['station', 'pylon'].includes(el.tags.aerialway)) lifts.push(line(el));
	} else if (el.tags.waterway) {
		rivers.push(line(el));
	} else if (el.tags.highway) {
		roads.push({ motorway: el.tags.highway === 'motorway', line: line(el) });
	} else {
		throw new Error(`Unexpected ${el.type} ${el.id}`);
	}
}

if (!boundary) throw new Error('Boundary relation missing');
if (stays.size)
	throw new Error(`Matched buildings missing from the download: ${[...stays.keys()]}`);
for (const [name, list] of Object.entries({ buildings, lifts, rivers, roads })) {
	if (!list.length) throw new Error(`No ${name} in the download`);
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(
	outPath,
	JSON.stringify({
		asOf: raw.osm3s.timestamp_osm_base,
		listings: {
			matched: matches.matched.length,
			unmatched: matches.unmatched.filter((u) => u.why !== 'tourism board gives no type').length,
			untyped: matches.unmatched.filter((u) => u.why === 'tourism board gives no type').length
		},
		boundary,
		rivers,
		roads,
		lifts,
		buildings
	})
);

const counts = {};
for (const { group, stay } of buildings) {
	counts[group] = (counts[group] ?? 0) + 1;
	if (stay) counts[stay] = (counts[stay] ?? 0) + 1;
}
console.log({
	asOf: raw.osm3s.timestamp_osm_base,
	buildings: buildings.length,
	...counts,
	lifts: lifts.length
});
