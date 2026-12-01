import dateformat from 'dateformat';
import { allPosts } from '$lib/data/blog-posts';
import { assignSquares } from '$lib/data/squares';

const sources = import.meta.glob('$routes/*/*/*.md', { eager: true, as: 'raw' });

function sourceOf(slug: string): string {
	const path = Object.keys(sources).find((p) => p.endsWith(`/${slug}/+page.md`));
	if (!path) throw new Error(`No markdown found for post "${slug}"`);
	return sources[path];
}

/** What the label says about a post: "253 words, 2 minutes" or "23 charts, 11 words". */
function sizeOf(slug: string): string {
	const body = sourceOf(slug)
		.replace(/^---[\s\S]*?\n---/, '')
		.replace(/<script[\s\S]*?<\/script>/g, '')
		.replace(/```[\s\S]*?```/g, '')
		.replace(/<!--[\s\S]*?-->/g, '');
	const charts = (body.match(/<[A-Z]\w*/g) ?? []).length;
	const text = body
		.replace(/<[A-Z][\s\S]*?\/>/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[#>*_`]/g, ' ');
	const words = (text.match(/\S*[\p{L}\p{N}]\S*/gu) ?? []).length;
	const minutes = Math.max(1, Math.ceil(words / 200));
	const time = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
	if (charts > 1) return `${charts} charts, ${words} words`;
	if (charts === 1) return `${words} words and a chart, ${time}`;
	return `${words} words, ${time}`;
}

export async function load() {
	// Published date, never updated date: a finished square keeps its place.
	const newestFirst = allPosts
		.filter((post) => !post.hidden)
		.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
	const { squares, hook } = assignSquares(newestFirst.map((post) => post.slug).reverse());

	return {
		hook,
		posts: newestFirst.map((post) => {
			const square = squares.get(post.slug);
			if (!square) throw new Error(`No square assigned to "${post.slug}"`);
			return {
				slug: post.slug,
				title: post.title,
				excerpt: post.excerpt,
				date: dateformat(post.date, 'UTC:d mmmm yyyy'),
				size: sizeOf(post.slug),
				...square
			};
		})
	};
}
