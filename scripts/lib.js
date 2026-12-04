const { chromium } = require('playwright');
const BASE = 'http://localhost:8788';
const OUT = '/tmp/claude-0/s/853659198456/scratchpad/stills';
async function open(opts = {}) {
  const browser = opts.browser || await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const phone = opts.phone !== false;
  const ctx = await browser.newContext({
    viewport: opts.viewport || (phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }),
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: phone, isMobile: phone,
    colorScheme: opts.scheme || 'light',
    userAgent: phone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' : undefined,
  });
  if (opts.tutorial !== true) await ctx.addInitScript(() => { try { if (!localStorage.getItem('hunchess.tutorial.dismissed')) localStorage.setItem('hunchess.tutorial.dismissed', '1'); if (localStorage.getItem('hunchess.crowdCoached') === null) localStorage.setItem('hunchess.crowdCoached', '99'); } catch {} });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${String(e).slice(0, 400)}`));
  page.on('requestfailed', (r) => logs.push(`[reqfailed] ${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
  return { browser, ctx, page, logs };
}
async function sql(page, q) {
  const res = await page.request.post(BASE + '/api/e2e/sql', { data: { sql: q }, headers: { 'x-e2e-sql': 'stillskey0123456789stillskey0123456789' } });
  if (!res.ok()) throw new Error('sql ' + res.status() + ' ' + (await res.text()).slice(0, 300));
  return (await res.json()).rows;
}
async function signIn(page, label = 'aud') {
  await page.goto(BASE + '/');
  for (let i = 0; i < 100; i++) { if ((await page.context().cookies()).some((c) => c.name === 'hc_session')) break; await page.waitForTimeout(200); }
  const id = (await (await page.request.get(BASE + '/api/me')).json()).user.id;
  const email = `${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.test`;
  await sql(page, `UPDATE users SET email = '${email}' WHERE id = '${id}'`);
  await page.request.get(BASE + '/api/me');
  await page.request.post(BASE + '/api/locker/welcome/seen', { data: {} });
  return id;
}
async function ready(page, t = 60000) { await page.waitForSelector('canvas.town-canvas[data-ready="1"]', { timeout: t }); }
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
module.exports = { open, sql, signIn, ready, shot, BASE, OUT };
async function tapThing(page, kind, id, glide) {
  const at = () => page.evaluate(([k, i]) => window.__townAt?.(k, i) ?? null, [kind, id]);
  let p = await at();
  if (!p && glide !== null) { await page.evaluate((to) => window.__townGlide?.(to), glide ?? id); for (let i = 0; i < 40 && !p; i++) { await page.waitForTimeout(250); p = await at(); } await page.waitForTimeout(600); p = await at(); }
  if (!p) return null;
  if (page.context()._options?.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
  return p;
}
async function still(page, ms = 30000) { const t = Date.now(); while (Date.now() - t < ms) { if (!(await page.evaluate(() => window.__townYou?.()?.moving ?? false))) return; await page.waitForTimeout(200); } }
const cardText = (page) => page.evaluate(() => [...document.querySelectorAll('.town-card')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); return e.innerText.replace(/\n+/g, ' | ') + ` @[${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] btns=` + [...e.querySelectorAll('button')].map(b => b.textContent + (b.disabled ? '(off)' : '') + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)).join(','); }));
module.exports.tapThing = tapThing; module.exports.still = still; module.exports.cardText = cardText;
// __townAt answers in the canvas's own box: add the canvas's place on the page.
async function ptOf(page, kind, id) { return page.evaluate(([k, i]) => { const p = window.__townAt?.(k, i); if (!p) return null; const b = document.querySelector('canvas.town-canvas').getBoundingClientRect(); return { x: p.x + b.left, y: p.y + b.top }; }, [kind, id]); }
async function tapPt(page, p) { if (page.context()._options?.hasTouch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); }
async function tapThing2(page, kind, id, glide) {
  let p = await ptOf(page, kind, id);
  if (!p && glide !== null && glide !== undefined) { await page.evaluate((to) => window.__townGlide?.(to), glide); for (let i = 0; i < 40 && !p; i++) { await page.waitForTimeout(250); p = await ptOf(page, kind, id); } await page.waitForTimeout(900); p = await ptOf(page, kind, id); }
  if (!p) return null;
  await tapPt(page, p); return p;
}
module.exports.ptOf = ptOf; module.exports.tapPt = tapPt; module.exports.tapThing = tapThing2;
