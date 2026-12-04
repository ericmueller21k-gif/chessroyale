const { open, signIn, ready, shot, BASE, ptOf, tapPt, still, cardText } = require('./lib');
(async () => {
  const a = await open({}); const browser = a.browser;
  const b = await open({ browser });
  const ida = await signIn(a.page, 'ann'); const idb = await signIn(b.page, 'bo');
  const room = 'aud' + Date.now().toString(36);
  for (const p of [a.page, b.page]) { await p.goto(BASE + `/town?sky=day&snow=0&townroom=${room}`); await ready(p); }
  await a.page.waitForTimeout(7000);
  const here = (p) => p.evaluate(() => window.__townHere?.());
  console.log('A sees', JSON.stringify(await here(a.page)));
  // B walks 3 squares; how long until A sees it?
  await b.page.evaluate(() => window.__townWalk([24, 23])); const t0 = Date.now(); let seen = null;
  for (let i = 0; i < 40; i++) { const h = await here(a.page); const o = h?.find((x) => x.uid === idb); if (o && o.at[0] === 24 && o.at[1] === 23) { seen = Date.now() - t0; break; } await a.page.waitForTimeout(250); }
  console.log('A sees B at new square after ms', seen);
  await a.page.waitForTimeout(1500);
  // A taps B
  const p = await ptOf(a.page, 'player', idb); console.log('tap player pt', p);
  if (p) { await tapPt(a.page, p); await still(a.page); await a.page.waitForTimeout(900); console.log('player card', await cardText(a.page)); await shot(a.page, 'x-card-player'); }
  // chat between them
  await a.page.keyboard.press('Escape');
  const r1 = await a.page.request.post(BASE + '/api/town/chat?townroom=' + room, { data: { text: 'hi bo', room } }); console.log('send', r1.status(), (await r1.text()).slice(0, 120));
  await b.page.waitForTimeout(6500);
  console.log('B chat lines', await b.page.evaluate(() => [...document.querySelectorAll('.tc-line')].map((l) => l.textContent.slice(0, 60))));
  // tap name in chat on B
  const nm = b.page.locator('.tc-player .tc-name').last();
  if (await nm.count()) { await nm.tap(); await b.page.waitForTimeout(700); await shot(b.page, 'x-chat-name-menu'); console.log('name menu', await b.page.evaluate(() => document.querySelector('.tc-menu, [role=menu], [role=dialog]')?.innerText?.replace(/\n+/g, ' | ').slice(0, 200))); }
  // B closes tab: how long does A keep B's pawn?
  await b.ctx.close(); const t1 = Date.now(); let gone = null;
  for (let i = 0; i < 140; i++) { const h = await here(a.page); const o = h?.find((x) => x.uid === idb); if (!o || !o.here) { gone = Date.now() - t1; break; } await a.page.waitForTimeout(500); }
  console.log('B gone from A after ms', gone);
  console.log(a.logs.filter(l => !l.includes('GPU stall')).slice(0, 6).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
