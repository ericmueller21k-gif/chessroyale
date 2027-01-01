/**
 * The human-move check's pricing of one side (human.ts runs it; docs/decisions/2026-12-01-duel-detection-v2.md): Maia's chances summed
 * over each ply's scored moves near the engine's best and good, and its chance of the move played. In a ply whose judge's top moves are
 * all sound (the server sends its best move's score, `best`), Maia's likely moves the judge didn't score are scored first with the judge's
 * own search, as it scores a pick outside its top moves, so her chance on a sound move never reads as a mistake's (Dec 1, simplified;
 * Fable's point 7). Its own module, so the tests prove it on the real model without the program's network side.
 */
import { FAIRPLAY } from "@chessroyale/core";
import type { HumanUciEngine, MoveScore } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";

/** One side the server asks to price. */
export interface HumanAsk {
  game: string;
  side: "w" | "b";
  moves: string[];
  level: number;
  /** (`quick`: the move was made fast, so Maia's chance of it is asked at the lower level `low` too. Logged only.) */
  plies: { ply: number; near: string[]; good: string[]; best?: number; quick?: 1 }[];
  low?: number;
}

/**
 * Logged only (no live check reads it; docs/decisions/2027-01-01-quick-move-prices.md): Maia's chance of each quick move at the ask's lower
 * level, by ply.
 */
export type QuickPrices = Record<string, number>;

/** The judge's engine (the build the devices run, at the game's budget): it scores the moves Maia would play that the judge didn't. */
export type JudgeScorer = { scoreMoves(fen: string, moves: readonly string[]): Promise<MoveScore[]> };

const r4 = (x: number) => Math.round(x * 10_000) / 10_000;

/**
 * Maia's chances for a side's plies: [near the engine's best, good, the move played], each summed over Maia's 20 likeliest moves. `quick`
 * is filled with the quick moves' chances at the lower level; a failure there leaves them out and never the prices.
 */
export async function priceSide(maia: Pick<HumanUciEngine, "candidates">, ask: HumanAsk, judge: JudgeScorer | null = null, quick: QuickPrices | null = null): Promise<Record<string, [number, number, number]>> {
  const fens = duelPositions(ask.moves);
  const out: Record<string, [number, number, number]> = {};
  const h = FAIRPLAY.duel.human;
  for (const p of ask.plies) {
    if (p.ply < 0 || p.ply >= ask.moves.length) continue;
    const played = ask.moves[p.ply]!;
    const a = await maia.candidates(fens[p.ply]!, ask.level, null, { temperature: 0, topP: 1, multipv: 20 });
    if (!a?.moves.length) throw new Error(`Maia didn't answer at ply ${p.ply}`);
    const near = new Set(p.near);
    const good = new Set(p.good);
    // (The judge's top moves all sound: Maia's likely others scored by the judge's search, against its best.)
    if (judge && typeof p.best === "number") {
      const extra = a.moves.filter((c) => c.p >= h.scoreChance && c.move !== played && !near.has(c.move) && !good.has(c.move)).map((c) => c.move);
      if (extra.length)
        for (const s of await judge.scoreMoves(fens[p.ply]!, extra)) {
          const loss = Math.max(0, (p.best - s.expected) * 100);
          if (loss <= FAIRPLAY.deep.nearBestLoss) near.add(s.move);
          else if (loss <= FAIRPLAY.duel.goodLoss) good.add(s.move);
        }
    }
    let n = 0;
    let g = 0;
    let pl = 0;
    for (const c of a.moves) {
      if (near.has(c.move)) n += c.p;
      else if (good.has(c.move)) g += c.p;
      if (c.move === played) pl = c.p;
    }
    out[String(p.ply)] = [r4(Math.min(1, n)), r4(Math.min(1 - Math.min(1, n), g)), r4(pl)];
  }
  // (The quick moves at the lower level, once every price is in.)
  if (quick && ask.low !== undefined)
    try {
      for (const p of ask.plies) {
        if (!p.quick || !out[String(p.ply)]) continue;
        const a = await maia.candidates(fens[p.ply]!, ask.low, null, { temperature: 0, topP: 1, multipv: 20 });
        if (a?.moves.length) quick[String(p.ply)] = r4(a.moves.find((c) => c.move === ask.moves[p.ply])?.p ?? 0);
      }
    } catch {
      // (Logged only: the side is priced without them.)
    }
  return out;
}
