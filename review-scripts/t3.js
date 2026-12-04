const { open, signIn, ready, shot, BASE } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({});
  await signIn(page);
  await page.goto(BASE + '/town?sky=day&snow=0');
  await ready(page); await page.waitForTimeout(1000);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  console.log('chips', JSON.stringify(await ev(() => window.__townChips?.())).slice(0, 600));
  console.log('tables', JSON.stringify(await ev(() => window.__townTables?.())).slice(0, 400));
  console.log('bots', JSON.stringify(await ev(() => window.__townBots?.())).slice(0, 600));
  console.log('grid', JSON.stringify(await ev(() => window.__townGrid?.())).slice(0, 400));
  console.log('paint', JSON.stringify(await ev(() => window.__townPaint?.())).slice(0, 600));
  console.log('loads', JSON.stringify(await ev(() => window.__townLoads)).slice(0, 400));
  // 1. tap walk
  const you0 = await ev(() => window.__townYou());
  const p = await ev(() => window.__townAt('tap-square', [22, 22]));
  console.log('tap pt', p);
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(2500);
  console.log('you after tap', JSON.stringify(await ev(() => window.__townYou())));
  // 2. zoom
  const zb = await ev(() => [...document.querySelectorAll('.town-zoom button')].map(b => ({ t: b.textContent, d: b.disabled, a: b.getAttribute('aria-label'), c: b.className, bg: getComputedStyle(b).backgroundColor })));
  console.log('zoom buttons', JSON.stringify(zb));
  for (let i = 0; i < 4; i++) { await page.locator('.town-zoom button').first().tap(); await page.waitForTimeout(700); console.log('  - zoom', await ev(() => { const c = window.__townCam(); return [c.zoom, c.zoomTarget]; }), JSON.stringify(await ev(() => [...document.querySelectorAll('.town-zoom button')].map(b => b.disabled + '/' + getComputedStyle(b).backgroundColor)))); }
  await page.waitForTimeout(800); await shot(page, 'x-zoom-out-phone');
  for (let i = 0; i < 5; i++) { await page.locator('.town-zoom button').last().tap(); await page.waitForTimeout(700); console.log('  + zoom', await ev(() => { const c = window.__townCam(); return [c.zoom, c.zoomTarget]; }), JSON.stringify(await ev(() => [...document.querySelectorAll('.town-zoom button')].map(b => b.disabled + '/' + getComputedStyle(b).backgroundColor)))); }
  await page.waitForTimeout(800); await shot(page, 'x-zoom-in-phone');
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
