/**
 * first-deep.ts's games once more, with a cheater whose engine is another network than the deep check's (the small one, a million moves
 * looked at): its first choice at every ply, the deep check's score of it, and what a player's device would say of a won position (the
 * judge's top moves there, beside the moves played). `first-other-<slot>.jsonl`.
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/first-other.ts <slot> <slots>
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { createNodeEngine, STOCKFISH_FULL_BUILD } from "@chessroyale/chess/node";
import { duelPositions } from "@chessroyale/chess/duel";
import { CACHE } from "./common.ts";
import type { DeepPly } from "./first-deep.ts";

export interface OtherPly {
  ply: number;
  /** The small network's first choice, and its score beside the deep check's best (null: the deep check scored it already). */
  lite: string;
  s: [string, number, number?][] | null;
  /** A won position on a device's numbers: its top moves, and the moves played. */
  j?: [string, number, number?][];
}
const row = (x: { move: string; expected: number; mate?: number }): [string, number, number?] => (x.mate === undefined ? [x.move, x.expected] : [x.move, x.expected, x.mate]);
if (process.argv[1]?.endsWith("first-other.ts")) {
  const [slot, slots] = process.argv.slice(2).map(Number) as [number, number];
  const lines = (re: RegExp) => readdirSync(CACHE).filter((f) => re.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean));
  const file = CACHE + `first-other-${slot}.jsonl`;
  const done = new Set(existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as { id: string }).id) : []);
  const moves = new Map(readdirSync(CACHE).filter((f) => /^sides.*\.jsonl$/.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean)).map((l) => JSON.parse(l) as { key: string; g: string; moves: string[] }).map((s) => [`${s.key}:${s.g}`, s.moves]));
  const D = DEFAULT_SETTINGS;
  const judge = await createNodeEngine({ nodes: D.engineNodes, hashMb: D.engineHashMb });
  const lite = await createNodeEngine({ nodes: 1_000_000, hashMb: 64 });
  const deep = await createNodeEngine({ nodes: FAIRPLAY.deep.nodes, hashMb: 128 }, STOCKFISH_FULL_BUILD);
  const games = lines(/^first-deep-\d+\.jsonl$/).map((l) => JSON.parse(l) as { id: string; plies: DeepPly[] }).sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const [i, g] of games.entries()) {
    if (i % slots !== slot || done.has(g.id)) continue;
    const fens = duelPositions(moves.get(g.id)!);
    const plies: OtherPly[] = [];
    for (const p of g.plies) {
      const fen = fens[p.ply]!;
      const mv = (await lite.topMovesAt(fen, 1, 1_000_000))[0]?.move;
      if (!mv) continue;
      const have = p.s.some((x) => x[0] === mv);
      const best = [...p.s].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
      const s = have ? null : (await deep.scoreMovesAt(fen, [...best, mv], p.skip === "decided" ? FAIRPLAY.deep.nodes / 5 : FAIRPLAY.deep.nodes / 2)).map(row);
      let j: OtherPly["j"];
      if (p.skip === "decided") {
        const top = await judge.topMoves(fen, D.botCandidateMoves);
        const more = [...new Set([p.own, p.alt, mv])].filter((x) => !top.some((y) => y.move === x));
        j = [...top, ...(more.length ? await judge.scoreMoves(fen, more) : [])].map(row);
      }
      plies.push({ ply: p.ply, lite: mv, s, ...(j ? { j } : {}) });
    }
    appendFileSync(file, JSON.stringify({ id: g.id, plies }) + "\n");
  }
  process.exit(0);
}
