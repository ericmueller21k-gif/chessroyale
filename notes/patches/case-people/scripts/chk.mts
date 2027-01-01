import { readFileSync } from "node:fs";
import { DIR, usedTag } from "/home/user/chessroyale/packages/sim/scripts/anticheat-people/find.ts";
import { keepBack } from "/home/user/chessroyale/packages/sim/scripts/anticheat-people/plan.ts";
const t = new Set(process.argv.slice(2)); const M = JSON.parse(readFileSync(DIR + "marks.json", "utf8"));
const all = JSON.parse(readFileSync(DIR + "people.json", "utf8")).filter((x: any) => M[x.key]).map((x: any) => ({ ...x, mark: M[x.key] }));
console.log(t.size, "tags"); for (const s of ["learn", "choose", "kept", "exam"]) { const v = keepBack(all, [s]).filter((x: any) => t.has(usedTag(x.key))); console.log(s, v.length, s === "exam" ? "" : v.map((x: any) => usedTag(x.key) + " " + x.band).join(", ")); }
