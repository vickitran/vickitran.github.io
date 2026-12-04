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
  // The whole post, maps included, switches between English and German.
  let lang = 'en'
</script>

<div class="lang-switch" role="group" aria-label="Language / Sprache">
  <button aria-pressed={lang === 'en'} on:click={() => (lang = 'en')}>English</button>
  <button aria-pressed={lang === 'de'} on:click={() => (lang = 'de')}>Auf Deutsch lesen</button>
</div>

{#if lang === 'en'}

The following was done exclusively with AI agents. I added a section below to summarise exactly back and forth with the agent. I'm blown away by how much is possible comparing to my work done in April. The barrier used to be making visualizations aesthetically pleasing, but now it's finding the right dataset to point to. The possibilities are really endless!

<hr />

Flachau, a ski village in Salzburg's Pongau, has about 3,100 residents and 10,336 guest beds in winter. This map takes each of the tourism board's accommodation listings and finds the building it is in, by street address or, where the address isn't mapped, by the listing's map point.

Guests spent 844,953 nights in Flachau in winter 2024/25, from November to April. That is about 4,700 guests a night, for 10,336 beds. It is an average over all 181 nights, quiet weeks included, so the busy weeks have more.

{:else}

<div lang="de">

Das Folgende habe ich ausschließlich mit KI-Agenten gemacht. Unten habe ich einen Abschnitt ergänzt, der das Hin und Her mit dem Agenten genau zusammenfasst. Ich bin begeistert, wie viel im Vergleich zu meiner Arbeit im April möglich ist. Früher war die Hürde, Visualisierungen ansprechend zu gestalten, heute ist es, den richtigen Datensatz zu finden. Die Möglichkeiten sind wirklich endlos!

<hr />

Flachau, ein Skiort im Salzburger Pongau, hat rund 3.100 Einwohnerinnen und Einwohner und im Winter 10.336 Gästebetten. Diese Karte nimmt jeden Unterkunftseintrag des Tourismusverbands und sucht das Gebäude, in dem er liegt: über die Adresse oder, wo die Adresse nicht kartiert ist, über den Kartenpunkt des Eintrags.

Im Winter 2024/25, von November bis April, verbrachten Gäste 844.953 Nächte in Flachau. Das sind rund 4.700 Gäste pro Nacht, bei 10.336 Betten. Es ist ein Durchschnitt über alle 181 Nächte, ruhige Wochen eingeschlossen; in den vollen Wochen sind es mehr.

</div>

{/if}

<FlachauBuildings variant="stays" {lang} />

{#if lang === 'en'}

Private holiday lets that are only on Airbnb or similar platforms, and not in the tourism board's directory, are not on the map.

The next map lays Land Salzburg's zoning plan under the same buildings. Tap a building to see its listing and the zone it stands in.

{:else}

<div lang="de">

Private Ferienwohnungen, die nur auf Airbnb oder ähnlichen Plattformen stehen und nicht im Verzeichnis des Tourismusverbands, sind nicht auf der Karte.

Die nächste Karte legt den Flächenwidmungsplan des Landes Salzburg unter dieselben Gebäude. Tippe auf ein Gebäude, um seinen Eintrag und seine Widmung zu sehen.

</div>

{/if}

<FlachauBuildings variant="zoning" height={1100} {lang} />

{#if lang === 'en'}

51 holiday-let buildings stand on farm land. At least 19 of them are farm stays: their listings say so, often in the first line ("Der Bauernhof liegt..."). The rest include chalets and mountain huts. Across Flachau, 39% of the listings on farm land describe themselves as a farm, against 4.5% of listings everywhere else.

{:else}

<div lang="de">

51 Gebäude mit Ferienunterkünften stehen auf Flächen, die als Ländliches Gebiet gewidmet sind. Mindestens 19 davon sind Bauernhöfe, die Gäste aufnehmen: Ihre Einträge sagen es, oft schon im ersten Satz („Der Bauernhof liegt …“). Unter den übrigen sind Chalets und Almhütten. In ganz Flachau beschreiben sich 39 % der Einträge auf Ländlichem Gebiet als Bauernhof, gegenüber 4,5 % aller anderen Einträge.

</div>

{/if}

<FlachauBuildings variant="density" {lang} />

<FlachauBuildings variant="growth" {lang} />

{#if lang === 'en'}

<details>
<summary>How this was made, with an AI assistant</summary>

<p>I made these maps with Claude Code, Anthropic's AI coding assistant.</p>

<p><strong>What it did</strong></p>
<ol>
<li><strong>Surveyed public data on Flachau.</strong> State and national statistics, weather and snow archives, ski race records and open data catalogues. About two dozen small helper agents read web pages and PDFs, and the main assistant opened the key PDFs itself to check the figures.</li>
<li><strong>Counted the buildings.</strong> Statistik Austria's sheets give 1,192 buildings in 2024, up from 311 in 1971, and the number built in each decade.</li>
<li><strong>Downloaded every building outline from OpenStreetMap</strong> (1,983 of them) and wrote a script that turns them into the small file these maps read.</li>
<li><strong>Built one Svelte component with four variations</strong>, first on made-up test data, then on the real buildings. It checked the municipal boundary against the official area (117.1 against 117.3 km²).</li>
<li><strong>Found the places to stay.</strong> It downloaded all 439 listings from the tourism board's directory and matched each to a building by street address, or by its map point within 40 m. 411 of the 422 listings with a type matched; 17 more give no type and are left off. Statistik Austria counted 441 places to stay in winter 2024/25, so a few are missing from the directory or the match.</li>
<li><strong>Worked out guests per night.</strong> Land Salzburg's report on the 2024/25 tourism year gives Flachau 844,953 winter nights and 10,336 beds. 844,953 nights ÷ 181 days is about 4,700 a night.</li>
<li><strong>Added the zoning plan.</strong> I asked for Flachau's zoning (Flächenwidmung) from SAGIS, Land Salzburg's geodata service. It wrote a script that downloads the 2,104 zoning areas in a box around Flachau, which I ran, then kept the 667 inside the municipal boundary, and gave each building the zone under its middle. 7 buildings stand in no zone.</li>
<li><strong>Checked the farm stays.</strong> It downloaded the tourism board's listing pages again, placed each on a building by its map point, and kept the 59 that stand on farm land. A listing counts as a farm stay when the board files it under <em>Bauernhof</em>, its own description calls it a farm (Bauernhof, Biobauernhof and similar), or its name contains Bauernhof or Bauernhaus. That gives 23 of the 59 on farm land and 16 of the 352 elsewhere, and 19 of the 51 holiday-let buildings on farm land.</li>
<li><strong>Translated the post into German.</strong> The assistant translated this text and the map labels for the German version.</li>
</ol>

<p><strong>What went wrong along the way</strong></p>
<ul>
<li>My settings stop the assistant from downloading with <code>curl</code>, so I ran the downloads myself. The first one saved an error page (the server rejected it), and the second hit a busy server; the third worked.</li>
<li>85% of buildings in OpenStreetMap have no recorded use, so a map coloured by use didn't work.</li>
<li>No free Airbnb data covers Flachau. Inside Airbnb has only Vienna for Austria, and Airbnb's terms forbid scraping it, so Airbnb-only lets are missing.</li>
<li>The zoning plan shows what the land is zoned for, not what each building is used for. SAGIS has no layer of building use that the assistant could find.</li>
<li>The farm check placed 411 of the 439 listing pages: 23 had no structured data, 2 had no map point and 3 were more than 40 m from any building. It found a listing for 41 of the 51 holiday-let buildings on farm land, so 19 is a minimum. It reads only each listing's description, so farms that don't mention it there, such as Prechtlhof, are not counted.</li>
<li>Several titles were rewritten after the real data showed they overclaimed.</li>
</ul>

<p><strong>Sources:</strong> OpenStreetMap contributors (ODbL); Statistik Austria; Land Salzburg, including its report on the 2024/25 tourism year (Statistik Tourismus) and the SAGIS zoning plan; flachau.com.</p>

</details>

{:else}

<details lang="de">
<summary>So ist das entstanden, mit einem KI-Assistenten</summary>

<p>Ich habe diese Karten mit Claude Code gemacht, dem KI-Programmierassistenten von Anthropic.</p>

<p><strong>Was er gemacht hat</strong></p>
<ol>
<li><strong>Öffentliche Daten zu Flachau gesichtet.</strong> Landes- und Bundesstatistiken, Wetter- und Schneearchive, Skirennergebnisse und Open-Data-Kataloge. Rund zwei Dutzend kleine Hilfsagenten lasen Webseiten und PDFs, und der Hauptassistent öffnete die wichtigsten PDFs selbst, um die Zahlen zu prüfen.</li>
<li><strong>Die Gebäude gezählt.</strong> Laut den Tabellen von Statistik Austria gab es 2024 1.192 Gebäude, 1971 waren es 311, dazu die Zahl der in jedem Jahrzehnt gebauten.</li>
<li><strong>Jeden Gebäudeumriss aus OpenStreetMap heruntergeladen</strong> (1.983 Stück) und ein Skript geschrieben, das daraus die kleine Datei macht, die diese Karten lesen.</li>
<li><strong>Eine Svelte-Komponente mit vier Varianten gebaut</strong>, zuerst mit erfundenen Testdaten, dann mit den echten Gebäuden. Die Gemeindegrenze wurde mit der amtlichen Fläche abgeglichen (117,1 gegenüber 117,3 km²).</li>
<li><strong>Die Unterkünfte gefunden.</strong> Alle 439 Einträge aus dem Verzeichnis des Tourismusverbands heruntergeladen und jeden einem Gebäude zugeordnet, über die Adresse oder über den Kartenpunkt im Umkreis von 40 m. 411 der 422 Einträge mit Unterkunftsart wurden zugeordnet; 17 weitere nennen keine Art und fehlen. Statistik Austria zählte im Winter 2024/25 441 Unterkünfte, ein paar fehlen also im Verzeichnis oder bei der Zuordnung.</li>
<li><strong>Gäste pro Nacht berechnet.</strong> Der Bericht des Landes Salzburg zum Tourismusjahr 2024/25 nennt für Flachau 844.953 Winternächtigungen und 10.336 Betten. 844.953 Nächte ÷ 181 Tage sind rund 4.700 pro Nacht.</li>
<li><strong>Den Flächenwidmungsplan ergänzt.</strong> Ich habe nach Flachaus Flächenwidmung aus SAGIS gefragt, dem Geodatendienst des Landes Salzburg. Der Assistent schrieb ein Skript, das die 2.104 Widmungsflächen in einem Rechteck um Flachau herunterlädt; ich habe es ausgeführt. Behalten wurden die 667 innerhalb der Gemeindegrenze, und jedes Gebäude bekam die Widmung unter seiner Mitte. 7 Gebäude liegen in keiner Widmungsfläche.</li>
<li><strong>Die Bauernhöfe geprüft.</strong> Die Seiten des Tourismusverbands wurden noch einmal heruntergeladen, jeder Eintrag über seinen Kartenpunkt einem Gebäude zugeordnet, und die 59 auf Ländlichem Gebiet behalten. Ein Eintrag zählt als Bauernhof, wenn der Verband ihn unter <em>Bauernhof</em> führt, seine eigene Beschreibung ihn als Hof bezeichnet (Bauernhof, Biobauernhof und ähnlich) oder sein Name Bauernhof oder Bauernhaus enthält. Das ergibt 23 der 59 auf Ländlichem Gebiet und 16 der 352 anderswo, und 19 der 51 Gebäude mit Ferienunterkünften auf Ländlichem Gebiet.</li>
<li><strong>Ins Deutsche übersetzt.</strong> Der Assistent hat diesen Text und die Beschriftungen der Karten für die deutsche Fassung übersetzt.</li>
</ol>

<p><strong>Was unterwegs schiefging</strong></p>
<ul>
<li>Meine Einstellungen erlauben dem Assistenten keine Downloads mit <code>curl</code>, also habe ich sie selbst ausgeführt. Der erste speicherte eine Fehlerseite (der Server lehnte ab), der zweite traf auf einen ausgelasteten Server; der dritte klappte.</li>
<li>85 % der Gebäude in OpenStreetMap haben keine eingetragene Nutzung, eine Karte nach Nutzung funktionierte also nicht.</li>
<li>Keine freien Airbnb-Daten decken Flachau ab. Inside Airbnb hat für Österreich nur Wien, und Airbnbs Nutzungsbedingungen verbieten Scraping, also fehlen Unterkünfte, die nur auf Airbnb stehen.</li>
<li>Der Flächenwidmungsplan zeigt, wofür eine Fläche gewidmet ist, nicht wofür ein Gebäude genutzt wird. Eine Ebene zur Gebäudenutzung hat der Assistent in SAGIS nicht gefunden.</li>
<li>Die Bauernhof-Prüfung konnte 411 der 439 Seiten zuordnen: 23 hatten keine strukturierten Daten, 2 keinen Kartenpunkt und 3 lagen mehr als 40 m vom nächsten Gebäude entfernt. Für 41 der 51 Gebäude auf Ländlichem Gebiet fand sie einen Eintrag, 19 ist also ein Mindestwert. Sie liest nur die Beschreibung jedes Eintrags; Höfe, die es dort nicht erwähnen, wie der Prechtlhof, zählen also nicht mit.</li>
<li>Mehrere Titel wurden umgeschrieben, nachdem die echten Daten zeigten, dass sie zu viel behaupteten.</li>
</ul>

<p><strong>Quellen:</strong> OpenStreetMap-Mitwirkende (ODbL); Statistik Austria; Land Salzburg, darunter der Bericht zum Tourismusjahr 2024/25 (Statistik Tourismus) und der Flächenwidmungsplan aus SAGIS; flachau.com.</p>

</details>

{/if}

<style>
  .lang-switch {
    display: flex;
    gap: 8px;
    margin-bottom: 1.5rem;
  }
  .lang-switch button {
    font: inherit;
    font-size: 0.9rem;
    padding: 4px 14px;
    border: 1px solid var(--color--text-shade);
    border-radius: 999px;
    background: transparent;
    color: var(--color--text);
    cursor: pointer;
  }
  .lang-switch button[aria-pressed='true'] {
    background: var(--color--text);
    color: var(--color--text-inverse);
  }
</style>
