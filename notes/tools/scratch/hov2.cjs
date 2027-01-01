const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CR });
  const c = await b.newContext({ ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }); const p = await c.newPage();
  const q = () => p.evaluate(() => [matchMedia('(hover: hover) and (pointer: fine)').matches, matchMedia('(pointer: coarse)').matches, innerWidth, screen.width, screen.height]);
  console.log('start', await q());
  const cdp = await c.newCDPSession(p);
  for (const [w,h] of [[900,700],[1366,768],[1920,1080],[1536,730]]) {
    await p.setViewportSize({ width: w, height: h });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: h });
    await p.waitForTimeout(300); console.log('no touch call', await q());
  }
  await b.close();
})();
