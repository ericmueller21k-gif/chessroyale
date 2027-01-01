/**
 * The deep check over a whole game: every ply of theirs past the book and theory, the won ones too, which the check passes over today.
 * Each: the full network over a group of moves (theirs, another engine's first choice, the judge's best, a person's likeliest), and a person's
 * chances there (Maia at the game's level). To the cache (`first-deep-<slot>.jsonl`), a game a line, two games a player.
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/first-deep.ts <slot> <slots> <players>
 *   … first-deep.ts <slot> <slots> near <games>     (honest people's own games that look most like an engine's on the devices' numbers, and the
 *                                                     games beside them: `first-near-<slot>.jsonl`, no engine's move)
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { createNodeEngine, STOCKFISH_FULL_BUILD } from "@chessroyale/chess/node";
import { duelPositions } from "@chessroyale/chess/duel";
import { duelMoveRatio, duelSkip } from "@chessroyale/anticheat";
import { maiaProcess } from "../../src/maia-process.ts";
import { CACHE, fnv1a } from "./common.ts";
import { allMoves } from "./analyze.ts";
import { load } from "./choice-read.ts";

/** A ply as read: why the check passes over it today (null: it counts), the moves' scores, a person's likeliest moves. */
export interface DeepPly {
  ply: number;
  skip: string | null;
  own: string;
  alt: string;
  /** [move, expected score, a forced mate in so many]. */
  s: [string, number, number?][];
  maia: [string, number][];
}
/** Honest people's games with the most evidence on the devices' numbers, alone or with the game before, a player's games together. */
function nearest(n: number): Map<string, Set<number>> {
  const all: { key: string; at: number; v: number }[] = [];
  for (const p of load().filter((x) => x.group === "clean" && x.rating < 2380)) {
    const vs = p.games.map((g) => allMoves(g.side, g.judged).filter((m) => m.human && [null, "only", "recapture"].includes(duelSkip(m))).reduce((t, m) => t + Math.log(duelMoveRatio(m, g.side.level).ratio), 0));
    vs.forEach((v, i) => all.push({ key: p.key, at: i, v: Math.max(v, i ? v + vs[i - 1]! : v) }));
  }
  const out = new Map<string, Set<number>>();
  for (const x of all.sort((a, b) => b.v - a.v)) {
    if ([...out.values()].reduce((t, s) => t + s.size, 0) >= n) break;
    const s = out.get(x.key) ?? out.set(x.key, new Set()).get(x.key)!;
    s.add(x.at);
    if (x.at) s.add(x.at - 1);
  }
  return out;
}
const ALT = 300_000;
const DEEP = FAIRPLAY.deep.nodes;
/** (A won position says little a move, and there are as many of them: a fifth of the search.) */
const WON = DEEP / 5;
if (process.argv[1]?.endsWith("first-deep.ts")) {
  const near = process.argv[4] === "near";
  const [slot, slots, players] = [...process.argv.slice(2, 4), process.argv[near ? 5 : 4]].map(Number) as [number, number, number];
  const file = CACHE + `first-${near ? "near" : "deep"}-${slot}.jsonl`;
  const done = new Set(existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as { id: string }).id) : []);
  const wanted = near ? nearest(players) : null;
  const people = wanted ? load().filter((p) => wanted.has(p.key)).filter((_, i) => i % slots === slot) : load()
    .filter((p) => p.group === "clean" && p.set === "R" && p.split === 1 && p.rating < 2380 && p.games.length >= 2 && p.games.every((g) => g.plies.every((x) => x.alt)))
    .sort((a, b) => fnv1a(a.key + "#deep") - fnv1a(b.key + "#deep"))
    .slice(0, players)
    .filter((_, i) => i % slots === slot);
  const engine = await createNodeEngine({ nodes: DEEP, hashMb: 128 }, STOCKFISH_FULL_BUILD);
  const other = await createNodeEngine({ nodes: ALT, hashMb: 64 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
  const t0 = Date.now();
  let n = 0;
  for (const p of people)
    for (const g of wanted ? p.games.filter((x) => wanted.get(p.key)!.has(x.side.n)) : p.games.slice(0, 2)) {
      const id = `${p.key}:${g.side.g}`;
      if (done.has(id)) continue;
      const fens = duelPositions(g.side.moves);
      const plies: DeepPly[] = [];
      for (const m of allMoves(g.side, g.judged)) {
        const skip = duelSkip(m);
        const fen = fens[m.ply]!;
        const x = g.plies.find((y) => y.m.ply === m.ply);
        let alt = near ? g.side.moves[m.ply]! : x?.alt?.[0];
        if (!alt || (near && skip === "decided")) {
          const top = (await other.topMovesAt(fen, 1, ALT))[0];
          // (Lost: an engine on every move isn't there.)
          if (!top || (skip === "decided" && top.expected < 0.5)) continue;
          alt ??= top.move;
        }
        const a = await maia.candidates(fen, g.side.level, null, { temperature: 0, topP: 1, multipv: 20 });
        if (!a?.moves.length) continue;
        const own = g.side.moves[m.ply]!;
        const best = skip === "decided" ? [] : [m.best];
        const group = [...new Set([own, alt, ...best, ...a.moves.map((y) => y.move)])].slice(0, 9);
        const s = skip === "decided" ? await engine.scoreMovesAt(fen, group, WON) : await engine.scoreMoves(fen, group);
        plies.push({ ply: m.ply, skip, own, alt, s: s.map((y) => (y.mate === undefined ? [y.move, y.expected] : [y.move, y.expected, y.mate])), maia: a.moves.map((y) => [y.move, Math.round(y.p * 1e4) / 1e4]) });
        n++;
      }
      appendFileSync(file, JSON.stringify({ id, n: g.side.n, rating: p.rating, level: g.side.level, plies }) + "\n");
      if (n % 50 < plies.length) console.log(`${n} plies, ${((Date.now() - t0) / 1000 / n).toFixed(2)} s each`);
    }
  process.exit(0);
}
