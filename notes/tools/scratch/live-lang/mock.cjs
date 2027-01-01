const { chromium } = require('playwright');
const COMMON = `
@media (max-width: 899.98px){
 .lp-carousel{ gap:6px !important; }
 .lp-dots{ order:3; }
 .lp-blurbs{ order:2; }
 .lp-words{ position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
 .lp-carousel{ display:grid; grid-template-columns:1fr auto auto 1fr; }
 .lp-slides{ grid-column:1/-1; }
 .lp-blurbs{ grid-column:2; align-items:center; }
 .lp-dots{ grid-column:3; }
 .lp-dot{ height:32px !important; width:30px !important; }
 .lp-logo .fd-logo{ font-size:44px !important; }
}`;
const V = {
  now: '',
  A: COMMON + `.lp{ --lp-rest:554px !important; }`,
  B: COMMON + `.lp{ --lp-rest:554px !important; } .lp-slides{ width:100% !important; aspect-ratio:auto !important; height:max(120px, calc(var(--app-h) - var(--lp-rest))) !important; } .lp-media{ object-position:50% 62% !important; }`,
};
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  const jobs = [];
  for (const [n, w, h] of [['i', 440, 786], ['s', 390, 664], ['m', 360, 640]]) for (const v of Object.keys(V)) jobs.push([n, w, h, v]);
  await Promise.all(jobs.map(async ([n, w, h, v]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage();
    await p.goto('https://hunchess.com/', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    await p.addStyleTag({ content: V[v] + ' .lp-play{display:none!important}' }); await p.waitForTimeout(600);
    const m = await p.evaluate(() => { const r = (s) => { const x = document.querySelector(s)?.getBoundingClientRect(); return x && [x.x, x.y, x.width, x.height].map(Math.round); }; return { slides: r('.lp-slides'), dots: r('.lp-dots'), other: r('.signin-other'), guest: r('.lp-guest-link') }; });
    console.log(n, v, JSON.stringify(m));
    await p.screenshot({ path: `mk-${n}-${v}.png` });
    if (n === 'i' && v !== 'now') for (const k of [1, 2, 3, 4]) { await p.locator('.lp-dot').nth(k).click(); await p.waitForTimeout(700); await p.locator('.lp-stage').screenshot({ path: `mk-${n}-${v}-${k}.png` }); }
    await c.close();
  }));
  await b.close();
})();
