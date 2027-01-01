const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
  await p.goto('https://hunchess.com/faq'); await p.waitForTimeout(2500);
  const t = await p.evaluate(() => document.body.innerText);
  console.log(t.match(/[^.\n]*Turtle[^.\n]*\./g));
  await p.goto('https://hunchess.com/shop'); await p.waitForTimeout(3000);
  const tab = p.getByRole('tab', { name: 'Champions', exact: true });
  console.log('tab', await tab.count(), (await p.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n/g, ' | '));
  if (await tab.count()) { await tab.click(); await p.waitForTimeout(4000); await p.screenshot({ path: 'tur.png' }); }
  await b.close();
})();
