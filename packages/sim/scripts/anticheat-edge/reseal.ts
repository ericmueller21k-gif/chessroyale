/**
 * Sealed sides sealed again to another lane's public key, so nothing opened goes on a branch. One sealed line a person: their sides, one a line.
 *   npx tsx packages/sim/scripts/anticheat-edge/reseal.ts <work dir with key/key.pem> <public key file> <out.sealed> <prefix> <dirs of sealed files>
 */
import { readFileSync } from "node:fs";
import { Sealed, sealedFiles, unseal } from "../anticheat-real/seal.ts";

const [dir, pub, out, prefix, ...from] = process.argv.slice(2) as [string, string, string, string, ...string[]];
const people = new Map<number, Map<number, string>>();
for (const d of from)
  for (const f of sealedFiles(d, prefix))
    for (const l of unseal(f, `${dir}/key/key.pem`)) {
      const o = JSON.parse(l) as { p: number; n: number };
      people.set(o.p, (people.get(o.p) ?? new Map<number, string>()).set(o.n, l));
    }
const to = new Sealed(out, readFileSync(pub, "utf8").trim());
let sides = 0;
for (const [, games] of [...people].sort((a, b) => a[0] - b[0])) {
  const v = [...games].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  to.line(v.join("\n"));
  sides += v.length;
}
console.log(`${people.size} people, ${sides} sides`);
