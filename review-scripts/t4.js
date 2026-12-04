const { open, signIn, ready, shot, BASE, tapThing, still, cardText } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({});
  await signIn(page);
  await page.goto(BASE + '/town?sky=day&snow=0');
  await ready(page); await page.waitForTimeout(1000);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  const hist0 = await ev(() => history.length);
  const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); };
  // table
  for (const i of [0, 1, 2, 3, 4, 5]) { const p = await require("./lib").ptOf(page, "table", i); if (p) { console.log('table', i, p); await page.touchscreen.tap(p.x, p.y); break; } }
  await still(page); await page.waitForTimeout(800);
  console.log('card table', await cardText(page), JSON.stringify(await ev(() => window.__townYou()))); await shot(page, 'x-card-table');
  const ranked = page.locator('.town-card button', { hasText: 'Ranked' }).first();
  if (await ranked.count()) { await ranked.tap(); await page.waitForTimeout(1500); await shot(page, 'x-table-ranked');
    console.log('search overlay', await ev(() => document.querySelector('.dv-town-search')?.innerText?.replace(/\n+/g, ' | ') ?? 'none'));
    // back gesture while searching
    await page.goBack().catch(() => {}); await page.waitForTimeout(800);
    console.log('after back in search: url', page.url(), 'dialog:', await ev(() => document.querySelector('[role=dialog],[role=alertdialog]')?.innerText?.replace(/\n+/g, ' | ') ?? 'none'), 'search:', await ev(() => !!document.querySelector('.dv-town-search')));
    await shot(page, 'x-table-ranked-back');
    const stay = page.getByRole('button', { name: 'Stay' }); if (await stay.count()) { await stay.first().tap(); await page.waitForTimeout(400); }
    const cancel = page.getByRole('button', { name: /Cancel/ }); if (await cancel.count()) { await cancel.first().tap(); await page.waitForTimeout(600); }
    console.log('after cancel', await cardText(page), 'search:', await ev(() => !!document.querySelector('.dv-town-search')));
  }
  await close();
  // coliseum
  console.log('tap coliseum', await tapThing(page, 'coliseum', 'coliseum', [22, 38]));
  await still(page); await page.waitForTimeout(800);
  console.log('card col', await cardText(page)); await shot(page, 'x-card-col'); await close();
  // statue
  console.log('tap statue', await tapThing(page, 'statue', 'marble', null));
  await still(page); await page.waitForTimeout(3500);
  console.log('cam statue', await ev(() => { const c = window.__townCam(); return [c.statue, c.close, c.quote]; })); await shot(page, 'x-statue');
  await close();
  // home: tiger
  console.log('tap home tiger', await tapThing(page, 'home', 'tiger', 'tiger'));
  await still(page); await page.waitForTimeout(800);
  console.log('card home', await cardText(page)); await shot(page, 'x-card-home');
  const go = page.locator('.town-card button', { hasText: 'Go in' }).first();
  if (await go.count()) { await go.tap(); await page.waitForTimeout(4000); await shot(page, 'x-room-tiger');
    console.log('in room: title', await ev(() => document.querySelector('.town-sr-title')?.textContent), 'url', page.url(), 'hist', await ev(() => history.length) - hist0);
    console.log('room dom', await ev(() => [...new Set([...document.querySelectorAll('.town-screen *')].filter(e => typeof e.className === 'string' && e.className && e.getBoundingClientRect().width > 0).map(e => e.className.split(' ')[0]))].join(' ')));
    await page.locator('.town-back').tap(); await page.waitForTimeout(800);
    console.log('after bar back in room:', await ev(() => document.querySelector('[role=dialog],[role=alertdialog]')?.innerText?.replace(/\n+/g, ' | ') ?? 'no dialog'), 'title', await ev(() => document.querySelector('.town-sr-title')?.textContent));
    await shot(page, 'x-room-back');
    const leave = page.getByRole('button', { name: 'Leave' }); if (await leave.count()) { await leave.first().tap(); await page.waitForTimeout(1500); console.log('after Leave: url', page.url(), 'town?', await ev(() => !!document.querySelector('.town-screen'))); await shot(page, 'x-after-leave'); }
  }
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
