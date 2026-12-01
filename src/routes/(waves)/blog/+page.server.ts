import { redirect } from '@sveltejs/kit';

// The blanket on the homepage replaced the list of posts; old links still work.
export function load() {
	throw redirect(308, '/');
}
