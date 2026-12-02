---
slug: salzburg-town-debt
title: How much Salzburg's towns owe
coverImage: ""
excerpt: Debt against a year's income for 117 municipalities, and why Flachau and Eben sit near the top
date: 2026-12-02T18:00:00.000Z
updated: 2026-12-02T18:00:00.000Z
hidden: false
tags: []
keywords: []
---

<script>
  import SalzburgDebtRatio from '$lib/components/charts/SalzburgDebtRatio.svelte'
</script>

How much a town hall owes means little on its own. Salzburg city owes a little less than Flachau, €13.8M against €14.3M, but it takes in more than fifty times as much each year. So this chart sets each municipality's loans at the end of 2024 against what it took in that year from taxes, shared federal revenue, fees and transfers.

<SalzburgDebtRatio />

The middle town owes about a third of a year's receipts (35%), and half sit between 14% and 55%. Eight owe more than a full year. Eight report no loans at all.

Flachau owes €14.3M against €13.1M of receipts, or 109%. Eben im Pongau, also in the Pongau, owes €9.6M against €7.2M, or 133%. Most of Flachau's debt is recent: Statistik Austria's figures show it invested €14.8M in 2022 and €8.1M in 2023, against €0.9M in 2020 and €1.8M in 2021. Since then it has borrowed nothing new and has been paying the loans down.

A few things this chart does not show:

- It covers one year. A town that borrowed for a big project in 2023 ranks high until it pays the loan off, which says nothing about whether the project was worth it.
- It counts only the town's own budget. Debt held by companies a town owns, such as a property or utility company, is not included, so a town that "reports no loans" may still owe money through one.
- Mauterndorf and Tweng have not published their 2024 accounts, so 117 of Salzburg's 119 municipalities are shown.

<details>
<summary>How this was made, with an AI assistant</summary>

<p>I made this chart with Claude Code, Anthropic's AI coding assistant.</p>

<p><strong>What it did</strong></p>
<ol>
<li><strong>Looked for a file covering every municipality.</strong> Statistik Austria's open data has one, but it stops in 2019. Newer figures are only in its query tool or on offenerhaushalt.at, the KDZ's site for municipal budgets.</li>
<li><strong>Downloaded each town's 2024 accounts from offenerhaushalt.at</strong>, one at a time through the site's own download form in a browser. Each town has a balance sheet and a cash ledger, both supplied by Statistik Austria.</li>
<li><strong>Picked the figures.</strong> Debt is long- and short-term financial debt at 31 December (balance sheet codes 1411 and 1511). Receipts are operating cash receipts (cash ledger code 31). Flachau's debt matches Statistik Austria's own figure of €14.308M.</li>
<li><strong>Checked the odd cases.</strong> Sankt Johann im Pongau showed no debt but a €1.5M financing receipt. That turned out to be the sale of financial assets, not a loan.</li>
</ol>

<p><strong>What went wrong along the way</strong></p>
<ul>
<li>My settings stop the assistant from downloading with <code>curl</code>, and offenerhaushalt.at refuses automated page reads, so all downloads went through the browser.</li>
<li>The site has no bulk download, and its download form asks for a fresh token each time. The assistant would not script around that for all of Austria's roughly 2,100 municipalities, so the chart covers Salzburg only.</li>
<li>The first pass mangled town names with umlauts and split some rows wrongly. Everything was downloaded again with a stricter reader.</li>
</ul>

<p><strong>Sources:</strong> Statistik Austria, Rechnungsabschlüsse 2024, via offenerhaushalt.at (KDZ); Statistik Austria, Gemeindefinanzen Flachau.</p>

</details>
