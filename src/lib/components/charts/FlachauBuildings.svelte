<script>
	import { onMount } from 'svelte';
	import * as d3 from 'd3';
	import { colors, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable, createDataBox } from '$lib/chartUtils/utils.js';

	// --- Props ---
	// houses: every building, with or without a house number · density: how tightly they cluster
	// growth: the village map plus the official count, 1971–2024
	export let variant = 'houses';
	export let dataUrl = '/data/flachau-buildings.json'; // written by scripts/prep-flachau-buildings.mjs
	export let zoningUrl = '/data/flachau-zoning.json'; // written by scripts/prep-flachau-zoning.py
	export let width = 960;
	export let height = 660;
	export let lang = 'en'; // 'en' or 'de': every word, number and date on the map follows it

	/** @typedef {[number, number]} Point */
	/** @typedef {{ group: string, stay: string | null, ring: Point[], at: Point }} Building */
	/** @typedef {{ zones: { group: string, rings: Point[][] }[], under: string[], zoneName: string[] }} Zoning */
	/** @typedef {{ buildings: Building[], boundary: Point[][], rivers: Point[][], roads: { motorway: boolean, line: Point[] }[], lifts: Point[][], x: number[], y: number[], asOf: string, listings: { matched: number, unmatched: number, untyped: number }, zoning: Zoning | null }} FlachauMap */

	// --- Official figures (Statistik Austria, Land Salzburg) ---
	const AREA_KM2 = 117.3;
	const SETTLEMENT_KM2 = 18.5; // Dauersiedlungsraum
	const STOCK = [
		{ year: 1971, flachau: 311, district: 10572, state: 69516 },
		{ year: 1981, flachau: 478, district: 13620, state: 87259 },
		{ year: 1991, flachau: 658, district: 16438, state: 102691 },
		{ year: 2001, flachau: 815, district: 19150, state: 119818 },
		{ year: 2011, flachau: 965, district: 20373, state: 129233 },
		{ year: 2021, flachau: 1147, district: 22153, state: 139907 },
		{ year: 2024, flachau: 1192, district: 22777, state: 143019 }
	];

	// --- Words, in English and German ---
	/** @type {(n: number) => string} */
	let commas = d3.format(',');
	/** @type {(n: number) => string} */
	let dec1 = d3.format('.1f');
	/** @type {(d: Date) => string} */
	let dateText = d3.utcFormat('%-d %B %Y');
	const DE_NUMBERS = d3.formatLocale({
		decimal: ',',
		thousands: '.',
		grouping: [3],
		currency: ['', '\u00a0€']
	});
	const DE_DATES = d3.timeFormatLocale({
		dateTime: '%A, %e. %B %Y, %X',
		date: '%d.%m.%Y',
		time: '%H:%M:%S',
		periods: ['AM', 'PM'],
		days: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
		shortDays: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
		months: [
			'Januar',
			'Februar',
			'März',
			'April',
			'Mai',
			'Juni',
			'Juli',
			'August',
			'September',
			'Oktober',
			'November',
			'Dezember'
		],
		shortMonths: [
			'Jan',
			'Feb',
			'Mär',
			'Apr',
			'Mai',
			'Jun',
			'Jul',
			'Aug',
			'Sep',
			'Okt',
			'Nov',
			'Dez'
		]
	});

	const WORDS = {
		en: {
			furniture: { source: 'Source: ', chart: 'Chart: ' },
			clear: { text: 'clear ✕', ariaLabel: 'Clear selection', width: 54 },
			osm: 'OpenStreetMap contributors',
			groups: { numbered: 'With a house number', unnumbered: 'Without one' },
			stays: {
				hotel: 'Hotels, inns and guesthouses',
				apartment: 'Holiday flats, houses and rooms',
				none: 'Not listed'
			},
			zones: {
				living: 'Homes and villages',
				tourism: 'Second homes, large hotels',
				special: 'Special use',
				business: 'Business'
			},
			green: 'Green land: farms, forest, pistes',
			noZone: 'No zone under its middle',
			listing: 'Tourism board listing',
			buildings: 'Buildings',
			zoning: 'Zoning',
			overviewAria: 'Overview map. Drag, or use the arrow keys, to move the close-up',
			box: {
				stay: 'TOURISM BOARD LISTING',
				zone: 'ZONING',
				prompt: 'Tap a building to see its listing and zone'
			},
			/** @type {(numbered: string, all: string) => string} */
			housesTitle: (numbered, all) =>
				`${numbered} of Flachau’s ${all} mapped buildings have a house number`,
			/** @type {(official: string, without: string, withNumber: string) => string} */
			housesDeck: (official, without, withNumber) =>
				`The official count is ${official} buildings. Those without a number are smaller, ${without} m² at the median against ${withNumber} m², so many are probably garages, sheds and barns. Drag the frame to look around.`,
			/** @type {(all: string) => string} */
			housesAria: (all) => `Map of ${all} buildings in Flachau, with and without a house number`,
			housesRows: 'OpenStreetMap buildings',
			/** @type {(onLiving: string, living: string) => string} */
			zoningTitle: (onLiving, living) =>
				`${onLiving} of the ${living} buildings on Flachau’s residential land are hotels or holiday lets`,
			/** @type {(guests: string, onLiving: string) => string} */
			zoningDeck: (guests, onLiving) =>
				`Residential land is the blue zoned for homes and villages. Of the ${guests} buildings listed with the tourism board, ${onLiving} stand on it. OpenStreetMap counts garages and sheds as buildings too.`,
			zoningAria: 'Map of Flachau buildings that take paying guests, over the zoning plan',
			zoningTable: 'buildings by listing and zone',
			/** @type {(all: string, hotels: string, flats: string) => string} */
			staysTitle: (all, hotels, flats) =>
				`Of Flachau’s ${all} buildings, ${hotels} are hotels and ${flats} have holiday flats or rooms`,
			staysDeck:
				'Every coloured building has an entry in the tourism board’s directory. The building count is from OpenStreetMap and includes garages and sheds. Places let only on Airbnb or similar sites are not shown.',
			staysAria: 'Map of Flachau buildings that take paying guests',
			/** @type {(km2: string) => string} */
			densityTitle: (km2) =>
				`Half of Flachau’s house numbers fit on ${km2} of its 117 square kilometres`,
			densityAria: 'Grid map and areas drawn to scale',
			/** @type {(cell: number, total: string) => string} */
			densityDeck: (cell, total) =>
				`Every ${cell} m square with at least one of the ${total} mapped buildings that carry a house number.`,
			/** @type {(n: number) => string} */
			densityTop: (n) => `${n} buildings in one square`,
			densityKey: 'Buildings per square',
			densitySteps: ['1–4', '5–14', '15–29', '30 or more'],
			areas: {
				all: 'All of Flachau',
				settled: 'Land fit for settlement',
				half: 'Half the numbers'
			},
			areasTable: 'areas compared',
			area: 'Area',
			km2: 'Square kilometres',
			growthTitle: 'Flachau has nearly four times the buildings it had in 1971',
			growthAria: 'Map of the village and a line chart from 1971 to 2024',
			/** @type {(first: string, last: string) => string} */
			growthDeck: (first, last) =>
				`From ${first} to ${last} by the official count, while the district and the state roughly doubled. The map shows today’s outlines, blue where there is a house number: I found no public record of when each one was built.`,
			growthSource: 'Statistik Austria (census, then register from 2011)',
			series: { flachau: 'Flachau', district: 'St. Johann district', state: 'State of Salzburg' },
			growthTable: 'official building counts',
			year: 'Year',
			districtLong: 'St. Johann im Pongau district'
		},
		de: {
			furniture: { source: 'Quelle: ', chart: 'Grafik: ' },
			clear: { text: 'leeren ✕', ariaLabel: 'Auswahl aufheben', width: 66 },
			osm: 'OpenStreetMap-Mitwirkende',
			groups: { numbered: 'Mit Hausnummer', unnumbered: 'Ohne' },
			stays: {
				hotel: 'Hotels, Gasthöfe und Pensionen',
				apartment: 'Ferienwohnungen, -häuser und Zimmer',
				none: 'Nicht gelistet'
			},
			zones: {
				living: 'Wohn- und Dorfgebiete',
				tourism: 'Zweitwohnungen, Großhotels',
				special: 'Sonderflächen',
				business: 'Betriebsgebiete'
			},
			green: 'Grünland: Höfe, Wald, Pisten',
			noZone: 'Keine Widmung unter seiner Mitte',
			listing: 'Eintrag beim Tourismusverband',
			buildings: 'Gebäude',
			zoning: 'Widmung',
			overviewAria:
				'Übersichtskarte. Ziehen oder die Pfeiltasten verwenden, um den Ausschnitt zu verschieben',
			box: {
				stay: 'EINTRAG BEIM TOURISMUSVERBAND',
				zone: 'WIDMUNG',
				prompt: 'Tippe auf ein Gebäude für Eintrag und Widmung'
			},
			/** @type {(numbered: string, all: string) => string} */
			housesTitle: (numbered, all) =>
				`${numbered} von Flachaus ${all} kartierten Gebäuden haben eine Hausnummer`,
			/** @type {(official: string, without: string, withNumber: string) => string} */
			housesDeck: (official, without, withNumber) =>
				`Die amtliche Zahl ist ${official} Gebäude. Gebäude ohne Nummer sind kleiner, im Median ${without} m² gegenüber ${withNumber} m², viele sind also wohl Garagen, Schuppen und Scheunen. Zieh den Rahmen, um dich umzusehen.`,
			/** @type {(all: string) => string} */
			housesAria: (all) => `Karte von ${all} Gebäuden in Flachau, mit und ohne Hausnummer`,
			housesRows: 'OpenStreetMap-Gebäude',
			/** @type {(onLiving: string, living: string) => string} */
			zoningTitle: (onLiving, living) =>
				`${onLiving} der ${living} Gebäude auf Flachaus Wohnbauland sind Hotels oder Ferienunterkünfte`,
			/** @type {(guests: string, onLiving: string) => string} */
			zoningDeck: (guests, onLiving) =>
				`Wohnbauland ist das Blau der Wohn- und Dorfgebiete. Von den ${guests} beim Tourismusverband gelisteten Gebäuden stehen ${onLiving} darauf. OpenStreetMap zählt auch Garagen und Schuppen als Gebäude.`,
			zoningAria:
				'Karte der Gebäude in Flachau, die zahlende Gäste aufnehmen, über dem Flächenwidmungsplan',
			zoningTable: 'Gebäude nach Eintrag und Widmung',
			/** @type {(all: string, hotels: string, flats: string) => string} */
			staysTitle: (all, hotels, flats) =>
				`Von Flachaus ${all} Gebäuden sind ${hotels} Hotels, in ${flats} gibt es Ferienwohnungen oder Zimmer`,
			staysDeck:
				'Jedes farbige Gebäude hat einen Eintrag im Unterkunftsverzeichnis des Tourismusverbands. Die Gebäudezahl stammt aus OpenStreetMap und schließt Garagen und Schuppen ein. Unterkünfte, die nur auf Airbnb oder ähnlichen Seiten vermietet werden, fehlen.',
			staysAria: 'Karte der Gebäude in Flachau, die zahlende Gäste aufnehmen',
			/** @type {(km2: string) => string} */
			densityTitle: (km2) =>
				`Die Hälfte von Flachaus Hausnummern liegt auf ${km2} seiner 117 Quadratkilometer`,
			densityAria: 'Rasterkarte und maßstabsgetreue Flächen',
			/** @type {(cell: number, total: string) => string} */
			densityDeck: (cell, total) =>
				`Jedes ${cell}-m-Quadrat mit mindestens einem der ${total} kartierten Gebäude mit Hausnummer.`,
			/** @type {(n: number) => string} */
			densityTop: (n) => `${n} Gebäude in einem Quadrat`,
			densityKey: 'Gebäude je Quadrat',
			densitySteps: ['1–4', '5–14', '15–29', '30 oder mehr'],
			areas: { all: 'Ganz Flachau', settled: 'Dauersiedlungsraum', half: 'Die Hälfte der Nummern' },
			areasTable: 'Flächen im Vergleich',
			area: 'Fläche',
			km2: 'Quadratkilometer',
			growthTitle: 'Flachau hat fast viermal so viele Gebäude wie 1971',
			growthAria: 'Karte des Orts und Liniendiagramm von 1971 bis 2024',
			/** @type {(first: string, last: string) => string} */
			growthDeck: (first, last) =>
				`Von ${first} auf ${last} laut amtlicher Zählung, während sich Bezirk und Land ungefähr verdoppelten. Die Karte zeigt die heutigen Umrisse, blau mit Hausnummer: Ich habe keine öffentliche Aufzeichnung gefunden, wann jedes Gebäude gebaut wurde.`,
			growthSource: 'Statistik Austria (Volkszählung, ab 2011 Register)',
			series: { flachau: 'Flachau', district: 'Bezirk St. Johann', state: 'Land Salzburg' },
			growthTable: 'amtliche Gebäudezahlen',
			year: 'Jahr',
			districtLong: 'Bezirk St. Johann im Pongau'
		}
	};
	let w = WORDS.en;

	/** @type {{ key: string, label: string, color: string }[]} */
	let GROUPS = [];
	/** @type {{ key: string, label: string, color: string }[]} */
	let STAYS = [];
	// Zoning plan, grouped (see scripts/prep-flachau-zoning.py). Only building land is shaded.
	/** @type {{ key: string, label: string, color: string, opacity: number }[]} */
	let ZONES = [];

	/** @param {string} language */
	function setLanguage(language) {
		if (language !== 'en' && language !== 'de') throw new Error(`Unknown language: ${language}`);
		w = WORDS[language];
		const numbers = language === 'de' ? DE_NUMBERS.format : d3.format;
		commas = numbers(',');
		dec1 = numbers('.1f');
		dateText = language === 'de' ? DE_DATES.utcFormat('%-d. %B %Y') : d3.utcFormat('%-d %B %Y');
		GROUPS = [
			{ key: 'numbered', label: w.groups.numbered, color: colors.sky },
			{ key: 'unnumbered', label: w.groups.unnumbered, color: colors.mist }
		];
		STAYS = [
			{ key: 'hotel', label: w.stays.hotel, color: colors.coral },
			{ key: 'apartment', label: w.stays.apartment, color: colors.butter },
			{ key: 'none', label: w.stays.none, color: colors.mist }
		];
		ZONES = [
			{ key: 'living', label: w.zones.living, color: colors.skyLight, opacity: 1 },
			{ key: 'tourism', label: w.zones.tourism, color: colors.lilac, opacity: 0.4 },
			{ key: 'special', label: w.zones.special, color: colors.lagoon, opacity: 0.3 },
			{ key: 'business', label: w.zones.business, color: colors.mist, opacity: 1 }
		];
	}
	// Every other group is left unshaded: farm and forest land, other green land, roads.
	const UNSHADED = ['rural', 'green', 'traffic', 'layered'];

	const METRES_PER_DEGREE = 111195;
	const TOP = 60;
	const FOOT = 34;
	const L = spacing.marginDefault.left;
	const R = spacing.marginDefault.right;

	/** @type {HTMLDivElement} */
	let container;

	/** @type {{ raw: any, zoning: any } | null} */
	let loaded = null;
	onMount(async () => {
		const raw = await d3.json(dataUrl);
		// Only the zoning map needs the zoning plan.
		const zoning = variant === 'zoning' ? await d3.json(zoningUrl) : null;
		loaded = { raw, zoning };
	});
	// Draws once the data is in, and again whenever the language changes.
	$: if (loaded !== null) {
		setLanguage(lang);
		draw(prepare(loaded.raw, loaded.zoning));
	}

	// Longitude and latitude to metres, y pointing down. Flat is fine at 20 km.
	/** @param {any} raw @param {any | null} zoningRaw @returns {FlachauMap} */
	function prepare(raw, zoningRaw) {
		const [lon0, lat0] = raw.boundary[0][0];
		const kx = METRES_PER_DEGREE * Math.cos((lat0 * Math.PI) / 180);
		/** @type {(p: Point) => Point} */
		const toM = ([lon, lat]) => [(lon - lon0) * kx, (lat0 - lat) * METRES_PER_DEGREE];
		/** @type {(line: Point[]) => Point[]} */
		const lineM = (line) => line.map(toM);
		const known = new Set(GROUPS.map((u) => u.key));
		const buildings = raw.buildings.map((/** @type {any} */ b) => {
			if (!known.has(b.group)) throw new Error(`Unknown building group: ${b.group}`);
			const ring = lineM(b.ring);
			if (b.stay !== null && !STAYS.some((g) => g.key === b.stay))
				throw new Error(`Unknown stay kind: ${b.stay}`);
			return { group: b.group, stay: b.stay, ring, at: d3.polygonCentroid(ring) };
		});
		const boundary = raw.boundary.map(lineM);
		const edge = boundary.flat();
		return {
			buildings,
			boundary,
			rivers: raw.rivers.map(lineM),
			roads: raw.roads.map((/** @type {any} */ r) => ({
				motorway: r.motorway,
				line: lineM(r.line)
			})),
			lifts: raw.lifts.map(lineM),
			x: d3.extent(edge, (/** @type {Point} */ p) => p[0]),
			y: d3.extent(edge, (/** @type {Point} */ p) => p[1]),
			asOf: dateText(new Date(raw.asOf)),
			listings: raw.listings,
			zoning: zoningRaw === null ? null : prepareZoning(zoningRaw, buildings.length, lineM)
		};
	}

	// The zone group under each building, in the buildings file's order.
	/** @param {any} raw @param {number} count @param {(line: Point[]) => Point[]} lineM @returns {Zoning} */
	function prepareZoning(raw, count, lineM) {
		if (raw.under.length !== count)
			throw new Error(`Zoning covers ${raw.under.length} buildings, the map has ${count}`);
		/** @type {(code: string | null) => string} */
		const nameOf = (code) => {
			if (code === null) return w.noZone;
			const label = raw.labels[code];
			if (typeof label !== 'string') throw new Error(`Zoning code ${code} has no name`);
			return label.length > 40 ? `${label.slice(0, 38)}…` : label;
		};
		const known = new Set([...ZONES.map((z) => z.key), ...UNSHADED]);
		/** @type {(code: string | null) => string} */
		const groupOf = (code) => {
			if (code === null) return 'none';
			const group = raw.groups[code];
			if (!known.has(group)) throw new Error(`Zoning code ${code} has unknown group ${group}`);
			return group;
		};
		return {
			zones: raw.zones.map((/** @type {any} */ z) => {
				if (!ZONES.some((u) => u.key === z.group))
					throw new Error(`Undrawn zone ${z.group} in file`);
				return { group: z.group, rings: z.rings.map(lineM) };
			}),
			under: raw.under.map(groupOf),
			zoneName: raw.under.map(nameOf)
		};
	}

	/** @param {FlachauMap} map */
	function draw(map) {
		d3.select(container).selectAll('*').remove();
		/** @type {Record<string, (map: FlachauMap) => void>} */
		const variants = {
			houses: drawHouses,
			stays: drawStays,
			density: drawDensity,
			growth: drawGrowth,
			zoning: drawZoning
		};
		if (!variants[variant]) throw new Error(`Unknown variant: ${variant}`);
		variants[variant](map);
	}

	/** @type {(points: Point[], k: number) => string} */
	const trace = (points, k) =>
		`M${points.map(([x, y]) => `${(x * k).toFixed(1)},${(y * k).toFixed(1)}`).join('L')}`;
	/** @type {(rings: Point[][], k: number) => string} */
	const outline = (rings, k) => rings.map((r) => `${trace(r, k)}Z`).join('');

	/**
	 * @param {any} g
	 * @param {string} text
	 * @param {number} x
	 * @param {number} y
	 */
	function label(g, text, x, y, { fill = colors.ink, anchor = 'start', halo = false } = {}) {
		return g
			.append('text')
			.attr('x', x)
			.attr('y', y)
			.attr('text-anchor', anchor)
			.style('font-size', `${type.annotation}px`)
			.style('fill', fill)
			.style('paint-order', 'stroke')
			.style('stroke', halo ? colors.canvas : 'none')
			.style('stroke-width', '4px')
			.text(text);
	}

	// Boundary, river, roads and lifts, in pixels from the map's own origin.
	/** @param {any} g @param {FlachauMap} map @param {number} k */
	function drawGround(g, map, k) {
		/** @type {(list: Point[][], stroke: string, w: number) => any} */
		const lines = (list, stroke, w) =>
			g
				.append('path')
				.attr('d', list.map((l) => trace(l, k)).join(''))
				.attr('fill', 'none')
				.attr('stroke', stroke)
				.attr('stroke-width', w);
		g.append('path')
			.attr('d', outline(map.boundary, k))
			.attr('fill', colors.box)
			.attr('stroke', colors.mist);
		// Zoning sits on the ground, under rivers, roads and buildings (zoning map only).
		if (map.zoning !== null) {
			const { zones } = map.zoning;
			ZONES.forEach((u) =>
				g
					.append('path')
					.attr(
						'd',
						outline(
							zones.filter((z) => z.group === u.key).flatMap((z) => z.rings),
							k
						)
					)
					.attr('fill', u.color)
					.attr('fill-opacity', u.opacity)
					.attr('fill-rule', 'evenodd')
			);
		}
		lines(map.rivers, colors.skyLight, 1.5);
		lines(
			map.roads.filter((r) => !r.motorway).map((r) => r.line),
			colors.mist,
			1
		);
		lines(
			map.roads.filter((r) => r.motorway).map((r) => r.line),
			colors.mist,
			2.5
		);
		lines(map.lifts, colors.slate, 0.75).attr('stroke-dasharray', '5 3');
	}

	// The whole municipality, fitted into a box.
	/** @param {FlachauMap} map @param {number} w @param {number} h */
	function fit(map, w, h) {
		const k = Math.min(w / (map.x[1] - map.x[0]), h / (map.y[1] - map.y[0]));
		return { k, dx: -map.x[0] * k, dy: -map.y[0] * k, w: (map.x[1] - map.x[0]) * k };
	}

	/** @type {(map: FlachauMap) => Building[]} */
	const numbered = (map) => map.buildings.filter((b) => b.group === 'numbered');

	// The middle of the fullest window of this size: start at the building with the most
	// numbered neighbours, then move to the centre of that group.
	/** @param {FlachauMap} map @param {number} w @param {number} h @returns {Point} */
	function busiest(map, w, h) {
		const list = numbered(map);
		/** @type {(a: Building) => Building[]} */
		const near = (a) =>
			list.filter(
				(b) => Math.abs(a.at[0] - b.at[0]) < w / 2 && Math.abs(a.at[1] - b.at[1]) < h / 2
			);
		/** @type {Building[]} */
		const group = near(d3.greatest(list, (/** @type {Building} */ a) => near(a).length));
		/** @type {(i: 0 | 1) => number} */
		const mean = (i) => d3.sum(group, (/** @type {Building} */ b) => b.at[i]) / group.length;
		return [mean(0), mean(1)];
	}

	/** @param {any} g @param {number} k @param {number} km @param {number} x @param {number} y */
	function scaleBar(g, k, km, x, y) {
		const w = km * 1000 * k;
		g.append('path')
			.attr('d', `M${x},${y - 5}v5h${w}v-5`)
			.attr('fill', 'none')
			.attr('stroke', colors.slate);
		label(g, km < 1 ? `${km * 1000} m` : `${km} km`, x + w + spacing.labelPad, y, {
			fill: colors.slate,
			halo: true
		});
	}

	/** @param {any} svg @param {string} id @param {number} w @param {number} h */
	function clip(svg, id, w, h) {
		svg.append('clipPath').attr('id', id).append('rect').attr('width', w).attr('height', h);
	}

	/**
	 * @typedef {Object} PickerSpec
	 * @property {{ key: string, label: string, color: string }[]} groups
	 * @property {(b: Building) => string} keyOf
	 * @property {string} title
	 * @property {string} subtitle
	 * @property {string} source
	 * @property {string} ariaLabel
	 * @property {string} rowLabel
	 * @property {boolean} zoneKey  a second legend row for the zoning shades
	 * @property {boolean} inset  close-up fills the width, the overview sits in its corner
	 */

	// ── Variation 1: every building, with or without a house number ───────────
	/** @param {FlachauMap} map */
	function drawHouses(map) {
		const count = (/** @type {string} */ key) =>
			map.buildings.filter((b) => b.group === key).length;
		/** @type {(key: string) => string} */
		const middle = (key) =>
			d3.format('.0f')(
				d3.median(
					map.buildings.filter((b) => b.group === key),
					(/** @type {Building} */ b) => Math.abs(d3.polygonArea(b.ring))
				)
			);
		drawPicker(map, {
			groups: GROUPS,
			keyOf: (b) => b.group,
			title: w.housesTitle(commas(count('numbered')), commas(map.buildings.length)),
			subtitle: w.housesDeck(
				commas(STOCK[STOCK.length - 1].flachau),
				middle('unnumbered'),
				middle('numbered')
			),
			source: `© ${w.osm}, ${map.asOf}; Statistik Austria`,
			ariaLabel: w.housesAria(commas(map.buildings.length)),
			rowLabel: w.housesRows,
			zoneKey: false,
			inset: false
		});
	}

	// One shape per building in the close-up, so a tap can show its listing and zone.
	/** @param {any} svg @param {any} sheet @param {FlachauMap} map @param {PickerSpec} spec @param {number} k @param {number} mapTop */
	function tapBuildings(svg, sheet, map, spec, k, mapTop) {
		if (map.zoning === null) throw new Error('Tapping buildings needs the zoning file');
		const { zoneName } = map.zoning;
		/** @type {Map<string, { label: string, color: string }>} */
		const byKey = new Map(spec.groups.map((u) => [u.key, u]));
		/** @type {(key: string) => { label: string, color: string }} */
		const groupOf = (key) => {
			const u = byKey.get(key);
			if (!u) throw new Error(`No legend entry for ${key}`);
			return u;
		};
		// Butter text is too faint on the box, so listed flats read in ink.
		/** @type {Record<string, string>} */
		const ACCENT = { hotel: colors.coral, apartment: colors.ink, none: colors.slate };
		const box = createDataBox(svg, {
			width,
			fields: [
				{ key: 'stay', label: w.box.stay },
				{ key: 'zone', label: w.box.zone }
			],
			y: mapTop - 58,
			prompt: w.box.prompt,
			clear: w.clear
		});
		const marks = sheet
			.append('g')
			.selectAll('path')
			.data(
				map.buildings
					.map((b, i) => ({ b, i, key: spec.keyOf(b) }))
					.sort(
						(/** @type {any} */ a, /** @type {any} */ c) =>
							(a.key === 'none' ? 0 : 1) - (c.key === 'none' ? 0 : 1)
					)
			)
			.join('path')
			.attr('class', 'fl-use')
			.attr('d', (/** @type {any} */ d) => outline([d.b.ring], k))
			.attr('fill', (/** @type {any} */ d) => groupOf(d.key).color)
			.attr('stroke', colors.ink)
			.attr('stroke-width', 0)
			.style('cursor', 'pointer');
		/** @type {Element | null} */
		let active = null;
		const clearSelection = () => {
			active = null;
			marks.attr('opacity', 1).attr('stroke-width', 0);
			box.clear();
		};
		marks.on(
			'click.databox touchstart.databox',
			(/** @type {any} */ event, /** @type {any} */ d) => {
				event.preventDefault();
				event.stopPropagation();
				const node = event.currentTarget;
				const same = active === node;
				clearSelection();
				if (same) return;
				active = node;
				marks.attr('opacity', 0.25);
				d3.select(node).attr('opacity', 1).attr('stroke-width', 1.5);
				box.show({ stay: groupOf(d.key).label, zone: zoneName[d.i] }, ACCENT[d.key]);
			}
		);
		svg.on('click.databox touchstart.databox', clearSelection);
		box.btnG.on('click.databox touchstart.databox keydown.databox', (/** @type {any} */ event) => {
			if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
			event.stopPropagation();
			clearSelection();
		});
	}

	// ── Variation 5: where guests sleep, on the zoning plan ───────────────────
	/** @param {FlachauMap} map */
	function drawZoning(map) {
		if (map.zoning === null) throw new Error('The zoning map needs the zoning file');
		const { under } = map.zoning;
		/** @type {(stay: string, groups: string[]) => number} */
		const tally = (stay, groups) =>
			map.buildings.filter(
				(b, i) => (b.stay === null ? 'none' : b.stay) === stay && groups.includes(under[i])
			).length;
		const all = [...ZONES.map((z) => z.key), ...UNSHADED, 'none'];
		const guests = tally('hotel', all) + tally('apartment', all);
		const onLiving = tally('hotel', ['living']) + tally('apartment', ['living']);
		const living = onLiving + tally('none', ['living']);
		const title = w.zoningTitle(commas(onLiving), commas(living));
		drawPicker(map, {
			groups: STAYS.map((s) => (s.key === 'none' ? { ...s, color: colors.slate } : s)),
			keyOf: (b) => (b.stay === null ? 'none' : b.stay),
			title,
			subtitle: w.zoningDeck(commas(guests), commas(onLiving)),
			source: `© ${w.osm}, ${map.asOf}; Land Salzburg, SAGIS (Flächenwidmung); flachau.com`,
			ariaLabel: w.zoningAria,
			rowLabel: w.listing,
			zoneKey: true,
			inset: true
		});
	}

	// ── Variation 4: where guests sleep ───────────────────────────────────────
	/** @param {FlachauMap} map */
	function drawStays(map) {
		const hotelBuildings = map.buildings.filter((b) => b.stay === 'hotel').length;
		const flatBuildings = map.buildings.filter((b) => b.stay === 'apartment').length;
		drawPicker(map, {
			groups: STAYS,
			keyOf: (b) => (b.stay === null ? 'none' : b.stay),
			title: w.staysTitle(
				commas(map.buildings.length),
				commas(hotelBuildings),
				commas(flatBuildings)
			),
			subtitle: w.staysDeck,
			source: `© ${w.osm}, ${map.asOf}; flachau.com; Statistik Austria`,
			ariaLabel: w.staysAria,
			rowLabel: w.listing,
			zoneKey: false,
			inset: false
		});
	}

	/** @param {FlachauMap} map @param {PickerSpec} spec */
	function drawPicker(map, spec) {
		const counts = d3.rollup(
			map.buildings,
			(/** @type {Building[]} */ v) => v.length,
			(/** @type {Building} */ d) => spec.keyOf(d)
		);
		/** @type {(key: string) => number} */
		const count = (key) => (counts.has(key) ? counts.get(key) : 0);
		const { title } = spec;
		const svg = createSvg(container, { width, height, ariaLabel: spec.ariaLabel });
		addFurniture(svg, {
			width,
			height,
			title,
			subtitle: spec.subtitle,
			source: spec.source,
			labels: w.furniture
		});

		// Legend: each entry isolates its group
		const legend = svg.append('g').attr('transform', `translate(${L}, ${TOP + 10})`);
		let cursor = 0;
		/** @type {string | null} */
		let only = null;
		/** @type {{ key: string, e: any }[]} */
		const entries = spec.groups.map((u) => {
			const e = legend
				.append('g')
				.attr('transform', `translate(${cursor}, 0)`)
				.attr('role', 'button')
				.attr('tabindex', 0)
				.attr('aria-pressed', 'false')
				.style('cursor', 'pointer');
			e.append('rect').attr('y', -11).attr('width', 12).attr('height', 12).attr('fill', u.color);
			const text = label(e, `${u.label} ${commas(count(u.key))}`, 18, 0);
			cursor += 18 + text.node().getComputedTextLength() + 26;
			const toggle = () => {
				only = only === u.key ? null : u.key;
				entries.forEach(({ key, e: other }) =>
					other
						.attr('aria-pressed', String(only === key))
						.style('opacity', only && only !== key ? 0.4 : 1)
				);
				svg
					.selectAll('.fl-use')
					.style('opacity', (/** @type {any} */ d) => (only && only !== d.key ? 0.08 : 1));
			};
			e.on('click', toggle).on('keydown', (/** @type {KeyboardEvent} */ event) => {
				if (event.key !== 'Enter' && event.key !== ' ') return;
				event.preventDefault();
				toggle();
			});
			return { key: u.key, e };
		});

		// Zoning key: shades only, nothing to click
		if (spec.zoneKey) {
			const key = svg.append('g').attr('transform', `translate(${L}, ${TOP + 36})`);
			let x = 0;
			ZONES.forEach((u) => {
				key
					.append('rect')
					.attr('x', x)
					.attr('y', -11)
					.attr('width', 12)
					.attr('height', 12)
					.attr('fill', u.color)
					.attr('fill-opacity', u.opacity);
				const text = label(key, u.label, x + 18, 0, { fill: colors.slate });
				x += 18 + text.node().getComputedTextLength() + 22;
			});
			key
				.append('rect')
				.attr('x', x)
				.attr('y', -11)
				.attr('width', 12)
				.attr('height', 12)
				.attr('fill', colors.box)
				.attr('stroke', colors.mist);
			label(key, w.green, x + 18, 0, { fill: colors.slate });
		}

		// The zoning map leaves room for the tap box under its two legend rows.
		const mapTop = TOP + (spec.inset ? 112 : spec.zoneKey ? 60 : 34);
		const mapH = height - mapTop - FOOT;
		const whole = spec.inset ? fit(map, 170, mapH * 0.5) : fit(map, 280, mapH);
		const wholeH = (map.y[1] - map.y[0]) * whole.k;
		const closeX = spec.inset ? L : L + whole.w + 32;
		const closeW = width - R - closeX;
		const k = 0.24; // pixels per metre in the close-up
		const spanX = closeW / k;
		const spanY = mapH / k;
		const groups = spec.groups
			.map((u) => ({
				...u,
				list: map.buildings.filter((b) => spec.keyOf(b) === u.key)
			}))
			.reverse(); // the last group draws underneath

		// Whole municipality, one mark per building
		const INSET_PAD = 12;
		const overview = svg
			.append('g')
			.attr(
				'transform',
				spec.inset
					? `translate(${width - R - whole.w - INSET_PAD * 2}, ${mapTop + INSET_PAD})`
					: `translate(${L}, ${mapTop})`
			);
		if (spec.inset)
			overview
				.append('rect')
				.attr('x', -INSET_PAD)
				.attr('y', -INSET_PAD)
				.attr('width', whole.w + INSET_PAD * 2)
				.attr('height', wholeH + INSET_PAD * 2 + 22)
				.attr('fill', colors.canvas)
				.attr('stroke', colors.mist);
		const ground = overview.append('g').attr('transform', `translate(${whole.dx}, ${whole.dy})`);
		drawGround(ground, map, whole.k);
		ground
			.selectAll('.fl-use')
			.data(groups)
			.join('path')
			.attr('class', 'fl-use')
			.attr('fill', (/** @type {any} */ d) => d.color)
			.attr('d', (/** @type {{ list: Building[] }} */ d) =>
				d.list
					.map(
						({ at }) =>
							`M${(at[0] * whole.k - 1).toFixed(1)},${(at[1] * whole.k - 1).toFixed(1)}h2v2h-2z`
					)
					.join('')
			);
		scaleBar(overview, whole.k, 2, 0, spec.inset ? wholeH + 18 : mapH);

		// Close-up with real outlines
		const clipId = `fl-clip-${Math.random().toString(36).slice(2)}`;
		clip(svg, clipId, closeW, mapH);
		const close = svg
			.append('g')
			.attr('transform', `translate(${closeX}, ${mapTop})`)
			.append('g')
			.attr('clip-path', `url(#${clipId})`);
		close.append('rect').attr('width', closeW).attr('height', mapH).attr('fill', colors.canvas);
		const sheet = close.append('g');
		drawGround(sheet, map, k);
		if (spec.inset) tapBuildings(svg, sheet, map, spec, k, mapTop);
		else
			sheet
				.selectAll('.fl-use')
				.data(groups)
				.join('path')
				.attr('class', 'fl-use')
				.attr('fill', (/** @type {any} */ d) => d.color)
				.attr('d', (/** @type {{ list: Building[] }} */ d) =>
					outline(
						d.list.map((b) => b.ring),
						k
					)
				);
		scaleBar(close, k, 0.5, 12, mapH - 14);
		// The inset overview goes on top of the close-up.
		if (spec.inset) overview.raise();
		close
			.append('rect')
			.attr('width', closeW)
			.attr('height', mapH)
			.attr('fill', 'none')
			.attr('stroke', colors.mist);

		// The frame that steers the close-up
		const frame = ground
			.append('rect')
			.attr('width', spanX * whole.k)
			.attr('height', spanY * whole.k)
			.attr('fill', 'transparent')
			.attr('stroke', colors.ink)
			.attr('stroke-width', 1.5);
		let at = busiest(map, spanX, spanY);
		/** @type {(v: number, range: number[]) => number} */
		const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
		/** @param {Point} to */
		function look([x, y]) {
			at = [clamp(x, map.x), clamp(y, map.y)];
			frame.attr('x', (at[0] - spanX / 2) * whole.k).attr('y', (at[1] - spanY / 2) * whole.k);
			sheet.attr('transform', `translate(${closeW / 2 - at[0] * k}, ${mapH / 2 - at[1] * k})`);
		}
		look(at);
		/** @type {(event: PointerEvent) => Point} */
		const toMetres = (event) => {
			const [x, y] = d3.pointer(event, ground.node());
			return [x / whole.k, y / whole.k];
		};
		const step = 300;
		/** @type {Record<string, Point>} */
		const arrows = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, -step],
			ArrowDown: [0, step]
		};
		ground
			.attr('tabindex', 0)
			.attr('role', 'application')
			.attr('aria-label', w.overviewAria)
			.style('cursor', 'grab')
			.style('outline', 'none') // the frame itself shows focus
			.on('focus', () => frame.attr('stroke', colors.coral).attr('stroke-width', 3))
			.on('blur', () => frame.attr('stroke', colors.ink).attr('stroke-width', 1.5))
			.style('touch-action', 'none')
			.on(
				'pointerdown',
				/** @this {Element} @param {PointerEvent} event */ function (event) {
					this.setPointerCapture(event.pointerId);
					look(toMetres(event));
				}
			)
			.on(
				'pointermove',
				/** @this {Element} @param {PointerEvent} event */ function (event) {
					if (this.hasPointerCapture(event.pointerId)) look(toMetres(event));
				}
			)
			.on('keydown', (/** @type {KeyboardEvent} */ event) => {
				if (!arrows[event.key]) return;
				event.preventDefault();
				look([at[0] + arrows[event.key][0], at[1] + arrows[event.key][1]]);
			});

		// The zoning map's buildings answer taps but not the keyboard (there are nearly 2,000),
		// so its table lists every building that takes guests instead of the group counts.
		const zoning = spec.inset ? map.zoning : null;
		if (spec.inset && zoning === null) throw new Error('The zoning map needs the zoning file');
		addA11yTable(
			svg.node(),
			zoning === null
				? {
						caption: title,
						columns: [
							{ key: 'label', label: spec.rowLabel },
							{ key: 'n', label: w.buildings }
						],
						rows: spec.groups.map((u) => ({ label: u.label, n: count(u.key) }))
				  }
				: {
						caption: `${title}: ${w.zoningTable}`,
						columns: [
							{ key: 'stay', label: spec.rowLabel },
							{ key: 'zone', label: w.zoning },
							{ key: 'n', label: w.buildings }
						],
						rows: d3
							.rollups(
								map.buildings.map((b, i) => ({
									stay: spec.groups.filter((u) => u.key === spec.keyOf(b))[0].label,
									zone: zoning.zoneName[i]
								})),
								(/** @type {any[]} */ v) => v.length,
								(/** @type {any} */ r) => r.stay,
								(/** @type {any} */ r) => r.zone
							)
							.flatMap((/** @type {[string, [string, number][]]} */ [stay, zones]) =>
								zones.sort((a, c) => c[1] - a[1]).map(([zone, n]) => ({ stay, zone, n: commas(n) }))
							)
				  }
		);
	}

	// ── Variation 2: how tightly they cluster ─────────────────────────────────
	/** @param {FlachauMap} map */
	function drawDensity(map) {
		const CELL = 250; // metres
		const homes = numbered(map);
		/** @type {{ i: number, j: number, n: number }[]} */
		const cells = d3
			.rollups(
				homes,
				(/** @type {Building[]} */ v) => v.length,
				(/** @type {Building} */ b) => Math.floor(b.at[0] / CELL),
				(/** @type {Building} */ b) => Math.floor(b.at[1] / CELL)
			)
			.flatMap((/** @type {[number, [number, number][]]} */ [i, column]) =>
				column.map(([j, n]) => ({ i, j, n }))
			)
			.sort((/** @type {any} */ a, /** @type {any} */ b) => b.n - a.n);
		const total = homes.length;
		let seen = 0;
		const halfCells = cells.findIndex((c) => (seen += c.n) >= total / 2) + 1;
		const halfKm2 = (halfCells * CELL * CELL) / 1e6;
		const title = w.densityTitle(dec1(halfKm2));

		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `${title}. ${w.densityAria}`
		});
		addFurniture(svg, {
			width,
			height,
			title,
			subtitle: w.densityDeck(CELL, commas(total)),
			source: `© ${w.osm}, ${map.asOf}; Land Salzburg`,
			labels: w.furniture
		});

		const mapTop = TOP + 34;
		const mapH = height - mapTop - FOOT;
		const whole = fit(map, 380, mapH);
		const steps = [5, 15, 30];
		const shade = d3
			.scaleThreshold()
			.domain(steps)
			.range([colors.skyLight, colors.skyMid, colors.sky, '#0d4f80']);

		const g = svg.append('g').attr('transform', `translate(${L}, ${mapTop})`);
		const ground = g.append('g').attr('transform', `translate(${whole.dx}, ${whole.dy})`);
		drawGround(ground, map, whole.k);
		const side = CELL * whole.k;
		ground
			.selectAll('.fl-cell')
			.data(cells)
			.join('rect')
			.attr('class', 'fl-cell')
			.attr('x', (/** @type {any} */ d) => d.i * side)
			.attr('y', (/** @type {any} */ d) => d.j * side)
			.attr('width', side - 0.5)
			.attr('height', side - 0.5)
			.attr('fill', (/** @type {any} */ d) => shade(d.n));
		const top = cells[0];
		label(ground, w.densityTop(top.n), (top.i + 1) * side + 6, top.j * side + side, {
			halo: true
		});
		scaleBar(g, whole.k, 2, 0, mapH);

		const keys = w.densitySteps;
		const legend = svg.append('g').attr('transform', `translate(${L}, ${TOP + 10})`);
		let cursor = label(legend, w.densityKey, 0, 0, { fill: colors.slate })
			.node()
			.getComputedTextLength();
		keys.forEach((text, i) => {
			cursor += 18;
			legend
				.append('rect')
				.attr('x', cursor)
				.attr('y', -11)
				.attr('width', 12)
				.attr('height', 12)
				.attr('fill', shade.range()[i]);
			cursor +=
				18 +
				label(legend, text, cursor + 18, 0)
					.node()
					.getComputedTextLength();
		});

		// The same areas as squares on one scale
		const areas = [
			{ km2: AREA_KM2, text: w.areas.all, fill: colors.box, ink: colors.ink },
			{
				km2: SETTLEMENT_KM2,
				text: w.areas.settled,
				fill: colors.skyLight,
				ink: colors.ink
			},
			{ km2: halfKm2, text: w.areas.half, fill: '#0d4f80', ink: colors.ink }
		];
		const boxX = L + whole.w + 72;
		const boxW = Math.min(width - R - boxX, mapH);
		const perKm = boxW / Math.sqrt(AREA_KM2);
		const squares = svg.append('g').attr('transform', `translate(${boxX}, ${mapTop + mapH})`);
		areas.forEach(({ km2, text, fill, ink }, i) => {
			const s = Math.sqrt(km2) * perKm;
			squares.append('rect').attr('y', -s).attr('width', s).attr('height', s).attr('fill', fill);
			const line = `${text}, ${dec1(km2)} km²`;
			if (i === 0) label(squares, line, 12, -s + 24, { fill: ink });
			else if (i === 1) label(squares, line, s + 10, -s + 14, { fill: ink });
			else label(squares, line, 8, -s - 8, { fill: ink });
		});

		addA11yTable(svg.node(), {
			caption: `${title}: ${w.areasTable}`,
			columns: [
				{ key: 'text', label: w.area },
				{ key: 'km2', label: w.km2 }
			],
			rows: areas.map((a) => ({ text: a.text, km2: dec1(a.km2) }))
		});
	}

	// ── Variation 3: the village today, and how fast it got there ─────────────
	/** @param {FlachauMap} map */
	function drawGrowth(map) {
		const first = STOCK[0];
		/** @type {Record<string, number>} */
		const base = first;
		const last = STOCK[STOCK.length - 1];
		const title = w.growthTitle;
		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `${title}. ${w.growthAria}`
		});
		addFurniture(svg, {
			width,
			height,
			title,
			subtitle: w.growthDeck(commas(first.flachau), commas(last.flachau)),
			source: `© ${w.osm}, ${map.asOf}; ${w.growthSource}`,
			labels: w.furniture
		});

		const mapTop = TOP + 10;
		const mapH = height - mapTop - FOOT;
		const mapW = 440;
		const k = 0.24;
		const at = busiest(map, mapW / k, mapH / k);
		const clipId = `fl-clip-${Math.random().toString(36).slice(2)}`;
		clip(svg, clipId, mapW, mapH);
		const close = svg
			.append('g')
			.attr('transform', `translate(${L}, ${mapTop})`)
			.append('g')
			.attr('clip-path', `url(#${clipId})`);
		const sheet = close
			.append('g')
			.attr('transform', `translate(${mapW / 2 - at[0] * k}, ${mapH / 2 - at[1] * k})`);
		drawGround(sheet, map, k);
		[...GROUPS].reverse().forEach((u) =>
			sheet
				.append('path')
				.attr('fill', u.color)
				.attr(
					'd',
					outline(
						map.buildings.filter((b) => b.group === u.key).map((b) => b.ring),
						k
					)
				)
		);
		scaleBar(close, k, 0.5, 12, mapH - 14);

		// 1971 = 1
		const series = [
			{ key: 'flachau', name: w.series.flachau, color: colors.sky },
			{ key: 'district', name: w.series.district, color: colors.slate },
			{ key: 'state', name: w.series.state, color: colors.mist }
		];
		const left = L + mapW + 64;
		const right = width - R - 24;
		const x = d3.scaleLinear([1971, 2024], [left, right]);
		const y = d3.scaleLinear([1, 4], [mapTop + mapH - 40, mapTop + 40]);
		const g = svg.append('g');
		[1, 2, 3, 4].forEach((t) => {
			g.append('line')
				.attr('x1', left)
				.attr('x2', right)
				.attr('y1', y(t))
				.attr('y2', y(t))
				.attr('stroke', colors.gridLine)
				.attr('stroke-width', spacing.gridWidth);
			label(g, `${t}×`, left - spacing.labelPad, y(t) + 5, {
				fill: colors.slate,
				anchor: 'end'
			});
		});
		[1971, 1991, 2011, 2024].forEach((t) =>
			label(g, String(t), x(t), y(1) + 24, { fill: colors.slate, anchor: 'middle' })
		);
		series.reverse().forEach((s) => {
			/** @type {(d: any) => number} */
			const value = (d) => d[s.key] / base[s.key];
			g.append('path')
				.attr(
					'd',
					d3
						.line()
						.x((/** @type {any} */ d) => x(d.year))
						.y((/** @type {any} */ d) => y(value(d)))(STOCK)
				)
				.attr('fill', 'none')
				.attr('stroke', s.color)
				.attr('stroke-width', spacing.strokeWidth);
			const below = s.key === 'state';
			label(g, `${s.name} ${dec1(value(last))}×`, right, y(value(last)) + (below ? 58 : -12), {
				anchor: 'end',
				halo: true,
				fill: s.key === 'flachau' ? colors.ink : colors.slate
			});
		});

		addA11yTable(svg.node(), {
			caption: `${title}: ${w.growthTable}`,
			columns: [
				{ key: 'year', label: w.year },
				{ key: 'flachau', label: w.series.flachau },
				{ key: 'district', label: w.districtLong },
				{ key: 'state', label: w.series.state }
			],
			rows: STOCK
		});
	}
</script>

<div bind:this={container} style="position: relative; width: 100%; margin: 2rem 0;" />
