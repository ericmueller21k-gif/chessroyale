// Run from a checkout of the PR head (after npm ci) against: npx wrangler dev --port 8799 --enable-containers=false --var TEST_SWITCHES:1 --var ENGINE_OFF:1 --var MATCH_FILL_SECONDS:8 --var E2E_SQL:reviewkeyreviewkeyreviewkeyreviewkey0123
// (a throwaway local key; the SQL route exists only on a local server started with it).
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const WebSocket = require("ws");
const B = "http://localhost:8799";
function client(name) {
  const jar = {};
  const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
  const api = async (path, opts = {}) => {
    const res = await fetch(B + path, { ...opts, headers: { "content-type": "application/json", cookie: cookie(), ...(opts.headers ?? {}) } });
    for (const c of res.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
    let body = null; try { body = await res.json(); } catch {}
    return { status: res.status, body };
  };
  const sql = (q, ...params) => api("/api/e2e/sql", { method: "POST", headers: { "x-e2e-sql": "reviewkeyreviewkeyreviewkeyreviewkey0123" }, body: JSON.stringify({ sql: q, ...(params.length ? { params } : {}) }) });
  const ws = (code, q = "") => new Promise((resolve, reject) => {
    const s = new WebSocket(`ws://localhost:8799/api/lobby/${code}/ws${q}`, { headers: { cookie: cookie(), origin: B } });
    const got = [];
    s.on("message", (m) => got.push(JSON.parse(m.toString())));
    s.on("open", () => resolve({ s, got, send: (o) => s.send(JSON.stringify(o)) }));
    s.on("error", reject);
    s.on("unexpected-response", (_q, r) => reject(new Error("ws " + r.statusCode)));
  });
  return { name, jar, api, sql, ws };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const brief = (m) => m.map((x) => x.t === "chat" ? `chat(${x.line.from}:${x.line.text ?? x.line.say})` : x.t === "chatNo" ? `chatNo(${x.reason}:${x.message ?? ""})` : x.t === "error" ? `error(${x.message})` : x.t).filter((t) => /chat|error|welcome/.test(t));
async function signedIn(c, chatOn) {
  const me = await c.api("/api/me");
  const id = me.body.user.id;
  await c.sql(`UPDATE users SET email = '${c.name}-${Date.now()}@e2e.test' WHERE id = '${id}'`);
  if (chatOn) await c.sql("UPDATE users SET chat_on = 1 WHERE id = ?", id);
  return id;
}
const out = (...a) => console.log(...a);

const ann = client("ann"), kid = client("kid"), guest = client("guest"), off = client("off");
await signedIn(ann, true); await signedIn(kid, true); await signedIn(off, false);
kid.jar.hc_age = "under";
const g = await guest.api("/api/me");
out("me: ann", (await ann.api("/api/me")).body.user.signedIn, "kid", (await kid.api("/api/me")).body.user.signedIn, "guest", g.body.user.signedIn, "tooYoung(kid)", (await kid.api("/api/me")).body.tooYoung);

out("\n== global chat ==");
for (const [c, d] of [[guest, { text: "guest typed" }], [guest, { say: "l-raid" }], [kid, { text: "kid typed" }], [kid, { say: "l-raid" }], [off, { text: "off typed" }], [off, { say: "l-raid" }], [ann, { text: "ann hello" }]]) {
  const r = await c.api("/api/chat", { method: "POST", body: JSON.stringify({ ...d, chatroom: "rev2" }) });
  out(c.name, JSON.stringify(d), "->", r.status, r.body?.message ?? (r.body?.ok ? "ok" : ""));
}
await wait(1200);
for (const c of [guest, kid, off]) { const r = await c.api("/api/live?chat=0&chatroom=rev2"); out(c.name, "reads global:", JSON.stringify((r.body?.chat?.lines ?? []).map((l) => l.text ?? l.say))); }

out("\n== town chat ==");
for (const [c, d] of [[guest, { text: "guest town" }], [kid, { text: "kid town" }], [off, { text: "off town" }], [ann, { text: "ann town" }]]) {
  const r = await c.api("/api/town/chat", { method: "POST", body: JSON.stringify({ ...d, townroom: "rev2" }) });
  out(c.name, "->", r.status, r.body?.message ?? (r.body?.ok ? "ok" : ""));
}
await wait(1200);
for (const c of [guest, kid, off]) { const r = await c.api("/api/live?town=0&townroom=rev2"); out(c.name, "reads town:", JSON.stringify((r.body?.town?.lines ?? []).map((l) => l.text))); }
{ const anon = await fetch(B + "/api/live?town=0&townroom=rev2"); out("no cookie at all reads town:", JSON.stringify(((await anon.json()).town?.lines ?? []).map((l) => l.text))); }
// kid reports the town line; presence
{ const annId = (await ann.api("/api/me")).body.user.id;
  const r = await kid.api("/api/report", { method: "POST", body: JSON.stringify({ target: annId, reason: "Offensive chat", line: 1, townroom: "rev2" }) }); out("kid reports a town line ->", r.status, r.body?.message);
  const h = await kid.api("/api/town/here", { method: "POST", body: JSON.stringify({ townroom: "rev2", x: 1, y: 1 }) }); out("kid town/here ->", h.status, JSON.stringify(h.body).slice(0, 120)); }

out("\n== shop: a retired pack ==");
{ const before = (await ann.api("/api/shop")).body; const id = (await ann.api("/api/me")).body.user.id;
  await ann.sql(`INSERT INTO wallets (user_id, coins) VALUES ('${id}', 5000) ON CONFLICT (user_id) DO UPDATE SET coins = excluded.coins`);
  const s0 = (await ann.api("/api/shop")).body;
  for (const item of ["chat-emoji-chess", "chat-emoji-winter", "chat-emoji-royal", "chat-emoji-basics", "chat-emoji-pixel"]) {
    const r = await ann.api("/api/shop/buy", { method: "POST", body: JSON.stringify({ item }) }); out("buy", item, "->", r.status, r.body?.message ?? "ok", "coins", r.body?.coins ?? ""); }
  const s1 = (await ann.api("/api/shop")).body; out("coins before/after:", s0.coins, s1.coins, "owned chat:", JSON.stringify(s1.owned.filter((o) => o.startsWith("chat-"))));
  // an owner of a retired pack: owned stays, picks fall back
  await ann.sql(`INSERT INTO inventory (user_id, item_id, acquired_at) VALUES ('${id}', 'chat-emoji-chess', 1)`);
  const p = await ann.api("/api/shop/chat", { method: "POST", body: JSON.stringify({ emoji: ["e-thumbs", "e-fire"] }) }); out("store old emoji picks ->", p.status, JSON.stringify(p.body?.chat?.emoji ?? p.body?.message));
  const s2 = (await ann.api("/api/shop")).body; out("owner keeps:", JSON.stringify(s2.owned.filter((o) => o.startsWith("chat-"))), "picks:", JSON.stringify(s2.chat?.emoji));
  const r = await ann.api("/api/shop/buy", { method: "POST", body: JSON.stringify({ item: "chat-emoji-chess" }) }); out("owner buys again ->", r.status, r.body?.message ?? "ok(no-op)", "coins", (await ann.api("/api/shop")).body.coins);
}

out("\n== a private lobby: ann (typer), kid (signed in, too-young device), guest ==");
const made = await ann.api("/api/lobby?mode=crowd", { method: "POST", body: JSON.stringify({}) }); out("lobby:", made.status, JSON.stringify(made.body).slice(0, 100));
const code = made.body.code;
const A = await ann.ws(code); A.send({ t: "hello", name: "Ann", device: "computer", look: {}, seeded: true, steps: true }); await wait(700);
A.send({ t: "chatPrefs", typed: true });
const K = await kid.ws(code); K.send({ t: "hello", name: "Kid", device: "phone", look: {}, seeded: true, steps: true }); await wait(700);
out("kid after hello:", brief(K.got));
K.send({ t: "chat", say: "good-luck" }); K.send({ t: "chat", say: "", text: "kid typed in lobby" }); await wait(500);
K.send({ t: "chatPrefs", typed: true }); await wait(300); K.send({ t: "chat", say: "", text: "kid typed after prefs" }); K.send({ t: "chat", say: "px-crown", to: "all" }); await wait(600);
out("kid got:", brief(K.got));
A.send({ t: "chat", say: "", text: "ann typed in lobby" }); await wait(600);
out("ann got:", brief(A.got)); out("kid reads ann's typed line:", K.got.some((m) => m.t === "chat" && m.line.text === "ann typed in lobby"));
// a second socket of the kid's seat without the age cookie (the same account from a device not marked): the seat's flag is the last hello's
const tokenK = K.got.find((m) => m.t === "welcome")?.token;
delete kid.jar.hc_age; const K2 = await kid.ws(code); K2.send({ t: "hello", token: tokenK, name: "Kid", device: "computer", look: {}, seeded: true, steps: true }); await wait(700);
K.got.length = 0; K.send({ t: "chat", say: "", text: "from the young socket after the other hello" }); await wait(600);
out("young socket after a typer socket's hello on the same seat:", brief(K.got), "| ann sees:", A.got.some((m) => m.t === "chat" && /young socket/.test(m.line.text ?? "")));
kid.jar.hc_age = "under";
try { const G = await guest.ws(code); G.send({ t: "hello", name: "G", device: "phone", look: {} }); await wait(500); G.send({ t: "chat", say: "good-luck" }); await wait(400); out("guest in a private lobby:", brief(G.got)); } catch (e) { out("guest ws:", e.message); }
process.exit(0);
