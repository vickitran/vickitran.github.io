---
slug: salzburg-rent-gap
title: What a new flat in Salzburg costs, against what tenants pay
coverImage: ""
excerpt: Asking rents in Salzburg have pulled away from the rents people actually pay
date: 2026-12-08T18:00:00.000Z
updated: 2026-12-08T18:00:00.000Z
hidden: false
tags: []
keywords: []
---

<script>
  import SalzburgRentGap from '$lib/components/charts/SalzburgRentGap.svelte'
  import AustriaRentTenancy from '$lib/components/charts/AustriaRentTenancy.svelte'
</script>

Salzburg has the highest rents of any Bundesland in Statistik Austria's housing survey: €12.2 per m² a month in 2025, running costs included, against €10.2 for Austria. That average covers everyone who rents, though, including people on contracts signed years ago and people in council and cooperative flats. Someone looking for a flat today sees very different numbers.

<SalzburgRentGap />

The coral dots are asking rents in listings, which the Arbeiterkammer Salzburg collects every year. In 2024 they averaged €17.8 per m² across the Land and €20.5 in the city. The blue line is what tenants actually pay.

In the three years where both figures exist, the gap grew from €3.3 per m² in 2020 to €5.3 in 2023 and €5.9 in 2024. Between 2020 and 2024 asking rents rose 35% and rents paid rose 20%, while consumer prices rose 24%. For a 70 m² flat, €5.9 a m² comes to about €410 a month.

Part of the gap is who is in the average. In the same survey, private tenancies in Salzburg paid €13.6 per m² in 2024, against €9.5 for council flats and €9.6 for cooperative flats.

No one collects asking rents the same way for every Bundesland, so the other eight can't be drawn like Salzburg. The nearest thing is that split by tenancy: private rentals sit closest to the market, while council and cooperative rents are regulated.

<AustriaRentTenancy />

In 2025 private tenants paid more in every Bundesland. The gap is widest in Wien, €2.3 per m², where council and cooperative flats make up more than half of all rentals. It is narrowest in Burgenland, €0.6, where fewer than a third of rentals are private and the sample is small enough that the line jumps about. Salzburg and Tirol have the dearest private rents, €13.9 and €14.1.

A few things these charts do not show:

- Asking rents are what landlords ask, not what new tenants sign for.
- The Arbeiterkammer figures for 2021 and 2022 could not be found online, and those for 2000 to 2013 come from newspaper reports of the time. The method may have changed over the years.
- Statistik Austria's figures come from a sample survey, which changed in 2021. They cover the whole Land, not the city alone, so the chart compares the Land with the Land.

<details>
<summary>How this was made, with an AI assistant</summary>

<p>I made this chart with Claude Code, Anthropic's AI coding assistant.</p>

<p><strong>What it did</strong></p>
<ol>
<li><strong>Looked for scraped willhaben rents</strong> on GitHub, Kaggle and Hugging Face. Nobody has published a rent time series. The only listings file with rents was about 625 Vienna ads from a single day.</li>
<li><strong>Found Statistik Austria's figures for every Bundesland</strong>, 2014 to 2025, in tables republished by the Landesstatistik Steiermark. Its Salzburg figures for 2019 to 2024 match the Land Salzburg's own table exactly.</li>
<li><strong>Found the Arbeiterkammer's asking rents.</strong> The 2024 report, calculated by WIFO from listings on willhaben.at and immoscout24.at, gives 2020, 2023 and 2024. Figures for 2000, 2010 and 2013 come from Salzburg24 articles from 2011 and 2014 quoting the Arbeiterkammer.</li>
<li><strong>Checked the numbers against each other</strong>, and left out a figure from immowelt for 2022 because it uses a different method.</li>
<li><strong>Split each Bundesland's rents by tenancy</strong> from the same Statistik Austria tables: 120 rows, nine states and Austria over twelve years. None of the private figures is one Statistik Austria marks as very uncertain.</li>
</ol>

<p><strong>What went wrong along the way</strong></p>
<ul>
<li>The assistant's web reader could not read the PDFs, so their text was taken out locally. The Arbeiterkammer's table by district is a picture, so it was read off the rendered page.</li>
<li>The district table gives Salzburg-Umgebung exactly the same figures as the whole Land in both years, which looks like an error, so the districts are left out.</li>
<li>The Arbeiterkammer's 2020 report returns a server error, and my settings stopped the assistant from searching old copies on the Wayback Machine. That is why 2021 and 2022 are missing.</li>
<li>The plan was a Salzburg-style chart for every Bundesland, but no asking-rent series covers them all. willhaben's 2025 rent report gives districts and cities for 2024 and 2025 only, so the second chart compares private tenancies with all tenancies instead.</li>
</ul>

<p><strong>Sources:</strong> Statistik Austria, Wohnungserhebung im Mikrozensus 2014–2025 (Tabellenband Wohnen), via Landesstatistik Steiermark; Arbeiterkammer Salzburg, Mietpreiserhebung 2024; Salzburg24, 15 April 2011, 21 May 2014 and 4 November 2014.</p>

</details>
