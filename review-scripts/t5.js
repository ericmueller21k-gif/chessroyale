const { open, signIn, ready, shot, BASE, tapThing, still, cardText } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({});
  await signIn(page);
  await page.goto(BASE + '/town?sky=day&snow=0');
  await ready(page); await page.waitForTimeout(1500);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  for (const i of [0, 1, 2, 3]) {
    const p = await ev((i) => window.__townAt('table', i), i);
    if (!p) { console.log('table', i, 'no point'); continue; }
    console.log('table', i, p, 'pick', JSON.stringify(await ev((p) => window.__townPick(p.x, p.y), p)), 'elt', await ev((p) => { const e = document.elementFromPoint(p.x, p.y); return e?.tagName + '.' + e?.className; }, p));
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(400);
    console.log('  moving?', JSON.stringify(await ev(() => window.__townYou())), 'gesture', await ev(() => window.__townCam().gesture));
    await still(page); await page.waitForTimeout(900);
    console.log('  card', await cardText(page), JSON.stringify(await ev(() => window.__townYou())));
    await shot(page, 'x-card-table' + i);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  }
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
