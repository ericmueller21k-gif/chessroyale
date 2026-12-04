// S2 on the server where signing in is set up (no test switches): who reads players' typed lines through /api/live?town=0.
import net from "node:net";
import { B, A, user, sql } from "./lib.mjs";
const typed = (t) => (t?.lines ?? []).filter((l) => !l.sys).length;
const ann = await user(B, "s2a", { name: "Ann" });
await ann.post("/api/town/here", { c: 22, r: 25, idleMs: 0, hidden: false });
console.log("ann says:", (await ann.post("/api/town/chat", { text: "hello from ann today" })).status);
const anon = await fetch(B + "/api/live?town=0").then((r) => r.json());
const guest = await user(B, "g", { signIn: false });
const madeUp = await fetch(B + "/api/live?town=0", { headers: { cookie: "hc_session=" + "A".repeat(43) } }).then((r) => r.json());
console.log("typed lines read: no session", typed(anon.town), "| a guest's session", typed((await guest.get("/api/live?town=0")).json.town), "| a made-up session", typed(madeUp.town), "| signed in", typed((await ann.get("/api/live?town=0")).json.town));
// A young device, signed in
const young = await user(B, "s2y", { name: "Yo" });
console.log("signed in, age cookie 'under':", typed((await young.req("GET", "/api/live?town=0", undefined, { cookie: young.cookie() + "; hc_age=under" })).json.town));
// Signed out everywhere on another device: does the old session still read?
const bo = await user(B, "s2b", { name: "Bo" });
console.log("bo reads before:", typed((await bo.get("/api/live?town=0")).json.town));
await sql(B, `DELETE FROM sessions WHERE user_id = '${bo.id}'`); // what "sign out everywhere" from another device does to this one
console.log("bo's session deleted; reads at once:", typed((await bo.get("/api/live?town=0")).json.town));
// A banned account
const cy = await user(B, "s2c", { name: "Cy" });
await cy.get("/api/live?town=0");
const tables = await sql(B, "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '%case%'");
console.log("tables:", JSON.stringify(tables));
// the same `?chat=` ride-along, for comparison (documented: guests read the global chat)
await ann.req("PATCH", "/api/me", { chatOn: true });
await ann.post("/api/chat", { text: "hello global from ann" });
const anonChat = await fetch(B + "/api/live?chat=0").then((r) => r.json());
console.log("global chat, no session:", JSON.stringify((anonChat.chat?.lines ?? []).map((l) => ({ from: l.from, name: l.name, text: l.text }))));
