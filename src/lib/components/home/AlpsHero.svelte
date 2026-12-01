<script lang="ts">
	// The painting follows the visitor's clock: app.html sets data-time on <html> before the first paint.
	let showLabels = false;
</script>

<section id="top">
	<header><a href="/">Victoria Labmayr</a></header>
	<div class="frame">
	<h1 class="press">Servus!</h1>
	<div class="pan">
		<div class="scene" class:labelled={showLabels}>
			<div
				class="painting"
				role="img"
				aria-label="Watercolour of five mountain ridges above a lake, painted for the time of day."
			/>
			<button
				class="fish"
				type="button"
				role="switch"
				aria-checked={showLabels}
				aria-label="Show the chart hidden in this painting"
				on:click={() => (showLabels = !showLabels)}
			>
				<img src="/images/home/fish.webp" alt="" />
			</button>
			<div class="labels" aria-hidden={!showLabels}>
				<div class="lab" style="left:61%;top:4%;width:37%;font-size:15px;font-weight:500"><strong style="display:block;font-size:20px;font-weight:600">Fish caught in five Great Lakes, 1960 to 2020</strong>Six commercial species. Each ridge has its own scale. Source: Great Lakes Fishery Commission</div>
				<div class="lab wide" style="left:1.2%;top:9.91%;font-size:16px;font-weight:600">Superior 1961<br />14.8 million lb</div>
				<div class="lab" style="left:24.6%;top:22.23%;width:12%;text-align:right;font-size:16px;font-weight:600">Michigan 1983<br />8.2 million lb</div>
				<div class="lab w" style="left:37.4%;top:39.64%;font-size:16px;font-weight:600">Erie 1982<br />55.4 million lb</div>
				<div class="lab" style="right:2.6%;top:33.39%;font-size:17px;font-weight:600">Superior</div>
				<div class="lab s" style="right:2.6%;top:42.59%;font-size:17px;font-weight:600">Michigan</div>
				<div class="lab s" style="right:2.6%;top:46.61%;font-size:17px;font-weight:600">Huron</div>
				<div class="lab w" style="right:2.6%;top:53.21%;font-size:17px;font-weight:600">Erie</div>
				<div class="lab w" style="right:2.6%;top:67.14%;font-size:17px;font-weight:600">Ontario</div>
				<div class="lab" style="left:0;right:0;top:75.36%;height:24px;font-size:16px;font-weight:600;color:#0d2530"><span style="position:absolute;left:1%">1960</span><span style="position:absolute;left:14.4%">1970</span><span style="position:absolute;left:31.5%">1980</span><span style="position:absolute;left:48.6%">1990</span><span style="position:absolute;left:65.8%">2000</span><span style="position:absolute;left:82.9%">2010</span><span style="position:absolute;right:1%">2020</span></div>
				<div class="label" id="about">
			</div>
		</div>
	</div>
	<p class="press shore">Toronto raised.<br />Salzburg based.</p>
	</div>
</section>

