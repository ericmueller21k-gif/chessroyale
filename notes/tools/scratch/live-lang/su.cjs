const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  await Promise.all([['phone', 440, 786, 'en-US'], ['computer', 1886, 959, 'en-US'], ['phone-ru', 440, 786, 'ru-RU'], ['computer-ru', 1886, 959, 'ru-RU']].map(async ([n, w, h, locale]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage(); const bad = [];
    p.on('pageerror', (e) => bad.push('ERR ' + e.message.slice(0, 160)));
    p.on('console', (m) => (m.type() === 'error' || m.text().startsWith('i18n')) && bad.push(m.text().slice(0, 200)));
    await p.goto('https://hunchess.com/', { waitUntil: 'load' }); await p.waitForTimeout(4000);
    const t = await p.evaluate(() => (document.querySelector('.lp-signin') ?? document.body).innerText.replace(/\n+/g, ' | '));
    console.log(n, '::', t.slice(0, 420)); console.log('   sideways:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'disabled:', await p.evaluate(() => [...document.querySelectorAll('.lp-signin input,.lp-signin button')].filter((e) => e.disabled).map((e) => e.name || e.textContent).join(',')), 'problems:', [...new Set(bad)].slice(0, 5));
    await p.screenshot({ path: n + '.png' }); await c.close();
  }));
  await b.close();
})();
