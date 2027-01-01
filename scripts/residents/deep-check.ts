/**
 * Fair play's 1 v 1 deep check of one side (Dec 1, simplified; server fairplay-duel.ts `residentsDeepList` / `residentDeep`,
 * docs/areas/fairplay.md "1 v 1"): for each ply the server lists, one search with the full network at FAIRPLAY.deep.nodes over a group of
 * `duel.deep.group` moves (the move played, the judge's best, the moves Maia gives a person at the side's level `duel.deep.realChance` or
 * more, then Maia's next likeliest), and Maia's chances summed over the group's own classes (near the best, good), as the devices' moves
 * are priced; for an anchored side, at its review level too (`top`, posted as `topPrices`: Fable's point 5, Dec 2). Its own module, so the
 * tests prove it with stand-ins for the engines.
 */
import { duelDeepGroup, duelScoredClasses } from "@chessroyale/anticheat";
import type { HumanUciEngine, MoveScore } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";

/** One side the server asks the deep check to read. */
export interface DeepAsk {
  game: string;
  side: "w" | "b";
  moves: string[];
  level: number;
  /** An anchored side's review level (the top of their rating): its group is priced there too. */
  top?: number;
  plies: { ply: number; best: string | null }[];
}

const r4 = (x: number) => Math.round(x * 10_000) / 10_000;

/** Maia's chances [near the best, good, the move played] over a group's classes. */
function priceOver(moves: readonly { move: string; p: number }[], near: ReadonlySet<string>, good: ReadonlySet<string>, played: string): [number, number, number] {
  let n = 0;
  let g = 0;
  let pl = 0;
  for (const m of moves) {
    if (near.has(m.move)) n += m.p;
    else if (good.has(m.move)) g += m.p;
    if (m.move === played) pl = m.p;
  }
  return [r4(Math.min(1, n)), r4(Math.min(1 - Math.min(1, n), g)), r4(pl)];
}

/**
 * The deep check of a side: each ply's scores ([move, expected]) and Maia's chances [near the best, good, the move played] over them; for
 * an anchored side (`ask.top`) Maia's chances at its review level too (`topPrices`), over the same group. `between`: other work the caller
 * does between two plies, when no search is running (human.ts prices the sides waiting); it never throws.
 */
export async function deepSide(
  maia: Pick<HumanUciEngine, "candidates">,
  engine: { scoreMoves(fen: string, moves: readonly string[]): Promise<MoveScore[]> },
  ask: DeepAsk,
  between?: () => Promise<void>,
): Promise<{ scores: Record<string, [string, number][]>; prices: Record<string, [number, number, number]>; topPrices?: Record<string, [number, number, number]> }> {
  const fens = duelPositions(ask.moves);
  const scores: Record<string, [string, number][]> = {};
  const prices: Record<string, [number, number, number]> = {};
  const topPrices: Record<string, [number, number, number]> = {};
  for (const p of ask.plies) {
    if (p.ply < 0 || p.ply >= ask.moves.length) continue;
    if (Object.keys(scores).length) await between?.();
    const played = ask.moves[p.ply]!;
    const a = await maia.candidates(fens[p.ply]!, ask.level, null, { temperature: 0, topP: 1, multipv: 20 });
    if (!a?.moves.length) throw new Error(`Maia didn't answer at ply ${p.ply}`);
    const got = await engine.scoreMoves(fens[p.ply]!, duelDeepGroup(played, p.best, a.moves));
    if (!got.some((s) => s.move === played)) throw new Error(`no score for the move played at ply ${p.ply}`);
    scores[String(p.ply)] = got.map((s) => [s.move, r4(s.expected)]);
    const c = duelScoredClasses(got);
    const near = new Set(c.near);
    const good = new Set(c.good);
    prices[String(p.ply)] = priceOver(a.moves, near, good, played);
    if (typeof ask.top === "number") {
      const t = await maia.candidates(fens[p.ply]!, ask.top, null, { temperature: 0, topP: 1, multipv: 20 });
      if (!t?.moves.length) throw new Error(`Maia didn't answer at ply ${p.ply} (level ${ask.top})`);
      topPrices[String(p.ply)] = priceOver(t.moves, near, good, played);
    }
  }
  return { scores, prices, ...(typeof ask.top === "number" ? { topPrices } : {}) };
}
