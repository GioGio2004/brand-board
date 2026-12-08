// Step 2: render the brand pieces for the board.
//   node scripts/components.js <outDir>/components.json
// Everything is rendered INSIDE the site's own page, so the site's own web fonts are used
// (no font files are copied or redistributed). Paths in the config are relative to the config file.
// Outputs (in config.out):
//   mark.png      the logo mark (rendered from an SVG favicon/logo; a PNG is copied, other formats rendered)
//   type.png      920x600 transparent type specimen (two big glyph groups + 2-3 sample lines)
//   wordmark.png  1040x320 transparent wordmark (optional)
//   <name>.png    element screenshots (optional): a diagram, a hero title, a 3D canvas...
//   <name>.<ext>  downloaded originals (optional): an illustration the site serves as a file
// See references/config.md for every field.
const fs = require('fs'); const path = require('path');
const { launch, open, DESKTOP } = require('./lib');

const cfgFile = process.argv[2];
if (!cfgFile) { console.log('usage: node scripts/components.js <components.json>'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const base = path.dirname(path.resolve(cfgFile));
const rel = p => path.resolve(base, p);
const out = rel(cfg.out || '.'); fs.mkdirSync(out, { recursive: true });
const q = s => String(s).replace(/"/g, "'");
const mime = f => ({ '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' })[path.extname(f).toLowerCase()] || 'application/octet-stream';

async function render(page, file, w, h, html) {
  await page.setViewportSize({ width: w, height: h });
  // Hide the page instead of deleting it: some builders (Framer) keep their @font-face rules inside <body>.
  await page.evaluate(([html]) => {
    document.getElementById('bb-cmp')?.remove();
    const d = document.createElement('div'); d.id = 'bb-cmp'; d.innerHTML = html; document.body.appendChild(d);
    window.scrollTo(0, 0);
  }, [html]);
  await page.addStyleTag({ content: 'html,body{background:transparent!important;margin:0!important;overflow:hidden!important} body>*:not(#bb-cmp):not(style):not(script){visibility:hidden!important} #bb-cmp,#bb-cmp *{visibility:visible!important} #bb-cmp{position:fixed;inset:0;z-index:2147483647}' });
  await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => {}))));
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, file), omitBackground: true });
  console.log('rendered', file);
}

function typeHtml(t) {
  const glyphs = t.glyphs.map(g => `<span style="font-family:${q(g.font)};font-weight:${g.weight || 700};font-size:${g.size || 150}px;line-height:.88;letter-spacing:${g.spacing || '-0.03em'};color:${g.color};${g.transform ? 'text-transform:' + g.transform : ''}">${g.text}</span>`).join('');
  const lines = (t.lines || []).map(l => `<div style="font-family:${q(l.font)};font-size:${l.size || 20}px;line-height:1.55;color:${l.color};white-space:nowrap">${l.html}</div>`).join('');
  return `<div style="height:300px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;align-items:baseline;gap:${t.gap || 24}px">${glyphs}</div><div>${lines}</div></div>`;
}

(async () => {
  const browser = await launch();
  try {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();

    for (const d of cfg.downloads || []) {
      const res = await fetch(d.url); const ext = path.extname(new URL(d.url).pathname) || '.bin';
      fs.writeFileSync(path.join(out, d.name + ext), Buffer.from(await res.arrayBuffer())); console.log('downloaded', d.name + ext);
    }

    for (const e of cfg.elements || []) {
      await open(page, e.url || cfg.url, e.prep || cfg.prep || []);
      const h = await page.evaluateHandle(([sel, upTo, nth]) => {
        let el = document.querySelectorAll(sel)[nth || 0];
        if (upTo) while (el && !(el.innerText || '').includes(upTo)) el = el.parentElement;
        return el;
      }, [e.selector, e.upToText || null, e.nth || 0]);
      const el = h.asElement(); if (!el) { console.log('element not found', e.name); continue; }
      await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
      await el.screenshot({ path: path.join(out, e.name + '.png'), omitBackground: !!e.transparent });
      console.log('element', e.name, await el.boundingBox());
    }

    await open(page, cfg.url, cfg.prep || []);
    if (cfg.mark?.svg) {
      let svg = fs.readFileSync(rel(cfg.mark.svg), 'utf8').replace(/<\?xml[^>]*>/, '');
      svg = svg.replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, '<svg$1').replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, '<svg$1').replace('<svg', '<svg width="512" height="512"');
      await render(page, 'mark.png', 512, 512, `<div style="width:512px;height:512px">${svg}</div>`);
    } else if (cfg.mark?.png) {
      const src = rel(cfg.mark.png);
      if (path.extname(src).toLowerCase() === '.png') { fs.copyFileSync(src, path.join(out, 'mark.png')); console.log('copied mark.png'); }
      else {
        const data = `data:${mime(src)};base64,${fs.readFileSync(src).toString('base64')}`;
        await render(page, 'mark.png', 512, 512, `<img src="${data}" style="width:512px;height:512px;object-fit:contain">`);
      }
    }
    if (cfg.type) await render(page, 'type.png', 460, 300, typeHtml(cfg.type));
    if (cfg.wordmark) {
      const w = cfg.wordmark;
      const paint = w.gradient ? `background:${w.gradient};-webkit-background-clip:text;background-clip:text;color:transparent` : `color:${w.color}`;
      await render(page, 'wordmark.png', 520, 160, `<div style="height:160px;display:flex;align-items:center;justify-content:center"><span style="font-family:${q(w.font)};font-weight:${w.weight || 700};font-size:${w.size || 110}px;letter-spacing:${w.spacing || '-0.02em'};line-height:1.1;${paint}">${w.text}</span></div>`);
    }
    await ctx.close();
  } finally { await browser.close(); }
})();
