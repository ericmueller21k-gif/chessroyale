/**
 * The positions today's reading drops as already won or lost (engines.ts asks only about counted ones), for a reading that counts them
 * too: each player's first GAMES games, every such move past the book. Our judge's top 8 there and every move below it, with the centipawns
 * or the mate (its expected score is flat out there), Maia's 20 likeliest at the side's level, and each engine's own move.
 *
 *   ANTICHEAT_MONTH=2026-09 IDEAS_SET=run npx tsx packages/sim/scripts/anticheat-engines/won.ts <slot> <slots>   # won-<slot>.jsonl in the cache
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import { HumanUciEngine, parseInfo } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_BUILD } from "@chessroyale/chess/node";
import { DIR } from "../anticheat-ideas/data.ts";
import { duelMove } from "../anticheat-real/analyze.ts";
import { fnv1a } from "../anticheat-real/common.ts";
import type { Judged, Side } from "../anticheat-real/judge.ts";
import { maiaProcess } from "../../src/maia-process.ts";
import { Plain, engines } from "./engines.ts";

/** A move as our judge scores it: the mover's expected score, centipawns, and the mate in moves where there is one. */
export type Scored = [move: string, expected: number, cp: number | null, mate: number | null];
export interface WonPly {
  ply: number;
  played: string;
  legal: number;
  scores: Scored[];
  maia: [string, number][];
  at: Record<string, string>;
}
const GAMES = Number(process.env.GAMES ?? 2);

const rows = <T>(re: RegExp): T[] => readdirSync(DIR).filter((f) => re.test(f)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter(Boolean).flatMap((l) => {
  try {
    return [JSON.parse(l) as T];
  } catch {
    return []; // (A line cut off by a stop.)
  }
}));

async function main(slot: number, slots: number): Promise<void> {
  const s = DEFAULT_SETTINGS;
  // (Our judge, asked plainly: UciEngine keeps the expected score only.)
  const judge = new Plain({ name: "judge", cmd: [process.execPath, STOCKFISH_BUILD], go: "" });
  await judge.start();
  await judge.ask(`setoption name UCI_ShowWDL value true\nsetoption name Hash value ${s.engineHashMb}\nisready\n`, /^readyok/, 30_000);
  const score = async (fen: string, n: number, only: string[] = []): Promise<Scored[]> => {
    const out = await judge.ask(`setoption name MultiPV value ${n}\nucinewgame\nposition fen ${fen}\ngo nodes ${s.engineNodes}${only.length ? ` searchmoves ${only.join(" ")}` : ""}\n`, /^bestmove/, 60_000);
    const by = new Map<number, Scored>();
    for (const l of out) {
      const i = parseInfo(l);
      if (i) by.set(i.multipv, [i.move, Math.round(i.expected * 1e4) / 1e4, Number(/ score cp (-?\d+)/.exec(l)?.[1] ?? NaN), i.mate ?? null]);
    }
    return [...by].sort((a, b) => a[0] - b[0]).map(([, x]) => [x[0], x[1], Number.isNaN(x[2]) ? null : x[2], x[3]]);
  };
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const all = (await engines()).filter((e) => !e.kind.every || (e.close(), false));
  const judged = new Map(rows<{ key: string; g: string; plies: Judged[] }>(/^judged-\d+\.jsonl$/).map((x) => [x.key + ":" + x.g, x.plies]));
  const done = new Set(rows<{ key: string; g: string }>(/^won-\d+\.jsonl$/).map((x) => x.key + ":" + x.g));
  const mine = rows<Side>(/^sides\.jsonl$/).filter((x) => x.n < GAMES && !x.above && judged.has(x.key + ":" + x.g) && !done.has(x.key + ":" + x.g) && (fnv1a(x.key) >>> 8) % slots === slot);
  const t0 = Date.now();
  let n = 0;
  for (const [i, side] of mine.entries()) {
    if (existsSync(DIR + "STOP")) break;
    const fens = duelPositions(side.moves);
    const plies: WonPly[] = [];
    for (const j of judged.get(side.key + ":" + side.g)!) {
      const real = duelMove(side, j);
      if (!j.decided && !(real && duelSkip(real) === "decided")) continue;
      const fen = fens[j.ply]!;
      const played = side.moves[j.ply]!;
      const top = await score(fen, 8);
      const likely = (await maia.candidates(fen, side.level, null, { temperature: 0, topP: 1, multipv: 20 }))?.moves ?? [];
      const at: Record<string, string> = {};
      for (const e of all) if (!e.dead) at[e.kind.name] = (await e.best(fen))[0]!;
      const have = new Set(top.map((x) => x[0]));
      const missing = [...new Set([played, ...Object.values(at)])].filter((m) => !have.has(m)).sort();
      plies.push({ ply: j.ply, played, legal: top.length < 8 ? top.length : (real?.legal ?? 8), scores: [...top, ...(missing.length ? await score(fen, missing.length, missing) : [])], maia: likely.map((c: { move: string; p: number }) => [c.move, Math.round(c.p * 1e4) / 1e4]), at });
      n++;
    }
    appendFileSync(DIR + `won-${slot}.jsonl`, JSON.stringify({ key: side.key, g: side.g, plies }) + "\n");
    if (i % 3 === 0) console.log(`slot ${slot}: ${i + 1} of ${mine.length} sides, ${n} moves, ${((Date.now() - t0) / 1000 / Math.max(1, n)).toFixed(2)} s a move`);
  }
  console.log(`slot ${slot} done`);
  process.exit(0);
}
if (process.argv[1]?.endsWith("anticheat-engines/won.ts")) await main(Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1));
