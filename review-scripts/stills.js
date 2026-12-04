const { open, signIn, ready, BASE, tapThing, still, cardText, ptOf, tapPt } = require('./lib');
const F = '/tmp/claude-0/s/611659331787/scratchpad/final/';
(async () => {
  let browser;
  const start = async (opts, q = '?sky=day&snow=0') => { const o = await open({ browser, dsf: 2, ...opts }); browser = o.browser; await signIn(o.page); await o.page.goto(BASE + '/town' + q); await ready(o.page); await o.page.waitForTimeout(1300); return o.page; };
  const snap = (page, n) => page.screenshot({ path: F + n + '.png' });
  // 1 phone 320 day
  let p = await start({ viewport: { width: 320, height: 568 } }); await snap(p, '01-phone-320-street');
  await p.context().close();
  // 2 phone 390: zoom ends, large map, colosseum card, room entry
  p = await start({});
  for (let i = 0; i < 3; i++) { await p.locator('.town-zoom button').first().tap(); await p.waitForTimeout(600); }
  await p.waitForTimeout(800); await snap(p, '02-phone-zoom-farthest');
  for (let i = 0; i < 2; i++) { await p.locator('.town-zoom button').last().tap(); await p.waitForTimeout(600); }
  await p.locator('.tm-small').tap(); await p.waitForTimeout(700); await snap(p, '03-phone-large-map'); await p.touchscreen.tap(195, 780); await p.waitForTimeout(500);
  await tapThing(p, 'coliseum', 'coliseum', [22, 38]); await still(p); await p.waitForTimeout(900); await snap(p, '04-phone-colosseum-card'); await p.keyboard.press('Escape');
  for (let k = 0; k < 5; k++) { await tapThing(p, 'home', 'tiger', 'tiger'); await still(p); await p.waitForTimeout(800); if ((await cardText(p)).join().includes('Go in')) break; await p.keyboard.press('Escape'); await p.waitForTimeout(1500); }
  await p.locator('.town-card button', { hasText: 'Go in' }).first().tap(); await p.waitForTimeout(4500); await snap(p, '05-phone-room-entry');
  await p.context().close();
  // 3 phone night + snow
  p = await start({}, '?sky=night&snow=1'); await snap(p, '06-phone-night-snow'); await p.context().close();
  // 4 desktop 1440 dark with consent
  p = await start({ phone: false, viewport: { width: 1440, height: 900 }, scheme: 'dark' });
  await p.evaluate(() => { window.__townChatter?.(false); window.__townSay('Ann', 'anyone up for a ranked game at the tables?'); window.__townSay('Bo', 'sure, table 3'); });
  await p.getByRole('button', { name: 'Turn on chat' }).first().click(); await p.waitForTimeout(600); await snap(p, '07-computer-chat-consent-dark');
  await p.context().close();
  // 5 desktop 1024 light
  p = await start({ phone: false, viewport: { width: 1024, height: 768 } }); await snap(p, '08-computer-1024'); await p.context().close();
  // 6 tablet
  p = await start({ viewport: { width: 820, height: 1180 } }); await snap(p, '09-tablet-820'); await p.context().close();
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
