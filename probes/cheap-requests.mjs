// Probe: what one address can do in a minute with no account and no cookie. Local `npx wrangler dev` only, started with E2E_SQL (the
// e2e's key reads the local database's counts):
//   node probes/cheap-requests.mjs http://localhost:8799 <e2e key> [requests=2000]
const [base, key, nArg] = process.argv.slice(2);
const N = Number(nArg ?? 2000);
const sql = async (q) => (await (await fetch(base + "/api/e2e/sql", { method: "POST", headers: { "x-e2e-sql": key, "content-type": "application/json" }, body: JSON.stringify({ sql: q }) })).json()).rows[0];
const burst = async (n, one) => {
  const codes = {};
  const t = performance.now();
  for (let i = 0; i < n; i += 50) for (const s of await Promise.all(Array.from({ length: Math.min(50, n - i) }, (_, k) => one(i + k)))) codes[s] = (codes[s] ?? 0) + 1;
  return { ms: Math.round(performance.now() - t), codes };
};
// (wrangler dev sets no CF-Connecting-IP; sent here as Cloudflare would, so the per-address limit counts these as one address.)
const ip = { "cf-connecting-ip": "203.0.113.7" };

// 1. GET /api/me with no cookie: an account and a session each time.
const before = await sql("SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM sessions) AS sessions");
const guests = await burst(N, () => fetch(base + "/api/me", { headers: ip }).then((r) => r.status));
const after = await sql("SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM sessions) AS sessions");
console.log(`${N} x GET /api/me, no cookie, one address, ${guests.ms} ms: answers ${JSON.stringify(guests.codes)}; users ${before.users} -> ${after.users}, sessions ${before.sessions} -> ${after.sessions}`);

// 2. Room codes guessed: each is one request that wakes a Durable Object by that name, whether or not a room ever had it.
const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const guess = () => Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join("");
for (const path of ["/api/lobby/", "/api/boss/party/", "/api/squads/party/", "/api/1v1/game/"]) {
  const r = await burst(N, () => fetch(base + path + guess(), { headers: ip }).then((x) => x.status));
  console.log(`${N} x GET ${path}<random code>, no cookie, one address, ${r.ms} ms: answers ${JSON.stringify(r.codes)}`);
}
// (A code outside the codes' own alphabet, which no room can have, is looked up the same way.)
console.log("GET /api/lobby/OOOOO (O is in no code):", (await fetch(base + "/api/lobby/OOOOO", { headers: ip })).status, "(404 from the room's object, not from the route)");
