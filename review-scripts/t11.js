const { open, signIn, ready, shot, BASE } = require('./lib');
(async () => {
  const { browser, page, logs } = await open({});
  await signIn(page);
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = g.call(this, t, ...a); if (t === 'webgl2' && c && this.classList.contains('town-canvas')) window.__gl = c; return c; }; });
  await page.goto(BASE + '/town?sky=day&snow=0'); await ready(page); await page.waitForTimeout(1000);
  console.log('gl captured', await ev(() => !!window.__gl));
  // A: lose and restore after 1s
  await ev(() => { window.__ext = window.__gl.getExtension('WEBGL_lose_context'); window.__ext.loseContext(); });
  await page.waitForTimeout(600); await shot(page, 'x-gl-lost');
  console.log('A lost:', JSON.stringify(await ev(() => window.__townPaint?.()?.lost)), 'text', await ev(() => document.querySelector('.town-box')?.innerText?.replace(/\n+/g, ' | ').slice(0, 120)));
  // taps while lost
  await page.touchscreen.tap(195, 700); await page.waitForTimeout(300);
  await ev(() => window.__ext.restoreContext()); await page.waitForTimeout(2500);
  console.log('A restored: lost', await ev(() => window.__townPaint?.()?.lost), 'you', JSON.stringify(await ev(() => window.__townYou?.())));
  await shot(page, 'x-gl-restored');
  // B: lose and never restore → reload once after 5 s, then again → message
  let navs = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; });
  await ev(() => window.__gl.getExtension('WEBGL_lose_context').loseContext());
  await page.waitForTimeout(8000);
  console.log('B after 8s: navs', navs, 'url', page.url(), 'text', await ev(() => document.querySelector('.town-box, .town-broken, .town-screen')?.innerText?.replace(/\n+/g, ' | ').slice(0, 160)));
  await shot(page, 'x-gl-reloaded');
  await page.waitForTimeout(2000);
  try { await ready(page, 20000); console.log('B town ready again after reload'); } catch { console.log('B not ready after reload'); }
  await ev(() => window.__gl?.getExtension('WEBGL_lose_context')?.loseContext());
  await page.waitForTimeout(9000);
  console.log('B2 after second loss: navs', navs, 'text', await ev(() => document.querySelector('.town-screen')?.innerText?.replace(/\n+/g, ' | ').slice(0, 200)));
  await shot(page, 'x-gl-broken');
  const retry = page.getByRole('button', { name: 'Retry' }); console.log('retry btn', await retry.count());
  // while broken: bar buttons still work? back?
  console.log('bar visible', await ev(() => !!document.querySelector('.town-bar .town-back')));
  if (await retry.count()) { await retry.click(); await page.waitForTimeout(4000); console.log('after retry ready', await ev(() => document.querySelector('canvas.town-canvas')?.getAttribute('data-ready'))); }
  console.log(logs.filter(l => !l.includes('GPU stall')).slice(0, 8).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
