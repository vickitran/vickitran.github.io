// vl chart utilities
// Import what you need:
//   import { createSvg, createDataBox, addFurniture, addDataBox, addA11yTable } from '$lib/chartUtils/utils.js'

import * as d3 from 'd3';
import { colors, type, spacing, furniture } from './theme.js';

// The narrowest a graphic is drawn before its box scrolls sideways instead.
const MIN_WIDTH = 720;

// ---------------------------------------------------------------------------
// reveal: hold a chart's motion until it is scrolled into view
// ---------------------------------------------------------------------------
function reveal(node) {
	node.classList.add('vl-wait');
	const observer = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting || !node.parentNode) return;
			node.classList.remove('vl-wait');
			node.parentNode.dataset.vlSeen = 'true';
			observer.disconnect();
		},
		{ threshold: 0.15 }
	);
	observer.observe(node);
}

// ---------------------------------------------------------------------------
// createSvg: standard SVG container with viewBox, a11y, and canvas styling
// ---------------------------------------------------------------------------
export function createSvg(container, { width, height, ariaLabel }) {
	container.classList.add('vl-chart');
	const scroll = d3.select(container).append('div').attr('class', 'vl-scroll');
	// A redraw after an interaction should not replay the motion.
	if (container.dataset.vlSeen) scroll.classed('vl-still', true);
	else reveal(scroll.node());

	return scroll
		.append('svg')
		.attr('viewBox', `0 0 ${width} ${height}`)
		.attr('role', 'img')
		.attr('aria-label', ariaLabel)
		.style('background', colors.canvas)
		.style('font-family', type.sans)
		.style('width', '100%')
		.style('min-width', `${Math.min(MIN_WIDTH, width)}px`)
		.style('max-width', `${Math.max(width, 1080)}px`)
		.style('height', 'auto');
}

// ---------------------------------------------------------------------------
// addFurniture: title, subtitle and source as HTML around the graphic
// "Day 4: Slope - A title" becomes a small "Day 4, Slope" line above "A title".
// The space the old SVG titles took is cropped off with the viewBox.
// ---------------------------------------------------------------------------
const HEAD_CROP = 48;
const FOOT_CROP = 26;

export function addFurniture(
	svg,
	{
		width = 800,
		height = 500,
		title = '',
		subtitle = '',
		source = '',
		// Footer words, for charts shown in another language.
		labels = { source: furniture.footnote.prefix, chart: 'Chart: ' }
	} = {}
) {
	const scroll = svg.node().parentNode;
	const container = scroll.parentNode;

	const head = d3.select(container).insert('div', () => scroll).attr('class', 'vl-head');
	const day = title.match(/^(Day \d+)(?::\s*|\s+-\s+)(.+?)(?:\s+[-\u2013\u2014]|:)\s+(.+)$/);
	if (day) head.append('p').attr('class', 'vl-kind').text(`${day[1]}, ${day[2]}`);
	if (title) head.append('p').attr('class', 'vl-title').text(day ? day[3] : title);
	if (subtitle) head.append('p').attr('class', 'vl-deck').text(subtitle);

	const foot = source
		? `${labels.source}${source.replace(/\.$/, '')}. ${labels.chart}`
		: labels.chart;
	d3.select(container)
		.append('p')
		.attr('class', 'vl-foot')
		.text(foot + furniture.byline.text);

	svg.attr('viewBox', `0 ${HEAD_CROP} ${width} ${height - HEAD_CROP - FOOT_CROP}`);

	return head;
}

