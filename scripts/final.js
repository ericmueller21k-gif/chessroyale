// The built town (Dec 4): one still a platform, and the statue close-up at 360 x 740.
const { open, signIn, ready, BASE, OUT } = require('./lib');
(async () => {
  let browser;
  const start = async (opts) => { const o = await open({ browser, dsf: 2, ...opts }); browser = o.browser; await signIn(o.page); await o.page.goto(BASE + '/town?sky=day&snow=0'); await ready(o.page); await o.page.waitForTimeout(1500); await o.page.evaluate(() => window.__townHush?.(true)); return o; };
  let o = await start({}); await o.page.screenshot({ path: OUT + '/built-phone-light.png' }); await o.ctx.close();
  o = await start({ scheme: 'dark' }); await o.page.screenshot({ path: OUT + '/built-phone-dark.png' }); await o.ctx.close();
  o = await start({ phone: false, viewport: { width: 1440, height: 900 }, dsf: 1 }); await o.page.screenshot({ path: OUT + '/built-computer.png' }); await o.ctx.close();
  o = await start({ viewport: { width: 360, height: 740 } }); const p = o.page;
  const pt = () => p.evaluate(() => { const a = window.__townAt('statue', 'bronze'); if (!a) return null; const b = document.querySelector('canvas.town-canvas').getBoundingClientRect(); return { x: a.x + b.left, y: a.y + b.top }; });
  await p.evaluate(() => window.__townGlide([28, 41]));
  let a = null; for (let i = 0; i < 60 && !a; i++) { await p.waitForTimeout(300); a = await pt(); }
  await p.waitForTimeout(1500); a = await pt(); await p.touchscreen.tap(a.x, a.y);
  for (let i = 0; i < 100; i++) { await p.waitForTimeout(300); if (await p.evaluate(() => window.__townCam().quote)) break; }
  await p.waitForTimeout(700); console.log('statue 360x740', JSON.stringify(await p.evaluate(() => { const c = window.__townCam(); return { cap: c.cap, mag: c.mag }; })), 'hint', await p.evaluate(() => getComputedStyle(document.querySelector('.town-hint')).display));
  await p.screenshot({ path: OUT + '/built-statue-360.png' }); await o.ctx.close();
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
