// Pings the local server every 100 ms; logs any answer slower than 300 ms (or failed) with the time.
const url = process.argv[2] || "http://localhost:8788/api/status";
let n = 0;
async function one() {
  const t0 = Date.now();
  try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); await r.arrayBuffer(); const dt = Date.now() - t0; if (dt > 300) console.log(new Date(t0).toISOString(), "slow", dt, r.status); }
  catch (e) { console.log(new Date(t0).toISOString(), "fail", Date.now() - t0, String(e).slice(0, 100)); }
}
setInterval(() => { one(); if (++n % 600 === 0) console.log(new Date().toISOString(), "alive", n); }, 100);
