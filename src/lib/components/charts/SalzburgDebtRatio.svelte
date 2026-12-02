<script>
	import { onMount } from 'svelte';
	import * as d3 from 'd3';
	import { colors, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable, createDataBox } from '$lib/chartUtils/utils.js';

	// Debt owed at the end of 2024 against that year's operating receipts, for every
	// Salzburg municipality with published accounts. Written from the browser download
	// described in the data file itself.
	export let dataUrl = '/data/salzburg-debt-2024.json';
	export let highlight = ['50408', '50406']; // Flachau, Eben im Pongau
	export let named = ['50513']; // Unternberg: labelled in ink
	export let width = 960;
	export let height = 420;

	/** @typedef {{ gkz: string, name: string, debt: number, receipts: number }} Town */
	/** @typedef {Town & { ratio: number, x: number, y: number }} Dot */

	const R = 5.5;
	const L = spacing.marginDefault.left;
	const RIGHT = spacing.marginDefault.right;
	const MID = 235; // centre line of the swarm
	const AXIS = 335;

	/** @type {HTMLDivElement} */
	let container;

	onMount(async () => {
		const raw = await d3.json(dataUrl);
		if (!raw || !Array.isArray(raw.towns) || !raw.towns.length)
			throw new Error(`No towns in ${dataUrl}`);
		for (const id of [...highlight, ...named]) {
			if (!raw.towns.some((/** @type {Town} */ t) => t.gkz === id))
				throw new Error(`Municipality ${id} is not in ${dataUrl}`);
		}
		draw(raw.towns, raw.missing.length);
	});

	const pct = d3.format('.0%');
	/** @type {(v: number) => string} */
	const euros = (v) => (v >= 1e6 ? `€${(v / 1e6).toFixed(1)}M` : `€${Math.round(v / 1e3)}k`);

	// Place each dot as close to the centre line as it fits, nearest first.
	/** @param {Dot[]} dots */
	function dodge(dots) {
		/** @type {Dot[]} */
		const placed = [];
		const gap = 2 * R + 1;
		for (const d of [...dots].sort((a, b) => a.x - b.x)) {
			const near = placed.filter((p) => Math.abs(p.x - d.x) < gap);
			/** @type {(y: number) => boolean} */
			const free = (y) => near.every((p) => (p.x - d.x) ** 2 + (p.y - y) ** 2 >= gap ** 2);
			let step = 0;
			while (!free(step) && !free(-step)) step += 0.5;
			d.y = free(step) ? step : -step;
			placed.push(d);
		}
	}

	/** @param {Town[]} towns @param {number} missing */
	function draw(towns, missing) {
		d3.select(container).selectAll('*').remove();
		for (const t of towns) {
			if (!(t.receipts > 0)) throw new Error(`${t.name} has no operating receipts`);
			if (!(t.debt >= 0)) throw new Error(`${t.name} has no debt figure`);
		}

		const x = d3
			.scaleLinear()
			.domain([0, 1.4])
			.range([L, width - RIGHT]);
		/** @type {Dot[]} */
		const dots = towns.map((t) => ({ ...t, ratio: t.debt / t.receipts, x: 0, y: 0 }));
		/** @type {(d: Dot) => number} */
		const ratioOf = (d) => d.ratio;
		const top = d3.max(dots, ratioOf);
		if (top === undefined || top > 1.4) throw new Error(`A ratio of ${top} runs off the scale`);
		dots.forEach((d) => (d.x = x(d.ratio)));
		dodge(dots);

		const median = d3.median(dots, ratioOf);
		if (median === undefined) throw new Error('No median ratio');
		const zero = dots.filter((d) => d.debt === 0).length;
		const byId = new Map(dots.map((d) => [d.gkz, d]));
		/** @type {(id: string) => Dot} */
		const pick = (id) => {
			const d = byId.get(id);
			if (!d) throw new Error(`Municipality ${id} is not in the data`);
			return d;
		};
		const hot = highlight.map(pick);
		const names = hot.map((d) => d.name.replace(' im Pongau', ''));

		const title = `${names.join(' and ')} owe more than a year of their income`;
		const subtitle = `Each dot is one of ${dots.length} Salzburg municipalities: loans owed at the end of 2024 as a share of that year’s operating receipts (taxes, shared federal revenue, fees and transfers). Debt held by companies a town owns is not included.`;
		const source = `Statistik Austria accounts for 2024, downloaded from offenerhaushalt.at (KDZ). ${missing} municipalities, Mauterndorf and Tweng, have not published theirs`;

		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `Swarm of ${dots.length} Salzburg municipalities by debt as a share of a year’s operating receipts`
		});
		addFurniture(svg, { width, height, title, subtitle, source });

		const box = createDataBox(svg, {
			width,
			fields: [
				{ key: 'name', label: 'MUNICIPALITY' },
				{ key: 'debt', label: 'DEBT, END 2024' },
				{ key: 'receipts', label: 'OPERATING RECEIPTS' },
				{ key: 'share', label: 'DEBT ÷ RECEIPTS' }
			],
			y: 64,
			prompt: 'Tap a dot to explore'
		});

		// Grid and axis
		const ticks = [0, 0.25, 0.5, 0.75, 1, 1.25];
		/** @type {(v: number) => number} */
		const at = (v) => x(v);
		const grid = svg.append('g');
		grid
			.selectAll('line')
			.data(ticks)
			.join('line')
			.attr('x1', at)
			.attr('x2', at)
			.attr('y1', 128)
			.attr('y2', AXIS)
			.attr('stroke', colors.gridLine)
			.attr('stroke-width', spacing.gridWidth);
		grid
			.selectAll('text')
			.data(ticks)
			.join('text')
			.attr('x', at)
			.attr('y', AXIS + 20)
			.attr('text-anchor', 'middle')
			.style('font-size', `${type.axisLabel}px`)
			.style('fill', colors.slate)
			.text(pct);
		svg
			.append('text')
			.attr('x', L)
			.attr('y', AXIS + 44)
			.style('font-size', `${type.axisLabel}px`)
			.style('fill', colors.slate)
			.text('Debt as a share of one year’s operating receipts →');

		// Reference lines: the middle town, and debt equal to a whole year
		/** @param {number} v @param {string} text @param {boolean} strong */
		const rule = (v, text, strong) => {
			svg
				.append('line')
				.attr('x1', x(v))
				.attr('x2', x(v))
				.attr('y1', 138)
				.attr('y2', AXIS)
				.attr('stroke', strong ? colors.ink : colors.slate)
				.attr('stroke-width', 1)
				.attr('stroke-dasharray', strong ? null : '3 3');
			svg
				.append('text')
				.attr('x', x(v) + spacing.annotPad)
				.attr('y', 150)
				.style('font-size', `${type.annotation}px`)
				.style('fill', strong ? colors.ink : colors.slate)
				.text(text);
		};
		rule(median, `Middle town ${pct(median)}`, false);
		rule(1, 'Debt equals a year’s receipts', true);

		// Dots
		const dot = svg
			.append('g')
			.selectAll('circle')
			.data(dots)
			.join('circle')
			.attr('cx', (/** @type {Dot} */ d) => d.x)
			.attr('cy', (/** @type {Dot} */ d) => MID + d.y)
			.attr('r', R)
			.attr('fill', (/** @type {Dot} */ d) =>
				highlight.includes(d.gkz) ? colors.coral : colors.skyMid
			)
			.attr('stroke', colors.canvas)
			.attr('stroke-width', 1)
			.attr('tabindex', 0)
			.attr('role', 'button')
			.attr(
				'aria-label',
				(/** @type {Dot} */ d) =>
					`${d.name}, owes ${euros(d.debt)}, ${pct(d.ratio)} of ${euros(d.receipts)} receipts`
			)
			.style('cursor', 'pointer')
			.style('outline', 'none');

		// Selection, as in the other charts: tap or Enter picks a dot, again or clear lets go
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
						debt: euros(d.debt),
						receipts: euros(d.receipts),
						share: pct(d.ratio)
					},
					highlight.includes(d.gkz) ? colors.coral : colors.sky
				);
			}
		);
		svg.on('click.databox touchstart.databox', clearSelection);
		box.btnG.on('click.databox touchstart.databox keydown.databox', (/** @type {any} */ event) => {
			if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
			event.stopPropagation();
			clearSelection();
		});

		// Labels: highlighted towns in coral, a few others in ink
		const labels = svg.append('g').style('pointer-events', 'none');
		/** @param {Dot} d @param {string} fill @param {boolean} below */
		const tag = (d, fill, below) => {
			const y = MID + d.y + (below ? R + 18 : -R - 8);
			labels
				.append('text')
				.attr('x', d.x)
				.attr('y', y)
				.attr('text-anchor', 'middle')
				.style('font-size', `${type.annotation}px`)
				.style('fill', fill)
				.style('paint-order', 'stroke')
				.style('stroke', colors.canvas)
				.style('stroke-width', '4px')
				.text(`${d.name.replace(' im Pongau', '')} ${pct(d.ratio)}`);
		};
		hot.forEach((d) => tag(d, colors.coral, d.y > 0));
		named.map(pick).forEach((d) => tag(d, colors.ink, d.y >= 0));

		labels
			.append('text')
			.attr('x', x(0) + R + 8)
			.attr('y', AXIS - 8)
			.style('font-size', `${type.annotation}px`)
			.style('fill', colors.slate)
			.style('paint-order', 'stroke')
			.style('stroke', colors.canvas)
			.style('stroke-width', '4px')
			.text(`${zero} towns report no loans`);

		addA11yTable(svg.node(), {
			caption: title,
			columns: [
				{ key: 'name', label: 'Municipality' },
				{ key: 'debt', label: 'Debt, end of 2024 (€)' },
				{ key: 'receipts', label: 'Operating receipts, 2024 (€)' },
				{ key: 'share', label: 'Debt as share of receipts' }
			],
			rows: [...dots].sort((a, b) => b.ratio - a.ratio).map((d) => ({ ...d, share: pct(d.ratio) }))
		});
	}
</script>

<div bind:this={container} />
