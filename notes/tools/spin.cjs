const { chromium } = require('playwright');
(async () => {
  const [base, out] = process.argv.slice(2);
  const b = await chromium.launch();
  const spots = ['', '47,29', '50,14', '30,14'];
  const offs = [-0.5, -0.25, 0, 0.25, 0.5]; // fraction of width: 180 deg a width => -90..+90
  for (const eng of ['old', '3d']) {
    const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    for (const [si, at] of spots.entries()) {
      const q = (eng === '3d' ? 'engine=3d&' : '') + 'sky=day' + (at ? `&townat=${at}` : '');
      await p.goto(base + '/town?' + q, { waitUntil: 'load', timeout: 60000 });
      await p.waitForTimeout(si === 0 ? 20000 : 12000);
      for (const [oi, f] of offs.entries()) {
        const cx = 600, cy = 450;
        await p.mouse.move(cx, cy); await p.mouse.down();
        const steps = 12; for (let k = 1; k <= steps; k++) { await p.mouse.move(cx + 1200 * f * k / steps, cy); await p.waitForTimeout(30); }
        await p.waitForTimeout(900);
        await p.screenshot({ path: `${out}/${eng}-s${si}-h${oi}.png` });
        await p.mouse.up(); await p.waitForTimeout(1200);
      }
    }
    await ctx.close();
  }
  await b.close();
})();
