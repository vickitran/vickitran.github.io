# Notes for AI assistants working on this site

## Keep the about summary up to date

The homepage about card has a two-sentence summary, written as if someone asked
"tell me about this person" after reading the blog. It lives in
`src/lib/data/about.ts` (`summary`).

**When a post is added, removed, unhidden or substantially changed**, rewrite it:

1. Read every published post in `src/routes/(blog-article)/*/+page.md`.
   Skip anything with `hidden: true` and anything not in that folder (drafts).
2. Write exactly two sentences, in the third person, about Victoria.
3. Only state what the posts actually say. No invented facts, numbers, employers,
   credentials or adjectives the posts don't support. When unsure, leave it out.
4. Keep the voice of the current text: friendly, light, a little playful, plain
   words, no hype. This is the reference:

   > Victoria is a data person who knits, or a knitter who does data, depending on
   > the day. She spends her time making charts from open data, tracking what
   > knitters love on Ravelry, and testing how far AI can take her analysis.

5. Keep the first sentence unless the posts no longer support it. Let the second
   sentence reflect what she has been writing about most recently.
6. Show Victoria the old and new text side by side and **wait for her yes** before
   saving. Never change it without her approval.

The card shows only this summary and Victoria's photo. Don't add a name or tag line back.

## Say how AI-assisted posts were made

When an AI assistant helps make a post (research, data, charts or code), end the post with a
collapsed `<details>` section titled "How this was made, with an AI assistant". In it:

1. Name the assistant. Leave out dates and times worked.
2. List the main steps, the data sources, and the checks run on the results.
3. Say what went wrong or was left out: failed downloads, data gaps, claims that were cut.
4. Credit every data source and its licence.

`src/routes/(blog-article)/flachau-stays/+page.md` is the reference.

## Other things to know

- Never commit or push without Victoria asking. Don't add AI attribution to commits.
- Each new post gets the next spare granny square automatically (`src/lib/data/squares.ts`).
  After 18 posts the build stops and asks for more squares to be rendered.
- Charts use the shared style in `src/lib/chartUtils/` (Newsreader, five colours,
  pure white). Call `createSvg` and `addFurniture`; don't draw titles in the SVG.
