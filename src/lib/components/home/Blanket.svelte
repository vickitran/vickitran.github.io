<script lang="ts">
	import type { Square } from '$lib/data/squares';
	import { summary } from '$lib/data/about';

	type Post = Square & { slug: string; title: string; excerpt: string; date: string; size: string };

	export let posts: Post[];
	export let hook: string;

	const COLS = 5;
	const IMG = '/images/home';

	let active = -1; // -1: nothing highlighted, the label is about me
	let before = -1;
	let touch = false;
	let quilt: HTMLElement;

	$: post = active >= 0 ? posts[active] : null;
	$: part = posts.length % COLS; // squares in the started top row
	$: open = Array(COLS - part); // spaces still to fill, always at least one
	$: rows = Math.floor(posts.length / COLS) + 1;
	$: top = 100 / rows; // the started row, as a share of the blanket's height

	function clear() {
		const focused = document.activeElement;
		if (focused instanceof HTMLElement && quilt.contains(focused)) focused.blur();
		active = -1;
	}

	function leave() {
		if (!touch) clear();
	}

	function enter(event: MouseEvent, i: number) {
		if (touch) return;
		active = i;
		(event.currentTarget as HTMLElement).focus({ preventScroll: true });
	}

	function blur(event: FocusEvent) {
		if (!touch && !quilt.contains(event.relatedTarget as Node | null)) active = -1;
	}

	function down(event: PointerEvent) {
		before = active;
		touch = event.pointerType === 'touch';
	}

	// On touch the first tap selects a square and the second opens it.
	function click(event: MouseEvent, i: number) {
		if (touch && before !== i) {
			event.preventDefault();
			active = i;
		}
	}

	function keys(event: KeyboardEvent) {
		if (event.key === 'Escape') return clear();
		const links = Array.from(quilt.querySelectorAll<HTMLAnchorElement>('a'));
		const from = links.indexOf(document.activeElement as HTMLAnchorElement);
		const moves: Record<string, number> = {
			ArrowRight: from + 1,
			ArrowLeft: from - 1,
			ArrowDown: from + COLS,
			ArrowUp: from - COLS,
			Home: 0,
			End: links.length - 1
		};
		if (!(event.key in moves)) return;
		const to = moves[event.key];
		if (to < 0 || to >= links.length) return;
		event.preventDefault();
		links[to].focus();
	}
</script>

