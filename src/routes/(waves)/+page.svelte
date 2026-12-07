<script lang="ts">
	import AlpsHero from '$lib/components/home/AlpsHero.svelte';
	import Blanket from '$lib/components/home/Blanket.svelte';
	import type { PageData } from './$types';

	export let data: PageData;
</script>

<main>
	<AlpsHero />
	<Blanket posts={data.posts} hook={data.hook} />
</main>

<style>
	/* The painting is a thin banner, --strip tall. On a big enough screen it and the blanket share one screen. */
	main { --strip: clamp(120px, 19svh, 210px); }
	@media (min-width: 861px) and (min-height: 600px) {
		main { display: flex; flex-direction: column; min-height: 100svh; }
	}
</style>
