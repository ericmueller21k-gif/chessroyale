const { chromium, devices } = require('playwright');
(async () => {
  for (const args of [[], ['--headless=old']]) {
    let b; try { b = await chromium.launch({ args, executablePath: process.env.CR }); } catch (e) { console.log(args, 'no launch', String(e).slice(0,120)); continue; }
    const c = await b.newContext({ ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }); const p = await c.newPage();
    const q = () => p.evaluate(() => [matchMedia('(hover: hover)').matches, matchMedia('(pointer: fine)').matches, matchMedia('(any-hover: hover)').matches, innerWidth]);
    console.log(b.version(), args, 'start', await q());
    const cdp = await c.newCDPSession(p);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false, maxTouchPoints: 1 }); console.log('touch off', await q());
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 700, deviceScaleFactor: 1, mobile: false, screenWidth: 900, screenHeight: 700 }); console.log('metrics', await q());
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); console.log('touch on', await q());
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false, maxTouchPoints: 1 }); console.log('touch off again', await q());
    await b.close();
  }
})();