// ---------------------------------------------------------------------------
// addA11yTable — visually hidden HTML table for screen readers
// ---------------------------------------------------------------------------
export function addA11yTable(svgNode, { caption = '', columns = [], rows = [] } = {}) {
	const container = svgNode.parentNode;
	if (!container) return;

	const prev = container.querySelector('.vl-a11y-table');
	if (prev) prev.remove();

	const wrapper = document.createElement('div');
	wrapper.className = 'vl-a11y-table';
	wrapper.setAttribute('aria-hidden', 'false');
	Object.assign(wrapper.style, {
		position: 'absolute',
		width: '1px',
		height: '1px',
		overflow: 'hidden',
		clip: 'rect(0,0,0,0)',
		whiteSpace: 'nowrap',
		border: '0'
	});

	const table = document.createElement('table');

	if (caption) {
		const cap = document.createElement('caption');
		cap.textContent = caption;
		table.appendChild(cap);
	}

	const thead = document.createElement('thead');
	const headerRow = document.createElement('tr');
	columns.forEach(({ label }) => {
		const th = document.createElement('th');
		th.scope = 'col';
		th.textContent = label;
		headerRow.appendChild(th);
	});
	thead.appendChild(headerRow);
	table.appendChild(thead);

	const tbody = document.createElement('tbody');
	rows.forEach((row) => {
		const tr = document.createElement('tr');
		columns.forEach(({ key }) => {
			const td = document.createElement('td');
			td.textContent = row[key] ?? '';
			tr.appendChild(td);
		});
		tbody.appendChild(tr);
	});
	table.appendChild(tbody);
	wrapper.appendChild(table);

	if (getComputedStyle(container).position === 'static') {
		container.style.position = 'relative';
	}

	container.appendChild(wrapper);
	return wrapper;
}

