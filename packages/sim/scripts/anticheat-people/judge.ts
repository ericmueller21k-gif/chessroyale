/**
 * The case reader's people, step 3: a plan's sides judged and priced as the game does (anticheat-real/judge.ts judgeSide), with Maia at three
 * levels and another engine's three best moves, on GitHub's runners (batch.yml) or on this box. A plan names a side by its place in the
 * month's public file, the player by a random number, and nothing else about them (plan.ts). What comes out is one line a side (Line),
 * sealed (seal.ts) under each public key in PEOPLE_PUB (comma-separated): only whoever holds a private half reads it.
 *
 *   npx tsx packages/sim/scripts/anticheat-people/judge.ts <plan>      # SHARD=i/N PEOPLE_PUB=…
 */
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOT, type GameRec } from "../anticheat-real/common.ts";
import { judgeSide, toUci, type Judged } from "../anticheat-real/judge.ts";
import { CHUNK, chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { Sealed } from "../anticheat-real/seal.ts";
import { checkOf } from "./find.ts";

/** What a plan keeps of a side: what the game's row doesn't say about it (its place is `c`, `o`, `x`). */
export interface Planned {
  p: number;
  n: number;
  day: number;
  tc: string;
  speed: "bullet" | "blitz" | "rapid";
  side: "w" | "b";
  rating: number;
  opp: number;
  score: number;
  rd: number;
  /** Their rating in this speed 50 of their games in it before (null: fewer in the month). */
  then: number | null;
  level: number;
  above: boolean;
  top?: number;
  topAbove?: boolean;
  /** The levels Maia is asked at, ascending: `level`, about 400 below and above, within 1000 to 2600. */
  lv: number[];
}
export type Ply = Omit<Judged, "maia" | "maiaLv"> & { maia?: [string, number][][] };
/** One side of one game, as everybody reads it. */
export interface Line extends Planned {
  term: string;
  moves: string[];
  /** Each ply's time taken (ms) and the clock left before it (s). */
  think: number[];
  clock: number[];
  plies: Ply[];
}
/** A plan's row: shard, range, place, check of the moves, the side, and whether the second engine reads it. */
export type PlanRow = [shard: number, c: number, o: number, x: number, side: Planned, alt: 0 | 1];

export const OTHER_NODES = 60_000;

/** The think times and clocks of a game's plies from its clock record. */
function times(rec: GameRec): { think: number[]; clock: number[] } {
  const [base, inc] = rec[2].split("+").map(Number) as [number, number];
  const clk = rec[12];
  const clock = clk.map((_, i) => (i >= 2 ? clk[i - 2]! : base));
  return { clock, think: clk.map((c, i) => Math.max(0, Math.round((clock[i]! - c + (i >= 2 ? inc : 0)) * 1000))) };
}

export async function engines() {
  const s = DEFAULT_SETTINGS;
  const engine = await createNodeEngine({ nodes: s.engineNodes, hashMb: s.engineHashMb });
  const other = await createNodeEngine({ nodes: OTHER_NODES, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  return { engine, other, maia };
}

export async function judgeLine(s: Planned, rec: GameRec, e: Awaited<ReturnType<typeof engines>>, alt = true): Promise<Line | null> {
  const moves = toUci(rec[11].split(" "));
  if (!moves) return null;
  const plies = await judgeSide({ side: s.side, level: s.level, moves }, e.engine, async () => e.maia, {
    ...(s.top !== undefined ? { top: s.top } : {}),
    keepMaia: false,
    levels: s.lv,
    ...(alt ? { other: async (fen: string) => (await e.other.topMovesAt(fen, 3, OTHER_NODES)).map((x) => x.move) } : {}),
  });
  return { ...s, term: rec[10], moves, ...times(rec), plies: plies.map(({ maiaLv, maia: _, ...j }) => ({ ...j, ...(maiaLv ? { maia: maiaLv } : {}) })) };
}

async function main(name: string): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const pubs = (process.env.PEOPLE_PUB ?? "").split(",").filter(Boolean);
  if (!pubs.length) throw new Error("PEOPLE_PUB is not set");
  const plan = JSON.parse(gunzipSync(readFileSync(ROOT + `packages/sim/data/anticheat-real-batch/people-${name}.json.gz`)).toString("utf8")) as { shards: number; rows: PlanRow[] };
  if (plan.shards !== n) throw new Error(`the plan is for ${plan.shards} shards, this run has ${n}`);
  const out = ROOT + "reports/anticheat-people/";
  mkdirSync(out, { recursive: true });
  const files = pubs.map((pub, i) => new Sealed(out + `people-${name}-${k}-to${i}.sealed`, pub));
  const put = (o: unknown) => files.forEach((f) => f.line(JSON.stringify(o)));
  const mine = plan.rows.filter((r) => r[0] === k);
  const size = fileSize();
  // The shard's games first (each range read once), then the judging, everybody's earliest games first: a stop leaves all read equally far.
  const recs = new Map<PlanRow, GameRec>();
  for (const c of [...new Set(mine.map((r) => r[1]))].sort((a, b) => a - b)) {
    const want = new Map<number, PlanRow[]>();
    for (const r of mine) if (r[1] === c) want.set(r[2], [...(want.get(r[2]) ?? []), r]);
    if (c * CHUNK >= size) throw new Error(`no range ${c}`);
    await chunkGames(c, size, tmpdir() + `/people-${k}.zst`, (rec, _at, seen) => {
      for (const r of want.get(seen) ?? []) if (checkOf(rec[11]) === r[3]) recs.set(r, rec);
    }, true, (_n, _t, seen) => want.has(seen));
  }
  console.log(`shard ${k}/${n}: ${recs.size} of ${mine.length} sides found`);
  const e = await engines();
  const t0 = Date.now();
  const until = t0 + Number(process.env.PEOPLE_MINUTES ?? 240) * 60_000;
  let done = 0;
  for (const r of mine.sort((a, b) => Math.floor(a[4].n / 10) - Math.floor(b[4].n / 10))) {
    const rec = recs.get(r);
    if (Date.now() > until) break;
    const line = rec ? await judgeLine(r[4], rec, e, r[5] === 1) : null;
    put(line ?? { p: r[4].p, n: r[4].n, error: rec ? "moves" : "missing" });
    if (++done % 25 === 0) console.log(`shard ${k}/${n}: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / done).toFixed(1)} s a side`);
  }
  console.log(`shard ${k}/${n} done: ${done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / Math.max(1, done)).toFixed(1)} s a side`);
  process.exit(0);
}
if (process.argv[1]?.endsWith("anticheat-people/judge.ts")) await main(process.argv[2]!);
