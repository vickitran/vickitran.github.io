<!-- The painting follows the visitor's clock: app.html sets data-time on <html> before the first paint. -->
<section id="top">
	<header><a href="/">Victoria Labmayr</a></header>
	<div class="frame">
		<h1 class="press">Servus!</h1>
		<div class="pan">
			<div
				class="painting"
				role="img"
				aria-label="Watercolour of mountain ridges around the sun, painted for the time of day."
			/>
		</div>
		<p class="press shore">Toronto raised.<br />Salzburg based.</p>
	</div>
</section>

<style>
	/* A thin banner, --strip tall (set by the page), cut from the painting around its sun.
	   --focus is where the sun sits, as a share of the painting's height; each time of day has its own. */
	section { position: relative; }
	.frame { --focus: 0.29; --h: calc(100cqw * 1120 / 1440); position: relative; container-type: inline-size; }
	:global([data-time='day']) .frame { --focus: 0.24; }
	:global([data-time='night']) .frame { --focus: 0.25; }
	:global([data-time='dawn']) .frame { --focus: 0.34; }
	header { position: absolute; inset: 0 0 auto; z-index: 2; padding: 22px max(20px, 4vw); font-size: 18px; font-weight: 500; }
	header a { color: inherit; text-decoration: none; }
	header a:hover { color: #a8324a; }
	.press { -webkit-mask: url(/images/home/grain.webp) 0 0/683px; mask: url(/images/home/grain.webp) 0 0/683px; }
	h1 { position: absolute; z-index: 1; left: max(20px, 4vw); bottom: 18px; margin: 0; padding: 0 10px 4px 0; font-family: var(--font--default); font-weight: 600; font-size: clamp(44px, 5.4cqw, 84px); line-height: 1; letter-spacing: -0.035em; }
	.shore { position: absolute; z-index: 1; right: max(20px, 4vw); bottom: 18px; margin: 0; text-align: right; font-size: clamp(16px, 1.7cqw, 26px); line-height: 1.1; font-weight: 600; letter-spacing: -0.025em; }
	.pan { position: relative; overflow: hidden; height: var(--strip); }
	.painting { position: absolute; left: 0; right: 0; height: var(--h); top: calc(var(--strip) / 2 - var(--focus) * var(--h)); mix-blend-mode: multiply; background: url(/images/home/alps-day.webp) 0 0/100% 100%; }
	:global([data-time='dawn']) .painting { background-image: url(/images/home/alps-dawn.webp); }
	:global([data-time='sunset']) .painting { background-image: url(/images/home/alps-sunset.webp); }
	:global([data-time='night']) .painting { background-image: url(/images/home/alps-night.webp); }
	:global([data-time='night']) h1, :global([data-time='night']) header, :global([data-time='night']) .shore { color: #f6f1e6; }
	:global([data-time='night']) header a:hover { color: #fff; }

	@media (max-width: 760px) { header { font-size: 16px; } }
	/* Too narrow for both beside each other at the bottom: the shore line moves up level with the name. */
	@media (max-width: 600px) { .shore { bottom: auto; top: 22px; font-size: 15px; } }
</style>
