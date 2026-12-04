const { open, signIn, ready, shot, BASE } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({ phone: false, viewport: { width: 1440, height: 900 } });
  await signIn(page);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Turn on chat' }).first().click(); await page.waitForTimeout(500);
  // keys while the consent dialog is open: does the pawn walk?
  const y0 = await ev(() => window.__townYou());
  await page.keyboard.down('ArrowDown'); await page.waitForTimeout(700); await page.keyboard.up('ArrowDown'); await page.waitForTimeout(400);
  console.log('walks under consent dialog?', JSON.stringify(y0) !== JSON.stringify(await ev(() => window.__townYou())));
  await page.getByRole('button', { name: 'Turn on chat' }).last().click(); await page.waitForTimeout(1200);
  const gin = page.locator('.gchat-field'); console.log('global field disabled', await gin.isDisabled());
  const y1 = await ev(() => window.__townYou()); await gin.click(); await page.keyboard.type('wasd wwww dddd'); await page.waitForTimeout(700);
  console.log('moved while typing global?', JSON.stringify(y1) !== JSON.stringify(await ev(() => window.__townYou())));
  await page.keyboard.press('Enter'); await page.waitForTimeout(1000); await shot(page, 'x-desk-global-sent');
  // focus stays in global field? then arrows
  console.log('focus after send', await ev(() => document.activeElement?.className));
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(600); await page.keyboard.up('ArrowUp'); await page.waitForTimeout(300);
  console.log('arrow with focus in global field moved?', JSON.stringify(y1) !== JSON.stringify(await ev(() => window.__townYou())));
  // side menu → leave ask
  await page.getByRole('button', { name: 'Boss Battle' }).first().click().catch(() => {}); await page.waitForTimeout(600);
  console.log('side menu Boss Battle asks:', await ev(() => /Leave Chess Town\?/.test(document.body.innerText)));
  await shot(page, 'x-desk-leave');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // town layers on computer: Profile, Shop
  await page.getByRole('button', { name: 'Profile' }).first().click(); await page.waitForTimeout(1200); await shot(page, 'x-desk-layer-profile');
  const y2 = await ev(() => window.__townYou()); await page.keyboard.down('ArrowUp'); await page.waitForTimeout(500); await page.keyboard.up('ArrowUp'); await page.waitForTimeout(300);
  console.log('layer open: keys reach town?', JSON.stringify(y2) !== JSON.stringify(await ev(() => window.__townYou())), 'town there', await ev(() => !!document.querySelector('.town-screen')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  console.log('after Esc layer closed, town', await ev(() => !!document.querySelector('.town-screen')), 'leave sheet', await ev(() => /Leave Chess Town\?/.test(document.body.innerText)));
  // resize across 1024
  await page.setViewportSize({ width: 1000, height: 800 }); await page.waitForTimeout(2500);
  console.log('after resize <1024: you', JSON.stringify(await ev(() => window.__townYou?.())), 'ready', await ev(() => document.querySelector('canvas.town-canvas')?.getAttribute('data-ready')));
  await shot(page, 'x-desk-1000');
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
