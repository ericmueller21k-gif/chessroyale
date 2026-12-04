const { open, signIn, ready, shot, BASE, ptOf } = require('./lib');
(async () => {
  // A. WebGL fails at start, then a resize
  let o = await open({}); const browser = o.browser; let page = o.page;
  await signIn(page);
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; let n = 0; window.__d2 = 0; HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (t === 'webgl2' && this.classList.contains('town-canvas')) { const c = g.call(this, t, ...a); if (c) { const cs = c.compileShader.bind(c); c.getShaderParameter = () => false; } return c; } const c = g.call(this, t, ...a); if (t === '2d' && this.classList.contains('town-canvas') && c) { const di = c.drawImage.bind(c); const fr = c.fillRect.bind(c); c.drawImage = (...x) => { window.__d2++; return di(...x); }; c.fillRect = (...x) => { window.__d2++; return fr(...x); }; } return c; }; });
  await page.goto(BASE + '/town?sky=day&snow=0'); await page.waitForTimeout(9000);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  console.log('A text', await ev(() => document.querySelector('.town-screen')?.innerText?.replace(/\n+/g, ' | ').slice(0, 160)), 'backend', await ev(() => document.querySelector('canvas.town-canvas')?.getAttribute('data-backend')), '2d calls', await ev(() => window.__d2));
  await shot(page, 'x-glfail');
  const before = await ev(() => window.__d2);
  await page.setViewportSize({ width: 400, height: 800 }); await page.waitForTimeout(1200);
  console.log('A after resize: 2d calls', before, '->', await ev(() => window.__d2));
  await shot(page, 'x-glfail-resized');
  await page.context().close();
  // B. gestures by CDP touch: hold to run, drag to look; chip tap
  o = await open({ browser }); page = o.page; await signIn(page);
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(1000);
  const e2 = (f, ...a) => page.evaluate(f, ...a);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const y0 = await e2(() => window.__townYou());
  await touch('touchStart', [{ x: 195, y: 300 }]); await page.waitForTimeout(1500);
  console.log('B hold: gesture', await e2(() => window.__townCam().gesture), 'run', JSON.stringify(await e2(() => window.__townCam().run)));
  await touch('touchEnd', []); await page.waitForTimeout(800);
  console.log('B hold-run moved', JSON.stringify(y0), '->', JSON.stringify(await e2(() => window.__townYou())));
  // drag
  await touch('touchStart', [{ x: 100, y: 500 }]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: 100 + i * 18, y: 500 }]); await page.waitForTimeout(16); }
  console.log('B drag: gesture', await e2(() => window.__townCam().gesture), 'look', await e2(() => window.__townCam().look));
  await touch('touchEnd', []); await page.waitForTimeout(700); await shot(page, 'x-look-round');
  console.log('B after drag look', await e2(() => window.__townCam().look), 'snapped', await e2(() => window.__townCam().snapped), 'heading', await e2(() => window.__townCam().heading));
  // two-finger pinch: does anything happen (zoom)? and page zoom?
  const z0 = await e2(() => window.__townCam().zoom);
  await touch('touchStart', [{ x: 150, y: 500, id: 1 }, { x: 250, y: 500, id: 2 }]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: 150 - i * 8, y: 500, id: 1 }, { x: 250 + i * 8, y: 500, id: 2 }]); await page.waitForTimeout(16); } await touch('touchEnd', []); await page.waitForTimeout(600);
  console.log('B pinch: zoom', z0, '->', await e2(() => window.__townCam().zoom), 'visualViewport scale', await e2(() => visualViewport.scale), 'look', await e2(() => window.__townCam().look), 'you', JSON.stringify(await e2(() => window.__townYou())));
  // recenter
  await page.locator('.town-recenter').tap(); await page.waitForTimeout(900); console.log('B recenter look', await e2(() => window.__townCam().look));
  // chip tap
  const chip = page.locator('.town-chip-face').first(); const cb = await chip.boundingBox(); console.log('chip label', await chip.getAttribute('aria-label'), cb && [cb.width, cb.height]);
  await chip.tap(); await page.waitForTimeout(2500); await shot(page, 'x-chip-glide');
  console.log('B after chip: focus', JSON.stringify(await e2(() => window.__townCam().focus)), 'you', JSON.stringify(await e2(() => window.__townYou())));
  console.log(o.logs.filter(l => !l.includes('GPU stall')).slice(0, 6).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
