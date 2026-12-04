const { open, signIn, ready, shot, BASE } = require('./lib');
const sizes = [
  ['p320', { width: 320, height: 568 }, true], ['p360', { width: 360, height: 640 }, true], ['p390', { width: 390, height: 844 }, true],
  ['land', { width: 844, height: 390 }, true], ['land568', { width: 568, height: 320 }, true], ['tab', { width: 820, height: 1180 }, true], ['tabland', { width: 1180, height: 820 }, true],
  ['d1024', { width: 1024, height: 768 }, false], ['d1280', { width: 1280, height: 720 }, false], ['d1440', { width: 1440, height: 900 }, false], ['d1920', { width: 1920, height: 1080 }, false],
];
(async () => {
  let browser;
  for (const [name, viewport, phone] of sizes) {
    const o = await open({ browser, viewport, phone }); browser = o.browser; const { page, logs, ctx } = o;
    await signIn(page);
    await page.goto(BASE + '/town?sky=day&snow=0');
    try { await ready(page); } catch (e) { console.log(name, 'NOT READY'); }
    await page.waitForTimeout(1200);
    await shot(page, 'x-' + name);
    const info = await page.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.01; }).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; });
      const sels = { box: '.town-box', bar: '.town-bar', barBtns: '.town-bar button', chat: '.town-chat', map: '.tm-small', controls: '.town-controls', keys: '.town-key', zoom: '.town-zoom', recenter: '.town-recenter', chips: '.town-chip-face', canvas: 'canvas.town-canvas' };
      const out = {}; for (const k in sels) out[k] = q(sels[k]);
      out.scroll = [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.documentElement.scrollHeight, document.documentElement.clientHeight];
      return out;
    });
    const inter = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const overlaps = [];
    const groups = ['chat', 'map', 'controls', 'chips'];
    for (let i = 0; i < groups.length; i++) for (let j = i; j < groups.length; j++) for (const a of info[groups[i]]) for (const b of info[groups[j]]) if (a !== b && inter(a, b)) overlaps.push(`${groups[i]}${JSON.stringify(a)} x ${groups[j]}${JSON.stringify(b)}`);
    console.log(name, JSON.stringify({ box: info.box, bar: info.bar, btns: info.barBtns.map((b) => `${b[0]}-${b[2]}(${b[2] - b[0]}x${b[3] - b[1]})`), chat: info.chat, map: info.map, controls: info.controls, keys: info.keys.map(k => `${k[2]-k[0]}x${k[3]-k[1]}`), zoom: info.zoom, chips: info.chips, scroll: info.scroll }));
    if (overlaps.length) console.log('  OVERLAPS', [...new Set(overlaps)].join(' | '));
    if (logs.filter(l => !l.includes('GPU stall')).length) console.log('  LOGS', logs.filter(l => !l.includes('GPU stall')).join('\n'));
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
