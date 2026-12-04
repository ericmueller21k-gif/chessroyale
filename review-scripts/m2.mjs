// M2's own path against the local server: one account, start and finish in a loop.
import { A, user } from "./lib.mjs";
const u = await user(A, "m2", { name: "Ann" });
const before = (await u.get("/api/live?town=0")).json.town.n;
const t0 = Date.now();
for (let i = 0; i < 10; i++) {
  const s = (await u.post("/api/boss/solo/start", { town: i % 2 ? "alfil" : "wrangler" })).json;
  await u.post("/api/boss/solo/finish", { battle: s.battle, outcome: "won", moves: 1 });
}
const town = (await u.get("/api/live?town=0")).json.town;
const mine = town.lines.filter((l) => l.n > before && l.sys === "challenge");
console.log(`10 start and finish pairs in ${Date.now() - t0} ms: ${mine.length} line(s):`, JSON.stringify(mine.map((l) => ({ from: l.from === u.id ? "the account" : l.from, text: l.text }))));
