const { open, signIn, ready, shot, BASE } = require('./lib');
const NAMES = ["Logic", "Camera", "Sky", "Ground", "Placing", "Buildings", "Props", "Bosses", "You", "Others", "Lights", "Labels", "Submit", "Chips", "Minimap", "Paint", "Sight", "Upload", "Outside"];
const rate = Number(process.argv[2] ?? 4);
const q = process.argv[3] ?? '&sky=day&snow=0';
const walk = process.argv[4] ?? 'walk';
const dsf = Number(process.argv[5] ?? 2);
(async () => {
  const { browser, page, logs } = await open({ dsf });
  await signIn(page);
  const cdp = await page.context().newCDPSession(page);
  await page.goto(BASE + '/town?report=14' + q);
  await ready(page); await page.waitForTimeout(1500);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await page.waitForTimeout(150); };
  const t0 = Date.now();
  if (walk === 'walk') { await hold('ArrowDown', 3000); await hold('ArrowLeft', 3500); await hold('ArrowUp', 3000); await hold('ArrowRight', 3500); }
  else if (walk === 'still') { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(13000); }
  for (let i = 0; i < 60; i++) { const s = await page.evaluate(() => window.__townReport?.()?.state); if (s === 'done') break; await page.waitForTimeout(500); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const rep = await page.evaluate(() => window.__townReport(true));
  const NP = 19; const n = rep.frames; const tot = rep.raw.total; const part = rep.raw.part;
  const sorted = [...tot].sort((a, b) => a - b); const qt = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  const mean = new Array(NP).fill(0), worst = new Array(NP).fill(0);
  for (let i = 0; i < n; i++) for (let p = 0; p < NP; p++) { const v = part[i * NP + p]; mean[p] += v / n; if (v > worst[p]) worst[p] = v; }
  const ours = mean.slice(0, 18).reduce((a, b) => a + b, 0);
  console.log(`rate ${rate} dsf ${dsf} ${walk} ${q}: frames ${n} in ${(Date.now() - t0) / 1000}s; frame ms median ${qt(0.5).toFixed(1)} p95 ${qt(0.95).toFixed(1)} p99 ${qt(0.99).toFixed(1)} max ${sorted[n - 1].toFixed(1)}; our code mean ${ours.toFixed(2)} ms`);
  console.log(NAMES.map((nm, p) => `${nm} ${mean[p].toFixed(2)}/${worst[p].toFixed(1)}`).join('  '));
  console.log('summary keys', rep.summary ? Object.keys(rep.summary).join(',') : null);
  if (rep.summary?.worst) console.log('worst', JSON.stringify(rep.summary.worst).slice(0, 900));
  await shot(page, `x-report-${walk}-r${rate}`);
  console.log(logs.filter(l => !l.includes('GPU stall')).slice(0, 5).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