<style>
	section { position: relative; }
	.frame { position: relative; container-type: inline-size; }
	header { position: absolute; inset: 0 0 auto; z-index: 2; padding: 34px max(20px, 4vw); font-size: 18px; font-weight: 500; }
	header a { color: inherit; text-decoration: none; }
	header a:hover { color: #a8324a; }
	.press { -webkit-mask: url(/images/home/grain.webp) 0 0/683px; mask: url(/images/home/grain.webp) 0 0/683px; }
	h1 { position: absolute; z-index: 1; left: 21.5%; top: 7.6%; margin: 0; padding: 0 10px 4px 0; font-family: var(--font--default); font-weight: 600; font-size: clamp(72px, 11.6cqw, 190px); line-height: 1; letter-spacing: -0.035em; }
	.shore { position: absolute; z-index: 1; left: 6%; bottom: 3.2%; margin: 0; padding: 4px 4px 8px 0; font-size: clamp(32px, 4.6cqw, 76px); line-height: 1.02; font-weight: 600; letter-spacing: -0.025em; }
	.pan { overflow-x: auto; overflow-y: hidden; }
	.scene { position: relative; min-width: 720px; aspect-ratio: 1440/1120; }
	.painting { position: absolute; inset: 0; mix-blend-mode: multiply; background: url(/images/home/alps-day.webp) 0 0/100% 100%; }
	:global([data-time='dawn']) .painting { background-image: url(/images/home/alps-dawn.webp); }
	:global([data-time='sunset']) .painting { background-image: url(/images/home/alps-sunset.webp); }
	:global([data-time='night']) .painting { background-image: url(/images/home/alps-night.webp); }
	:global([data-time='night']) h1, :global([data-time='night']) header { color: #f6f1e6; }
	:global([data-time='night']) header a:hover { color: #fff; }

	.fish { position: absolute; z-index: 3; left: 83.4%; top: 77%; width: 76px; height: 52px; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 0; padding: 0; background: none; border-radius: 26px; }
	.fish img { width: 50px; display: block; transform-origin: 50% 60%; animation: bob 4.6s ease-in-out infinite; transition: transform 0.5s; }
	.fish:hover img { animation: wag 0.42s ease-in-out infinite; }
	.labelled .fish img { animation: leap 0.95s cubic-bezier(0.3, 0.1, 0.4, 1) 1, bob 4.6s ease-in-out 0.95s infinite; transform: scaleX(-1); }
	.fish:focus-visible { outline: 3px solid #14262b; outline-offset: 2px; }
	:global([data-time='night']) .fish:focus-visible { outline-color: #fff; }
	:global([data-time='sunset']) .fish img { filter: hue-rotate(165deg) saturate(0.85) brightness(0.62); }
	:global([data-time='night']) .fish img { filter: brightness(1.12); }
	@keyframes bob { 0%, 100% { translate: 0 0; rotate: -2deg; } 50% { translate: -5px 3px; rotate: 2deg; } }
	@keyframes wag { 0%, 100% { rotate: -5deg; } 50% { rotate: 6deg; } }
	@keyframes leap { 0% { translate: 0 0; rotate: 0deg; } 40% { translate: 16px -74px; rotate: -32deg; } 70% { translate: 28px -40px; rotate: 30deg; } 100% { translate: 0 0; rotate: 0deg; } }

	.lab { position: absolute; z-index: 2; opacity: 0; visibility: hidden; translate: 0 6px; transition: opacity 0.45s, translate 0.45s, visibility 0s 0.45s; pointer-events: none; line-height: 1.28; text-shadow: 0 0 4px rgba(245, 243, 238, 0.9), 0 0 11px rgba(245, 243, 238, 0.7); }
	.labelled .lab { opacity: 1; visibility: visible; translate: 0 0; transition: opacity 0.45s, translate 0.45s; }
	.w, :global([data-time='sunset']) .lab.s, :global([data-time='night']) .lab { color: #fff !important; text-shadow: 0 0 3px rgba(8, 22, 38, 0.9), 0 0 9px rgba(8, 22, 38, 0.75), 0 0 16px rgba(8, 22, 38, 0.5); }

	/* On a wide screen the whole painting fits the window, like a picture on the paper. */
	@media (min-width: 1000px) {
		header, :global([data-time='night']) header { position: static; padding: 20px max(20px, 4vw) 16px; color: inherit; }
		:global([data-time='night']) header a:hover { color: #a8324a; }
		.frame { width: min(100% - 48px, (100svh - 70px) * 1440 / 1120); margin: 0 auto; }
		.painting { -webkit-mask: linear-gradient(90deg, transparent, #000 0.8%, #000 99.2%, transparent), linear-gradient(transparent, #000 1%); -webkit-mask-composite: source-in; mask: linear-gradient(90deg, transparent, #000 0.8%, #000 99.2%, transparent) intersect, linear-gradient(transparent, #000 1%); }
	}
	@media (max-width: 999px) {
		h1 { left: 20px; top: 78px; }
		.shore { position: static; padding: 22px 20px 0; }
		.fish { left: 26.4%; }
		.wide { display: none; }
	}
	@media (max-width: 760px) { header { font-size: 16px; } }
	@media (prefers-reduced-motion: reduce) {
		.fish img, .fish:hover img, .labelled .fish img { animation: none !important; }
		.lab { transition: none; }
	}
</style>
