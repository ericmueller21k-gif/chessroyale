import { readFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
import { Sealed } from "/home/user/chessroyale/packages/sim/scripts/anticheat-real/seal.ts";
const [B, pubs, out, ...names] = process.argv.slice(2) as string[];
const P = readFileSync(pubs!, "utf8").trim().split(",").filter(Boolean);
const only = process.env.ONLY ? [P[Number(process.env.ONLY)]!] : P;
for (const n of names) only.forEach((pub, i) => new Sealed(`${out}/people-plan-${n}-to${i}.sealed`, pub).line(gunzipSync(readFileSync(`${B}/people-${n}.json.gz`)).toString("utf8")));
console.log(names.length, "plans for", only.length, "readers");
