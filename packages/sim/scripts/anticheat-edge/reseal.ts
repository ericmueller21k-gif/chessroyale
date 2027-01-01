/**
 * Sealed sides sealed again to another lane's public key, so nothing opened goes on a branch. One sealed line a person: their sides, one a line.
 * EVEN=1: only the people with an even random number (the odd ones stay unseen by the 1 v 1 lane's new reading), and each side with what the
 * plans and people.json say of it: kind, above, lv, level, rating.
 * ODD=1: only the odd ones, in the same form, for the one final test (my own key; it goes to nobody).
 * KINDS=theory,control: only these kinds.
 *   [EVEN=1] [KINDS=…] npx tsx packages/sim/scripts/anticheat-edge/reseal.ts <work dir with key/key.pem> <public key file> <out.sealed> <prefix> <dirs of sealed files>
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { ROOT } from "../anticheat-real/common.ts";
import { Sealed, sealedFiles, unseal } from "../anticheat-real/seal.ts";
import type { EdgeRow } from "./score-edge.ts";

const [dir, pub, out, prefix, ...from] = process.argv.slice(2) as [string, string, string, string, ...string[]];
const half = process.env.EVEN === "1" ? 0 : process.env.ODD === "1" ? 1 : null;
const only = process.env.KINDS?.split(",");
const kinds = new Map((JSON.parse(readFileSync(new URL("people.json", import.meta.url), "utf8")) as [number, string][]).map((r) => [r[0], r[1]]));
const plan = new Map(["a", "b", "c"].flatMap((n) => JSON.parse(gunzipSync(readFileSync(ROOT + `packages/sim/data/anticheat-real-batch/edge-${n}.json.gz`)).toString("utf8")) as EdgeRow[]).map(([x]) => [`${x.p}|${x.n}`, x] as const));
const people = new Map<number, Map<number, string>>();
for (const d of from)
  for (const f of sealedFiles(d, prefix))
    for (const l of unseal(f, `${dir}/key/key.pem`)) {
      const o = JSON.parse(l) as { p: number; n: number; plies: unknown };
      if ((half !== null && o.p % 2 !== half) || (only && !only.includes(kinds.get(o.p)!))) continue;
      const x = plan.get(`${o.p}|${o.n}`)!;
      const line = half !== null ? JSON.stringify({ p: o.p, n: o.n, kind: kinds.get(o.p), above: x.above, lv: x.lv, level: x.level, rating: x.rating, plies: o.plies }) : l;
      people.set(o.p, (people.get(o.p) ?? new Map<number, string>()).set(o.n, line));
    }
const to = new Sealed(out, readFileSync(pub, "utf8").trim());
let sides = 0;
for (const [, games] of [...people].sort((a, b) => a[0] - b[0])) {
  const v = [...games].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  to.line(v.join("\n"));
  sides += v.length;
}
console.log(`${people.size} people, ${sides} sides, odd numbers in it: ${[...people.keys()].filter((p) => p % 2).length}`);
