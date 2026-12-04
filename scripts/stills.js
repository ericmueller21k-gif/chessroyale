// Mockup stills for the town's controls (Dec 4): the real app with the new controls; the first-time hint is a mock laid over the page.
const fs = require('fs');
const { open, signIn, ready, BASE, OUT } = require('./lib');
const RAW = OUT + '/raw'; fs.mkdirSync(RAW, { recursive: true });
const CSS = `
.mock-hint{position:absolute;z-index:5;pointer-events:none;transform:translate(-50%,-100%);white-space:nowrap;text-align:center}
.mock-a{background:#fff;color:#1d1b19;font:500 SIZEpx/1.34 Archivo,system-ui,sans-serif;padding:5px 10px;border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,.32)}
.mock-a::after{content:"";position:absolute;left:50%;bottom:-6px;width:0;height:0;margin-left:-6px;border:6px solid transparent;border-top-color:#fff;border-bottom:0;filter:drop-shadow(0 2px 1px rgba(0,0,0,.18))}
.mock-b{background:#20212a;color:#fff;font:500 SIZEpx/1.34 Archivo,system-ui,sans-serif;padding:7px 12px;border:1.5px solid #d9bb8c;border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.38)}
.mock-b::after{content:"";position:absolute;left:50%;bottom:-6px;width:10px;height:10px;margin-left:-5px;background:#20212a;border:solid #d9bb8c;border-width:0 1.5px 1.5px 0;border-radius:0 0 2px 0;transform:rotate(45deg)}
`;
async function hint(page, kind, text, size) {
  await page.evaluate(([kind, text, css]) => {
    document.querySelectorAll('.mock-hint,.mock-style').forEach((e) => e.remove());
    if (!kind) return;
    const st = document.createElement('style'); st.className = 'mock-style'; st.textContent = css; document.head.appendChild(st);
    const you = window.__townCam().you; const el = document.createElement('div');
    el.className = 'mock-hint mock-' + kind; el.textContent = text;
    el.style.left = you.fx + 'px'; el.style.top = (you.hy - 24 - 9) + 'px';
    document.querySelector('.town-box').appendChild(el);
  }, [kind, text, CSS.replace(/SIZE/g, String(size))]);
}
const SIZES = { 'phone-390': {}, 'phone-320': { viewport: { width: 320, height: 568 } }, 'computer-1440': { phone: false, viewport: { width: 1440, height: 900 } } };
(async () => {
  let browser;
  const only = process.argv[2];
  for (const [name, opts] of Object.entries(SIZES)) for (const scheme of ['light', 'dark']) {
    if (only && !`${name}-${scheme}`.includes(only)) continue;
    const phone = opts.phone !== false;
    const o = await open({ browser, dsf: 2, scheme, ...opts }); browser = o.browser; const p = o.page;
    await signIn(p); await p.goto(BASE + '/town?sky=day&snow=0'); await ready(p); await p.waitForTimeout(1500);
    await p.evaluate(() => window.__townHush?.(true));
    const text = phone ? 'Tap where you want to go.' : 'Click where you want to go.';
    const snap = (n) => p.screenshot({ path: `${RAW}/${name}-${scheme}-${n}.png` });
    await hint(p, 'a', text, 13); await snap('hint-a');
    await hint(p, 'b', text, 13); await snap('hint-b');
    await hint(p, null);
    const press = async (label, n) => { for (let i = 0; i < n; i++) { const b = p.getByRole('button', { name: label }); if (phone) await b.tap(); else await b.click(); await p.waitForTimeout(600); } await p.waitForTimeout(700); };
    await press('Zoom out', 2); await snap('zoom-farthest');
    console.log(name, scheme, 'farthest', JSON.stringify(await p.evaluate(() => [window.__townCam().zoomTarget, ...[...document.querySelectorAll('.town-zoom button')].map((b) => b.disabled)])));
    await press('Zoom in', 4); if (!phone) await p.mouse.move(700, 300); await snap('zoom-closest');
    console.log(name, scheme, 'closest', JSON.stringify(await p.evaluate(() => [window.__townCam().zoomTarget, ...[...document.querySelectorAll('.town-zoom button')].map((b) => b.disabled)])));
    console.log(o.logs.filter((l) => !l.includes('GPU stall')).slice(0, 5).join('\n'));
    await o.ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
