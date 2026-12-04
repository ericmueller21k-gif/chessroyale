const { open, signIn, ready, shot, BASE, tapThing, still, cardText } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({});
  await signIn(page);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  const txt = () => ev(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 260));
  // A. AFK 3s zzz, 7s boot
  await page.goto(BASE + '/town?sky=day&snow=0&townafk=3,7,7'); await ready(page);
  await page.waitForTimeout(4500); await shot(page, 'x-zzz');
  console.log('A zzz here', JSON.stringify(await ev(() => window.__townHere?.())));
  await page.waitForTimeout(5000); await shot(page, 'x-dropped');
  console.log('A after boot: url', page.url(), 'text', await txt());
  // does note push/shift? tap OK
  const ok = page.getByRole('button', { name: /OK|Got it|Close/ }); console.log('A note buttons', await ok.count());
  // B. AFK while typing in chat (keyboard open, no pointer): does typing count as input?
  await page.goto(BASE + '/town?sky=day&snow=0&townafk=3,8,8'); await ready(page);
  const cb = await ev(() => { const r = document.querySelector('.town-chat').getBoundingClientRect(); return [r.left, r.bottom]; });
  await page.touchscreen.tap(cb[0] + 60, cb[1] - 50); await page.waitForTimeout(300);
  for (let i = 0; i < 10; i++) { await page.keyboard.type('a'); await page.waitForTimeout(1000); }
  console.log('B typing for 10s with boot at 8s: url', page.url(), 'town?', await ev(() => !!document.querySelector('.town-screen')), 'zzz', JSON.stringify(await ev(() => window.__townHere?.()?.find?.((p) => p.you))));
  // C. AFK with card open / settings open / map large
  await page.goto(BASE + '/town?sky=day&snow=0&townafk=3,8,8'); await ready(page);
  await page.locator('.tm-small').tap(); await page.waitForTimeout(600); await shot(page, 'x-map-large');
  console.log('C map large dom', await ev(() => [...document.querySelectorAll('[class^="tm-"]')].map((e) => e.className + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 12).join(' ')));
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
