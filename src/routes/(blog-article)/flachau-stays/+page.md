---
slug: flachau-stays
title: Where Flachau's guests sleep
coverImage: ""
excerpt: Matching the tourism board's accommodation directory to every building in a ski village
date: 2026-12-02T10:00:00.000Z
updated: 2026-12-02T10:00:00.000Z
hidden: false
tags: []
keywords: []
---

<script>
  import FlachauBuildings from '$lib/components/charts/FlachauBuildings.svelte'
</script>

The following was done exclusively with AI agents. I added a section below to summarise exactly back and forth with the agent. I'm blown away by how much is possible comparing to my work done in April. The barrier used to be making visualizations aesthetically pleasing, but now it's finding the right dataset to point to. The possibilities are really endless!

<hr />

Flachau, a ski village in Salzburg's Pongau, has about 3,160 residents and 10,276 guest beds in winter. This map takes each of the tourism board's accommodation listings and finds the building it is in, by street address or, where the address isn't mapped, by the listing's map point.

<FlachauBuildings variant="stays" />

Private holiday lets that are only on Airbnb or similar platforms, and not in the tourism board's directory, are not on the map.

<FlachauBuildings variant="houses" />

<FlachauBuildings variant="density" />

<FlachauBuildings variant="growth" />

<details>
<summary>How this was made, with an AI assistant</summary>

<p>I made these maps with Claude Code, Anthropic's AI coding assistant.</p>

<p><strong>What it did</strong></p>
<ol>
<li><strong>Surveyed public data on Flachau.</strong> State and national statistics, weather and snow archives, ski race records and open data catalogues. About two dozen small helper agents read web pages and PDFs, and the main assistant opened the key PDFs itself to check the figures.</li>
<li><strong>Counted the buildings.</strong> Statistik Austria's sheets give 1,192 buildings in 2024, up from 311 in 1971, and the number built in each decade.</li>
<li><strong>Downloaded every building outline from OpenStreetMap</strong> (1,983 of them) and wrote a script that turns them into the small file these maps read.</li>
<li><strong>Built one Svelte component with four variations</strong>, first on made-up test data, then on the real buildings. It checked the municipal boundary against the official area (117.1 against 117.3 km²).</li>
<li><strong>Found the places to stay.</strong> It downloaded all 439 listings from the tourism board's directory and matched each to a building by street address, or by its map point within 40 m. 411 of the 422 listings with a type matched.</li>
</ol>

<p><strong>What went wrong along the way</strong></p>
<ul>
<li>My settings stop the assistant from downloading with <code>curl</code>, so I ran the downloads myself. The first one saved an error page (the server rejected it), and the second hit a busy server; the third worked.</li>
<li>85% of buildings in OpenStreetMap have no recorded use, so a map coloured by use didn't work. It switched to whether a building has a house number.</li>
<li>No free Airbnb data covers Flachau. Inside Airbnb has only Vienna for Austria, and Airbnb's terms forbid scraping it, so Airbnb-only lets are missing.</li>
<li>Several titles were rewritten after the real data showed they overclaimed.</li>
</ul>

<p><strong>Sources:</strong> OpenStreetMap contributors (ODbL); Statistik Austria; Land Salzburg; flachau.com.</p>

</details>
