// Run from a checkout of the PR head (after npm ci) against: npx wrangler dev --port 8799 --enable-containers=false --var TEST_SWITCHES:1 --var ENGINE_OFF:1 --var MATCH_FILL_SECONDS:8 --var E2E_SQL:reviewkeyreviewkeyreviewkeyreviewkey0123
// (a throwaway local key; the SQL route exists only on a local server started with it).
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const WebSocket = require("ws");
const B = "http://localhost:8799", KEY = "reviewkeyreviewkeyreviewkeyreviewkey0123";
function client(name) {
  const jar = {};
  const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
  const api = async (path, opts = {}) => {
    const res = await fetch(B + path, { ...opts, headers: { "content-type": "application/json", cookie: cookie(), ...(opts.headers ?? {}) } });
    for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    let body = null; try { body = await res.json(); } catch {}
    return { status: res.status, body };
  };
  const sql = (q) => api("/api/e2e/sql", { method: "POST", headers: { "x-e2e-sql": KEY }, body: JSON.stringify({ sql: q }) });
  const ws = (path) => new Promise((resolve, reject) => {
    const s = new WebSocket(`ws://localhost:8799${path}`, { headers: { cookie: cookie(), origin: B } });
    const got = [];
    s.on("message", (m) => got.push(JSON.parse(m.toString())));
    s.on("open", () => resolve({ s, got, send: (o) => s.send(JSON.stringify(o)) }));
    s.on("error", reject);
    s.on("unexpected-response", (_q, r) => reject(new Error("ws " + r.statusCode)));
  });
  return { name, jar, api, sql, ws };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const brief = (m) => m.map((x) => x.t === "chat" ? `chat(${x.line.from}:${x.line.text ?? x.line.say})` : x.t === "chatNo" ? `chatNo(${x.reason}:${x.message ?? ""})` : x.t === "error" ? `error(${x.message})` : x.t);
const ann = client("ann"), kid = client("kid");
for (const c of [ann, kid]) { const id = (await c.api("/api/me")).body.user.id; await c.sql(`UPDATE users SET email = '${c.name}-${Date.now()}@e2e.test', chat_on = 1 WHERE id = '${id}'`); }
const pool = "rev" + Date.now().toString(36);
let code = null; const tickets = {};
for (let i = 0; i < 20 && !code; i++) {
  for (const c of [ann, kid]) {
    const r = await c.api(`/api/1v1/play?pool=${pool}${tickets[c.name] ? `&ticket=${tickets[c.name]}` : ""}`, { method: "POST" });
    if (r.body?.ticket) tickets[c.name] = r.body.ticket;
    if (r.body?.code) code = r.body.code;
    if (i === 0) console.log(c.name, "play ->", r.status, JSON.stringify(r.body).slice(0, 140));
  }
  await wait(500);
}
console.log("game:", code);
if (!code) process.exit(1);
// make sure both know the code
for (const c of [ann, kid]) await c.api(`/api/1v1/play?pool=${pool}&ticket=${tickets[c.name]}`, { method: "POST" });
const hello = ({ DUEL_PROTOCOL: 1 }).DUEL_PROTOCOL;
const A = await ann.ws(`/api/1v1/game/${code}/ws`); A.send({ t: "hello", v: hello }); await wait(700);
console.log("ann after hello:", brief(A.got).slice(0, 6));
// The kid's device is marked too young; its hand-made client never says hello.
kid.jar.hc_age = "under";
const K = await kid.ws(`/api/1v1/game/${code}/ws`);
K.send({ t: "chat", say: "good-luck" }); await wait(700);
console.log("NO HELLO, young socket sends a quick line -> ann got:", brief(A.got).filter((t) => /chat\(/.test(t)), "| kid got:", brief(K.got));
K.send({ t: "chat", say: "", text: "typed without hello" }); await wait(500);
console.log("NO HELLO, typed -> kid got:", brief(K.got).filter((t) => /chatNo|chat\(/.test(t)));
// Now the same young socket says hello: the seat is flagged.
K.send({ t: "hello", v: hello }); await wait(900); K.got.length = 0;
K.send({ t: "chat", say: "have-fun" }); await wait(500);
console.log("after hello, young socket's quick line ->", brief(K.got));
process.exit(0);
