const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const H = { 'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID2, 'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET2 };
  await Promise.all(['de', 'es', 'fr', 'pt-BR', 'ru'].flatMap((l) => [['phone', 393, 852], ['computer', 1536, 730]].map(async ([n, w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: l });
    await c.route('https://hunchess.com/**', (r) => r.continue({ headers: { ...r.request().headers(), ...H } }));
    const p = await c.newPage(); const bad = [];
    p.on('pageerror', (e) => bad.push('ERR ' + e.message.slice(0, 160)));
    p.on('console', (m) => (m.type() === 'error' || m.text().startsWith('i18n')) && bad.push(m.text().slice(0, 120)));
    await p.goto('https://hunchess.com/', { waitUntil: 'load' }); await p.waitForTimeout(5000);
    const t = await p.evaluate(() => ({ lang: document.documentElement.lang, wide: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 150) }));
    console.log(l, n, JSON.stringify(t), [...new Set(bad)].slice(0, 4));
    await p.screenshot({ path: `/tmp/claude-0/s/881837694579/scratchpad/live-lang/l-${l}-${n}.png` });
    await c.close();
  })));
  await b.close();
})();
