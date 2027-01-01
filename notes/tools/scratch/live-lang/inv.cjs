const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  await Promise.all([[320, 568], [360, 640], [390, 844], [440, 786], [1886, 959]].map(async ([w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'en-US' });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    await c.route('**/api/lobby/WWMWW', (r) => r.fulfill({ json: { open: true, phase: 'waiting' } }));
    const p = await c.newPage(); const bad = [];
    p.on('pageerror', (e) => bad.push('ERR ' + e.message.slice(0, 160)));
    await p.goto('https://hunchess.com/lobby/WWMWW', { waitUntil: 'load' }); await p.waitForTimeout(4000);
    console.log(w, h, await p.evaluate(() => { const t = document.querySelector('.signin-title'); return { title: t?.textContent, font: t && getComputedStyle(t).fontSize, sideways: document.documentElement.scrollWidth - innerWidth, right: Math.max(...[...document.querySelectorAll('.signin-box > *')].map((e) => e.getBoundingClientRect().right)) }; }), bad);
    await p.screenshot({ path: `inv-${w}.png` }); await c.close();
  }));
  await b.close();
})();