<section id="writing">
	<div class="wrap" style="--rows: {rows}; --cols: {COLS}">
		<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
		<nav
			class="quilt"
			class:has={post}
			bind:this={quilt}
			aria-label="Blog posts. Arrow keys move around the blanket, Enter opens a post, Escape goes back to about me."
			on:keydown={keys}
			on:mouseleave={leave}
			on:focusout={blur}
		>
			<span class="cloth" style="top: {top}%; left: calc(var(--e) * -0.36)" />
			<span class="edge full" style="top: {top}%" />
			{#if part > 0}
				<span class="cloth" style="top: 0; bottom: {100 - top}%; left: {(100 * (COLS - part)) / COLS}%" />
				<span class="edge started" style="bottom: {100 - top}%" />
			{/if}
			{#each open as _, i}
				<!-- svelte-ignore a11y-mouse-events-have-key-events -->
				<span class="todo" on:mouseenter={leave}>
					<img class="pencil" src="{IMG}/pencil.webp" alt="" width="608" height="608" />
					{#if i === open.length - 1}
						<img
							class="hook"
							src="{IMG}/{hook}.webp"
							alt="The next square, half made, with the hook still in it and the ball of yarn beside it."
						/>
					{/if}
				</span>
			{/each}
			{#each posts as p, i (p.slug)}
				<a
					class="sq"
					class:on={i === active}
					href="/{p.slug}/"
					aria-label="{p.title}, {p.date}, {p.size}"
					on:mouseenter={(e) => enter(e, i)}
					on:focus={() => (active = i)}
					on:pointerdown={down}
					on:click={(e) => click(e, i)}
				>
					<img src="{IMG}/{p.image}.webp" alt="" width="608" height="608" />
				</a>
			{/each}
		</nav>

		<aside class="side" aria-label="About the square you are on">
			<div class="label" class:pinned={post} id="about">
				<!-- About me stays in the page while a post is shown (hidden by CSS), so under the banner the label keeps a steady height.
				     The photo comes first so the summary can wrap around it there; elsewhere CSS puts it back below. -->
				<div class="me" aria-hidden={post ? 'true' : undefined}>
					<img
						class="photo"
						src="{IMG}/victoria.webp"
						width="480"
						height="649"
						alt="Victoria knitting in the mountains, with a baby in a carrier."
					/>
					<div class="summary">
						<h2 class="from">Victoria, summarised from her blog</h2>
						<p>{summary}</p>
					</div>
				</div>
				{#if post}
					<div class="pst">
						<p class="who">Victoria Labmayr</p>
						<h2><em>{post.title}</em>, <span class="dt">{post.date}</span></h2>
						<p class="med">{post.size}<br />Crochet in {post.wool}</p>
						<p class="txt">{post.excerpt}</p>
						<div class="go">
							<a href="/{post.slug}/">Read it</a>
							<button type="button" on:click={clear}>About me</button>
						</div>
					</div>
				{/if}
				<div class="map" aria-hidden="true">
					{#each open as _}<b />{/each}
					{#each posts as p, i}<i style="background: {p.color}; opacity: {!post || i === active ? 1 : 0.22}" />{/each}
				</div>
			</div>
			<dl class="tips">
				<div><dt><kbd>hover</kbd></dt><dd>See what a square is</dd></div>
				<div><dt><kbd>click</kbd></dt><dd>Read it</dd></div>
				<div><dt><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd></dt><dd>Move around the blanket</dd></div>
				<div><dt><kbd>Enter</kbd></dt><dd>Read it</dd></div>
				<div><dt><kbd>Esc</kbd></dt><dd>Back to about me</dd></div>
			</dl>
			<p class="tap">Tap a square to see what it is. Tap it again to read it.</p>
		</aside>
	</div>
</section>

<style>
	section { padding: clamp(56px, 6vw, 80px) max(12px, 4vw) 80px; }
	.wrap { --e: 26px; display: grid; grid-template-columns: minmax(0, 1fr) clamp(240px, 24vw, 290px); gap: clamp(34px, 3.6vw, 58px); align-items: stretch; max-width: 880px; margin: 0 auto; }

	.quilt { position: relative; isolation: isolate; display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); align-self: start; margin: 0 var(--e) var(--e); }
	.cloth { position: absolute; z-index: -1; right: calc(var(--e) * -0.36); bottom: calc(var(--e) * -0.36); box-shadow: 0 12px 24px 3px rgba(40, 30, 20, 0.36), 0 3px 5px rgba(40, 30, 20, 0.3); pointer-events: none; }
	.edge { --w: calc(var(--e) * 1.8); position: absolute; z-index: 1; border: 0 solid transparent; pointer-events: none; }
	.edge.full { left: calc(var(--e) * -1); right: calc(var(--e) * -1); bottom: calc(var(--e) * -1); border-width: 0 var(--w) var(--w); border-image: url(/images/home/edge.webp) 144 / 0 var(--w) var(--w) round; }
	.edge.started { top: 0; right: calc(var(--e) * -1); width: var(--w); box-sizing: border-box; border-right-width: calc(var(--w) - 1px); border-image: url(/images/home/edge.webp) 144 / 0 var(--w) 0 0 round; }
	.sq, .todo { position: relative; display: block; }
	.sq { outline: 0; transition: transform 0.22s ease-out; }
	.sq img, .todo img { display: block; width: 100%; height: auto; }
	.sq img { transition: filter 0.22s; }
	.todo { transition: opacity 0.22s; }
	.todo .pencil { opacity: 0.72; }
	.todo .hook { position: absolute; right: 0; bottom: 0; width: 131.58%; max-width: none; }
	.has .todo { opacity: 0.5; }
	.has .sq:not(.on) img { filter: brightness(0.66) saturate(0.62); }
	.sq.on { z-index: 2; transform: scale(1.13); box-shadow: 0 0 0 5px #fdfcf9, 0 0 0 11px #a83a4b, 0 22px 30px 6px rgba(30, 20, 10, 0.55); }
	.sq:active { transform: scale(1.09); }
	.sq.on::after { content: 'Click or Enter to read'; position: absolute; left: 50%; bottom: -11px; transform: translate(-50%, 50%) scale(0.885); white-space: nowrap; background: #a83a4b; color: #fff; font-size: 18px; font-weight: 600; line-height: 1; padding: 10px 16px 11px; }

	.side { display: flex; flex-direction: column; gap: 24px; min-width: 0; align-self: start; position: sticky; top: 24px; }
	.label { position: relative; font-family: var(--font--label); background: #fdfcf9; color: #17191a; min-height: 400px; padding: 24px 24px 20px; box-sizing: border-box; box-shadow: 1px 1px 0 #e6e2d9, 2px 2px 0 #e0dbd1, 3px 3px 0 #d9d4c9, 4px 4px 0 #d2ccc0, 8px 14px 22px rgba(30, 20, 10, 0.22); }
	.label p { margin: 0; }
	.label h2 { margin: 0; font-family: inherit; font-size: 23px; line-height: 1.16; font-weight: 700; letter-spacing: -0.012em; text-wrap: balance; }
	.label h2 em { font-weight: 600; }
	.dt { font-weight: 400; letter-spacing: 0; white-space: nowrap; }
	.who { font-size: 18px; font-weight: 700; line-height: 1.3; }
	.who + h2 { padding-top: 14px; }
	.med { font-size: 16px; line-height: 1.42; color: #4a4f52; padding-top: 14px; }
	.txt { font-size: 18px; line-height: 1.5; padding-top: 20px; }
	.me { display: flex; flex-direction: column-reverse; align-items: flex-start; }
	.pinned .me { display: none; }
	.photo { display: block; width: min(150px, 58%); height: auto; margin-top: 20px; }
	.summary { font-size: 18px; line-height: 1.45; color: #17191a; }
	.label .summary .from { margin: 0 0 10px; font-size: 14px; font-weight: 400; font-style: italic; letter-spacing: 0; color: #5e6366; }
	.pst { padding-bottom: 86px; }
	.map { position: absolute; right: 30px; bottom: 26px; display: grid; grid-template-columns: repeat(var(--cols), 15px); gap: 3px; }
	.map i, .map b { display: block; height: 15px; box-sizing: border-box; transition: opacity 0.2s; }
	.map b { border: 1.5px dashed #a9a295; }
	.go { display: none; gap: 22px; align-items: center; padding-top: 20px; font-size: 18px; font-weight: 700; }
	.go a { color: inherit; text-decoration: none; border-bottom: 3px solid #a83a4b; }
	.go button { font: inherit; font-weight: 500; color: inherit; background: none; border: 0; padding: 8px 0; cursor: pointer; text-decoration: underline; text-underline-offset: 4px; }
	.go a:focus-visible, .go button:focus-visible { outline: 3px solid #14262b; outline-offset: 4px; }

	.tips { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 14px; align-items: center; margin: 0; font-size: 16px; line-height: 1.25; }
	.tips div { display: contents; }
	.tips dt { display: flex; gap: 4px; justify-content: flex-end; }
	.tips dd { margin: 0; }
	.tips kbd { font: 600 15px/1 var(--font--label); min-width: 28px; box-sizing: border-box; text-align: center; padding: 7px 8px 8px; background: #fdfcf9; border-radius: 4px; box-shadow: 0 1px 0 1px #b9b2a5, 0 3px 4px rgba(30, 20, 10, 0.18); }
	.tap { display: none; font-size: 18px; line-height: 1.4; margin: 0; }

	@media (max-width: 860px) {
		.wrap { --e: 20px; display: block; max-width: 560px; }
		.quilt { margin: 0 auto var(--e); width: calc(100% - 2 * var(--e)); }
		.side { display: contents; }
		.label { position: relative; z-index: 3; margin: 0 8px; min-height: 0; padding: 16px 18px; }
		.map, .who { display: none; }
		.pst { padding-bottom: 0; }
		.who + h2 { padding: 0; }
		.label h2 { font-size: 21px; }
		.me { display: grid; grid-template-columns: minmax(0, 1fr) 92px; column-gap: 16px; align-items: start; }
		.photo { grid-area: 1 / 2; width: 92px; margin: 0; }
		.summary { grid-area: 1 / 1; font-size: 16.5px; }
		/* Only a highlighted post's label follows you down the blanket. */
		.label.pinned { position: sticky; bottom: 10px; }
		.med { font-size: 15px; padding-top: 8px; }
		.txt { font-size: 17px; padding-top: 8px; }
		.go { padding-top: 6px; font-size: 17px; }
		.tips, .tap { margin: 22px 8px 0; }
		.sq.on::after { font-size: 13px; padding: 6px 9px 7px; bottom: -8px; }
		.sq.on { box-shadow: 0 0 0 3px #fdfcf9, 0 0 0 7px #a83a4b, 0 12px 18px 3px rgba(30, 20, 10, 0.5); }
	}
	/* Under the painting banner on one screen: each square shrinks so the whole blanket fits what is left of the screen's height. */
	@media (min-width: 861px) and (min-height: 600px) {
		section { --pad: clamp(26px, 4svh, 48px); --px: max(20px, 4vw); padding: var(--pad) var(--px); flex: 1 0 auto; display: flex; align-items: center; justify-content: center; }
		.wrap {
			--l: clamp(300px, 26vw, 380px);
			--g: clamp(30px, 3.4vw, 58px);
			--t: 110px; /* the row of tips under the blanket */
			--s: min(calc((100svh - var(--strip) - 2 * var(--pad) - 1.5 * var(--e) - var(--t)) / var(--rows)), calc((100vw - 2 * var(--px) - var(--l) - var(--g) - 2 * var(--e)) / var(--cols)), 230px);
			grid-template-columns: calc(var(--cols) * var(--s) + 2 * var(--e)) var(--l);
			grid-template-rows: auto 1fr;
			justify-content: center;
			align-items: start;
			row-gap: 0;
			max-width: none;
		}
		/* Blanket and label are centred in the space under the banner, the label level with the blanket's top.
		   The tips sit in a row under the blanket, where the short wide blanket leaves room. */
		.side { display: contents; }
		.label { grid-area: 1 / 2 / span 2; min-height: 0; }
		.tips, .tap { grid-area: 2 / 1; margin: 8px var(--e) 0; }
		.tips { display: flex; flex-wrap: wrap; gap: 10px 28px; }
		.tips div { display: flex; gap: 10px; align-items: center; }
		.me { display: flow-root; }
		.photo { float: right; width: 104px; margin: 2px 0 8px 16px; }
		/* About me and the post share one cell, so the label is as tall as the taller of the two and the centred blanket does not jump. */
		.label { display: grid; }
		.me, .pst { grid-area: 1 / 1; }
		.pinned .me { display: flow-root; visibility: hidden; }
		.pst { padding-bottom: 0; }
		.map { grid-area: 2 / 1; position: static; justify-content: end; margin-top: 14px; }
	}
	@media (hover: none) {
		.tips { display: none; }
		.tap { display: block; }
		.go { display: flex; }
		.sq.on::after { content: 'Tap again to read'; }
	}
	@media (prefers-reduced-motion: reduce) {
		.sq, .sq img, .todo, .map i { transition: none; }
	}
</style>
