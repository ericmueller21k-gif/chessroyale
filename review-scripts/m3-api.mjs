// M3 against a local `wrangler dev` (TEST_SWITCHES:1): the room's cap shortened to 6 s, as the PR's own script did.
import { A, user, sleep, room } from "./lib.mjs";
const R = room("m3");
const limits = { cap: 6, shut: 900 };
const mk = async (n) => { const u = await user(A, n, { name: n }); u.h = (action, k = 0) => u.post("/api/town/hidden", { action, c: 1 + (k % 5), r: 1, hidden: false, room: R, limits }).then((x) => x.json); return u; };
const [eve, ann, bo, cy, di] = await Promise.all(["Eve", "Ann", "Bo", "Cy", "Di"].map(mk));
const mode = process.argv[2] || "leave"; // "look" (the PR's script), "leave" (bypass 1), "cancel" (bypass 2)
console.log("mode:", mode, "| eve enters:", (await eve.h("enter")).in);
for (const u of [ann, bo, cy]) await u.h("enter");
const t0 = Date.now();
let joined = false, k = 0, notEnough = 0, fights = 0, diIn = false, eveOut = null, seen = new Set(), tap = { [ann.id]: t0 + 300, [bo.id]: t0 + 800, [cy.id]: t0 + 1500 };
while (Date.now() - t0 < 30_000) {
  k++;
  for (const [n, u] of [ann, bo, cy].entries()) {
    const v = await u.h("look", k);
    if (v.outcome && !seen.has(u.id + v.outcome.n)) { seen.add(u.id + v.outcome.n); if (v.outcome.kind === "fight") fights++; else { notEnough++; tap[u.id] = Date.now() + [300, 800, 1500][n]; } }
    if (!v.in) await u.h("enter", k); else if (!v.yours && Date.now() >= tap[u.id]) await u.h("challenge", k);
  }
  const d = await di.h("enter", k); // the fifth knocks every round
  if (d.in) { diIn = true; }
  const e = await eve.h("look", k);
  if (!e.in && eveOut === null) { eveOut = Date.now() - t0; const again = await eve.h("enter", k); console.log(`eve put out at ${eveOut} ms; her next enter: ${again.message ?? "in"}`); break; }
  if (mode === "leave" && k % 8 === 0) { await eve.h("leave", k); const b = await eve.h("enter", k); if (!b.in) { console.log("eve lost her place on re-entry:", b.message); break; } }
  if (e.count === 0) joined = false;
  // (every look while fewer than three others are in the request: she is never the fourth, and her clock never reaches the cap)
  if (mode === "cancel" && e.count < 3 && !e.yours) { await eve.h("challenge", k); await eve.h("cancel", k); }
  await sleep(400);
}
const end = await eve.h("look", k);
console.log(`after ${Math.round((Date.now() - t0) / 1000)} s (cap 6 s): eve in the room: ${end.in}; the fifth got in: ${diIn}; fights: ${fights}; "Sorry, not enough players." x${notEnough}`);
