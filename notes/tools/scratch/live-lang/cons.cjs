const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  await Promise.all(['en-US', 'es', 'ru', 'fr', 'de', 'pt-BR'].map(async (l) => {
    const c = await b.newContext({ viewport: { width: 393, height: 852 }, locale: l });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage(); await p.goto('https://hunchess.com/', { waitUntil: 'load' }); await p.waitForTimeout(3000);
    const out = [];
    for (const w of [360, 375, 390, 393, 402, 430, 440]) {
      await p.setViewportSize({ width: w, height: 852 }); await p.waitForTimeout(300);
      out.push(w + ':' + await p.evaluate(() => { const a = [...document.querySelectorAll('a,button')].filter((e) => /terms/.test(e.getAttribute('href') ?? '') && e.getBoundingClientRect().height)[0]; const e = a.parentElement; const lh = parseFloat(getComputedStyle(e).lineHeight); const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.bottom / 4))).size + ' lines, box ' + Math.round(e.getBoundingClientRect().height); }));
    }
    console.log(l, out.join(' | ')); await c.close();
  }));
  await b.close();
})();
