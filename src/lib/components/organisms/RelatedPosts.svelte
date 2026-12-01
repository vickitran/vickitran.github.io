<script lang="ts">
	import type { BlogPost } from '$lib/utils/types';

	export let posts: BlogPost[];
</script>

<nav aria-labelledby="more-posts">
	<h2 id="more-posts">More posts</h2>
	<ul>
		{#each posts as post}
			<li><a href="/{post.slug}/">{post.title}</a></li>
		{/each}
	</ul>
	<p><a href="/#writing">← Back to the blanket</a></p>
</nav>

<style>
	h2 {
		margin: 0 0 14px;
		font-size: 22px;
		font-weight: 600;
	}

	ul {
		list-style: none;
		margin: 0;
		font-size: 19px;
		line-height: 1.4;
	}

	p {
		margin: 26px 0 0;
		font-size: 19px;
		font-weight: 500;
	}

	li {
		margin: 8px 0;
	}
</style>
