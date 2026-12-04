const { open, signIn, ready, shot, BASE, tapThing, still, cardText } = require('./lib');
const phone = process.argv[2] !== 'desk';
(async () => {
  const { browser, page, logs } = await open({ phone, viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
  await signIn(page);
  await page.goto(BASE + '/town?sky=day&snow=0');
  await ready(page); await page.waitForTimeout(1000);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  const tag = phone ? 'p' : 'd';
  const boxOf = (s) => ev((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }, s);
  await ev(() => window.__townChatter?.(false));
  await ev(() => { window.__townSay('Ann', 'hello there'); window.__townSay('WWWWWWWWWWWWWWWW', 'W'.repeat(80), 'player'); window.__townSay('Bo', 'a link http://example.com/' + 'x'.repeat(60)); });
  await page.waitForTimeout(400);
  await shot(page, 'x-chat-lines-' + tag);
  console.log('line colors', JSON.stringify(await ev(() => [...document.querySelectorAll('.tc-line')].map((l) => [getComputedStyle(l).color, l.getBoundingClientRect().height | 0, l.textContent.slice(0, 30)]))));
  // open typing by tapping the box
  const cb = await boxOf('.town-chat'); console.log('chat box', cb);
  const tapAt = async (x, y) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await tapAt(cb[0] + 60, cb[3] - 50); await page.waitForTimeout(500);
  console.log('typing?', await ev(() => document.querySelector('.town-chat')?.getAttribute('data-typing')), 'focused', await ev(() => document.activeElement?.tagName + '.' + document.activeElement?.className), 'input', JSON.stringify(await ev(() => { const i = document.querySelector('.tc-form input'); return i && { max: i.maxLength, ph: i.placeholder, dis: i.disabled, fs: getComputedStyle(i).fontSize, h: i.getBoundingClientRect().height }; })));
  await page.keyboard.type('Hi all from the audit');
  await shot(page, 'x-chat-typing-' + tag);
  await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
  console.log('after send lines', await ev(() => [...document.querySelectorAll('.tc-line')].map((l) => l.textContent.slice(0, 50))), 'typing', await ev(() => document.querySelector('.town-chat')?.getAttribute('data-typing')));
  // quick double send (rate)
  for (const t of ['two', 'two', 'three']) { await tapAt(cb[0] + 60, cb[3] - 50); await page.waitForTimeout(250); await page.keyboard.type(t); await page.keyboard.press('Enter'); await page.waitForTimeout(350); }
  await page.waitForTimeout(800);
  console.log('after quick sends', await ev(() => [...document.querySelectorAll('.tc-line')].slice(-5).map((l) => l.textContent.slice(0, 80))));
  await shot(page, 'x-chat-rate-' + tag);
  // typing then walking keys: WASD must not move while typing
  const y0 = await ev(() => window.__townYou());
  await tapAt(cb[0] + 60, cb[3] - 50); await page.waitForTimeout(250); await page.keyboard.type('wasd wwww'); await page.waitForTimeout(600);
  console.log('moved while typing?', JSON.stringify(y0) !== JSON.stringify(await ev(() => window.__townYou())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('after Escape typing', await ev(() => document.querySelector('.town-chat')?.getAttribute('data-typing')), 'leave sheet?', await ev(() => /Leave Chess Town/.test(document.body.innerText)));
  // modes via icon
  for (let i = 0; i < 3; i++) { await page.locator('.tc-mode').click(); await page.waitForTimeout(400); console.log('mode', await ev(() => document.querySelector('.tc-mode')?.getAttribute('aria-label')), 'chat box', await boxOf('.town-chat'), 'hidden', await ev(() => document.querySelector('.town-chat')?.hidden)); }
  // settings sheet
  await page.locator('.town-tools button, .town-tool').last().click(); await page.waitForTimeout(600);
  await shot(page, 'x-town-settings-' + tag);
  console.log('settings', await ev(() => (document.querySelector('[role=dialog]') ?? document.querySelector('.sheet'))?.innerText?.replace(/\n+/g, ' | ').slice(0, 500)));
  console.log(logs.filter(l => !l.includes('GPU stall')).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
