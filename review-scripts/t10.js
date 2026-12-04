const { open, signIn, ready, shot, BASE, tapThing, still, cardText, ptOf } = require('./lib');
(async () => {
  let o = await open({ phone: false, viewport: { width: 1440, height: 900 }, scheme: 'dark' }); const browser = o.browser; let { page, logs } = o;
  await signIn(page);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(1200);
  console.log('theme attr', await ev(() => [document.documentElement.getAttribute('data-theme'), getComputedStyle(document.body).backgroundColor]));
  await shot(page, 'x-desk-dark');
  // keys
  const y0 = await ev(() => window.__townYou());
  await page.keyboard.down('KeyW'); await page.waitForTimeout(900); await page.keyboard.up('KeyW'); await page.waitForTimeout(500);
  console.log('W walk', JSON.stringify(y0), '->', JSON.stringify(await ev(() => window.__townYou())));
  // wheel zoom over canvas and over chat
  const box = await page.locator('.town-box').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.7); await page.mouse.wheel(0, 300); await page.waitForTimeout(700);
  console.log('wheel zoom', await ev(() => window.__townCam().zoom), 'page scrollY', await ev(() => scrollY));
  // right-click / middle drag
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.8, { button: 'right' }); await page.waitForTimeout(300);
  // click in chat area top-left (should open typing not walk)
  const yb = await ev(() => window.__townYou());
  await page.mouse.click(box.x + 300, box.y + 100); await page.waitForTimeout(500);
  console.log('click in chat box: typing', await ev(() => document.querySelector('.town-chat')?.getAttribute('data-typing')), 'moved', JSON.stringify(yb) !== JSON.stringify(await ev(() => window.__townYou())));
  await page.keyboard.type('hello desktop'); await shot(page, 'x-desk-typing'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // global chat panel
  const on = page.getByRole('button', { name: 'Turn on chat' }); console.log('global chat off btn', await on.count());
  if (await on.count()) { await on.click(); await page.waitForTimeout(1000); }
  await shot(page, 'x-desk-global-chat');
  console.log('right col', await ev(() => document.querySelector('.fd-right, .fd-live, aside')?.innerText?.replace(/\n+/g, ' | ').slice(0, 300)));
  // type in global chat; do WASD move pawn?
  const gin = page.locator('aside input, .fd-right input, .gc-input, textarea').first(); console.log('global input count', await gin.count());
  if (await gin.count()) { const y1 = await ev(() => window.__townYou()); await gin.click(); await page.keyboard.type('wasd wwww dddd'); await page.waitForTimeout(700); console.log('moved while typing global?', JSON.stringify(y1) !== JSON.stringify(await ev(() => window.__townYou()))); await page.keyboard.press('Enter'); await page.waitForTimeout(800); await shot(page, 'x-desk-global-sent'); }
  // side menu click → leave ask
  await page.getByRole('button', { name: 'Boss Battle' }).first().click().catch(() => {}); await page.waitForTimeout(600);
  console.log('side menu Boss Battle:', await ev(() => /Leave Chess Town\?/.test(document.body.innerText)));
  await shot(page, 'x-desk-leave');
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await page.context().close();
  // phone dark
  o = await open({ browser, scheme: 'dark' }); page = o.page; await signIn(page);
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(1200); await shot(page, 'x-phone-dark');
  await page.locator('.town-tools button, .town-tool').last().click(); await page.waitForTimeout(600); await shot(page, 'x-phone-dark-settings');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
