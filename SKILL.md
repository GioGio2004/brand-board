---
name: brand-board
description: Turn any website into a 1920x1080 "brand board" - a bento image built only from the site's own pieces - its mobile view on a phone on a panel in the site's accent colour, its logo, its typeface (rendered in the site's own web fonts), its favicon with a browser tab, its colour swatches and one signature visual. Use when the user asks for a brand board, a brand sheet, a style tile, a design-system snapshot or a showcase image of a website, or wants to show a site's logo, fonts and colours at a glance.
---

# Brand board

One fixed layout, filled from the site itself. Three scripts do the work; you make the
judgement calls (which colours, which fonts, which visual) and check the result.

Example: `docs/example-shemoqmedi.jpg`, made from `examples/shemoqmedi/`. Look at it first.

## Setup (once)

In this skill's folder: `npm install`, then `npx playwright install chromium`.
To use an installed browser instead, set `BRAND_BOARD_CHANNEL=msedge` (or `chrome`).
Work in an output folder per site, e.g. `out/<site>/`. Run scripts from the skill folder.

## The layout (never change it)

1920x1080, frame colour = the site's main background. 40px margin, 20px gutters, radius 28.

| Column | Card | Content |
| --- | --- | --- |
| Left x40 w560 | Logo (y40 h470) | the mark large (280px), or 230px with the wordmark under it |
| | Typeface (y530 h510) | two big glyph groups + 2-3 sample lines, in the site's own fonts |
| Centre x620 w680 h1000 | Mobile panel in the accent colour | one phone with the site's mobile view |
| Right x1320 w560 | Favicon (y40 h280) | the icon at 64/48/32/16px + a browser tab with the real `<title>` |
| | Colour (y340 h250) | five swatches with hex labels |
| | Image (y610 h430) | the site's signature visual |

## Rules

- **Only the site's own pieces**: its logo, favicon, fonts, colours, screenshots and artwork.
  No third-party logos (tech stacks, clients, employers), no invented UI, no stock art. If the
  site shows its clients' brands, keep them out of the board.
- **No duplicates**: the image card shows something the phone does not.
- **One phone only.**
- **Colours come from computed styles, not guesses**: swatch 1 = main background, 2 = main
  text, 3 = accent (= the panel), 4-5 = secondary colours. Every swatch must be visible on the
  card colour; swap one that disappears.
- Panel labels must be readable on the accent (dark on light accents, light on dark ones).
- Card = the site's raised-surface colour (or the background lifted a step); chip = one step
  lighter; muted = the site's muted text colour.
- Tab title = the real document title, shortened to about 30 characters.
- Fonts are rendered inside the site's own page, so the real web fonts are used. Never swap in
  a look-alike. Clipped glyphs or a fallback font mean the font name is wrong: read it from
  `getComputedStyle` of the element that uses it.
- Cookie banners: click the decline button. Onboarding quizzes: pick an answer and skip to the
  real home page (see `prep` below).
- The board shows someone's brand. Making one for review or reference is fine; ask the user to
  get the site owner's permission before it is published anywhere.

## Steps

1. **Capture and read the brand**
   `node scripts/probe.js <url> out/<site> [prep.json]`
   - Writes desktop captures (`desk-0..4.png`), mobile captures (`phone-0..1.png`), the
     favicons (`icon-*`) and `info.json` (title, fonts, text colours, backgrounds, headings, images).
   - Also writes **draft** `components.json` and `board.json` with guessed fonts and palette
     (only when those files do not exist yet).
   - `BRAND_BOARD_SCHEME=dark` captures the site's dark theme.
   - `prep.json` handles banners and quizzes: `[{"click":"Decline"},{"clickPartial":"beginner"},{"click":"Skip","after":3500}]`.
   - Read `info.json` and look at the captures before you trust the drafts.

2. **Render the pieces**: fix `out/<site>/components.json` (see `references/config.md`), then
   `node scripts/components.js out/<site>/components.json`
   - Makes `mark.png` (from an SVG or PNG logo/favicon), `type.png` (type specimen), and optionally
     `wordmark.png`, element screenshots (`elements`) and downloaded originals (`downloads`).
   - Look at every output: a blurry mark, clipped glyphs, a fallback font.
   - The favicon is often not the best logo. Look for the header logo (an `<img>` or `<svg>`)
     and use it through `downloads` or `elements`.

3. **Compose**: fix `out/<site>/board.json`, then
   `node scripts/compose.js out/<site>/board.json`
   - Writes the board (`output`, PNG or JPG; `"scale": 2` for 3840x2160).
   - Choose the image card: a render or artwork (`bleed`), a diagram or component screenshot
     (`framed`), or a cut-out illustration (`object`). It must not repeat the phone.
   - If the favicon differs from the logo, add it as `images.favicon`.

4. **Check** the image at full size, looking for:
   - clipped text, a label colliding with its card, a blurry or stretched mark;
   - a swatch that disappears into its card, a duplicate between the phone and the image card;
   - empty space in the image card.

   Fix the configs and run steps 2-3 again.

5. **Report**: say what is in each card and where the file is. Offer `desk-*.png` as extra
   screenshots of the site.
