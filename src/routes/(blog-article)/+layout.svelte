<script lang="ts">
	import Header from '$lib/components/organisms/Header.svelte';
	import Footer from '$lib/components/organisms/Footer.svelte';
	import Tag from '$lib/components/atoms/Tag.svelte';
	import dateformat from 'dateformat';

	import { keywords, siteBaseUrl, title } from '$lib/data/meta';
	import type { BlogPost } from '$lib/utils/types';
	import RelatedPosts from '$lib/components/organisms/RelatedPosts.svelte';
	import Image from '$lib/components/atoms/Image.svelte';

	export let data: { post: BlogPost };
	$: ({ post } = data);

	let metaKeywords = keywords;

	$: {
		if (post?.tags?.length) {
			metaKeywords = post.tags.concat(metaKeywords);
		}
		if (post?.keywords?.length) {
			metaKeywords = post.keywords.concat(metaKeywords);
		}
	}
</script>

<svelte:head>
	{#if post}
		<meta name="keywords" content={metaKeywords.join(', ')} />

		<meta name="description" content={post.excerpt} />
		<meta property="og:description" content={post.excerpt} />
		<meta name="twitter:description" content={post.excerpt} />
		<link rel="canonical" href="{siteBaseUrl}/{post.slug}" />

		<title>{post.title} - {title}</title>
		<meta property="og:title" content="{post.title} - {title}" />
		<meta name="twitter:title" content="{post.title} - {title}" />

		{#if post.coverImage}
			<meta property="og:image" content="{siteBaseUrl}{post.coverImage}" />
			<meta name="twitter:image" content="{siteBaseUrl}{post.coverImage}" />
		{/if}
	{/if}
</svelte:head>

<div class="article-layout">
	<Header />

	<main>
		<article id="article-content">
			<div class="header">
				{#if post}
					<h1>{post.title}</h1>
					<p class="note">
						{dateformat(post.date, 'UTC:d mmmm yyyy')}{#if post.updated && dateformat(post.updated, 'UTC:d mmmm yyyy') !== dateformat(post.date, 'UTC:d mmmm yyyy')}, updated {dateformat(post.updated, 'UTC:d mmmm yyyy')}{/if}{#if post.readingTime}, {post.readingTime.replace(' read', '')}{/if}
					</p>
					{#if post.tags?.length}
						<div class="tags">
							{#each post.tags as tag}
								<Tag>{tag}</Tag>
							{/each}
						</div>
					{/if}
				{/if}
			</div>
			{#if post && post.coverImage}
				<div class="cover-image">
					<Image src={post.coverImage} alt={post.title} />
				</div>
			{/if}
			<div class="content">
				<slot />
			</div>
		</article>

		{#if post && post.relatedPosts && post.relatedPosts.length > 0}
			<div class="more">
				<RelatedPosts posts={post.relatedPosts} />
			</div>
		{/if}
	</main>

	<Footer />
</div>

<style lang="scss">
	.article-layout {
		--body-background-color: var(--color--post-page-background);
		background-color: var(--color--post-page-background);
	}

	#article-content,
	.more {
		box-sizing: border-box;
		max-width: 1080px;
		margin: 0 auto;
		padding: 0 max(20px, 4vw);
	}

	#article-content {
		padding-bottom: 80px;
	}

	.more {
		padding-bottom: 60px;
	}

	.header {
		padding: 64px 0 40px;

		h1 {
			margin: 0;
			padding: 2px 0 8px;
			font-size: clamp(38px, 5vw, 68px);
			line-height: 1.03;
			letter-spacing: -0.03em;
			text-wrap: balance;
			overflow-wrap: break-word;
		}

		.note {
			margin: 12px 0 0;
			font-size: 18px;
			color: var(--color--text-shade);
		}
	}

	.cover-image {
		margin-bottom: 40px;
	}

	.content {
		font-size: 20px;
		line-height: 1.62;

		// Text keeps a comfortable measure; charts and code use the full width.
		> :global(p),
		> :global(ul),
		> :global(ol),
		> :global(blockquote),
		> :global(h2),
		> :global(h3),
		> :global(h4) {
			max-width: 34em;
		}

		> :global(h2),
		> :global(h3),
		> :global(h4) {
			max-width: 26em;
		}
	}

	.tags {
		display: flex;
		gap: 5px;
		flex-wrap: wrap;
		padding-top: 14px;
	}
</style>
