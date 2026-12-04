const { open, signIn, ready, shot, BASE, tapThing, still, cardText } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({});
  await signIn(page);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  const sheet = () => ev(() => { const t = document.body.innerText; return /Leave Chess Town\?/.test(t) ? 'LEAVE-SHEET' : /dropped from the town/.test(t) ? 'DROPPED' : /didn.t load/.test(t) ? 'BROKEN' : '-'; });
  // A. History: home -> Chess Town button -> back gesture
  await page.goto(BASE + '/'); await page.waitForTimeout(1500);
  const btn = page.getByRole('button', { name: 'Chess Town', exact: true }).first();
  console.log('home has Chess Town btn', await btn.count());
  const h0 = await ev(() => history.length);
  await btn.click(); await ready(page); await page.waitForTimeout(800);
  console.log('A url', page.url(), 'hist +', (await ev(() => history.length)) - h0);
  await page.goBack(); await page.waitForTimeout(700);
  console.log('A back1:', await sheet(), page.url());
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  console.log('A after Esc:', await sheet(), 'town?', await ev(() => !!document.querySelector('.town-screen')), page.url());
  await page.goBack(); await page.waitForTimeout(700);
  console.log('A back2:', await sheet(), page.url());
  await page.getByRole('button', { name: 'Leave', exact: true }).click(); await page.waitForTimeout(1200);
  console.log('A after Leave:', page.url(), 'town?', await ev(() => !!document.querySelector('.town-screen')), 'hist', (await ev(() => history.length)) - h0);
  await page.goForward().catch(() => {}); await page.waitForTimeout(1500);
  console.log('A forward after leave:', page.url(), 'town?', await ev(() => !!document.querySelector('.town-screen')), await sheet());
  await shot(page, 'x-forward-after-leave');
  // B. back twice quickly while sheet open
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(800);
  await page.goBack(); await page.waitForTimeout(300); console.log('B back1:', await sheet(), page.url());
  await page.goBack(); await page.waitForTimeout(800); console.log('B back2 (sheet was open):', await sheet(), page.url(), 'town?', await ev(() => !!document.querySelector('.town-screen')));
  await shot(page, 'x-back-twice');
  // C. reload inside town
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(500);
  await page.reload(); await ready(page); console.log('C reload ok', page.url());
  // D. layers: Quests, Shop, Friends from the bar
  for (const [name, sel] of [['quests', '.fd-top-quests'], ['friends', '.fd-top-friends']]) {
    await page.locator(sel).click(); await page.waitForTimeout(900); await shot(page, 'x-layer-' + name);
    console.log('D', name, 'url', page.url(), 'text', (await ev(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 160))));
    await page.goBack(); await page.waitForTimeout(700); console.log('  back from layer:', await sheet(), 'town?', await ev(() => !!document.querySelector('.town-screen')), page.url());
  }
  const shop = page.locator('.town-bar button').nth(4); await shop.click(); await page.waitForTimeout(1500); await shot(page, 'x-layer-shop');
  console.log('D shop url', page.url(), (await ev(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 200))));
  await page.goBack(); await page.waitForTimeout(900); console.log('  back from shop:', await sheet(), 'town?', await ev(() => !!document.querySelector('.town-screen')), page.url());
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
