/**
 * The plies score.ts passes over, filled in for a reader that needs every move (the 1 v 1 helper's second reading, Jan 1): a side's decided
 * plies get the judge's numbers and Maia's 20 likeliest at the side's own level (a lost position only says so), and its only-move and
 * recapture plies, whose numbers the reader has, get Maia's. One line a side, `{p, n, plies}`, sealed (seal.ts) under PEOPLE_PUB.
 *
 *   npx tsx packages/sim/scripts/anticheat-people/fill.ts <plan>      # SHARD=i/N PEOPLE_PUB=…
 */
import { mkdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { HumanUciEngine, type UciEngine } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOT } from "../anticheat-real/common.ts";
import { PRE_DECIDED, PRE_NODES, judgePly, likeliest, toUci, type Judged } from "../anticheat-real/judge.ts";
import { Sealed } from "../anticheat-real/seal.ts";
import { gamesOf } from "./score.ts";

/** A plan's row: shard, range, place, check of the moves, the side, its decided plies, and its only-move and recapture plies. */
export type FillRow = [shard: number, c: number, o: number, x: number, side: { p: number; n: number; level: number }, decided: number[], maiaOnly: number[]];
export type Filled = Pick<Judged, "ply" | "m" | "scores" | "maia"> & { lost?: true };

export async function fillSide(moves: string[], level: number, decided: readonly number[], maiaOnly: readonly number[], engine: UciEngine, maia: Pick<HumanUciEngine, "candidates">): Promise<Filled[]> {
  const fens = duelPositions(moves);
  const out: Filled[] = [];
  for (const ply of [...decided, ...maiaOnly].sort((a, b) => a - b)) {
    const fen = fens[ply]!;
    if (!decided.includes(ply)) {
      out.push({ ply, maia: await likeliest(maia, fen, level) });
      continue;
    }
    const e = (await engine.topMovesAt(fen, 1, PRE_NODES))[0]?.expected;
    if (e !== undefined && e <= 1 - PRE_DECIDED) {
      out.push({ ply, lost: true });
      continue;
    }
    const j = await judgePly(moves, fen, ply, engine);
    if (j) out.push({ ...j, maia: await likeliest(maia, fen, level) });
  }
  return out;
}

async function main(name: string): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const pub = process.env.PEOPLE_PUB;
  if (!pub || pub.includes(",")) throw new Error("PEOPLE_PUB must be one public key");
  const plan = JSON.parse(gunzipSync(readFileSync(ROOT + `packages/sim/data/anticheat-real-batch/people-${name}.json.gz`)).toString("utf8")) as { shards: number; rows: FillRow[] };
  if (plan.shards !== n) throw new Error(`the plan is for ${plan.shards} shards, this run has ${n}`);
  const out = ROOT + "reports/anticheat-people/";
  mkdirSync(out, { recursive: true });
  const file = new Sealed(out + `people-${name}-${k}.sealed`, pub);
  const mine = plan.rows.filter((r) => r[0] === k);
  const recs = await gamesOf(mine, k);
  console.log(`shard ${k}/${n}: ${recs.size} of ${mine.length} sides found`);
  const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const t0 = Date.now();
  let done = 0;
  for (const r of mine) {
    const moves = recs.has(r) ? toUci(recs.get(r)![11].split(" ")) : null;
    file.line(JSON.stringify({ p: r[4].p, n: r[4].n, ...(moves ? { plies: await fillSide(moves, r[4].level, r[5], r[6], engine, maia) } : { error: "missing" }) }));
    if (++done % 25 === 0) console.log(`shard ${k}/${n}: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / done).toFixed(1)} s a side`);
  }
  console.log(`shard ${k}/${n} done: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / Math.max(1, done)).toFixed(1)} s a side`);
  process.exit(0);
}
if (process.argv[1]?.endsWith("anticheat-people/fill.ts")) await main(process.argv[2]!);
