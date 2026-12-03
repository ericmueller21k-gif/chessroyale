// Probe: what idle sockets cost a lobby with K seated players. Every send looks through every socket (lobby-do.ts socketsOf), so a
// line of chat to K players reads K x (all sockets) attachments. Local `npx wrangler dev` only, started with E2E_SQL (the e2e's key
// makes the K local test accounts):
//   node probes/ws-idle-many.mjs http://localhost:8799 <e2e key> [players=20] [idle=3000]
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/");
const WebSocket = require("ws");
const [base, key, kArg, nArg] = process.argv.slice(2);
const K = Number(kArg ?? 20), N = Number(nArg ?? 3000);
const ws = base.replace(/^http/, "ws");
const cookies = [];
for (let i = 0; i < K; i++) {
  const r = await fetch(base + "/api/admin/test-accounts", { method: "POST", headers: { "x-e2e-sql": key, "content-type": "application/json" }, body: JSON.stringify({ name: `seat${i}` }) });
  cookies.push(/hc_session=[^;]+/.exec(r.headers.get("set-cookie"))[0]);
}
const { code } = await (await fetch(base + "/api/lobby?mode=crowd", { method: "POST", headers: { cookie: cookies[0] } })).json();
let heard = 0;
const seats = [];
for (const cookie of cookies) {
  const s = new WebSocket(`${ws}/api/lobby/${code}/ws`, { headers: { cookie } });
  await new Promise((r) => s.once("open", r));
  s.on("message", (m) => { if (String(m).includes('"t":"chat"')) heard++; });
  s.send(JSON.stringify({ t: "hello", name: "p", device: "computer", seeded: true, steps: true }));
  seats.push(s);
}
await new Promise((r) => setTimeout(r, 2000));
// One preset line from seat 0; the time until every seat has heard it.
const SAYS = ["gg", "wow", "thanks", "oops", "well-played", "so-close"];
let said = 0;
const line = async () => {
  await new Promise((r) => setTimeout(r, 6000)); // (chat's own pace)
  const want = heard + K, t = performance.now();
  seats[0].send(JSON.stringify({ t: "chat", say: SAYS[said++ % SAYS.length], to: "all" }));
  while (heard < want && performance.now() - t < 60_000) await new Promise((r) => setTimeout(r, 2));
  return `${Math.round(performance.now() - t)} ms (${heard - (want - K)} of ${K} heard it)`;
};
console.log(`lobby ${code}, ${K} seated. A chat line reaches everyone in`, await line(), "with 0 idle sockets; again:", await line());
const idle = [];
for (let i = 0; i < N; i += 100) {
  await Promise.all(Array.from({ length: Math.min(100, N - i) }, () => new Promise((res) => {
    const s = new WebSocket(`${ws}/api/lobby/${code}/ws`);
    s.once("open", () => { idle.push(s); res(); });
    s.once("error", res);
  })));
}
console.log(`${idle.length} idle sockets (no session, no hello). A chat line now reaches everyone in`, await line(), "; again:", await line());
for (const s of [...idle, ...seats]) s.terminate();
process.exit(0);
