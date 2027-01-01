const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  await Promise.all([['ts-phone', 440, 786], ['ts-computer', 1886, 959]].map(async ([n, w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'en-US' });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage(); const bad = [];
    p.on('pageerror', (e) => bad.push('ERR ' + e.message.slice(0, 160))); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 200)));
    await p.goto('https://hunchess.com/', { waitUntil: 'load' });
    for (const s of [3, 8]) { await p.waitForTimeout(s === 3 ? 3000 : s === 8 ? 5000 : s === 15 ? 7000 : 10000);
      const st = await p.evaluate(() => { const x = [...document.querySelectorAll('.signin-box button')].find((e) => e.textContent.trim() === 'Play'); const i = document.querySelector('.signin-turnstile input'); const box = document.querySelector('.signin-turnstile'); return { play: x && !x.disabled, token: i ? i.value.length : null, box: box && Math.round(box.getBoundingClientRect().height), slide: Math.round(document.querySelector('.lp-slides')?.getBoundingClientRect().width) }; });
      console.log(n, s + 's', JSON.stringify(st)); if (st.play) break; }
    await p.screenshot({ path: n + '.png' }); console.log(n, 'problems', JSON.stringify(bad)); await c.close();
  }));
  await b.close();
})();
