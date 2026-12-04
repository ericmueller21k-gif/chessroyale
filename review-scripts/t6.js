const { open, signIn, ready, shot, BASE, tapThing, still, cardText } = require('./lib');
const q = process.argv[2] ?? '?sky=day&snow=0';
const home = process.argv[3] ?? 'tiger';
const phone = process.argv[4] !== 'desk';
(async () => {
  const { browser, page, logs } = await open({ phone });
  await signIn(page);
  await page.goto(BASE + '/town' + q);
  await ready(page); await page.waitForTimeout(1000);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  console.log('street tone', await ev(() => document.querySelector('.town-chat')?.getAttribute('data-tone')));
  for (let k = 0; k < 5; k++) { console.log('tap home', await tapThing(page, 'home', home, home)); await still(page); await page.waitForTimeout(800); const c = await cardText(page); console.log('card', c); if (c.join().includes('Go in')) break; await page.keyboard.press('Escape'); await page.waitForTimeout(1500); }
  const go = page.locator('.town-card button', { hasText: 'Go in' }).first();
  await go.click(); await page.waitForTimeout(4500);
  const tag = `${home}-${phone ? 'p' : 'd'}`;
  await shot(page, 'x-room-' + tag);
  console.log('room tone', await ev(() => document.querySelector('.town-chat')?.getAttribute('data-tone')), 'color', await ev(() => getComputedStyle(document.querySelector('.tc-log') ?? document.body).color));
  console.log('rects', JSON.stringify(await ev(() => Object.fromEntries(['.town-box', '.town-shop', '.town-shop-canvas', 'canvas.town-canvas', '.town-controls', '.town-chat'].map((s) => { const e = document.querySelector(s); if (!e) return [s, null]; const r = e.getBoundingClientRect(); return [s, [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), getComputedStyle(e).display, getComputedStyle(e).visibility]]; })))));
  // walk around with keys/arrows: hold Up 1.5s
  if (phone) { const k = page.locator('.town-key-up'); const b = await k.boundingBox(); const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + 13, y: b.y + 13 }] }); await page.waitForTimeout(1500); await shot(page, 'x-room-walk-' + tag); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else { await page.keyboard.down('ArrowUp'); await page.waitForTimeout(1500); await shot(page, 'x-room-walk-' + tag); await page.keyboard.up('ArrowUp'); }
  await page.waitForTimeout(600);
  // zoom + in room
  await page.locator('.town-zoom button').last().click(); await page.waitForTimeout(1200); await shot(page, 'x-room-close-' + tag);
  console.log('cards in room', await cardText(page));
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
