const { open, signIn, BASE } = require('./lib');
(async () => {
  const { browser, page } = await open({});
  const id = await signIn(page, 'srv');
  const post = async (p, data) => { const r = await page.request.post(BASE + p, { data }); return [r.status(), (await r.text()).slice(0, 300)]; };
  const get = async (p) => { const r = await page.request.get(BASE + p); return [r.status(), (await r.text()).slice(0, 700)]; };
  // 2. filter bypass
  console.log('plain link', await post('/api/town/chat', { text: 'visit example.com now' }));
  await page.waitForTimeout(2500);
  const fam = '\u{1F468}‍\u{1F469}‍\u{1F467}‍\u{1F466}'.repeat(24);
  console.log('emoji+link', await post('/api/town/chat', { text: fam + ' visit example.com now' }));
  // 1. flood
  const t0 = Date.now(); let n = 0; const outs = [];
  for (let i = 0; i < 10; i++) {
    const r = await page.request.post(BASE + '/api/boss/solo/start', { data: { town: 'alfil' } }); const j = await r.json().catch(() => ({})); if (i === 0) outs.push(['start', r.status(), JSON.stringify(j).slice(0, 200)]);
    const f = await page.request.post(BASE + '/api/boss/solo/finish', { data: { battle: j.battle, outcome: 'won', moves: 1 } }); if (i === 0) outs.push(['finish', f.status(), (await f.text()).slice(0, 200)]); n++;
  }
  console.log('flood', n, 'pairs in', Date.now() - t0, 'ms', JSON.stringify(outs));
  // 5. here off-map
  console.log('here 999', await post('/api/town/here', { c: 999, r: 999, idleMs: 0, hidden: false }));
  console.log('here seat', await post('/api/town/here', { c: 22, r: 25, idleMs: 0, hidden: false, seat: [3, 0] }));
  // 4. live without session
  const anon = await (await fetch(BASE + '/api/live?town=0')).text();
  const j = JSON.parse(anon); console.log('anon live town keys', Object.keys(j), 'lines', (j.town?.lines ?? []).length, JSON.stringify((j.town?.lines ?? []).slice(-4)).slice(0, 900));
  // 3. hidden room
  console.log('hidden enter', await post('/api/town/hidden', { action: 'enter', c: 1, r: 1, idleMs: 0, hidden: false }));
  console.log('hidden look', await post('/api/town/hidden', { action: 'look', c: 1, r: 1, idleMs: 0, hidden: false }));
  console.log('me', id);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
