// Step 1: capture a site and read its brand.
//   node scripts/probe.js <url> <outDir> [prep.json]
// Writes to <outDir>:
//   desk-0..4.png     desktop captures, 1440x900 @2x, scrolled 850px apart
//   phone-0..1.png    mobile captures, 390x844 @3x (1170x2532)
//   icon-*            the site's favicons / touch icons
//   info.json         title, icons, fonts, text colours, backgrounds, headings, images
//   components.json   a DRAFT config for components.js (only if the file does not exist yet)
//   board.json        a DRAFT config for compose.js    (only if the file does not exist yet)
// The drafts are guesses. Read info.json, look at the captures, then fix them.
const fs = require('fs'); const path = require('path');
const { launch, open, PHONE, DESKTOP } = require('./lib');
const { draftPalette } = require('./color');

const [url, out, prepFile] = process.argv.slice(2);
if (!url || !out) { console.log('usage: node scripts/probe.js <url> <outDir> [prep.json]'); process.exit(1); }
const prep = prepFile ? JSON.parse(fs.readFileSync(prepFile, 'utf8')) : [];
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await launch();
  try {
    const ctx = await browser.newContext(DESKTOP); const page = await ctx.newPage();
    await open(page, url, prep);
    for (let i = 0; i < 5; i++) {
      await page.screenshot({ path: path.join(out, `desk-${i}.png`) });
      await page.evaluate(() => window.scrollBy(0, 850)); await page.waitForTimeout(1800);
    }
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(800);

    const info = await page.evaluate(() => {
      // any CSS colour -> #rrggbb (null if mostly transparent), via a 1px canvas
      const cv = document.createElement('canvas'); cv.width = cv.height = 1;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      const hex = c => {
        cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data;
        return a < 200 ? null : '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
      };
      const icons = [...document.querySelectorAll('link[rel*=icon]')].map(l => ({ href: l.href, rel: l.rel, sizes: l.sizes?.value || '', type: l.type }));
      const fonts = new Map(), colors = new Map(), bgs = new Map(), gradients = new Set();
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); const a = r.width * r.height;
        if (a < 4 || cs.visibility === 'hidden' || cs.display === 'none') continue;
        if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
          const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(); fonts.set(f, (fonts.get(f) || 0) + 1);
          const c = hex(cs.color); if (c) colors.set(c, (colors.get(c) || 0) + 1);
        }
        const b = hex(cs.backgroundColor); if (b) bgs.set(b, (bgs.get(b) || 0) + a);
        if (cs.backgroundImage.includes('gradient')) gradients.add(cs.backgroundImage.slice(0, 140));
      }
      const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 12);
      const bodyBg = hex(getComputedStyle(document.body).backgroundColor) || hex(getComputedStyle(document.documentElement).backgroundColor);
      const meta = n => document.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content || '';
      // the header logo: the first visible img/svg in the header or in a link to the home page
      const homeLinks = [...document.querySelectorAll('a')].filter(a => { try { const u = new URL(a.href); return u.origin === location.origin && u.pathname === '/'; } catch { return false; } });
      const cands = [...document.querySelectorAll('header img, header svg, nav img, nav svg'), ...homeLinks.flatMap(a => [...a.querySelectorAll('img, svg')])]
        .filter(e => { const r = e.getBoundingClientRect(); return r.top < 220 && r.width >= 24 && r.height >= 16 && !e.closest('button'); });
      let logo = null; const le = cands[0];
      if (le?.tagName.toLowerCase() === 'svg') {
        const c = le.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        // bake in the colours the site's CSS gives it, so the copy renders on its own
        const src = [le, ...le.querySelectorAll('*')], dst = [c, ...c.querySelectorAll('*')];
        src.forEach((e, i) => { const cs = getComputedStyle(e), d = dst[i];
          for (const k of ['fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'color', 'stop-color']) d.style.setProperty(k, cs.getPropertyValue(k)); });
        c.removeAttribute('class');
        // rename ids so a copy rendered next to the original never borrows its masks or gradients
        let m = c.outerHTML; for (const e of dst) if (e.id) m = m.split(`#${e.id})`).join(`#bb-${e.id})`).split(`"#${e.id}"`).join(`"#bb-${e.id}"`).split(`id="${e.id}"`).join(`id="bb-${e.id}"`);
        if (!c.getAttribute('viewBox')) { const r = le.getBoundingClientRect(); c.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); }
        logo = { kind: 'svg', markup: m };
      } else if (le) logo = { kind: 'img', src: le.currentSrc || le.src };
      return {
        title: document.title, logo, url: location.href, siteName: meta('og:site_name'), themeColor: meta('theme-color'),
        icons,
        loadedFonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '') + ' ' + f.weight))],
        bodyBg, fonts: top(fonts), textColors: top(colors), backgrounds: top(bgs), gradients: [...gradients].slice(0, 6),
        headings: [...document.querySelectorAll('h1,h2,h3')].slice(0, 8).map(h => [h.tagName, h.innerText.slice(0, 80), getComputedStyle(h).fontFamily]),
        images: [...document.querySelectorAll('img,svg,canvas,video')].map(i => {
          const r = i.getBoundingClientRect();
          return [i.tagName, (i.currentSrc || i.getAttribute('src') || i.getAttribute('aria-label') || '').slice(0, 140), Math.round(r.width) + 'x' + Math.round(r.height)];
        }).filter(x => { const [w, h] = x[2].split('x').map(Number); return w > 40 && h > 40; }).slice(0, 20),
      };
    });
    fs.writeFileSync(path.join(out, 'info.json'), JSON.stringify(info, null, 1));
    await ctx.close();

    const m = await browser.newContext(PHONE); const p = await m.newPage();
    await open(p, url, prep);
    await p.screenshot({ path: path.join(out, 'phone-0.png') });
    await p.evaluate(() => window.scrollBy(0, 760)); await p.waitForTimeout(1800);
    await p.screenshot({ path: path.join(out, 'phone-1.png') });
    await m.close();

    // icons (data: URIs included)
    const saved = [];
    for (const ic of info.icons) {
      try {
        let buf, name;
        if (ic.href.startsWith('data:')) {
          const [, mime, b64, data] = ic.href.match(/^data:([^;,]+)(;base64)?,(.*)$/) || [];
          if (!mime) continue;
          buf = b64 ? Buffer.from(data, 'base64') : Buffer.from(decodeURIComponent(data));
          name = 'icon-inline' + saved.length + (mime.includes('svg') ? '.svg' : '.png');
        } else {
          const res = await fetch(ic.href); if (!res.ok) continue;
          buf = Buffer.from(await res.arrayBuffer());
          name = 'icon-' + path.basename(new URL(ic.href).pathname).replace(/[^\w.-]/g, '');
        }
        if (saved.some(s => s.name === name)) continue;
        fs.writeFileSync(path.join(out, name), buf); saved.push({ name, bytes: buf.length }); console.log('icon', name);
      } catch (e) { console.log('icon failed', ic.href.slice(0, 80)); }
    }
    if (!saved.length) { // fall back to /favicon.ico
      try {
        const res = await fetch(new URL('/favicon.ico', info.url)); if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer()); fs.writeFileSync(path.join(out, 'icon-favicon.ico'), buf);
          saved.push({ name: 'icon-favicon.ico', bytes: buf.length });
        }
      } catch {}
    }

    // header logo
    let logoFile = null;
    try {
      if (info.logo?.kind === 'svg') { logoFile = 'logo.svg'; fs.writeFileSync(path.join(out, logoFile), info.logo.markup); }
      else if (info.logo?.src && !info.logo.src.startsWith('data:')) {
        const res = await fetch(info.logo.src); const ext = (path.extname(new URL(info.logo.src).pathname) || '.png').toLowerCase();
        if (res.ok && /^\.(svg|png|webp|jpe?g|avif|gif)$/.test(ext)) { logoFile = 'logo' + ext; fs.writeFileSync(path.join(out, logoFile), Buffer.from(await res.arrayBuffer())); }
      }
      if (logoFile) console.log('logo', logoFile);
    } catch { logoFile = null; }

    // ---- drafts ----
    const host = new URL(info.url).hostname.replace(/^www\./, '');
    const svg = saved.find(s => s.name.endsWith('.svg'));
    // largest raster icon by pixel width (PNG header), PNGs before ICO
    const pngWidth = n => { const b = fs.readFileSync(path.join(out, n)); return b.slice(1, 4).toString() === 'PNG' ? b.readUInt32BE(16) : 0; };
    const raster = saved.filter(s => !s.name.endsWith('.svg')).map(s => ({ ...s, w: pngWidth(s.name) })).sort((a, b) => b.w - a.w || b.bytes - a.bytes)[0];
    // only fonts the page really loaded (a listed family that is not installed renders as a fallback)
    const loaded = new Set(info.loadedFonts.map(f => f.replace(/ [^ ]+$/, '').toLowerCase()));
    const fontsUsed = info.fonts.map(f => f[0]).filter(f => !/^(-apple-system|blinkmacsystemfont|system-ui|ui-sans-serif|ui-serif|ui-monospace|sans-serif|serif|monospace)$/i.test(f))
      .filter(f => !loaded.size || loaded.has(f.toLowerCase()));
    const f1 = fontsUsed[0] || 'sans-serif', f2 = fontsUsed[1] || f1;
    const bg = info.bodyBg || (info.backgrounds[0] || ['#ffffff'])[0];
    const pal = draftPalette(bg, info.textColors, info.backgrounds, info.themeColor);
    const name = info.siteName || info.title.split(/\s[|·•–—-]\s/)[0].trim() || host;

    const components = {
      url: info.url, out: '.', prep,
      // header logo first (usually sharper than the favicon), then an SVG icon, then the largest raster icon
      mark: logoFile ? (logoFile.endsWith('.svg') ? { svg: logoFile } : { png: logoFile }) : svg ? { svg: svg.name } : raster ? { png: raster.name } : null,
      type: {
        gap: 24,
        glyphs: [
          { text: 'Aa', font: f1, weight: 700, size: 150, color: pal.text },
          { text: f1 === f2 ? '123' : 'Aa', font: f2, weight: 600, size: 110, color: pal.panel },
        ],
        lines: [
          { font: f2, size: 20, color: pal.muted, html: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
          { font: f2, size: 20, color: pal.muted, html: 'abcdefghijklmnopqrstuvwxyz 0123456789' },
        ],
      },
    };
    // never overwrite configs someone already edited
    const keep = (file, data) => {
      const f = path.join(out, file);
      if (fs.existsSync(f)) { console.log('kept existing', file, '(delete it to get a fresh draft)'); return; }
      fs.writeFileSync(f, JSON.stringify(data, null, 1)); console.log('draft', f);
    };
    keep('components.json', components);

    const board = {
      output: 'board.png',
      images: { phone: 'phone-0.png', mark: 'mark.png', type: 'type.png', image: 'desk-1.png', ...(logoFile && (svg || raster) ? { favicon: svg ? svg.name : raster.name } : {}) },
      ...pal,
      markSize: 280, markRadius: 0,
      labels: {
        logo: name, type: f1 === f2 ? f1 : `${f1} · ${f2}`, domain: host,
        faviconFormat: svg ? 'SVG' : raster ? raster.name.split('.').pop().toUpperCase() : 'ICO',
      },
      tabTitle: info.title.length > 32 ? info.title.slice(0, 30).trim() + '…' : info.title,
      image: { mode: 'bleed', title: '', subtitle: '', cropY: 0 },
    };
    keep('board.json', board);

    console.log(JSON.stringify({ title: info.title, url: info.url, fonts: info.fonts.slice(0, 5), palette: pal.swatches, icons: saved.map(s => s.name) }, null, 1));
  } finally { await browser.close(); }
})();
