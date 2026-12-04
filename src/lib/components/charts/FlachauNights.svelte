<script>
	import { onMount } from 'svelte';
	import * as d3 from 'd3';
	import { colors, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable, createDataBox } from '$lib/chartUtils/utils.js';

	// --- Props ---
	// perResident: nights per resident, Flachau against Salzburg and Austria
	// bedsNights: Flachau's beds and nights, hotels against flats
	// types: share of nights by kind of stay, Flachau against Salzburg and Austria
	// dots: residents against winter beds, one dot for ten
	// swarm: nights per resident in every Salzburg municipality
	export let variant = 'perResident';
	export let dataUrl = '/data/flachau-nights.json'; // written by scripts/prep-flachau-nights.py
	export let width = 960;

	// --- Official figures ---
	// Land Salzburg, Statistik Tourismus 2024/25 (tourism year November 2024 to October 2025).
	// Table 1.9: Flachau 1,291,814 nights, 47% in hotels and similar, 17% in private rentals.
	// Table 1.11: 272 winter + 144 summer nights per resident; Salzburg 27 + 26.
	// Bed table under 4.4: winter 2024/25 beds by kind.
	// Statistik Austria, nights by kind of stay, tourism year 2024/25, Austria sheet.
	// Population of Austria on 1 January 2025: Statistik Austria, as quoted by WKO Salzburg.
	const FLACHAU_NIGHTS = 1291814;
	const FLACHAU_PER_RESIDENT = 272 + 144;
	const SALZBURG_NIGHTS = 30488668;
	const SALZBURG_PER_RESIDENT = 27 + 26;
	const AUSTRIA_NIGHTS = 155801308;
	const AUSTRIA_PEOPLE = 9198214;
	// Flachau's population is not printed in the report; nights ÷ nights per resident gives 3,105–3,106.
	const FLACHAU_PEOPLE = Math.round(844953 / 272.0);

	const BEDS = [
		{ key: 'hotel', label: 'Hotels and similar', value: 4535, color: colors.coral },
		{ key: 'flat', label: 'Holiday flats', value: 5156, color: colors.butter },
		{ key: 'room', label: 'Private rooms', value: 275, color: colors.butter },
		{ key: 'other', label: 'Other', value: 370, color: colors.mist }
	];
	const BEDS_TOTAL = 10336;
	if (d3.sum(BEDS, (/** @type {{ value: number }} */ b) => b.value) !== BEDS_TOTAL)
		throw new Error('Bed counts do not add up');

	// Nights by kind of stay, in the report's three groups. Salzburg and Austria from the counts.
	const KINDS = [
		{ key: 'hotel', label: 'Hotels and similar', color: colors.coral, text: colors.canvas },
		{ key: 'private', label: 'Private rooms and flats', color: colors.butter, text: colors.ink },
		{ key: 'rest', label: 'Commercial flats and other', color: colors.lilac, text: colors.canvas }
	];
	const SHARES = [
		{ name: 'Flachau', hotel: 47, private: 17, rest: 36 },
		share('Salzburg', SALZBURG_NIGHTS, 10306615 + 5386654 + 1341150, 4943662),
		share('Austria', AUSTRIA_NIGHTS, 92982445, 22656524)
	];

	/** @param {string} name @param {number} total @param {number} hotel @param {number} priv */
	function share(name, total, hotel, priv) {
		const h = Math.round((hotel / total) * 100);
		const p = Math.round((priv / total) * 100);
		return { name, hotel: h, private: p, rest: 100 - h - p };
	}

	const L = spacing.marginDefault.left;
	const RIGHT = width - spacing.marginDefault.right;
	const commas = d3.format(',');

	/** @type {HTMLDivElement} */
	let container;

	onMount(async () => {
		/** @type {Record<string, () => void | Promise<void>>} */
		const variants = { perResident, bedsNights, types, dots, swarm };
		if (!variants[variant]) throw new Error(`Unknown variant: ${variant}`);
		d3.select(container).selectAll('*').remove();
		await variants[variant]();
	});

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

	/** @param {{ height: number, title: string, subtitle: string, source: string, ariaLabel: string }} spec */
	function frame(spec) {
		const svg = createSvg(container, { width, height: spec.height, ariaLabel: spec.ariaLabel });
		addFurniture(svg, { width, ...spec });
		return svg;
	}

	// ── 1: nights per resident ──────────────────────────────────────────────
	function perResident() {
		const austria = AUSTRIA_NIGHTS / AUSTRIA_PEOPLE;
		const rows = [
			{ name: 'Flachau', value: FLACHAU_PER_RESIDENT, color: colors.coral },
			{ name: 'Salzburg state', value: SALZBURG_PER_RESIDENT, color: colors.skyMid },
			{ name: 'Austria', value: austria, color: colors.skyMid }
		];
		const times = Math.round(FLACHAU_PER_RESIDENT / austria);
		const height = 290;
		const title = `Flachau hosts ${FLACHAU_PER_RESIDENT} guest nights for every resident, about ${times} times the Austrian rate`;
		const svg = frame({
			height,
			title,
			subtitle: `Overnight stays from November 2024 to October 2025 per person living there. Flachau had ${commas(
				FLACHAU_NIGHTS
			)} nights in all.`,
			source:
				'Land Salzburg, Statistik Tourismus 2024/25; Statistik Austria, nights by kind of stay 2024/25 and population on 1 January 2025',
			ariaLabel: `${title}. Bar chart of nights per resident`
		});
		const x0 = L + 130;
		const x = d3
			.scaleLinear()
			.domain([0, FLACHAU_PER_RESIDENT])
			.range([x0, RIGHT - 40]);
		const g = svg.append('g');
		rows.forEach((r, i) => {
			const y = 80 + i * 56;
			label(g, r.name, L, y + 23);
			g.append('rect')
				.attr('x', x0)
				.attr('y', y)
				.attr('width', x(r.value) - x0)
				.attr('height', 34)
				.attr('rx', spacing.cornerRadius)
				.attr('fill', r.color);
			label(g, `${Math.round(r.value)}`, x(r.value) + spacing.labelPad, y + 23);
		});
		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'name', label: 'Place' },
				{ key: 'value', label: 'Nights per resident, Nov 2024 to Oct 2025' }
			],
			rows: rows.map((r) => ({ name: r.name, value: Math.round(r.value) }))
		});
	}

	// ── 2: beds against nights ──────────────────────────────────────────────
	function bedsNights() {
		const height = 330;
		const hotelBeds = Math.round((BEDS[0].value / BEDS_TOTAL) * 100);
		const title = `Holiday flats have half of Flachau’s beds, and hotels take just under half of its nights`;
		const svg = frame({
			height,
			title,
			subtitle: `Guest beds in winter 2024/25 (${commas(
				BEDS_TOTAL
			)}) and overnight stays from November 2024 to October 2025, by kind of stay. The report groups beds and nights differently, so only hotels line up exactly.`,
			source: 'Land Salzburg, Statistik Tourismus 2024/25',
			ariaLabel: `${title}. Two stacked bars`
		});
		const x0 = L + 70;
		const x = d3.scaleLinear().domain([0, 100]).range([x0, RIGHT]);
		const g = svg.append('g');

		/** @param {string} name @param {{ label: string, pct: number, color: string, note: string }[]} parts @param {number} y */
		const bar = (name, parts, y) => {
			label(g, name, L, y + 23);
			let at = 0;
			const ends = parts.map((p) => {
				const start = at;
				at += p.pct;
				return { ...p, start };
			});
			g.selectAll(null)
				.data(ends)
				.join('rect')
				.attr('x', (/** @type {any} */ p) => x(p.start))
				.attr('y', y)
				.attr('width', (/** @type {any} */ p) => Math.max(0, x(p.start + p.pct) - x(p.start) - 2))
				.attr('height', 34)
				.attr('fill', (/** @type {any} */ p) => p.color);
			const big = ends.filter((p) => p.pct >= 10);
			const small = ends.filter((p) => p.pct < 10);
			// With nothing small to its right, the last label sits flush right so it can't run into its neighbour.
			big.forEach((p, i) => {
				const flush = !small.length && i === big.length - 1;
				const at = flush ? RIGHT : x(p.start);
				const anchor = flush ? 'end' : 'start';
				label(g, p.label, at, y + 56, { anchor });
				label(g, p.note, at, y + 74, { fill: colors.slate, anchor });
			});
			if (small.length)
				label(g, small.map((p) => `${p.label} ${p.note}`).join(' · '), RIGHT, y + 56, {
					anchor: 'end'
				});
		};
		bar(
			'Beds',
			BEDS.map((b) => ({
				label: b.label,
				pct: (b.value / BEDS_TOTAL) * 100,
				color: b.color,
				note: `${commas(b.value)} (${Math.round((b.value / BEDS_TOTAL) * 100)}%)`
			})),
			74
		);
		bar(
			'Nights',
			KINDS.map((k) => ({
				label: k.label,
				pct: SHARES[0][/** @type {'hotel' | 'private' | 'rest'} */ (k.key)],
				color: k.key === 'hotel' ? colors.coral : colors.butter,
				note: `${SHARES[0][/** @type {'hotel' | 'private' | 'rest'} */ (k.key)]}% · about ${commas(
					Math.round(
						(FLACHAU_NIGHTS * SHARES[0][/** @type {'hotel' | 'private' | 'rest'} */ (k.key)]) /
							100 /
							1000
					) * 1000
				)}`
			})),
			184
		);
		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'what', label: 'Measure' },
				{ key: 'kind', label: 'Kind of stay' },
				{ key: 'value', label: 'Value' }
			],
			rows: [
				...BEDS.map((b) => ({
					what: 'Beds, winter 2024/25',
					kind: b.label,
					value: commas(b.value)
				})),
				...KINDS.map((k) => ({
					what: 'Share of nights, Nov 2024 to Oct 2025',
					kind: k.label,
					value: `${SHARES[0][/** @type {'hotel' | 'private' | 'rest'} */ (k.key)]}%`
				}))
			]
		});
		if (hotelBeds !== 44)
			throw new Error(`Hotel bed share changed to ${hotelBeds}%: check the title`);
	}

	// ── 3: kinds of stay, three places ──────────────────────────────────────
	function types() {
		const height = 300;
		const title =
			'Fewer than half of Flachau’s nights are in hotels, a smaller share than in Salzburg or Austria';
		const svg = frame({
			height,
			title,
			subtitle:
				'Share of overnight stays by kind of place, November 2024 to October 2025. Private means rooms and flats let by households; commercial flats, camping, hostels and the rest make up the third group.',
			source:
				'Land Salzburg, Statistik Tourismus 2024/25 (Flachau as published, rounded); Statistik Austria, nights by kind of stay 2024/25',
			ariaLabel: `${title}. Three stacked bars`
		});
		const x0 = L + 80;
		const x = d3.scaleLinear().domain([0, 100]).range([x0, RIGHT]);
		const g = svg.append('g');
		KINDS.forEach((k, i) => {
			const lx = x0 + i * 250;
			g.append('rect')
				.attr('x', lx)
				.attr('y', 66)
				.attr('width', 12)
				.attr('height', 12)
				.attr('fill', k.color);
			label(g, k.label, lx + 18, 77);
		});
		SHARES.forEach((s, i) => {
			const y = 104 + i * 56;
			label(g, s.name, L, y + 23, { fill: s.name === 'Flachau' ? colors.ink : colors.slate });
			let at = 0;
			KINDS.forEach((k) => {
				const v = s[/** @type {'hotel' | 'private' | 'rest'} */ (k.key)];
				g.append('rect')
					.attr('x', x(at))
					.attr('y', y)
					.attr('width', x(at + v) - x(at) - 2)
					.attr('height', 34)
					.attr('fill', k.color);
				label(g, `${v}%`, x(at) + spacing.labelPad, y + 23, { fill: k.text });
				at += v;
			});
		});
		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'name', label: 'Place' },
				...KINDS.map((k) => ({ key: k.key, label: `${k.label} (%)` }))
			],
			rows: SHARES
		});
	}

	// ── 4: residents against beds, one dot for ten ──────────────────────────
	function dots() {
		const PER = 10;
		const STEP = 9;
		// Largest remainder, so the bed dots add up to the rounded total.
		const exact = BEDS.map((b) => b.value / PER);
		const counts = exact.map(Math.floor);
		const target = Math.round(BEDS_TOTAL / PER);
		const order = exact.map((v, i) => i).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));
		const short = target - d3.sum(counts);
		for (let n = 0; n < short; n++) counts[order[n]] += 1;
		if (d3.sum(counts) !== target) throw new Error('Bed dots do not add up');
		const people = Math.round(FLACHAU_PEOPLE / PER);
		const ratio = BEDS_TOTAL / FLACHAU_PEOPLE;

		const height = 360;
		const title = `In winter, Flachau has more than three guest beds for every resident`;
		const svg = frame({
			height,
			title,
			subtitle: `One dot is ${PER} people or ${PER} beds: about ${commas(
				Math.round(FLACHAU_PEOPLE / 100) * 100
			)} residents on 1 January 2025 and ${commas(BEDS_TOTAL)} guest beds in winter 2024/25.`,
			source:
				'Land Salzburg, Statistik Tourismus 2024/25. Residents worked out from its winter nights and nights per resident',
			ariaLabel: `${title}. Dot grids of residents and beds`
		});
		const g = svg.append('g');
		/** @param {string[]} fills @param {number} cols @param {number} x @param {number} y */
		const grid = (fills, cols, x, y) =>
			g
				.append('g')
				.selectAll('circle')
				.data(fills)
				.join('circle')
				.attr('cx', (/** @type {string} */ _, /** @type {number} */ i) => x + (i % cols) * STEP + 4)
				.attr(
					'cy',
					(/** @type {string} */ _, /** @type {number} */ i) => y + Math.floor(i / cols) * STEP + 4
				)
				.attr('r', 3.5)
				.attr('fill', (/** @type {string} */ f) => f);
		const top = 96;
		label(g, `Residents · about ${commas(Math.round(FLACHAU_PEOPLE / 100) * 100)}`, L, top - 14);
		grid(
			d3.range(people).map(() => colors.slate),
			20,
			L,
			top
		);
		const bx = L + 20 * STEP + 48;
		label(g, `Guest beds · ${commas(BEDS_TOTAL)}, ${ratio.toFixed(1)} per resident`, bx, top - 14);
		grid(
			BEDS.flatMap((b, i) => d3.range(counts[i]).map(() => b.color)),
			60,
			bx,
			top
		);
		const legendY = top + Math.ceil(target / 60) * STEP + 26;
		let lx = bx;
		BEDS.forEach((b) => {
			g.append('circle')
				.attr('cx', lx + 4)
				.attr('cy', legendY - 5)
				.attr('r', 4)
				.attr('fill', b.color);
			const t = label(g, `${b.label} ${commas(b.value)}`, lx + 14, legendY);
			const node = t.node();
			if (!node) throw new Error(`Legend label for ${b.label} was not drawn`);
			lx += node.getComputedTextLength() + 34;
		});
		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'what', label: 'Group' },
				{ key: 'value', label: 'Count' }
			],
			rows: [
				{
					what: 'Residents, 1 January 2025 (about)',
					value: commas(Math.round(FLACHAU_PEOPLE / 100) * 100)
				},
				...BEDS.map((b) => ({ what: `Beds: ${b.label}`, value: commas(b.value) }))
			]
		});
	}

	// ── 5: every municipality ───────────────────────────────────────────────
	async function swarm() {
		const raw = await d3.json(dataUrl);
		if (!raw || !Array.isArray(raw.towns) || !raw.towns.length)
			throw new Error(`No towns in ${dataUrl}`);
		if (!Array.isArray(raw.notInTable)) throw new Error(`No notInTable list in ${dataUrl}`);
		/** @typedef {{ name: string, nights: number, winter: number, summer: number, perResident: number, x: number, y: number }} Dot */
		/** @type {Dot[]} */
		const towns = raw.towns.map((/** @type {any} */ t) => ({ ...t, x: 0, y: 0 }));
		const R = 5;
		const MID = 230;
		const AXIS = 330;
		const top = d3.max(towns, (/** @type {Dot} */ d) => d.perResident);
		if (top === undefined || top > 2000) throw new Error(`A value of ${top} runs off the scale`);
		const x = d3.scaleSymlog().constant(10).domain([0, 2000]).range([L, RIGHT]);
		towns.forEach((d) => (d.x = x(d.perResident)));
		/** @type {Dot[]} */
		const placed = [];
		const gap = 2 * R + 1;
		for (const d of [...towns].sort((a, b) => a.x - b.x)) {
			const near = placed.filter((p) => Math.abs(p.x - d.x) < gap);
			/** @type {(y: number) => boolean} */
			const free = (y) => near.every((p) => (p.x - d.x) ** 2 + (p.y - y) ** 2 >= gap ** 2);
			let step = 0;
			while (!free(step) && !free(-step)) step += 0.5;
			d.y = free(step) ? step : -step;
			placed.push(d);
		}
		const ranked = [...towns].sort((a, b) => b.perResident - a.perResident);
		const rank = ranked.findIndex((d) => d.name === 'Flachau') + 1;
		if (rank === 0) throw new Error('Flachau is not in the data');
		const ordinal = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][rank - 1];
		if (!ordinal) throw new Error(`Flachau ranks ${rank}: rewrite the title`);

		const height = 420;
		const title = `Flachau is ${ordinal} of ${towns.length} Salzburg municipalities for guest nights per resident`;
		const svg = frame({
			height,
			title,
			subtitle:
				'Overnight stays from November 2024 to October 2025 per person living there, winter and summer added. The scale stretches small numbers so the villages near zero can be told apart.',
			source: `Land Salzburg, Statistik Tourismus 2024/25, tables 1.9 and 1.11. ${raw.notInTable.join(
				', '
			)} have no row in the per-resident table and are left out`,
			ariaLabel: `Swarm of ${towns.length} Salzburg municipalities by guest nights per resident`
		});
		const box = createDataBox(svg, {
			width,
			fields: [
				{ key: 'name', label: 'MUNICIPALITY' },
				{ key: 'nights', label: 'NIGHTS, 2024/25' },
				{ key: 'per', label: 'PER RESIDENT' },
				{ key: 'split', label: 'WINTER · SUMMER' }
			],
			y: 64,
			prompt: 'Tap a dot to explore'
		});

		const ticks = [0, 10, 50, 100, 500, 1000, 2000];
		const grid = svg.append('g');
		grid
			.selectAll('line')
			.data(ticks)
			.join('line')
			.attr('x1', (/** @type {number} */ v) => x(v))
			.attr('x2', (/** @type {number} */ v) => x(v))
			.attr('y1', 128)
			.attr('y2', AXIS)
			.attr('stroke', colors.gridLine)
			.attr('stroke-width', spacing.gridWidth);
		grid
			.selectAll('text')
			.data(ticks)
			.join('text')
			.attr('x', (/** @type {number} */ v) => x(v))
			.attr('y', AXIS + 20)
			.attr('text-anchor', 'middle')
			.style('font-size', `${type.axisLabel}px`)
			.style('fill', colors.slate)
			.text(commas);
		label(svg, 'Guest nights per resident →', L, AXIS + 44, { fill: colors.slate });

		const austria = AUSTRIA_NIGHTS / AUSTRIA_PEOPLE;
		[
			{ v: austria, text: `Austria ${Math.round(austria)}`, y: 150 },
			{ v: SALZBURG_PER_RESIDENT, text: `Salzburg ${SALZBURG_PER_RESIDENT}`, y: 150 }
		].forEach((r) => {
			svg
				.append('line')
				.attr('x1', x(r.v))
				.attr('x2', x(r.v))
				.attr('y1', 138)
				.attr('y2', AXIS)
				.attr('stroke', colors.slate)
				.attr('stroke-dasharray', '3 3');
			label(svg, r.text, x(r.v) + spacing.annotPad, r.y, { fill: colors.slate, halo: true });
		});

		const dot = svg
			.append('g')
			.selectAll('circle')
			.data(towns)
			.join('circle')
			.attr('cx', (/** @type {Dot} */ d) => d.x)
			.attr('cy', (/** @type {Dot} */ d) => MID + d.y)
			.attr('r', R)
			.attr('fill', (/** @type {Dot} */ d) => (d.name === 'Flachau' ? colors.coral : colors.skyMid))
			.attr('stroke', colors.canvas)
			.attr('stroke-width', 1)
			.attr('tabindex', 0)
			.attr('role', 'button')
			.attr(
				'aria-label',
				(/** @type {Dot} */ d) => `${d.name}, ${d.perResident} nights per resident`
			)
			.style('cursor', 'pointer')
			.style('outline', 'none');

		/** @type {Element | null} */
		let active = null;
		const clearSelection = () => {
			active = null;
			dot.attr('opacity', 1).attr('r', R).attr('stroke', colors.canvas);
			box.clear();
		};
		dot.on(
			'click.databox touchstart.databox keydown.databox',
			(/** @type {any} */ event, /** @type {Dot} */ d) => {
				if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
				event.preventDefault();
				event.stopPropagation();
				const node = event.currentTarget;
				const same = active === node;
				clearSelection();
				if (same) return;
				active = node;
				dot.attr('opacity', 0.25);
				d3.select(node)
					.attr('opacity', 1)
					.attr('r', R + 2.5)
					.attr('stroke', colors.ink);
				box.show(
					{
						name: d.name,
						nights: commas(d.nights),
						per: commas(d.perResident),
						split: `${commas(d.winter)} · ${commas(d.summer)}`
					},
					d.name === 'Flachau' ? colors.coral : colors.sky
				);
			}
		);
		svg.on('click.databox touchstart.databox', clearSelection);
		box.btnG.on('click.databox touchstart.databox keydown.databox', (/** @type {any} */ event) => {
			if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
			event.stopPropagation();
			clearSelection();
		});

		const labels = svg.append('g').style('pointer-events', 'none');
		// The top few sit close together: Flachau just above, the third two rows up, the top two
		// together below on the right. The rest are in the box and the table.
		const [first, second, third] = ranked;
		const flachau = ranked[rank - 1];
		label(labels, `Flachau ${commas(flachau.perResident)}`, flachau.x, MID - R - 8, {
			fill: colors.coral,
			anchor: 'end',
			halo: true
		});
		label(labels, `${third.name} ${commas(third.perResident)}`, third.x, MID - R - 28, {
			anchor: 'middle',
			halo: true
		});
		label(
			labels,
			`${second.name} ${commas(second.perResident)} · ${first.name} ${commas(first.perResident)}`,
			RIGHT,
			MID + R + 22,
			{ anchor: 'end', halo: true }
		);

		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'name', label: 'Municipality' },
				{ key: 'nights', label: 'Nights, Nov 2024 to Oct 2025' },
				{ key: 'winter', label: 'Winter nights per resident' },
				{ key: 'summer', label: 'Summer nights per resident' },
				{ key: 'perResident', label: 'Nights per resident' }
			],
			rows: ranked
		});
	}
</script>

<div bind:this={container} />
