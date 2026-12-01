<script>
	import { onMount } from 'svelte';
	import * as d3 from 'd3';
	import { colors, categorical, type, spacing } from '$lib/chartUtils/theme.js';
	import { createSvg, addFurniture, addA11yTable, createDataBox } from '$lib/chartUtils/utils.js';

	// --- Props ---
	/**
	 * data: Array of objects. Each object should have:
	 *   - a key matching `xKey` (Date or parseable date string, or number)
	 *   - one or more keys matching entries in `series`
	 *
	 * series: Array of { key: string, label: string, color?: string }
	 *   - key: the data field to plot
	 *   - label: human-readable name for legend & a11y table
	 *   - color: optional hex override; defaults to categorical palette order
	 *
	 * Example single series:
	 *   data = [{ date: new Date('2020-01'), value: 120 }, ...]
	 *   series = [{ key: 'value', label: 'EPU Index' }]
	 *
	 * Example multi-series:
	 *   data = [{ date: new Date('2020-01'), factiva: 120, proquest: 95 }, ...]
	 *   series = [
	 *     { key: 'factiva', label: 'Factiva' },
	 *     { key: 'proquest', label: 'ProQuest' }
	 *   ]
	 */
	export let data = [];
	export let series = [{ key: 'value', label: 'Value' }];
	export let xKey = 'date';

	// Chart metadata
	export let title = 'Day 24: South China Morning Post - China EPU Index';
	export let subtitle = 'One sentence of context';
	export let source = 'Source name';

	// Layout
	export let width = 960;
	export let height = 520;

	// X-axis: 'time' | 'linear' | 'band'
	export let xType = 'time';

	// Optional: override y-axis min (e.g. 0 to force zero baseline)
	export let yMin = undefined;

	// Optional: format functions
	export let xTickFormat = undefined; // d3 format string or function
	export let yTickFormat = undefined; // d3 format string or function

	let container;

	onMount(() => {
		draw();
	});

	// Redraw when props change
	$: if (container && data?.length) draw();

	function draw() {
		if (!container || !data?.length || !series?.length) return;
		d3.select(container).selectAll('*').remove();

		// --- Layout ---
		const TITLE_H = 136; // title + subtitle + databox (matches Mozart)
		const FOOTER_H = 30;
		const L = spacing.marginDefault.left;
		const R = spacing.marginDefault.right;
		const T = TITLE_H;
		const B = spacing.marginDefault.bottom + FOOTER_H;
		const chartW = width - L - R;
		const chartH = height - T - B;

		// --- Colour map ---
		const colorOf = (s, i) => s.color ?? categorical[i % categorical.length];

		// --- Scales ---
		let x;
		if (xType === 'time') {
			x = d3
				.scaleTime()
				.domain(d3.extent(data, (d) => d[xKey]))
				.range([0, chartW]);
		} else {
			x = d3
				.scaleLinear()
				.domain(d3.extent(data, (d) => d[xKey]))
				.range([0, chartW]);
		}

		const allValues = series.flatMap((s) => data.map((d) => d[s.key]).filter((v) => v != null));
		const yDomainMin = yMin !== undefined ? yMin : d3.min(allValues);
		const yDomainMax = d3.max(allValues);
		const yPad = (yDomainMax - yDomainMin) * 0.06;

		const y = d3
			.scaleLinear()
			.domain([yDomainMin - yPad, yDomainMax + yPad])
			.range([chartH, 0])
			.nice();

		// --- SVG ---
		const svg = createSvg(container, {
			width,
			height,
			ariaLabel: `${title} — line chart`
		});

		// --- Furniture ---
		addFurniture(svg, { width, height, title, subtitle, source });

		// --- DataBox ---
		const xFmt = xType === 'time' ? d3.timeFormat('%b %Y') : String;
		const boxFields = [
			{ key: 'xVal', label: xType === 'time' ? 'DATE' : String(xKey).toUpperCase() },
			...series.map((s) => ({ key: s.key, label: s.label.toUpperCase() }))
		];
		const box = createDataBox(svg, { width, fields: boxFields, y: 74 });

		// Show first data point by default
		const firstRow = data[0];
		if (firstRow) {
			const firstVals = { xVal: xFmt(firstRow[xKey]) };
			series.forEach((s) => {
				firstVals[s.key] = firstRow[s.key] != null ? firstRow[s.key].toFixed(1) : '–';
			});
			box.show(firstVals, colorOf(series[0], 0));
		}

		// --- Chart group ---
		const g = svg.append('g').attr('transform', `translate(${L}, ${T})`);

		// --- Grid lines ---
		const yTicks = y.ticks(6);
		g.selectAll('.vl-grid')
			.data(yTicks)
			.join('line')
			.attr('class', 'vl-grid')
			.attr('x1', 0)
			.attr('x2', chartW)
			.attr('y1', (d) => y(d))
			.attr('y2', (d) => y(d))
			.attr('stroke', colors.gridLine)
			.attr('stroke-width', spacing.gridWidth);

		// --- X axis ---
		const xFmtFn =
			typeof xTickFormat === 'function'
				? xTickFormat
				: xTickFormat
				? d3.timeFormat(xTickFormat)
				: undefined;

		const xAxis = d3.axisBottom(x).tickSize(0).tickPadding(spacing.labelPad);
		if (xFmtFn) xAxis.tickFormat(xFmtFn);

		g.append('g')
			.attr('transform', `translate(0, ${chartH})`)
			.call(xAxis)
			.call((ax) => ax.select('.domain').remove())
			.selectAll('text')
			.style('font-family', type.sans)
			.style('font-size', '14px')
			.style('fill', colors.slate);

		// --- Y axis ---
		const yFmtFn =
			typeof yTickFormat === 'function'
				? yTickFormat
				: yTickFormat
				? d3.format(yTickFormat)
				: undefined;

		const yAxis = d3.axisLeft(y).tickValues(yTicks).tickSize(0).tickPadding(spacing.labelPad);
		if (yFmtFn) yAxis.tickFormat(yFmtFn);

		g.append('g')
			.call(yAxis)
			.call((ax) => ax.select('.domain').remove())
			.selectAll('text')
			.style('font-family', type.sans)
			.style('font-size', '14px')
			.style('fill', colors.slate);

		// --- Lines ---
		series.forEach((s, i) => {
			const s_key = s.key;
			const c = colorOf(s, i);

			const line = d3
				.line()
				.x((d) => x(d[xKey]))
				.y((d) => y(d[s_key]))
				.defined((d) => d[s_key] != null)
				.curve(d3.curveMonotoneX);

			g.append('path')
				.datum(data.filter((d) => d[s_key] != null))
				.attr('fill', 'none')
				.attr('stroke', c)
				.attr('stroke-width', spacing.strokeWidth)
				.attr('d', line);
		});

		// --- Hover interaction ---
		const bisect = d3.bisector((d) => d[xKey]).center;

		const hoverLine = g
			.append('line')
			.attr('y1', 0)
			.attr('y2', chartH)
			.attr('stroke', colors.slate)
			.attr('stroke-width', 1)
			.attr('stroke-dasharray', '3 3')
			.attr('opacity', 0);

		const dots = series.map((s, i) =>
			g
				.append('circle')
				.attr('r', spacing.dotRadius)
				.attr('fill', colorOf(s, i))
				.attr('stroke', colors.canvas)
				.attr('stroke-width', 2)
				.attr('opacity', 0)
		);

		g.append('rect')
			.attr('width', chartW)
			.attr('height', chartH)
			.attr('fill', 'none')
			.attr('pointer-events', 'all')
			.on('mousemove touchmove', (event) => {
				const [mx] = d3.pointer(event, g.node());
				const idx = bisect(data, x.invert(mx));
				const d = data[Math.max(0, Math.min(idx, data.length - 1))];
				if (!d) return;

				const xPos = x(d[xKey]);
				hoverLine.attr('x1', xPos).attr('x2', xPos).attr('opacity', 1);
				dots.forEach((dot, i) => {
					const val = d[series[i].key];
					if (val != null) dot.attr('cx', xPos).attr('cy', y(val)).attr('opacity', 1);
					else dot.attr('opacity', 0);
				});

				const vals = { xVal: xFmt(d[xKey]) };
				series.forEach((s) => {
					vals[s.key] = d[s.key] != null ? d[s.key].toFixed(1) : '–';
				});
				box.show(vals, colorOf(series[0], 0));
			})
			.on('mouseleave touchend', () => {
				hoverLine.attr('opacity', 0);
				dots.forEach((dot) => dot.attr('opacity', 0));
				// Reset to first data point
				const firstVals = { xVal: xFmt(firstRow[xKey]) };
				series.forEach((s) => {
					firstVals[s.key] = firstRow[s.key] != null ? firstRow[s.key].toFixed(1) : '–';
				});
				box.show(firstVals, colorOf(series[0], 0));
			});

		// --- A11y table ---
		const columns = [xKey, ...series.map((s) => s.label)];
		const rows = data.slice(0, 500).map((d) => {
			const row = { [xKey]: String(d[xKey]) };
			series.forEach((s) => {
				row[s.label] = d[s.key] != null ? d[s.key].toFixed(1) : '–';
			});
			return row;
		});
		addA11yTable(svg.node(), {
			caption: `${title} — data table`,
			columns,
			rows
		});
	}
</script>

<div bind:this={container} style="position: relative; width: 100%; margin: 2rem 0;" />
