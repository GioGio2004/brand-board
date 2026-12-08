// Step 3: lay the pieces out on the fixed brand-board grid and render the final image.
//   node scripts/compose.js <outDir>/board.json
// Image paths in the config are relative to the config file. Writes config.output (PNG, or JPG if
// the name ends in .jpg) at 1920x1080 x config.scale (default 1).
//
// The grid (1920x1080, 40px outer margin, 20px gutters, radius 28):
//   left   x40   w560: Logo card y40 h470 / Typeface card y530 h510
//   centre x620  w680 y40 h1000: accent panel with one phone (body 388x809 at 766,150; screen 362x783)
//   right  x1320 w560: Favicon card y40 h280 / Colour card y340 h250 / Image card y610 h430
const fs = require('fs'); const path = require('path');
const { launch } = require('./lib');

const cfgFile = process.argv[2];
if (!cfgFile) { console.log('usage: node scripts/compose.js <board.json>'); process.exit(1); }
const C = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const base = path.dirname(path.resolve(cfgFile));
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.ico': 'image/x-icon' };
const dataUrl = f => `data:${MIME[path.extname(f).toLowerCase()] || 'image/png'};base64,${fs.readFileSync(f).toString('base64')}`;

for (const r of ['phone', 'mark', 'type', 'image']) if (!C.images?.[r]) { console.error(`board.json: images.${r} is required`); process.exit(1); }
const images = {};
for (const [role, file] of Object.entries(C.images)) {
  const f = path.resolve(base, file);
  if (!fs.existsSync(f)) { console.error(`missing ${role}: ${f}`); process.exit(1); }
  images[role] = dataUrl(f);
}

const UI = C.fonts?.ui || 'Inter', LABEL = C.fonts?.label || 'Space Mono';
const fontCss = `https://fonts.bunny.net/css?family=${UI.toLowerCase().replace(/ /g, '-')}:400,500,600|${LABEL.toLowerCase().replace(/ /g, '-')}:400`;
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${fontCss}">
<style>html,body{margin:0;width:1920px;height:1080px;overflow:hidden}#b{position:relative;width:1920px;height:1080px}
#b>*{position:absolute;box-sizing:border-box}.t{white-space:pre-wrap;overflow-wrap:break-word}</style></head><body><div id="b"></div></body></html>`;

