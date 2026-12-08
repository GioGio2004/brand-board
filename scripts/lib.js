// Shared helpers for the brand-board scripts.
// Browser: Playwright Chromium by default. Set BRAND_BOARD_CHANNEL=msedge (or chrome) to use an
// installed Edge/Chrome instead of the bundled Chromium.
// Set BRAND_BOARD_SCHEME=dark to capture a site's dark theme (prefers-color-scheme: dark).
const { chromium } = require('playwright');

const NO_SCROLLBAR = 'html{scrollbar-width:none} ::-webkit-scrollbar{display:none}';
const colorScheme = process.env.BRAND_BOARD_SCHEME === 'dark' ? 'dark' : 'light';
const PHONE = { colorScheme,
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
};
const DESKTOP = { colorScheme, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };

function launch() {
  const channel = process.env.BRAND_BOARD_CHANNEL || undefined;
  return chromium.launch({ channel, headless: true });
}

// prep = steps run after the page loads, for cookie banners (click the decline button),
// onboarding quizzes and "skip" buttons:
//   {"click":"exact text"} | {"clickPartial":"text"} | {"wait":ms} | {"goto":"url"}   (+ "after": ms)
async function open(page, url, prep = []) {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 })
    .catch(e => console.log('goto:', e.message.slice(0, 80)));
  await page.waitForTimeout(2500);
  for (const s of prep) {
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.goto) {
      await page.goto(s.goto, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(2000);
    }
    const t = s.click || s.clickPartial;
    if (t) {
      const loc = page.getByText(t, { exact: !!s.click });
      if (await loc.count()) {
        await loc.first().click().catch(() => {});
        await page.waitForTimeout(s.after || 2500);
      } else console.log('prep: not found:', t);
    }
  }
  await page.addStyleTag({ content: NO_SCROLLBAR });
  await page.waitForTimeout(800);
}

module.exports = { launch, open, PHONE, DESKTOP, NO_SCROLLBAR };