// ---------------------------------------------------------------------------
// createDataBox — lower-level data box for charts with custom value formatting
// Usage:
//   const box = createDataBox(svg, { width, fields: [{ key, label }], y, prompt })
//   box.show({ key: 'formatted value', ... }, accentColor)
//   box.clear()
//   box.btnG.on('click', handler)   // wire your own clear handler
// ---------------------------------------------------------------------------
export function createDataBox(
	svg,
	{
		width = 800,
		fields = [],
		y = 72,
		prompt = 'Tap a data point to explore',
		// The clear button's words, for charts shown in another language.
		clear = { text: 'clear ✕', ariaLabel: 'Clear selection', width: 54 }
	} = {}
) {
	const L = spacing.marginDefault.left;
	const PAD_X = 14;
	const PAD_Y = 8;
	const KEY_SIZE = 11;
	const VAL_SIZE = 15;
	const BOX_H = KEY_SIZE + 4 + VAL_SIZE + PAD_Y * 2;

	const g = svg
		.append('g')
		.attr('class', 'vl-databox')
		.attr('transform', `translate(${L}, ${y})`);

	const bgRect = g
		.append('rect')
		.attr('height', BOX_H)
		.attr('rx', 4)
		.attr('fill', '#f3f6f8')
		.style('opacity', 0);

	const accentBar = g
		.append('rect')
		.attr('width', 4)
		.attr('height', BOX_H)
		.attr('rx', 2)
		.attr('fill', colors.ink)
		.style('opacity', 0);

	const promptEl = g
		.append('text')
		.attr('x', PAD_X)
		.attr('y', BOX_H / 2 + 4)
		.style('font-family', type.sans)
		.style('font-size', '13px')
		.style('fill', colors.slate)
		.style('font-style', 'italic')
		.text(prompt);

	const fieldGroups = [];
	fields.forEach((f, i) => {
		const fg = g.append('g').style('opacity', 0);
		let sep = null;
		if (i > 0) {
			sep = fg
				.append('rect')
				.attr('y', PAD_Y)
				.attr('width', 1)
				.attr('height', BOX_H - PAD_Y * 2)
				.attr('fill', '#c3ccd2');
		}
		const keyEl = fg
			.append('text')
			.attr('y', PAD_Y + KEY_SIZE)
			.style('font-family', type.sans)
			.style('font-size', `${KEY_SIZE}px`)
			.style('fill', colors.slate)
			.style('letter-spacing', '0.06em')
			.text(f.label);
		const valEl = fg
			.append('text')
			.attr('y', PAD_Y + KEY_SIZE + 4 + VAL_SIZE)
			.style('font-family', type.sans)
			.style('font-size', `${VAL_SIZE}px`)
			.style('font-weight', 500)
			.style('fill', colors.ink)
			.text('');
		fieldGroups.push({ key: f.key, fg, sep, keyEl, valEl });
	});

	function reflow() {
		let cursor = PAD_X;
		fieldGroups.forEach(({ sep, keyEl, valEl }, i) => {
			if (i > 0) {
				sep.attr('x', cursor);
				cursor += 1 + 12;
			}
			keyEl.attr('x', cursor);
			valEl.attr('x', cursor);
			cursor +=
				Math.max(keyEl.node().getComputedTextLength(), valEl.node().getComputedTextLength()) +
				PAD_X;
		});
		bgRect.attr('width', cursor + 4);
		accentBar.attr('x', cursor);
	}

	// Clear button
	const BTN_W = clear.width;
	const BTN_H = 18;
	const BTN_X = width - spacing.marginDefault.right - BTN_W;
	const BTN_Y = y + (BOX_H - BTN_H) / 2;

	const btnG = svg
		.append('g')
		.attr('transform', `translate(${BTN_X}, ${BTN_Y})`)
		.style('cursor', 'pointer')
		.style('opacity', 0)
		.style('pointer-events', 'none')
		.attr('role', 'button')
		.attr('tabindex', 0)
		.attr('aria-label', clear.ariaLabel);

	btnG
		.append('rect')
		.attr('width', BTN_W)
		.attr('height', BTN_H)
		.attr('rx', 3)
		.attr('fill', 'none')
		.attr('stroke', colors.slate)
		.attr('stroke-width', 1)
		.attr('stroke-dasharray', '3,2');

	btnG
		.append('text')
		.attr('x', BTN_W / 2)
		.attr('y', 12)
		.attr('text-anchor', 'middle')
		.style('font-family', type.sans)
		.style('font-size', '14px')
		.style('fill', colors.slate)
		.text(clear.text);

	return {
		show(values, color) {
			promptEl.style('opacity', 0);
			bgRect.style('opacity', 1);
			accentBar.attr('fill', color ?? colors.ink).style('opacity', 1);
			fieldGroups.forEach(({ key, fg, valEl }) => {
				valEl.text(values[key] ?? '');
				if (color) valEl.style('fill', color);
				fg.style('opacity', 1);
			});
			reflow();
			btnG.style('opacity', 1).style('pointer-events', 'all');
		},

		setColor(color) {
			fieldGroups.forEach(({ valEl }) => valEl.style('fill', color));
			accentBar.attr('fill', color);
		},

		clear() {
			promptEl.style('opacity', 1);
			bgRect.style('opacity', 0);
			accentBar.attr('fill', colors.ink).style('opacity', 0);
			fieldGroups.forEach(({ fg, valEl }) => {
				fg.style('opacity', 0);
				valEl.style('fill', colors.ink);
			});
			btnG.style('opacity', 0).style('pointer-events', 'none');
		},

		btnG,
		height: BOX_H
	};
}

