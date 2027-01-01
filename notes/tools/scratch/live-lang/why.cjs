const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  for (let i = 0; i < 2; i++) for (const [n, w, h] of [['phone', 440, 786], ['computer', 1886, 959]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage(); let u;
    p.on('response', async (r) => { const t = r.headers()['content-type'] ?? ''; if (r.status() >= 400 || (/\.js(\?|$)/.test(r.url()) && !/javascript/.test(t))) console.log(n, u, r.status(), r.request().method(), r.url().split('?')[0], t, r.headers()['cf-cache-status'] ?? '', r.headers()['location'] ?? ''); });
    p.on('console', (m) => m.type() === 'error' && console.log(n, u, 'console:', m.text().slice(0, 200), m.location().url.split('?')[0]));
    for (u of ['/', '/faq', '/privacy', '/terms']) {
      await p.goto('https://hunchess.com' + u, { waitUntil: 'load' }); await p.waitForTimeout(3500);
      const t = await p.evaluate(() => document.body.innerText);
      console.log(n, u, t.length, JSON.stringify(t.slice(0, 80)));
    }
    await c.close();
  }
  await b.close();
})();
