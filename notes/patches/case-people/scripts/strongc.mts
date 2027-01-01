import { readFileSync } from "node:fs";
import { DIR, usedTag } from "/home/user/chessroyale/packages/sim/scripts/anticheat-people/find.ts";
import { keepBack } from "/home/user/chessroyale/packages/sim/scripts/anticheat-people/plan.ts";
const used = new Set(readFileSync(DIR + "used.txt", "utf8").split(/\s+/).filter(Boolean));
const M = JSON.parse(readFileSync(DIR + "marks.json", "utf8"));
const all = JSON.parse(readFileSync(DIR + "people.json", "utf8")).filter((x: any) => x.set !== "exam" && M[x.key] && ["clean", "marked"].includes(M[x.key].mark) && !(x.extra === "new" && !((M[x.key].created ?? 0) >= Date.parse("2026-06-01T00:00:00Z")))).map((x: any) => ({ ...x, mark: M[x.key] }));
for (const s of ["learn", "choose"]) { const v = keepBack(all, [s]).filter((x: any) => x.mark.mark === "clean" && !used.has(usedTag(x.key))); const med = (x: any) => { const r = x.rows.slice(x.from, x.from + 30).map((r: any) => r[2]).sort((a: number, b: number) => a - b); return r[15]; };
 for (const [a, b] of [[2100, 2300], [2350, 2550], [1900, 2700]]) { const w = v.filter((x: any) => med(x) >= a! && med(x) < b!); console.log(s, v.length, a, b, w.length, "90+ games", w.filter((x: any) => x.rows.length - x.from >= 90).length, "alt", w.filter((x: any) => x.alt).length, "titled", w.filter((x: any) => x.title || x.tags.includes("titled")).length); } }
