/**
 * The positions today's reading drops (engines.ts asks only about counted ones), for a reading that counts them too: each player's first
 * GAMES games, every move past the book in a won position, and every only move and recapture (`why`). Lost positions aren't asked about. Our judge's top 8 there and every move below it, with the centipawns
 * or the mate (its expected score is flat out there), Maia's 20 likeliest at the side's level, and each engine's own move.
 * FILE=<games.jsonl.gz>: the shared games instead of the cache (share.ts: a number for each player), written to PARTS beside it, for
 * GitHub's runners (batch.ts with WON=1); `take <dir>` brings their parts into the cache.
 *
 *   ANTICHEAT_MONTH=2026-09 IDEAS_SET=run npx tsx packages/sim/scripts/anticheat-engines/won.ts <slot> <slots>   # won-<slot>.jsonl in the cache
 *   FROM=2 GAMES=6 …                                                                                            # games 3 to 6
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { duelSkip } from "@chessroyale/anticheat";
import { HumanUciEngine, searchLines } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_BUILD, STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { DIR, OTHER_NODES } from "../anticheat-ideas/data.ts";
import { duelMove } from "../anticheat-real/analyze.ts";
import { ROOT, fnv1a } from "../anticheat-real/common.ts";
import type { Judged, Side } from "../anticheat-real/judge.ts";
import { maiaProcess } from "../../src/maia-process.ts";
import { Plain, engines } from "./engines.ts";

/** A move as our judge scores it: the mover's expected score, centipawns, and the mate in moves where there is one. */
export type Scored = [move: string, expected: number, cp: number | null, mate: number | null];
export interface WonPly {
  ply: number;
  /** `open`: the quick pre-search called it won, our judge's full search doesn't (the game would count it). */
  why: "won" | "open" | "only" | "recapture" | "lost";
  played: string;
  legal: number;
  scores: Scored[];
  maia: [string, number][];
  at: Record<string, string>;
}
const GAMES = Number(process.env.GAMES ?? 2);
const FROM = Number(process.env.FROM ?? 0);
const FILE = process.env.FILE ?? "";
export const PARTS = ROOT + "reports/anticheat-many-engines/parts/";
const TO = FILE ? PARTS : DIR;
/** JUDGE=1: every later game, with our judge alone and the move they played (own-<slot>.jsonl): what honest people do over many games. */
const ALONE = !!process.env.JUDGE;
/** LOST=1: the first games' lost positions with every engine (lost-<slot>.jsonl), no Maia. JUDGE=1 takes the lost ones with the won. */
const LOST = !!process.env.LOST;
const OUT = ALONE ? "own" : LOST ? "lost" : "won";

