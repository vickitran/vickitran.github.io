// The granny squares on the homepage blanket. Each existing post has its own square.
// A new post takes the next spare, in the order posts were published.

export type Square = { image: string; wool: string; color: string };

const SQUARES: Record<string, Square> = {
	'2025-reading-wrap': { image: 'sq-reading', wool: 'straw, plum, lilac and cream', color: '#6b4560' },
	'teaching-ai-analytics-work-vol-1': { image: 'sq-ai', wool: 'rust, straw, mustard, ink and slate', color: '#22343f' },
	'notes-from-ova': { image: 'sq-ova', wool: 'ink, lake, snow, sky and denim', color: '#5b8fae' },
	'raverly-data': { image: 'sq-ravelry', wool: 'rose, cream, madder, blush and plum', color: '#a83a4b' },
	'30-day-chart-challenge-2026': { image: 'sq-charts', wool: 'mustard, madder, cream, denim and sage', color: '#d29a3a' },
	'stuff-i-use': { image: 'sq-stuff', wool: 'oat, rust, blush and cream', color: '#b5633b' },
	'nasa-landsat-name': { image: 'sq-landsat', wool: 'lake, moss, straw, sage and fir', color: '#6f8b5c' },
	'writing-with-claude-toronto': { image: 'sq-writing', wool: 'sage, cream, blush, moss and fir', color: '#9db08d' },
	'toronto-local-body': { image: 'sq-toronto', wool: 'madder, cream, slate, mist and denim', color: '#35546f' }
};

const SPARES: Square[] = [
	{ image: 'sq-s10', wool: 'cream, rose, lake, mustard and denim', color: '#35546f' },
	{ image: 'sq-s11', wool: 'moss, straw, cream, rust and oat', color: '#b5633b' },
	{ image: 'sq-s12', wool: 'lilac, plum, blush, cream and slate', color: '#4c6e88' },
	{ image: 'sq-s13', wool: 'cream, madder, straw, fir and sage', color: '#2f4f44' },
	{ image: 'sq-s14', wool: 'plum, rose, cream, lilac and ink', color: '#22343f' },
	{ image: 'sq-s15', wool: 'mustard, cream, lake, sky and slate', color: '#4c6e88' },
	{ image: 'sq-s16', wool: 'blush, fir, cream, moss and rust', color: '#b5633b' },
	{ image: 'sq-s17', wool: 'sky, cream, mustard, madder and plum', color: '#6b4560' },
	{ image: 'sq-s18', wool: 'rust, mist, cream, slate and mustard', color: '#d29a3a' }
];

// The half-made square shows the colours of the next spare.
const HOOKS = ['s10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18', 's19'];

/** Squares for slugs given oldest first, and the half-made square that comes next. */
export function assignSquares(slugsOldestFirst: string[]): { squares: Map<string, Square>; hook: string } {
	const squares = new Map<string, Square>();
	let spare = 0;
	for (const slug of slugsOldestFirst) {
		if (slug in SQUARES) {
			squares.set(slug, SQUARES[slug]);
		} else {
			if (spare >= SPARES.length) {
				throw new Error(`No granny square left for "${slug}". Render more and add them to squares.ts.`);
			}
			squares.set(slug, SPARES[spare]);
			spare += 1;
		}
	}
	return { squares, hook: `hook-${HOOKS[spare]}` };
}
