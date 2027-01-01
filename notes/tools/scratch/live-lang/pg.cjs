const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
 const c = await b.newContext({ viewport: { width: 440, height: 786 } }); await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } })); const p = await c.newPage();
 for (const u of ['/faq', '/privacy', '/terms']) { await p.goto('https://hunchess.com' + u); await p.waitForTimeout(2500); console.log(u, p.url(), await p.evaluate(() => [document.title, ...[...document.querySelectorAll('h1,h2')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).slice(0, 4).map((e) => e.textContent)].join(' | '))); }
 await b.close(); })();
