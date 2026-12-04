// M2's other path: the Hidden Boss's "…are fighting the Hidden Boss." line. Four accounts, no wait, no `from`.
import { A, user, room } from "./lib.mjs";
const R = room("m2h");
const us = await Promise.all(["Ann", "Bo", "Cy", "Di"].map((n) => user(A, n, { name: n })));
const h = (u, action) => u.post("/api/town/hidden", { action, c: 1, r: 1, hidden: false, room: R }).then((x) => x.json);
const t0 = Date.now();
let fights = 0;
for (let i = 0; i < 10; i++) {
  for (const u of us) await h(u, "enter");
  let last;
  for (const u of us) last = await h(u, "challenge");
  if (last?.outcome?.kind === "fight") fights++;
}
const ms = Date.now() - t0;
const town = (await us[0].get(`/api/live?town=0&townroom=${R}`)).json.town;
const lines = (town?.lines ?? []).filter((l) => /fighting/.test(l.text));
console.log(`10 rounds of 4 enters and 4 challenges in ${ms} ms: ${fights} fights made, ${lines.length} lines in the town's chat`);
console.log(lines.slice(0, 2).map((l) => JSON.stringify(l)).join("\n"));