const rows = <T>(re: RegExp, dir = DIR): T[] => readdirSync(dir).filter((f) => re.test(f)).flatMap((f) => readFileSync(dir + f, "utf8").split("\n").filter(Boolean).flatMap((l) => {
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
    // (searchLines: the game's own list, each move once; the centipawns are that move's in the same line.)
    const cp = new Map<string, number>();
    for (const l of [...out.filter((x) => / (?:lower|upper)bound/.test(x)), ...out.filter((x) => !/ (?:lower|upper)bound/.test(x))]) {
      const m = / score cp (-?\d+) .* pv (\S+)/.exec(l);
      if (m) cp.set(m[2]!, Number(m[1]));
    }
    return searchLines(out).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4, x.mate === undefined ? (cp.get(x.move) ?? null) : null, x.mate ?? null]);
  };
  const maia = new HumanUciEngine(maiaProcess());
  if (!ALONE && !LOST && !(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const full = await createNodeEngine({ nodes: OTHER_NODES, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const all = ALONE ? [] : (await engines()).filter((e) => !e.kind.every || (e.close(), false));
  type Plies = (Judged & { other?: string[] })[];
  type Shared = Omit<Side, "key" | "g"> & { p: number; plies: Plies };
  mkdirSync(TO, { recursive: true });
  const shared = FILE ? gunzipSync(readFileSync(FILE)).toString("utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Shared) : null;
  const sides = shared?.map((x) => ({ ...x, key: String(x.p), g: String(x.n), split: 1, above: false }) as unknown as Side) ?? rows<Side>(/^sides\.jsonl$/);
  const judged = new Map(shared?.map((x): [string, Plies] => [x.p + ":" + x.n, x.plies]) ?? rows<{ key: string; g: string; plies: Plies }>(/^judged-\d+\.jsonl$/).map((x): [string, Plies] => [x.key + ":" + x.g, x.plies]));
  const done = new Set(rows<{ key: string; g: string }>(new RegExp(`^${OUT}-\\d+\\.jsonl$`), TO).map((x) => x.key + ":" + x.g));
  // (From the shared file, a side at a time: the runners start together and nobody waits for a long player.)
  const share = (x: Side) => (fnv1a(FILE ? x.key + ":" + x.g : x.key) >>> 8) % slots === slot;
  const mine = sides.filter((x) => (ALONE ? x.n >= GAMES && x.split === 1 : x.n >= FROM && x.n < GAMES) && !x.above && judged.has(x.key + ":" + x.g) && !done.has(x.key + ":" + x.g) && share(x));
  // (Everybody's earlier games first, so a stop leaves every player read equally far.)
  if (ALONE) mine.sort((a, b) => a.n - b.n);
  const t0 = Date.now();
  let n = 0;
  for (const [i, side] of mine.entries()) {
    if (existsSync(DIR + "STOP")) break;
    const fens = duelPositions(side.moves);
    const plies: WonPly[] = [];
    for (const j of judged.get(side.key + ":" + side.g)!) {
      const real = duelMove(side, j);
      const skip = real ? duelSkip(real) : null;
      if (!j.decided && skip !== "decided" && skip !== "only" && skip !== "recapture") continue;
      if (skip === "decided" && real!.bestExp < 0.5 && !ALONE && !LOST) continue;
      if (LOST && (skip === "only" || skip === "recapture" || (real && real.bestExp >= 0.5))) continue;
      const fen = fens[j.ply]!;
      const played = side.moves[j.ply]!;
      const top = await score(fen, 8);
      if (!top.length) continue;
      const lost = skip !== "only" && skip !== "recapture" && top[0]![1] < 0.5;
      if ((lost && !ALONE && !LOST) || (LOST && !lost)) continue;
      const likely: { move: string; p: number }[] = ALONE || LOST ? [] : j.maia?.map(([move, p]) => ({ move, p })) ?? (await maia.candidates(fen, side.level, null, { temperature: 0, topP: 1, multipv: 20 }))?.moves ?? [];
      const at: Record<string, string> = ALONE ? {} : { "Stockfish 19, full network": j.other?.[0] ?? (await full.topMovesAt(fen, 3, OTHER_NODES))[0]!.move };
      for (const e of all) if (!e.dead) at[e.kind.name] = (await e.best(fen))[0]!;
      const have = new Set(top.map((x) => x[0]));
      const missing = [...new Set([played, ...Object.values(at)])].filter((m) => !have.has(m)).sort();
      const rest = missing.length ? await score(fen, missing.length, missing) : [];
      // (Stockfish now and then leaves an asked move out: asked about alone.)
      for (const m of missing) if (!rest.some((x) => x[0] === m)) rest.push(...(await score(fen, 1, [m])));
      plies.push({ ply: j.ply, why: skip === "only" || skip === "recapture" ? skip : top[0]![1] <= FAIRPLAY.signals.decided ? "lost" : top[0]![1] >= 1 - FAIRPLAY.signals.decided ? "won" : "open", played, legal: new Chess(fen).moves().length, scores: [...top, ...rest], maia: likely.map((c: { move: string; p: number }) => [c.move, Math.round(c.p * 1e4) / 1e4]), at });
      n++;
    }
    appendFileSync(TO + `${OUT}-${slot}.jsonl`, JSON.stringify({ key: side.key, g: side.g, plies }) + "\n");
    if (i % 3 === 0) console.log(`slot ${slot}: ${i + 1} of ${mine.length} sides, ${n} moves, ${((Date.now() - t0) / 1000 / Math.max(1, n)).toFixed(2)} s a move`);
  }
  console.log(`slot ${slot} done`);
  process.exit(0);
}
/** The runners' parts, into the cache under each player's own key. */
function take(dir: string): void {
  const keys = JSON.parse(readFileSync(DIR + "numbers.json", "utf8")) as string[];
  const sides = new Map(rows<Side>(/^sides\.jsonl$/).map((s) => [s.key + ":" + s.n, s.g]));
  const have = new Map(["won", "own"].map((k) => [k, new Set(rows<{ key: string; g: string }>(new RegExp(`^${k}-\\d+\\.jsonl$`)).map((x) => x.key + ":" + x.g))]));
  for (const f of readdirSync(dir, { recursive: true }) as string[]) {
    const k = /(?:^|\/)(won|own)-\d+\.jsonl$/.exec(f)?.[1];
    if (!k) continue;
    for (const l of readFileSync(`${dir}/${f}`, "utf8").split("\n").filter(Boolean)) {
      const x = JSON.parse(l) as { key: string; g: string; plies: WonPly[] };
      const key = keys[Number(x.key)]!;
      const g = sides.get(key + ":" + x.g)!;
      if (have.get(k)!.has(key + ":" + g)) continue;
      have.get(k)!.add(key + ":" + g);
      appendFileSync(DIR + `${k}-90.jsonl`, JSON.stringify({ key, g, plies: x.plies }) + "\n");
    }
  }
  for (const [k, v] of have) console.log(`${k}: ${v.size} sides`);
}
if (process.argv[1]?.endsWith("anticheat-engines/won.ts") && process.argv[2] === "take") take(process.argv[3]!);
else if (process.argv[1]?.endsWith("anticheat-engines/won.ts")) await main(Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1));
