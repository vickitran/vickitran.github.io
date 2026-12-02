<script>
	import { onMount } from 'svelte';
	import * as d3 from 'd3';
	import { colors, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable } from '$lib/chartUtils/utils.js';

	// --- Props ---
	// houses: every building, with or without a house number · density: how tightly they cluster
	// growth: the village map plus the official count, 1971–2024
	export let variant = 'houses';
	export let dataUrl = '/data/flachau-buildings.json'; // written by scripts/prep-flachau-buildings.mjs
	export let width = 960;
	export let height = 660;

	/** @typedef {[number, number]} Point */
	/** @typedef {{ group: string, stay: string | null, ring: Point[], at: Point }} Building */
	/** @typedef {{ buildings: Building[], boundary: Point[][], rivers: Point[][], roads: { motorway: boolean, line: Point[] }[], lifts: Point[][], x: number[], y: number[], asOf: string, listings: { matched: number, unmatched: number, untyped: number } }} FlachauMap */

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

	const GROUPS = [
		{ key: 'numbered', label: 'With a house number', color: colors.sky },
		{ key: 'unnumbered', label: 'Without one', color: colors.mist }
	];
	const STAYS = [
		{ key: 'hotel', label: 'Hotels, inns and guesthouses', color: colors.coral },
		{ key: 'apartment', label: 'Holiday flats, houses and rooms', color: colors.butter },
		{ key: 'none', label: 'Not listed', color: colors.mist }
	];

	const METRES_PER_DEGREE = 111195;
	const TOP = 60;
	const FOOT = 34;
	const L = spacing.marginDefault.left;
	const R = spacing.marginDefault.right;

	/** @type {HTMLDivElement} */
	let container;

	onMount(async () => {
		const raw = await d3.json(dataUrl);
		draw(prepare(raw));
	});

	// Longitude and latitude to metres, y pointing down. Flat is fine at 20 km.
	/** @param {any} raw @returns {FlachauMap} */
	function prepare(raw) {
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
			asOf: d3.utcFormat('%-d %B %Y')(new Date(raw.asOf)),
			listings: raw.listings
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
			growth: drawGrowth
		};
		if (!variants[variant]) throw new Error(`Unknown variant: ${variant}`);
		variants[variant](map);
	}

	/** @type {(points: Point[], k: number) => string} */
	const trace = (points, k) =>
		`M${points.map(([x, y]) => `${(x * k).toFixed(1)},${(y * k).toFixed(1)}`).join('L')}`;
	/** @type {(rings: Point[][], k: number) => string} */
	const outline = (rings, k) => rings.map((r) => `${trace(r, k)}Z`).join('');
	const commas = d3.format(',');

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
			title: `${commas(count('numbered'))} of Flachau’s ${commas(
				map.buildings.length
			)} mapped buildings have a house number`,
			subtitle: `The official count is ${commas(
				STOCK[STOCK.length - 1].flachau
			)} buildings. Those without a number are smaller, ${middle(
				'unnumbered'
			)} m² at the median against ${middle(
				'numbered'
			)} m², so many are probably garages, sheds and barns. Drag the frame to look around.`,
			source: `© OpenStreetMap contributors, ${map.asOf}; Statistik Austria`,
			ariaLabel: `Map of ${commas(
				map.buildings.length
			)} buildings in Flachau, with and without a house number`,
			rowLabel: 'OpenStreetMap buildings'
		});
	}

	// ── Variation 4: where guests sleep ───────────────────────────────────────
	/** @param {FlachauMap} map */
	function drawStays(map) {
		const listed = map.buildings.filter((b) => b.stay !== null).length;
		const { matched, unmatched, untyped } = map.listings;
		drawPicker(map, {
			groups: STAYS,
			keyOf: (b) => (b.stay === null ? 'none' : b.stay),
			title: `${commas(listed)} of Flachau’s buildings take paying guests, and most rent out flats`,
			subtitle: `Buildings with an entry in the tourism board’s directory, matched by address or map point: ${commas(
				matched
			)} of ${commas(matched + unmatched)} typed listings found a building, ${commas(
				untyped
			)} more give no type. Statistik Austria counted 441 places to stay in winter 2024/25, so a few are missing, and private Airbnb lets outside the directory are not shown.`,
			source: `© OpenStreetMap contributors, ${map.asOf}; flachau.com; Statistik Austria`,
			ariaLabel: `Map of Flachau buildings that take paying guests`,
			rowLabel: 'Tourism board listing'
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
		addFurniture(svg, { width, height, title, subtitle: spec.subtitle, source: spec.source });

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

		const mapTop = TOP + 34;
		const mapH = height - mapTop - FOOT;
		const whole = fit(map, 280, mapH);
		const closeX = L + whole.w + 32;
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
		const overview = svg.append('g').attr('transform', `translate(${L}, ${mapTop})`);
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
		scaleBar(overview, whole.k, 2, 0, mapH);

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
			.attr('aria-label', 'Overview map. Drag, or use the arrow keys, to move the close-up')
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

		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'label', label: spec.rowLabel },
				{ key: 'n', label: 'Buildings' }
			],
			rows: spec.groups.map((u) => ({ label: u.label, n: count(u.key) }))
		});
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
		const title = `Half of Flachau’s house numbers fit on ${halfKm2.toFixed(
			1
		)} of its 117 square kilometres`;

		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `${title}. Grid map and areas drawn to scale`
		});
		addFurniture(svg, {
			width,
			height,
			title,
			subtitle: `Every ${CELL} m square with at least one of the ${commas(
				total
			)} mapped buildings that carry a house number.`,
			source: `© OpenStreetMap contributors, ${map.asOf}; Land Salzburg`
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
		label(ground, `${top.n} buildings in one square`, (top.i + 1) * side + 6, top.j * side + side, {
			halo: true
		});
		scaleBar(g, whole.k, 2, 0, mapH);

		const keys = ['1–4', '5–14', '15–29', '30 or more'];
		const legend = svg.append('g').attr('transform', `translate(${L}, ${TOP + 10})`);
		let cursor = label(legend, 'Buildings per square', 0, 0, { fill: colors.slate })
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
			{ km2: AREA_KM2, text: 'All of Flachau', fill: colors.box, ink: colors.ink },
			{
				km2: SETTLEMENT_KM2,
				text: 'Land fit for settlement',
				fill: colors.skyLight,
				ink: colors.ink
			},
			{ km2: halfKm2, text: 'Half the numbers', fill: '#0d4f80', ink: colors.ink }
		];
		const boxX = L + whole.w + 72;
		const boxW = Math.min(width - R - boxX, mapH);
		const perKm = boxW / Math.sqrt(AREA_KM2);
		const squares = svg.append('g').attr('transform', `translate(${boxX}, ${mapTop + mapH})`);
		areas.forEach(({ km2, text, fill, ink }, i) => {
			const s = Math.sqrt(km2) * perKm;
			squares.append('rect').attr('y', -s).attr('width', s).attr('height', s).attr('fill', fill);
			const line = `${text}, ${km2.toFixed(1)} km²`;
			if (i === 0) label(squares, line, 12, -s + 24, { fill: ink });
			else if (i === 1) label(squares, line, s + 10, -s + 14, { fill: ink });
			else label(squares, line, 8, -s - 8, { fill: ink });
		});

		addA11yTable(svg.node(), {
			caption: `${title}: areas compared`,
			columns: [
				{ key: 'text', label: 'Area' },
				{ key: 'km2', label: 'Square kilometres' }
			],
			rows: areas.map((a) => ({ text: a.text, km2: a.km2.toFixed(1) }))
		});
	}

	// ── Variation 3: the village today, and how fast it got there ─────────────
	/** @param {FlachauMap} map */
	function drawGrowth(map) {
		const first = STOCK[0];
		/** @type {Record<string, number>} */
		const base = first;
		const last = STOCK[STOCK.length - 1];
		const title = 'Flachau has nearly four times the buildings it had in 1971';
		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `${title}. Map of the village and a line chart from 1971 to 2024`
		});
		addFurniture(svg, {
			width,
			height,
			title,
			subtitle: `From ${first.flachau} to ${commas(
				last.flachau
			)} by the official count, while the district and the state roughly doubled. The map shows today’s outlines, blue where there is a house number: I found no public record of when each one was built.`,
			source: `© OpenStreetMap contributors, ${map.asOf}; Statistik Austria (census, then register from 2011)`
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
			{ key: 'flachau', name: 'Flachau', color: colors.sky },
			{ key: 'district', name: 'St. Johann district', color: colors.slate },
			{ key: 'state', name: 'State of Salzburg', color: colors.mist }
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
			label(g, `${s.name} ${value(last).toFixed(1)}×`, right, y(value(last)) + (below ? 58 : -12), {
				anchor: 'end',
				halo: true,
				fill: s.key === 'flachau' ? colors.ink : colors.slate
			});
		});

		addA11yTable(svg.node(), {
			caption: `${title}: official building counts`,
			columns: [
				{ key: 'year', label: 'Year' },
				{ key: 'flachau', label: 'Flachau' },
				{ key: 'district', label: 'St. Johann im Pongau district' },
				{ key: 'state', label: 'State of Salzburg' }
			],
			rows: STOCK
		});
	}
</script>

<div bind:this={container} style="position: relative; width: 100%; margin: 2rem 0;" />
