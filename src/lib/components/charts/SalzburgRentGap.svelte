<script>
	import { onMount, onDestroy } from 'svelte';
	import * as d3 from 'd3';
	import { colors, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable, createDataBox } from '$lib/chartUtils/utils.js';

	// What new tenants are asked (AK listings survey) against what all tenants pay
	// (Mikrozensus), Land Salzburg. Missing AK years stay visible as gaps: dots are
	// joined solidly only where years follow each other.
	export let dataUrl = '/data/salzburg-rents.json';
	export let width = 960;
	export let height = 500;

	/** @typedef {{ year: number, value: number }} Point */
	/** @typedef {{ year: number, asked: number | null, paid: number | null }} Year */

	const L = spacing.marginDefault.left;
	const RIGHT = spacing.marginDefault.right;
	const TOP = 140;
	const AXIS = 430;
	const FIRST = 2000;
	const LAST = 2025;

	/** @type {HTMLDivElement} */
	let container;

	// The reader may leave the page before the data arrives: then there is nothing to draw into.
	let gone = false;
	onDestroy(() => (gone = true));

	onMount(async () => {
		const raw = await d3.json(dataUrl);
		if (gone) return;
		if (!raw || !raw.asked || !raw.paid) throw new Error(`No rent series in ${dataUrl}`);
		/** @type {Point[]} */
		const asked = raw.asked.years;
		/** @type {Point[]} */
		const paid = raw.paid.years;
		if (!asked.length || !paid.length) throw new Error(`An empty rent series in ${dataUrl}`);
		for (const p of [...asked, ...paid]) {
			if (!(p.value > 0)) throw new Error(`No rent for ${p.year} in ${dataUrl}`);
			if (p.year < FIRST || p.year > LAST) throw new Error(`${p.year} runs off the scale`);
		}
		draw(asked, paid);
	});

	/** @type {(v: number) => string} */
	const eur = (v) => `€${v.toFixed(1)}`;

	/** @param {Point[]} asked @param {Point[]} paid */
	function draw(asked, paid) {
		d3.select(container).selectAll('*').remove();

		const x = d3
			.scaleLinear()
			.domain([FIRST - 0.5, LAST + 0.5])
			.range([L, width - RIGHT]);
		const y = d3.scaleLinear().domain([0, 20]).range([AXIS, TOP]);

		const askedBy = new Map(asked.map((p) => [p.year, p.value]));
		const paidBy = new Map(paid.map((p) => [p.year, p.value]));
		const allYears = [...new Set([...askedBy.keys(), ...paidBy.keys()])].sort((a, b) => a - b);
		/** @type {Year[]} */
		const years = allYears.map((year) => ({
			year,
			asked: askedBy.get(year) ?? null,
			paid: paidBy.get(year) ?? null
		}));
		const both = years.filter((d) => d.asked !== null && d.paid !== null);
		if (!both.length) throw new Error('No year has both an asking rent and a paid rent');
		const latest = both[both.length - 1];
		const gapNow = /** @type {number} */ (latest.asked) - /** @type {number} */ (latest.paid);

		const title = `New tenants in Salzburg are asked almost €${Math.round(
			gapNow
		)} more per m² than the average tenant pays`;
		const subtitle = `Rent per m² a month in Land Salzburg, running costs included. Asking rents come from listings, collected by the Arbeiterkammer each year; what tenants pay covers every main rental flat, old contracts and council and cooperative flats included. Dotted where Arbeiterkammer figures could not be found.`;
		const source = `Arbeiterkammer Salzburg, Mietpreiserhebung 2024 (listings on willhaben.at and immoscout24.at, calculated by WIFO); Arbeiterkammer figures for 2000–2013 as reported by Salzburg24 in 2011 and 2014; Statistik Austria, Mikrozensus 2014–2025, via Landesstatistik Steiermark`;

		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `Line chart of asking rents against rents paid in Land Salzburg, ${FIRST} to ${LAST}`
		});
		addFurniture(svg, { width, height, title, subtitle, source });

		const box = createDataBox(svg, {
			width,
			fields: [
				{ key: 'year', label: 'YEAR' },
				{ key: 'asked', label: 'ASKED OF NEW TENANTS' },
				{ key: 'paid', label: 'PAID BY ALL TENANTS' },
				{ key: 'gap', label: 'GAP PER M²' }
			],
			y: 64,
			prompt: 'Tap a year to explore'
		});

		// Grid and axes
		const yTicks = [0, 5, 10, 15, 20];
		const grid = svg.append('g');
		grid
			.selectAll('line')
			.data(yTicks)
			.join('line')
			.attr('x1', L)
			.attr('x2', width - RIGHT)
			.attr('y1', (/** @type {number} */ v) => y(v))
			.attr('y2', (/** @type {number} */ v) => y(v))
			.attr('stroke', colors.gridLine)
			.attr('stroke-width', spacing.gridWidth);
		grid
			.selectAll('text')
			.data(yTicks)
			.join('text')
			.attr('x', L - spacing.labelPad)
			.attr('y', (/** @type {number} */ v) => y(v) + 5)
			.attr('text-anchor', 'end')
			.style('font-size', `${type.axisLabel}px`)
			.style('fill', colors.slate)
			.text((/** @type {number} */ v) => `€${v}`);
		const xTicks = [2000, 2005, 2010, 2015, 2020, 2025];
		svg
			.append('g')
			.selectAll('text')
			.data(xTicks)
			.join('text')
			.attr('x', (/** @type {number} */ v) => x(v))
			.attr('y', AXIS + 22)
			.attr('text-anchor', 'middle')
			.style('font-size', `${type.axisLabel}px`)
			.style('fill', colors.slate)
			.text((/** @type {number} */ v) => String(v));

		// Survey change in the Mikrozensus
		svg
			.append('line')
			.attr('x1', x(2021))
			.attr('x2', x(2021))
			.attr('y1', y(9.4))
			.attr('y2', y(6.4))
			.attr('stroke', colors.slate)
			.attr('stroke-width', 1);
		svg
			.append('text')
			.attr('x', x(2021))
			.attr('y', y(6.4) + 18)
			.attr('text-anchor', 'middle')
			.style('font-size', `${type.annotation}px`)
			.style('fill', colors.slate)
			.text('Survey changed');

		// Lines: solid where years follow each other, dotted across a gap
		/** @param {Point[]} pts @param {string} colour */
		const series = (pts, colour) => {
			const g = svg.append('g').style('pointer-events', 'none');
			for (let i = 1; i < pts.length; i++) {
				const a = pts[i - 1];
				const b = pts[i];
				const gap = b.year - a.year > 1;
				g.append('line')
					.attr('x1', x(a.year))
					.attr('y1', y(a.value))
					.attr('x2', x(b.year))
					.attr('y2', y(b.value))
					.attr('stroke', gap ? colors.coralMid : colour)
					.attr('stroke-width', gap ? 1.5 : spacing.strokeWidth)
					.attr('stroke-dasharray', gap ? '2 5' : null)
					.attr('stroke-linecap', 'round');
			}
		};
		series(paid, colors.sky);
		series(asked, colors.coral);

		// One group per year: gap bar, dots, gap label and a hit area
		const yearG = svg
			.append('g')
			.selectAll('g')
			.data(years)
			.join('g')
			.attr('tabindex', 0)
			.attr('role', 'button')
			.attr('aria-label', (/** @type {Year} */ d) => describe(d))
			.style('cursor', 'pointer')
			.style('outline', 'none');

		yearG
			.append('rect')
			.attr('x', (/** @type {Year} */ d) => x(d.year - 0.5))
			.attr('y', TOP)
			.attr('width', x(1) - x(0))
			.attr('height', AXIS - TOP)
			.attr('fill', 'transparent');

		const gapG = yearG.filter((/** @type {Year} */ d) => d.asked !== null && d.paid !== null);
		gapG
			.append('rect')
			.attr('x', (/** @type {Year} */ d) => x(d.year) - 4)
			.attr('y', (/** @type {Year} */ d) => y(/** @type {number} */ (d.asked)))
			.attr('width', 8)
			.attr(
				'height',
				(/** @type {Year} */ d) =>
					y(/** @type {number} */ (d.paid)) - y(/** @type {number} */ (d.asked))
			)
			.attr('rx', spacing.cornerRadius)
			.attr('fill', colors.coralPale);
		gapG
			.append('text')
			.attr(
				'x',
				(/** @type {Year} */ d) =>
					x(d.year) + (d.year === latest.year ? 1 : -1) * (spacing.labelPad + 4)
			)
			.attr(
				'y',
				(/** @type {Year} */ d) =>
					(y(/** @type {number} */ (d.paid)) + y(/** @type {number} */ (d.asked))) / 2 + 5
			)
			.attr('text-anchor', (/** @type {Year} */ d) => (d.year === latest.year ? 'start' : 'end'))
			.style('font-size', `${type.annotation}px`)
			.style('font-weight', 500)
			.style('fill', colors.coral)
			.style('paint-order', 'stroke')
			.style('stroke', colors.canvas)
			.style('stroke-width', '4px')
			.text(
				(/** @type {Year} */ d) =>
					`+${eur(/** @type {number} */ (d.asked) - /** @type {number} */ (d.paid))}`
			);

		yearG
			.filter((/** @type {Year} */ d) => d.paid !== null)
			.append('circle')
			.attr('class', 'dot')
			.attr('cx', (/** @type {Year} */ d) => x(d.year))
			.attr('cy', (/** @type {Year} */ d) => y(/** @type {number} */ (d.paid)))
			.attr('r', spacing.dotRadius)
			.attr('fill', colors.sky)
			.attr('stroke', colors.canvas)
			.attr('stroke-width', 1.5);
		yearG
			.filter((/** @type {Year} */ d) => d.asked !== null)
			.append('circle')
			.attr('class', 'dot')
			.attr('cx', (/** @type {Year} */ d) => x(d.year))
			.attr('cy', (/** @type {Year} */ d) => y(/** @type {number} */ (d.asked)))
			.attr('r', spacing.dotRadius + 1)
			.attr('fill', colors.coral)
			.attr('stroke', colors.canvas)
			.attr('stroke-width', 1.5);

		// Direct labels for the two series, the latest values and the missing years
		const labels = svg.append('g').style('pointer-events', 'none');
		/** @param {number} lx @param {number} ly @param {string} text @param {string} fill @param {string} [anchor] */
		const label = (lx, ly, text, fill, anchor = 'start') =>
			labels
				.append('text')
				.attr('x', lx)
				.attr('y', ly)
				.attr('text-anchor', anchor)
				.style('font-size', `${type.annotation}px`)
				.style('fill', fill)
				.style('paint-order', 'stroke')
				.style('stroke', colors.canvas)
				.style('stroke-width', '4px')
				.text(text);
		const askedFirst = asked[0];
		label(x(askedFirst.year) - 6, y(askedFirst.value) - 34, 'Asked of new tenants', colors.coral);
		const paid2015 = paidBy.get(2015);
		if (paid2015 === undefined) throw new Error('No paid rent for 2015 to hang the label on');
		label(x(2015), y(paid2015) + 26, 'Paid by all tenants', colors.sky);
		label(
			(x(2013) + x(2020)) / 2,
			y(14),
			'Dotted: years with no figure found',
			colors.slate,
			'middle'
		);
		const lastAsked = asked[asked.length - 1];
		const lastPaid = paid[paid.length - 1];
		label(x(lastAsked.year) + 10, y(lastAsked.value) - 10, eur(lastAsked.value), colors.coral);
		label(x(lastPaid.year) + 9, y(lastPaid.value) + 5, eur(lastPaid.value), colors.sky);

		// Selection, as in the other charts
		/** @type {Element | null} */
		let active = null;
		const clearSelection = () => {
			active = null;
			yearG.attr('opacity', 1);
			yearG.selectAll('.dot').attr('stroke', colors.canvas);
			box.clear();
		};
		yearG.on(
			'click.databox touchstart.databox keydown.databox',
			(/** @type {any} */ event, /** @type {Year} */ d) => {
				if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
				event.preventDefault();
				event.stopPropagation();
				const node = event.currentTarget;
				const same = active === node;
				clearSelection();
				if (same) return;
				active = node;
				yearG.attr('opacity', 0.25);
				d3.select(node).attr('opacity', 1).selectAll('.dot').attr('stroke', colors.ink);
				box.show(
					{
						year: String(d.year),
						asked: d.asked === null ? 'not found' : eur(d.asked),
						paid: d.paid === null ? 'not shown' : eur(d.paid),
						gap: d.asked === null || d.paid === null ? '–' : `+${eur(d.asked - d.paid)}`
					},
					d.asked === null ? colors.sky : colors.coral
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
				{ key: 'year', label: 'Year' },
				{ key: 'asked', label: 'Asking rent, € per m² (Arbeiterkammer)' },
				{ key: 'paid', label: 'Rent paid, € per m² (Mikrozensus)' },
				{ key: 'gap', label: 'Gap, € per m²' }
			],
			rows: years.map((d) => ({
				year: d.year,
				asked: d.asked === null ? 'not found' : d.asked.toFixed(2),
				paid: d.paid === null ? 'not shown' : d.paid.toFixed(1),
				gap: d.asked === null || d.paid === null ? '' : (d.asked - d.paid).toFixed(1)
			}))
		});
	}

	/** @param {Year} d */
	function describe(d) {
		const a = d.asked === null ? 'no asking-rent figure found' : `asked ${eur(d.asked)} per m²`;
		const p = d.paid === null ? 'rents paid not shown' : `paid ${eur(d.paid)} per m²`;
		return `${d.year}: ${a}, ${p}`;
	}
</script>

<div bind:this={container} />
