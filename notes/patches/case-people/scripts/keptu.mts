import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { DIR, usedTag } from "/home/user/chessroyale/packages/sim/scripts/anticheat-people/find.ts";
import { keepBack } from "/home/user/chessroyale/packages/sim/scripts/anticheat-people/plan.ts";
const used = new Set(readFileSync(DIR + "used.txt", "utf8").split(/\s+/).filter(Boolean));
const P = JSON.parse(readFileSync(DIR + "people.json", "utf8")); const key = new Map(P.map((x: any) => [x.p, x.key]));
const plan = JSON.parse(gunzipSync(readFileSync("/home/user/chessroyale/packages/sim/data/anticheat-real-batch/people-tk.json.gz")).toString());
const ks = [...new Set(plan.rows.map((r: any) => r[4].p))]; console.log(ks.length, "kept; on the used list:", ks.filter((p) => used.has(usedTag(key.get(p) as string))).length);
