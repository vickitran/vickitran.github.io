// Chart style: pure white, Newsreader, five clear colours, hairline grids.
// Import what you need: import { colors, type, spacing } from '$lib/chartUtils/theme.js'

export const colors = {
	ink: '#1d2429',
	canvas: '#ffffff',

	sky: '#1f86cc',
	skyMid: '#69aedd',
	skyLight: '#a8d0ec',
	skyPale: '#e3f0f9',

	coral: '#ea5f52',
	coralMid: '#f0897f',
	coralLight: '#f6b6af',
	coralPale: '#fdebe9',

	lilac: '#8a6bd1',
	butter: '#e0a21a',
	lagoon: '#0f9aa0',

	slate: '#5d686f', // secondary text
	mist: '#c3ccd2', // context marks
	box: '#f3f6f8', // readout background

	highlight: '#ea5f52',
	uncertain: '#5d686f',
	gridLine: '#e6eaed'
};

// Use in this order. Neighbours were checked for colour-blind readers; only butter is
// below 3:1 on white, so every series needs a label. Never add a sixth: use mist.
export const categorical = [colors.sky, colors.coral, colors.lilac, colors.butter, colors.lagoon];

// Only for charts that must tell more than five groups apart and also label them.
export const categoricalWide = [...categorical, '#69aedd', '#f0a39b', '#b9a4e6', '#efc773', '#6cc3c7'];

const serif = "'Newsreader', Georgia, serif";

export const type = {
	serif,
	sans: serif, // charts are set in one family
	mono: "'JetBrains Mono', 'Fira Mono', monospace",
	chartTitle: 18,
	chartSubtitle: 15,
	axisLabel: 14,
	annotation: 14,
	footnote: 14,
	regular: 400,
	medium: 500
};

export const spacing = {
	marginDefault: { top: 32, right: 56, bottom: 48, left: 56 },
	marginWide: { top: 32, right: 48, bottom: 48, left: 56 },
	marginTight: { top: 24, right: 16, bottom: 40, left: 48 },
	labelPad: 8,
	titlePad: 16,
	annotPad: 6,
	cornerRadius: 3,
	dotRadius: 4.5,
	strokeWidth: 2.25,
	gridWidth: 1,
	axisWidth: 1
};

export const furniture = {
	title: { font: serif, size: 18, weight: 400, color: colors.ink, leading: 1.14 },
	subtitle: { font: serif, size: 15, weight: 400, color: '#4d585f', leading: 1.4 },
	footnote: { font: serif, size: 14, weight: 400, color: colors.slate, prefix: 'Source: ' },
	byline: { font: serif, size: 14, weight: 400, color: colors.slate, text: 'Victoria Labmayr' }
};