// ---------------------------------------------------------------------------
// addDataBox — interactive data callout with accent bar, field labels, clear btn
// Usage:
//   const box = addDataBox(svg, { width, height, fields, total, y })
//   box.bind(leafSelection, d => d.data, d => colorScale(d.data.group))
// ---------------------------------------------------------------------------
export function addDataBox(
	svg,
	{
		width = 800,
		height = 500,
		fields = ['name', 'group', 'value', 'pct'],
		total = null,
		y = 80
	} = {}
) {
	const L = spacing.marginDefault.left;
	const BAR_W = 4;
	const PAD_X = 12;
	const PAD_Y = 6;
	const SEP_W = 1;
	const SEP_GAP = 10;
	const KEY_SIZE = 11;
	const VAL_SIZE = 14;
	const BOX_H = KEY_SIZE + 2 + VAL_SIZE + PAD_Y * 2;
	const BOX_Y = y - PAD_Y;

	// Live region for screen reader announcements
	const liveRegion = document.createElement('div');
	liveRegion.setAttribute('aria-live', 'polite');
	liveRegion.setAttribute('aria-atomic', 'true');
	Object.assign(liveRegion.style, {
		position: 'absolute',
		width: '1px',
		height: '1px',
		overflow: 'hidden',
		clip: 'rect(0,0,0,0)',
		whiteSpace: 'nowrap',
		border: '0'
	});
	const svgParent = svg.node().parentNode;
	if (svgParent) {
		if (getComputedStyle(svgParent).position === 'static') {
			svgParent.style.position = 'relative';
		}
		svgParent.appendChild(liveRegion);
	}

	const g = svg
		.append('g')
		.attr('class', 'vl-databox')
		.attr('transform', `translate(${L}, ${BOX_Y})`);

	const bgRect = g
		.append('rect')
		.attr('x', 0)
		.attr('y', 0)
		.attr('height', BOX_H)
		.attr('fill', '#f3f6f8')
		.style('opacity', 0);

	const accentBar = g
		.append('rect')
		.attr('x', 9999)
		.attr('y', 0) // off-screen until reflow positions it on the right
		.attr('width', BAR_W)
		.attr('height', BOX_H)
		.attr('rx', 1)
		.attr('fill', colors.ink)
		.style('opacity', 0);

	const prompt = g
		.append('text')
		.attr('x', PAD_X)
		.attr('y', BOX_H / 2 + 4)
		.style('font-family', type.sans)
		.style('font-size', '13px')
		.style('fill', colors.slate)
		.style('font-style', 'italic')
		.text('Tap a data point to explore');

	const fieldGroups = [];
	fields.forEach((field, i) => {
		const fg = g.append('g').style('opacity', 0);
		let sep = null;
		if (i > 0) {
			sep = fg
				.append('rect')
				.attr('y', PAD_Y)
				.attr('width', SEP_W)
				.attr('height', BOX_H - PAD_Y * 2)
				.attr('fill', '#c3ccd2');
		}
		const keyEl = fg
			.append('text')
			.attr('y', PAD_Y + KEY_SIZE)
			.style('font-family', type.sans)
			.style('font-size', `${KEY_SIZE}px`)
			.style('fill', colors.slate)
			.style('letter-spacing', '0.06em')
			.text(field === 'pct' ? 'share' : field);
		const valEl = fg
			.append('text')
			.attr('y', PAD_Y + KEY_SIZE + 3 + VAL_SIZE)
			.style('font-family', type.sans)
			.style('font-size', `${VAL_SIZE}px`)
			.style('font-weight', 500)
			.style('fill', colors.ink)
			.text('');
		fieldGroups.push({ field, fg, sep, keyEl, valEl });
	});

	function reflow() {
		let cursor = PAD_X;
		fieldGroups.forEach(({ sep, keyEl, valEl }, i) => {
			if (i > 0) {
				sep.attr('x', cursor);
				cursor += SEP_W + SEP_GAP;
			}
			keyEl.attr('x', cursor);
			valEl.attr('x', cursor);
			cursor +=
				Math.max(keyEl.node().getComputedTextLength(), valEl.node().getComputedTextLength()) +
				PAD_X;
		});
		bgRect.attr('width', cursor + BAR_W);
		accentBar.attr('x', cursor);
	}

	// Clear button
	const BTN_W = 54;
	const BTN_H = 18;
	const BTN_X = width - spacing.marginDefault.right - BTN_W;
	const BTN_Y = BOX_Y + (BOX_H - BTN_H) / 2;

	const btnG = svg
		.append('g')
		.attr('transform', `translate(${BTN_X}, ${BTN_Y})`)
		.style('cursor', 'pointer')
		.style('opacity', 0)
		.style('pointer-events', 'none');

	btnG
		.append('rect')
		.attr('width', BTN_W)
		.attr('height', BTN_H)
		.attr('rx', 3)
		.attr('fill', 'none')
		.attr('stroke', colors.slate)
		.attr('stroke-width', 1)
		.attr('stroke-dasharray', '3,2');

	btnG
		.append('text')
		.attr('x', BTN_W / 2)
		.attr('y', 12)
		.attr('text-anchor', 'middle')
		.style('font-family', type.sans)
		.style('font-size', '14px')
		.style('fill', colors.slate)
		.text('clear ✕');

	const box = {
		show(d) {
			prompt.style('opacity', 0);
			accentBar.style('opacity', 1);
			bgRect.style('opacity', 1);

			const announceParts = [];
			fieldGroups.forEach(({ field, fg, valEl }) => {
				let val = '';
				if (field === 'pct' && total != null) {
					val = `${((d.value / total) * 100).toFixed(1)}%`;
					announceParts.push(`share: ${val}`);
				} else if (field === 'value') {
					val = typeof d.value === 'number' ? d.value.toLocaleString() : d.value ?? '';
					announceParts.push(`value: ${val}`);
				} else {
					val = d[field] ?? '';
					announceParts.push(`${field}: ${val}`);
				}
				valEl.text(val);
				fg.style('opacity', 1);
			});

			reflow();
			btnG.style('opacity', 1).style('pointer-events', 'all');
			liveRegion.textContent = announceParts.join(', ');
		},

		setColor(color) {
			fieldGroups.forEach(({ valEl }) => valEl.style('fill', color));
			accentBar.attr('fill', color);
		},

		clear() {
			prompt.style('opacity', 1);
			accentBar.attr('fill', colors.ink).style('opacity', 0);
			bgRect.style('opacity', 0);
			fieldGroups.forEach(({ fg, valEl }) => {
				fg.style('opacity', 0);
				valEl.style('fill', colors.ink);
			});
			btnG.style('opacity', 0).style('pointer-events', 'none');
			liveRegion.textContent = 'Selection cleared';
		},

		bind(selection, dataFn = (d) => d, colorFn = null) {
			let active = null;
			let overlayRect = null;

			function reset() {
				active = null;
				if (overlayRect) {
					overlayRect.remove();
					overlayRect = null;
				}
				selection.selectAll('rect.vl-selection-overlay').remove();
				// Restore all tiles
				selection.style('opacity', null);
				box.clear();
			}

			function select(node, d) {
				active = node;
				const sel = d3.select(node);

				if (overlayRect) {
					overlayRect.remove();
					overlayRect = null;
				}
				selection.selectAll('rect.vl-selection-overlay').remove();

				// Dim all tiles, then restore the selected one
				selection.style('opacity', 0.3);
				sel.style('opacity', 1);

				const tileRectNode = sel.select('rect').node();
				const tileW = +tileRectNode.getAttribute('width');
				const tileH = +tileRectNode.getAttribute('height');
				const tileRx = +tileRectNode.getAttribute('rx') || 3;

				overlayRect = sel
					.append('rect')
					.attr('class', 'vl-selection-overlay')
					.attr('x', tileW - 12)
					.attr('width', 12)
					.attr('height', tileH)
					.attr('rx', tileRx)
					.attr('fill', 'rgba(28,43,26,0.75)')
					.attr('pointer-events', 'none')
					.node();

				box.show(dataFn(d));
				if (colorFn) box.setColor(colorFn(d));
			}

			selection
				.attr('role', 'button')
				.attr('tabindex', 0)
				.attr('aria-label', (d) => {
					const data = dataFn(d);
					const pct = total ? ` ${((data.value / total) * 100).toFixed(1)} percent` : '';
					return `${data.name ?? ''}, ${data.group ?? ''}, value ${
						data.value?.toLocaleString() ?? ''
					}${pct}`;
				})
				.style('cursor', 'pointer')
				.style('outline', 'none')
				.style('-webkit-tap-highlight-color', 'transparent')
				.on('click.databox touchstart.databox keydown.databox', function (event, d) {
					if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
					if (event.type === 'keydown') event.preventDefault();
					event.stopPropagation();
					active === this ? reset() : select(this, d);
				});

			svg.on('click.databox touchstart.databox', () => reset());

			btnG
				.attr('role', 'button')
				.attr('tabindex', 0)
				.attr('aria-label', 'Clear selection')
				.on('click.databox touchstart.databox keydown.databox', function (event) {
					if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
					event.stopPropagation();
					reset();
				});

			return box;
		}
	};

	return box;
}
