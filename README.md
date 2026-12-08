# brand-board

**Turn any website into a brand board, using only the site's own pieces.**

A [Claude Code](https://claude.com/claude-code) skill. Give it a URL and it captures the site,
reads its fonts, colours and icons from the live page, and lays them out on one 1920x1080 image:

![A brand board made from shemoqmedi.space](docs/example-shemoqmedi.jpg)

| Card | What goes in it |
| --- | --- |
| **Logo** | the site's mark, large |
| **Typeface** | a specimen set in the site's **own web fonts**, rendered inside the site's page |
| **Mobile** | the real mobile view on a phone, on a panel in the site's accent colour |
| **Favicon** | the icon at 64 / 48 / 32 / 16 px and a browser tab with the real `<title>` |
| **Colour** | five swatches taken from computed styles, not eyeballed |
| **Image** | one signature visual: a render, a diagram, an illustration |

It's useful for portfolio and case-study covers, design reviews, client handovers, and for
showcase sites that want every listing to look consistent.
We built it for [Shemoqmedi](https://www.shemoqmedi.space), a web design awards site, where
every listed site gets one.

## Install

```bash
git clone https://github.com/GioGio2004/brand-board ~/.claude/skills/brand-board
cd ~/.claude/skills/brand-board
npm install
npx playwright install chromium
```

You need Node 18+. On Windows, clone to `%USERPROFILE%\.claude\skills\brand-board`.

## Use it with Claude

Ask Claude Code:

> Make a brand board for https://your-site.com

Claude captures the site, picks the fonts, palette and signature visual, renders the board,
checks it and fixes what's off. `SKILL.md` holds the instructions it follows, so any agent that
reads `SKILL.md` skills can use it.

## Use it by hand

Three scripts, run from the skill folder:

```bash
# 1. capture the site + write draft configs
node scripts/probe.js https://your-site.com out/your-site

# 2. render the logo, type specimen and extra pieces (edit components.json first)
node scripts/components.js out/your-site/components.json

# 3. lay it all out (edit board.json first)
node scripts/compose.js out/your-site/board.json
```

`probe.js` writes draft `components.json` and `board.json` with its best guess at fonts and
colours, so step 2 and 3 work straight away. The result gets good once you fix the details:
the real header logo, the right image card, a swatch that blends in.
Every field is in [`references/config.md`](references/config.md).

To rebuild the image above: `examples/shemoqmedi/` has its two configs.

Options:

- `BRAND_BOARD_SCHEME=dark` captures a site's dark theme.
- `BRAND_BOARD_CHANNEL=msedge` (or `chrome`) uses an installed browser instead of Playwright's Chromium.
- `"scale": 2` in `board.json` renders 3840x2160.
- `prep` steps click through cookie banners and onboarding quizzes before capturing.

## How it works

- **Fonts are never copied.** The type specimen and wordmark are rendered *inside the site's
  own page*, so its `@font-face` rules apply and no font file leaves the site.
- **Colours come from computed styles** of every visible element, ranked by area and use.
- **Everything is a screenshot of real HTML** in headless Chromium (Playwright). No design tool,
  no account, no API key.

## Using other people's brands

A brand board is made of someone else's logo, fonts and screenshots. Making one for review,
research or your own reference is fine. **Ask the site owner before you publish it.** The
skill tells Claude to keep third-party logos (clients, tech stacks, employers) off the board.

## Licence

[MIT](LICENSE). The example image shows Shemoqmedi's own brand: its crow, colours and Site of
the Day seal are not covered by the MIT licence and are not for reuse.
