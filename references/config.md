# Config reference

Two JSON files per site, both in the site's output folder. Paths inside them are relative to the
file itself. `probe.js` writes drafts of both.

## components.json (for `scripts/components.js`)

| Field | What it does |
| --- | --- |
| `url` | The page to render in. Its web fonts are used for every render. |
| `out` | Output folder, usually `"."`. |
| `prep` | Steps after load: `{"click":"exact text"}`, `{"clickPartial":"text"}`, `{"wait":ms}`, `{"goto":"url"}`; each may add `"after": ms`. |
| `mark` | `{"svg":"icon.svg"}` renders an SVG at 512px; `{"png":"file"}` copies a PNG or renders any other image (ICO, WebP...). Output: `mark.png`. |
| `type` | The specimen (`type.png`, 920x600, transparent). `glyphs`: 1-2 big groups `{text, font, weight, size, color, spacing, transform}`. `lines`: 2-3 sample lines `{font, size, color, html}`. `gap` between glyph groups. |
| `wordmark` | Optional `{text, font, weight, size, color \| gradient, spacing}`, rendered as `wordmark.png` (1040x320). Only when the site's logo is set in a font. |
| `downloads` | `[{"name":"guitar","url":"https://..."}]`: saved as `<name>.<ext>`, untouched. Good for the header logo or an illustration the site serves as a file. |
| `elements` | `[{"name":"pipeline","selector":"svg[aria-label^='Pipeline']","upToText":"DRAWN BY","nth":0,"transparent":false}]`: an element screenshot. `upToText` climbs to the first parent that contains that text (to include a caption). |

Example:

```json
{
  "url": "https://example.com/",
  "out": ".",
  "prep": [{ "click": "Decline" }],
  "mark": { "svg": "icon-logo.svg" },
  "type": {
    "gap": 22,
    "glyphs": [
      { "text": "Aa", "font": "Space Grotesk", "weight": 600, "size": 160, "color": "#e6f1fb", "spacing": "-0.05em" },
      { "text": "{}", "font": "JetBrains Mono", "weight": 700, "size": 96, "color": "#5eead4" }
    ],
    "lines": [
      { "font": "JetBrains Mono", "size": 19, "color": "#8fb0cc", "html": "<span style='color:#5eead4'>const</span> brand = 'yours';" },
      { "font": "JetBrains Mono", "size": 19, "color": "#8fb0cc", "html": "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
      { "font": "JetBrains Mono", "size": 19, "color": "#8fb0cc", "html": "abcdefghijklmnopqrstuvwxyz 0123456789" }
    ]
  },
  "elements": [{ "name": "hero-art", "selector": "canvas", "nth": 1 }]
}
```

## board.json (for `scripts/compose.js`)

| Field | What it does |
| --- | --- |
| `output` | File to write: `board.png` or `board.jpg` (JPG q92). |
| `scale` | 1 (1920x1080, default) or 2 (3840x2160). |
| `images` | `phone`, `mark`, `type`, `image` (required); `wordmark`, `favicon` (optional). PNG, JPG, WebP, SVG, GIF, AVIF. |
| `frame` | Background around the cards: the site's main background. |
| `card`, `chip` | Card colour and the browser-tab chip colour (one step lighter). |
| `text`, `muted` | Tab title colour; label colour. |
| `panel`, `panelLabel` | The accent panel behind the phone and its label colour. |
| `phoneBody`, `phoneBorder` | The phone's body and its thin edge. |
| `phoneCrop` | Optional `{x,y,w,h}` (0-1) crop of the phone screenshot. |
| `swatches`, `swatchBorder` | Five hex colours; the first gets a thin border. |
| `markSize` | Mark size in the Logo card (default 280). |
| `markRadius` | Corner radius of the mark (for app-icon style marks). |
| `markCrop` | `{x,y,w,h}` crop of the mark, e.g. to trim a glow. Also applies to the favicon when it uses the mark. |
| `faviconRound` | Round the favicon's corners like an app icon. |
| `labels` | `logo` (logo name), `type` (font names), `domain`, `faviconFormat` (`SVG`, `PNG`, `ICO`). |
| `tabTitle` | Text in the browser tab: the real `<title>`, about 30 characters. |
| `image` | The image card, see below. |
| `fonts` | Optional `{ui, label}`: board fonts (default Inter and Space Mono, loaded from Bunny Fonts). |

### image card modes

- `bleed`: a render, photo or artwork filling the card, with `title` and `subtitle` over it.
  `cropY` (or `cropX`) moves the crop, 0-1. `borderColor` for the thin edge.
- `framed`: a screenshot of a component with its own captions (a diagram, a dashboard, a chart),
  inset on `cardColor` (default the frame colour).
- `object`: a cut-out illustration on the card, under two labels (`title` left, `subtitle` right).

Example:

```json
{
  "output": "board.jpg",
  "images": { "phone": "phone-0.png", "mark": "mark.png", "type": "type.png", "image": "hero-art.png" },
  "frame": "#04111d", "card": "#0d243a", "chip": "#14304b", "muted": "#6689a8", "text": "#e6f1fb",
  "panel": "#5eead4", "panelLabel": "#04211c", "phoneBody": "#06121e", "phoneBorder": "#1d3a55",
  "swatches": ["#071a2c", "#e6f1fb", "#5eead4", "#7dd3fc", "#fbbf24"], "swatchBorder": "#1d3a55",
  "markSize": 280, "markRadius": 62,
  "labels": { "logo": "Example", "type": "JetBrains Mono", "domain": "example.com", "faviconFormat": "SVG" },
  "tabTitle": "Example · Data Studio",
  "image": { "mode": "bleed", "title": "Hero scene", "subtitle": "WebGL · Three.js", "cropY": 0.15 }
}
```

## Picking colours

`info.json` lists `textColors` (by count) and `backgrounds` (by area), already as hex. The
drafts pick: frame = body background, text = most used text colour that contrasts with it,
accent = the most colourful colour on the page, then two more distinct colours. Check them
against the captures: a site whose accent only appears in a dark theme, a hover state or an
image needs a manual pick (`BRAND_BOARD_SCHEME=dark` for dark themes).
