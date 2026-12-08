// Small colour helpers used to draft a board's palette from what probe.js reads off the page.
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };
const lum = h => { const [r, g, b] = hex2rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const dist = (a, b) => { const A = hex2rgb(a), B = hex2rgb(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
// colourfulness: saturation weighted by how far lightness is from black/white
const chroma = h => { const c = hex2rgb(h).map(v => v / 255); const mx = Math.max(...c), mn = Math.min(...c); return mx - mn; };

// Draft the palette. bg = page background, texts/bgs = [[hex, weight], ...] most-used first,
// themeColor = <meta name=theme-color> (used as the accent when it is colourful).
function draftPalette(bg, texts, bgs, themeColor) {
  const text = (texts.find(([h]) => dist(h, bg) > 120) || [lum(bg) > 0.5 ? '#111111' : '#f2f2f2'])[0];
  const dark = lum(bg) < 0.5;
  const pool = [...bgs, ...texts].map(([h]) => h).filter((h, i, a) => a.indexOf(h) === i);
  const colourful = pool.filter(h => chroma(h) > 0.25).sort((a, b) => chroma(b) - chroma(a));
  const theme = /^#[0-9a-f]{6}$/i.test(themeColor || '') && chroma(themeColor) > 0.25 ? themeColor.toLowerCase() : null;
  const accent = theme || colourful[0] || mix(text, bg, 0.35);
  const rest = [];
  for (const h of [...colourful.slice(1), ...pool]) {
    if ([bg, text, accent, ...rest].every(o => dist(o, h) > 60)) rest.push(h);
    if (rest.length === 2) break;
  }
  while (rest.length < 2) rest.push(mix(accent, dark ? '#ffffff' : '#000000', 0.35 * (rest.length + 1)));
  const lift = t => mix(bg, text, t);
  return {
    frame: bg,
    card: lift(dark ? 0.06 : 0.04),
    chip: lift(dark ? 0.11 : 0.08),
    muted: lift(0.5),
    text,
    panel: accent,
    // labels on the accent panel: dark when dark text reads better on it, else light
    panelLabel: (lum(accent) + 0.05) / 0.05 > 1.05 / (lum(accent) + 0.05) ? mix(accent, '#000000', 0.78) : mix(accent, '#ffffff', 0.8),
    phoneBody: dark ? bg : '#111111',
    phoneBorder: lift(0.16),
    swatches: [bg, text, accent, ...rest],
    swatchBorder: lift(0.16),
  };
}

module.exports = { hex2rgb, rgb2hex, mix, lum, dist, chroma, draftPalette };
