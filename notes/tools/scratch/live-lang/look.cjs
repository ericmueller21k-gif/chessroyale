const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  for (const [n, w, h] of [['phone', 390, 844], ['computer', 1366, 768]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage(); const bad = [];
    p.on('pageerror', (e) => bad.push('ERR ' + e.message.slice(0, 160)));
    p.on('console', (m) => (m.type() === 'error' || m.text().startsWith('i18n')) && bad.push(m.text().slice(0, 160)));
    for (const u of ['/', '/faq', '/privacy', '/terms']) {
      await p.goto('https://hunchess.com' + u, { waitUntil: 'load' }); await p.waitForTimeout(2500);
      const t = await p.evaluate(() => document.body.innerText);
      const keys = t.match(/\b[a-z]+(\.[a-zA-Z]+){1,4}\b/g)?.filter((k) => !/hunchess|\.com|\.org|\.net|\.gov|\.dev/.test(k)) ?? [];
      console.log(n, u, t.length, 'letters; key-like:', [...new Set(keys)].slice(0, 6).join(',') || 'none', '| braces:', /\{\w+\}/.test(t));
      if (u === '/') await p.screenshot({ path: `/tmp/claude-0/s/881837694579/scratchpad/live-lang/${n}.png` });
    }
    console.log(n, 'problems:', [...new Set(bad)].slice(0, 6)); await c.close();
  }
  await b.close();
})();
