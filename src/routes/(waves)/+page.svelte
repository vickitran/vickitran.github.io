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
