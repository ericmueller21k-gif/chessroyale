const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  const c = await b.newContext({ viewport: { width: 440, height: 786 } });
  await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
  const p = await c.newPage(); p.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url().split('?')[0]));
  for (const u of ['/', '/privacy', '/terms']) { await p.goto('https://hunchess.com' + u); await p.waitForTimeout(2500); console.log(u, '->', await p.evaluate(() => location.pathname + ' | ' + [...document.querySelectorAll('h1,h2')].slice(0, 4).map((h) => h.textContent).join(' / '))); }
  await b.close();
})();