// Runs in the page: same layout as the original skill, drawn with absolutely positioned elements.
async function layout({ C, images, UI, LABEL }) {
  const root = document.getElementById('b');
  const nat = {};
  await Promise.all(Object.entries(images).map(([r, src]) => new Promise(res => {
    const i = new Image(); i.onload = () => { nat[r] = { url: src, natW: i.naturalWidth, natH: i.naturalHeight }; res(); }; i.onerror = () => res(); i.src = src;
  })));
  const img = nat;
  const el = (tag, css) => { const e = document.createElement(tag); Object.assign(e.style, css); root.appendChild(e); return e; };
  const shadowCss = s => s ? `0 ${Math.round(28 * s)}px ${Math.round(70 * s)}px rgba(0,0,0,${(0.55 * s).toFixed(2)})` : '';
  const ring = (w, c) => w ? `inset 0 0 0 ${w}px ${c}` : '';
  const rect = (x, y, w, h, color, radius, o = {}) => el('div', {
    left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', background: color, borderRadius: radius + 'px',
    boxShadow: [ring(o.border, o.borderColor), shadowCss(o.shadow)].filter(Boolean).join(','),
  });
  const pic = (src, x, y, w, h, o = {}) => {
    if (!src) return;
    const box = el('div', { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: (o.radius || 0) + 'px', overflow: 'hidden' });
    const c = o.crop || { x: 0, y: 0, w: 1, h: 1 };
    const im = document.createElement('img'); im.src = src.url;
    const W = w / c.w, H = h / c.h;
    Object.assign(im.style, { position: 'absolute', width: W + 'px', height: H + 'px', left: -c.x * W + 'px', top: -c.y * H + 'px', maxWidth: 'none' });
    box.appendChild(im);
    if (o.border) { const r = document.createElement('div'); Object.assign(r.style, { position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: ring(o.border, o.borderColor) }); box.appendChild(r); }
  };
  const txt = (text, x, y, w, size, o = {}) => {
    if (!text) return;
    const e = el('div', {
      left: x + 'px', top: y + 'px', width: w + 'px', fontFamily: `"${o.font || UI}", system-ui, sans-serif`, fontWeight: o.weight || 500,
      fontSize: size + 'px', lineHeight: 1.2, letterSpacing: (o.letterSpacing || 0) + 'em', color: o.color || C.text,
      textAlign: o.align || 'left', textTransform: { upper: 'uppercase', lower: 'lowercase' }[o.transform] || 'none',
      textShadow: o.shadow ? `0 2px ${Math.round(24 * o.shadow)}px rgba(0,0,0,${(1.2 * o.shadow).toFixed(2)})` : 'none',
      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    });
    e.textContent = text;
  };
  const label = (t, x, y, w = 240, o = {}) => txt(t, x, y, w, o.size || 15, { font: LABEL, weight: 400, letterSpacing: 0.08, transform: 'upper', color: C.muted, ...o });
  const fit = (nw, nh, bw, bh) => { const s = Math.min(bw / nw, bh / nh); return [Math.round(nw * s), Math.round(nh * s)]; };
  // a picture in a square slot: cropped pictures fill it, others are fitted (a wide logo stays wide)
  const square = (src, x, y, s, o = {}) => {
    if (!src) return;
    if (o.crop || src.natW === src.natH) return pic(src, x, y, s, s, o);
    const [w, h] = fit(src.natW, src.natH, s, s); pic(src, x + (s - w) / 2, y + (s - h) / 2, w, h, o);
  };
  const R = 28, CARD = C.card, L = C.labels || {};
  const markCrop = C.markCrop || null, markR = C.markRadius ?? 0;

  document.body.style.background = C.frame;

  // Logo
  rect(40, 40, 560, 470, CARD, R);
  label('Logo', 80, 76); label(L.logo, 320, 76, 240, { align: 'right' });
  if (img.wordmark) {
    square(img.mark, 205, 118, 230, { radius: Math.round(markR * 230 / 280), crop: markCrop });
    const [ww, wh] = fit(img.wordmark.natW, img.wordmark.natH, 310, 95);
    pic(img.wordmark, 320 - ww / 2, 368, ww, wh);
  } else {
    const s = C.markSize || 280; square(img.mark, 320 - s / 2, 135 + (300 - s) / 2, s, { radius: markR, crop: markCrop });
  }
  // Typeface
  rect(40, 530, 560, 510, CARD, R);
  label('Typeface', 80, 566); label(L.type, 320, 566, 240, { align: 'right' });
  pic(img.type, 80, 687, 480, 313);
  // Mobile panel + phone
  rect(620, 40, 680, 1000, C.panel, R);
  label('Mobile', 660, 76, 240, { color: C.panelLabel });
  label(L.domain, 1020, 76, 240, { color: C.panelLabel, align: 'right', transform: 'lower' });
  rect(766, 150, 388, 809, C.phoneBody, 62, { border: 2, borderColor: C.phoneBorder, shadow: 0.6 });
  pic(img.phone, 779, 163, 362, 783, { radius: 50, crop: C.phoneCrop || null });
  // Favicon: its own upload when the site's favicon differs from its logo, else the mark
  rect(1320, 40, 560, 280, CARD, R);
  label('Favicon', 1360, 76); label(L.faviconFormat, 1600, 76, 240, { align: 'right' });
  const fav = img.favicon || img.mark, favCrop = img.favicon ? null : markCrop;
  [[64, 1360], [48, 1444], [32, 1512], [16, 1564]].forEach(([s, x]) => square(fav, x, 180 - s, s, { crop: favCrop, radius: C.faviconRound ? Math.round(s * 0.22) : 0 }));
  rect(1360, 212, 480, 68, C.chip, 16);
  square(fav, 1382, 231, 30, { crop: favCrop, radius: C.faviconRound ? 7 : 0 });
  txt(C.tabTitle, 1426, 233, 340, 19, { weight: 500 });
  txt('×', 1790, 229, 30, 24, { weight: 400, color: C.muted, align: 'center' });
  // Colour
  rect(1320, 340, 560, 250, CARD, R);
  label('Colour', 1360, 376);
  (C.swatches || []).slice(0, 5).forEach((c, i) => {
    const x = 1360 + i * 99;
    rect(x, 424, 84, 100, c, 14, i === 0 ? { border: 2, borderColor: C.swatchBorder || C.chip } : {});
    label(c.replace('#', '').toUpperCase(), x - 8, 540, 100, { size: 13, letterSpacing: 0.02, align: 'center' });
  });
  // Image card: bleed (fills the card, title over it) | object (cut-out under labels) | framed (inset screenshot)
  const I = C.image || { mode: 'bleed' }, im = img.image;
  if (I.mode === 'object') {
    rect(1320, 610, 560, 430, I.cardColor || CARD, R);
    label(I.title, 1360, 646, 300); label(I.subtitle, 1600, 646, 240, { align: 'right' });
    const [w, h] = fit(im.natW, im.natH, 500, 330); pic(im, 1600 - w / 2, 690 + (330 - h) / 2, w, h);
  } else if (I.mode === 'framed') {
    rect(1320, 610, 560, 430, I.cardColor || C.frame, R, { border: 2, borderColor: C.chip });
    const [w, h] = fit(im.natW, im.natH, 520, 394); pic(im, 1600 - w / 2, 825 - h / 2, w, h, { radius: 10 });
  } else {
    const cardR = 560 / 430, natR = im.natW / im.natH;
    const crop = natR > cardR ? { x: I.cropX ?? (1 - cardR / natR) / 2, y: 0, w: cardR / natR, h: 1 } : { x: 0, y: I.cropY ?? (1 - natR / cardR) / 2, w: 1, h: natR / cardR };
    pic(im, 1320, 610, 560, 430, { radius: R, crop, border: 2, borderColor: I.borderColor || C.chip });
    if (I.title) {
      const shade = el('div', { left: '1320px', top: '880px', width: '560px', height: '160px', borderRadius: `0 0 ${R}px ${R}px`, background: 'linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.55))' });
      txt(I.title, 1360, 948, 480, 30, { weight: 600, shadow: 0.5, color: '#ffffff' });
      txt(I.subtitle, 1360, 990, 480, 17, { weight: 400, color: '#dde1ea', shadow: 0.5 });
    }
  }
  await document.fonts.ready;
  return Object.fromEntries(Object.entries(img).map(([k, v]) => [k, [v.natW, v.natH]]));
}

(async () => {
  const browser = await launch();
  try {
    const scale = C.scale || 1;
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
    await page.setContent(html, { waitUntil: 'networkidle' }).catch(() => {});
    const sizes = await page.evaluate(`(${layout.toString()})(${JSON.stringify({ C, images, UI, LABEL })})`);
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
    await page.waitForTimeout(400);
    const outFile = path.resolve(base, C.output || 'board.png');
    const jpg = /\.jpe?g$/i.test(outFile);
    await page.screenshot({ path: outFile, type: jpg ? 'jpeg' : 'png', quality: jpg ? 92 : undefined });
    console.log('pieces', JSON.stringify(sizes));
    console.log('board  ', outFile);
  } finally { await browser.close(); }
})();
