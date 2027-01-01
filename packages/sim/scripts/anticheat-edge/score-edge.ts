/**
 * The hardest honest people, step 4: a plan's sides judged and priced as the game does (anticheat-real/judge.ts judgeSide, by way of
 * anticheat-people/score.ts). The plan holds each side's public moves and clocks and a random number for the player: no name, link, kind or
 * mark. What comes out is sealed (seal.ts) for whoever holds the private half of EDGE_PUB.
 *
 *   SHARD=i/N EDGE_PUB=… [EDGE_MINUTES=75] npx tsx packages/sim/scripts/anticheat-edge/score-edge.ts <plan> [out dir]
 */
import { mkdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { ROOT, type GameRec } from "../anticheat-real/common.ts";
import { Sealed } from "../anticheat-real/seal.ts";
import { engines, judgeLine, type Planned } from "../anticheat-people/score.ts";

/** A plan's row: the side, whether the second engine reads it too, its moves and its clocks. */
export type EdgeRow = [side: Planned, alt: 0 | 1, san: string, clk: number[]];

const [name, dir] = process.argv.slice(2) as [string, string | undefined];
const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const pub = process.env.EDGE_PUB;
if (!pub) throw new Error("EDGE_PUB is not set");
const rows = JSON.parse(gunzipSync(readFileSync(ROOT + `packages/sim/data/anticheat-real-batch/edge-${name}.json.gz`)).toString("utf8")) as EdgeRow[];
const out = dir ?? ROOT + "reports/anticheat-edge/";
mkdirSync(out, { recursive: true });
const file = new Sealed(`${out}/edge-${name}-${k}.sealed`, pub);
// (The plan is in the order to judge: everybody's earliest games first, so a stop leaves all read about equally far.)
const mine = rows.filter((_, i) => i % n === k);
const e = await engines();
const t0 = Date.now();
const until = t0 + Number(process.env.EDGE_MINUTES ?? 75) * 60_000;
let done = 0;
for (const [s, alt, san, clk] of mine) {
  if (Date.now() > until) break;
  const rec = ["", 0, s.tc, "", "", 0, 0, "", "", 0, "", san, clk, null] as GameRec;
  const line = await judgeLine(s, rec, e, alt === 1);
  if (line) file.line(JSON.stringify({ p: line.p, n: line.n, plies: line.plies }));
  if (++done % 25 === 0) console.log(`shard ${k}/${n}: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / done).toFixed(1)} s a side`);
}
console.log(`shard ${k}/${n} done: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / Math.max(1, done)).toFixed(1)} s a side`);
process.exit(0);
