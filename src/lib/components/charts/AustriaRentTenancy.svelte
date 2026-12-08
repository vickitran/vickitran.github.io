<script>
	import { onMount, onDestroy } from 'svelte';
	import * as d3 from 'd3';
	import { colors, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable, createDataBox } from '$lib/chartUtils/utils.js';

	// Rent paid by private tenants against all tenants, one panel per Bundesland,
	// from Statistik Austria's Mikrozensus. Panels run from the dearest private rent down.
	export let dataUrl = '/data/austria-rents-tenancy.json';
	export let width = 960;
	export let height = 800;

	/** @typedef {{ year: number, all: number, private: number, privateShare: number }} Year */
	/** @typedef {{ name: string, years: Year[] }} State */

	const L = spacing.marginDefault.left;
	const RIGHT = spacing.marginDefault.right;
	const TOP = 156;
	const COLS = 3;
	const GAP_X = 48;
	const PANEL_H = 150;
	const GAP_Y = 70;
	const END_ROOM = 38; // room right of each panel's lines for the latest values
	const FIRST = 2014;
	const LAST = 2025;
	const BREAK = 2021;
	const Y_MAX = 16;

	/** @type {HTMLDivElement} */
	let container;

	// The reader may leave the page before the data arrives: then there is nothing to draw into.
	let gone = false;
	onDestroy(() => (gone = true));

	onMount(async () => {
		const raw = await d3.json(dataUrl);
		if (gone) return;
		if (!raw || !Array.isArray(raw.states)) throw new Error(`No states in ${dataUrl}`);
		/** @type {State[]} */
		const states = raw.states.filter((/** @type {State} */ s) => s.name !== 'Österreich');
		if (states.length !== 9) throw new Error(`Expected nine Bundesländer, got ${states.length}`);
		for (const s of states) {
			const years = s.years.map((d) => d.year).join();
			if (years !== d3.range(FIRST, LAST + 1).join())
				throw new Error(`${s.name} does not cover ${FIRST}–${LAST}`);
			for (const d of s.years) {
				if (!(d.all > 0 && d.private > 0)) throw new Error(`${s.name} ${d.year} has no rent`);
				if (d.all > Y_MAX || d.private > Y_MAX)
					throw new Error(`${s.name} ${d.year} runs off the scale`);
			}
		}
		draw(states);
	});

	/** @type {(v: number) => string} */
	const eur = (v) => `€${v.toFixed(1)}`;

	/** @param {State} s */
	const latest = (s) => s.years[s.years.length - 1];

	/** @param {State[]} unsorted */
	function draw(unsorted) {
		d3.select(container).selectAll('*').remove();
		const states = [...unsorted].sort(
			(a, b) => latest(b).private - latest(a).private || latest(b).all - latest(a).all
		);

		const top = states[0];
		const widest = [...states].sort(
			(a, b) => latest(b).private - latest(b).all - (latest(a).private - latest(a).all)
		)[0];
		const narrowest = [...states].sort(
			(a, b) => latest(a).private - latest(a).all - (latest(b).private - latest(b).all)
		)[0];

		const title = `In ${LAST}, private tenants paid more in every Bundesland, up to ${eur(
			latest(top).private
		)} per m² in ${top.name}`;
		const subtitle = `Rent per m² a month in ${LAST}, running costs included. Coral: private tenancies. Blue: all main rental flats, council and cooperative flats included. The shaded band is the difference, from ${eur(
			latest(narrowest).private - latest(narrowest).all
		)} in ${narrowest.name} to ${eur(latest(widest).private - latest(widest).all)} in ${
			widest.name
		}.`;
		const source = `Statistik Austria, Wohnungserhebung im Mikrozensus ${FIRST}–${LAST}, via Landesstatistik Steiermark. A sample survey; it changed in ${BREAK}. Burgenland's private sample is the smallest`;

		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `Nine small line charts, one per Austrian Bundesland, of rent per m² paid by private tenants and by all tenants, ${FIRST} to ${LAST}`
		});
		addFurniture(svg, { width, height, title, subtitle, source });

		const box = createDataBox(svg, {
			width,
			fields: [
				{ key: 'state', label: 'BUNDESLAND' },
				{ key: 'year', label: 'YEAR' },
				{ key: 'private', label: 'PRIVATE' },
				{ key: 'all', label: 'ALL TENANTS' },
				{ key: 'gap', label: 'GAP PER M²' },
				{ key: 'share', label: 'PRIVATE SHARE' }
			],
			y: 64,
			prompt: 'Tap a year in any panel to explore'
		});

		const panelW = (width - L - RIGHT - GAP_X * (COLS - 1)) / COLS;
		const x = d3
			.scaleLinear()
			.domain([FIRST, LAST])
			.range([0, panelW - END_ROOM]);
		const y = d3.scaleLinear().domain([0, Y_MAX]).range([PANEL_H, 0]);
		const step = x(FIRST + 1) - x(FIRST);
		const yTicks = [0, 5, 10, 15];

		/** @type {any} */
		const linePrivate = d3
			.line()
			.x((/** @type {any} */ d) => x(d.year))
			.y((/** @type {any} */ d) => y(d.private));
		/** @type {any} */
		const lineAll = d3
			.line()
			.x((/** @type {any} */ d) => x(d.year))
			.y((/** @type {any} */ d) => y(d.all));
		/** @type {any} */
		const band = d3
			.area()
			.x((/** @type {any} */ d) => x(d.year))
			.y0((/** @type {any} */ d) => y(d.all))
			.y1((/** @type {any} */ d) => y(d.private));

		const panels = svg
			.append('g')
			.selectAll('g')
			.data(states)
			.join('g')
			.attr('transform', (/** @type {State} */ _, /** @type {number} */ i) => {
				const px = L + (i % COLS) * (panelW + GAP_X);
				const py = TOP + Math.floor(i / COLS) * (PANEL_H + GAP_Y);
				return `translate(${px}, ${py})`;
			});

		// Grid, and euro labels down the left-hand column only
		panels.each((/** @type {State} */ _, /** @type {number} */ i, /** @type {any} */ nodes) => {
			/** @type {any} */
			const p = d3.select(nodes[i]);
			p.selectAll('line.grid')
				.data(yTicks)
				.join('line')
				.attr('class', 'grid')
				.attr('x1', 0)
				.attr('x2', x(LAST))
				.attr('y1', (/** @type {number} */ v) => y(v))
				.attr('y2', (/** @type {number} */ v) => y(v))
				.attr('stroke', colors.gridLine)
				.attr('stroke-width', spacing.gridWidth);
			if (i % COLS === 0) {
				p.selectAll('text.tick')
					.data(yTicks)
					.join('text')
					.attr('class', 'tick')
					.attr('x', -spacing.labelPad)
					.attr('y', (/** @type {number} */ v) => y(v) + 5)
					.attr('text-anchor', 'end')
					.style('font-size', `${type.axisLabel}px`)
					.style('fill', colors.slate)
					.text((/** @type {number} */ v) => `€${v}`);
			}
		});

		// Survey change, years and state names
		panels
			.append('line')
			.attr('x1', x(BREAK))
			.attr('x2', x(BREAK))
			.attr('y1', y(Y_MAX) + 6)
			.attr('y2', PANEL_H)
			.attr('stroke', colors.mist)
			.attr('stroke-width', 1)
			.attr('stroke-dasharray', '3 3');
		panels
			.selectAll('text.year')
			.data([FIRST, BREAK, LAST])
			.join('text')
			.attr('class', 'year')
			.attr('x', (/** @type {number} */ v) => x(v))
			.attr('y', PANEL_H + 20)
			.attr('text-anchor', 'middle')
			.style('font-size', `${type.axisLabel}px`)
			.style('fill', colors.slate)
			.text((/** @type {number} */ v) => String(v));
		panels
			.append('text')
			.attr('x', 0)
			.attr('y', -12)
			.style('font-size', '16px')
			.style('font-weight', 500)
			.style('fill', colors.ink)
			.text((/** @type {State} */ s) => s.name);

		// Band and lines
		panels
			.append('path')
			.attr('d', (/** @type {State} */ s) => band(s.years))
			.attr('fill', colors.coralPale);
		panels
			.append('path')
			.attr('d', (/** @type {State} */ s) => lineAll(s.years))
			.attr('fill', 'none')
			.attr('stroke', colors.sky)
			.attr('stroke-width', spacing.strokeWidth);
		panels
			.append('path')
			.attr('d', (/** @type {State} */ s) => linePrivate(s.years))
			.attr('fill', 'none')
			.attr('stroke', colors.coral)
			.attr('stroke-width', spacing.strokeWidth);

		// Latest values at the right-hand end, nudged apart when they would touch
		panels.each((/** @type {State} */ s, /** @type {number} */ i, /** @type {any} */ nodes) => {
			/** @type {any} */
			const p = d3.select(nodes[i]);
			const last = latest(s);
			let yp = y(last.private);
			let ya = y(last.all);
			const minGap = 15;
			if (ya - yp < minGap) {
				const mid = (ya + yp) / 2;
				yp = mid - minGap / 2;
				ya = mid + minGap / 2;
			}
			/** @param {number} ty @param {number} v @param {string} fill */
			const end = (ty, v, fill) =>
				p
					.append('text')
					.attr('x', x(LAST) + 6)
					.attr('y', ty + 5)
					.style('font-size', `${type.annotation}px`)
					.style('fill', fill)
					.text(eur(v));
			end(yp, last.private, colors.coral);
			end(ya, last.all, colors.sky);
		});

		// Series names in the first panel only
		const first = panels.filter((/** @type {State} */ _, /** @type {number} */ i) => i === 0);
		const s0 = states[0].years;
		const at = s0[2];
		first
			.append('text')
			.attr('x', x(at.year))
			.attr('y', y(at.private) - 12)
			.style('font-size', `${type.annotation}px`)
			.style('fill', colors.coral)
			.style('paint-order', 'stroke')
			.style('stroke', colors.canvas)
			.style('stroke-width', '4px')
			.text('Private');
		first
			.append('text')
			.attr('x', x(at.year))
			.attr('y', y(at.all) + 24)
			.style('font-size', `${type.annotation}px`)
			.style('fill', colors.sky)
			.style('paint-order', 'stroke')
			.style('stroke', colors.canvas)
			.style('stroke-width', '4px')
			.text('All tenants');
		first
			.append('text')
			.attr('x', x(BREAK) - 4)
			.attr('y', y(Y_MAX) + 4)
			.attr('text-anchor', 'end')
			.style('font-size', `${type.annotation}px`)
			.style('fill', colors.slate)
			.text('Survey changed');

		// Markers for the selected year, hidden until something is picked
		const marks = panels.append('g').style('pointer-events', 'none').attr('opacity', 0);
		marks
			.append('line')
			.attr('class', 'mark-rule')
			.attr('y1', 0)
			.attr('y2', PANEL_H)
			.attr('stroke', colors.ink)
			.attr('stroke-width', 1);
		marks
			.append('circle')
			.attr('class', 'mark-private')
			.attr('r', spacing.dotRadius)
			.attr('fill', colors.coral)
			.attr('stroke', colors.ink)
			.attr('stroke-width', 1.5);
		marks
			.append('circle')
			.attr('class', 'mark-all')
			.attr('r', spacing.dotRadius)
			.attr('fill', colors.sky)
			.attr('stroke', colors.ink)
			.attr('stroke-width', 1.5);

		// One hit area per state and year
		const hits = panels
			.append('g')
			.selectAll('rect')
			.data((/** @type {State} */ s) => s.years.map((d) => ({ state: s.name, ...d })))
			.join('rect')
			.attr('x', (/** @type {Year} */ d) => x(d.year) - step / 2)
			.attr('y', 0)
			.attr('width', step)
			.attr('height', PANEL_H)
			.attr('fill', 'transparent')
			.attr('tabindex', 0)
			.attr('role', 'button')
			.attr(
				'aria-label',
				(/** @type {Year & { state: string }} */ d) =>
					`${d.state} ${d.year}: private ${eur(d.private)}, all tenants ${eur(d.all)} per m², ${
						d.privateShare
					}% private`
			)
			.style('cursor', 'pointer')
			.style('outline', 'none');

		/** @type {string | null} */
		let active = null;
		const clearSelection = () => {
			active = null;
			panels.attr('opacity', 1);
			marks.attr('opacity', 0);
			box.clear();
		};
		hits.on(
			'click.databox touchstart.databox keydown.databox',
			(/** @type {any} */ event, /** @type {Year & { state: string }} */ d) => {
				if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
				event.preventDefault();
				event.stopPropagation();
				const key = `${d.state} ${d.year}`;
				const same = active === key;
				clearSelection();
				if (same) return;
				active = key;
				panels.attr('opacity', (/** @type {State} */ s) => (s.name === d.state ? 1 : 0.25));
				const m = marks.filter((/** @type {State} */ s) => s.name === d.state).attr('opacity', 1);
				m.select('.mark-rule').attr('x1', x(d.year)).attr('x2', x(d.year));
				m.select('.mark-private').attr('cx', x(d.year)).attr('cy', y(d.private));
				m.select('.mark-all').attr('cx', x(d.year)).attr('cy', y(d.all));
				box.show(
					{
						state: d.state,
						year: String(d.year),
						private: eur(d.private),
						all: eur(d.all),
						gap: `+${eur(d.private - d.all)}`,
						share: `${Math.round(d.privateShare)}%`
					},
					colors.coral
				);
			}
		);
		svg.on('click.databox touchstart.databox', clearSelection);
		box.btnG.on('click.databox touchstart.databox keydown.databox', (/** @type {any} */ event) => {
			if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
			event.stopPropagation();
			clearSelection();
		});

		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'state', label: 'Bundesland' },
				{ key: 'year', label: 'Year' },
				{ key: 'private', label: 'Private tenancies, € per m²' },
				{ key: 'all', label: 'All tenancies, € per m²' },
				{ key: 'share', label: 'Private share of rental flats, %' }
			],
			rows: states.flatMap((s) =>
				s.years.map((d) => ({
					state: s.name,
					year: d.year,
					private: d.private.toFixed(1),
					all: d.all.toFixed(1),
					share: d.privateShare.toFixed(1)
				}))
			)
		});
	}
</script>

<div bind:this={container} />
