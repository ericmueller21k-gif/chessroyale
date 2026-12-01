/**
 * The human-move check's pricing of one side (human.ts runs it; docs/decisions/2026-12-01-duel-detection-v2.md): Maia's chances summed
 * over each ply's scored moves near the engine's best and good, and its chance of the move played. Its own module, so the tests prove it
 * on the real model without the program's network side.
 */
import type { HumanUciEngine } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";

/** One side the server asks to price. */
export interface HumanAsk {
  game: string;
  side: "w" | "b";
  moves: string[];
  level: number;
  back: boolean;
  plies: { ply: number; near: string[]; good: string[] }[];
}

const r4 = (x: number) => Math.round(x * 10_000) / 10_000;

/** Maia's chances for a side's plies: [near the engine's best, good, the move played], each summed over Maia's 20 likeliest moves. */
export async function priceSide(maia: Pick<HumanUciEngine, "candidates">, ask: HumanAsk): Promise<Record<string, [number, number, number]>> {
  const fens = duelPositions(ask.moves);
  const out: Record<string, [number, number, number]> = {};
  for (const p of ask.plies) {
    if (p.ply < 0 || p.ply >= ask.moves.length) continue;
    const a = await maia.candidates(fens[p.ply]!, ask.level, null, { temperature: 0, topP: 1, multipv: 20 });
    if (!a?.moves.length) throw new Error(`Maia didn't answer at ply ${p.ply}`);
    const near = new Set(p.near);
    const good = new Set(p.good);
    let n = 0;
    let g = 0;
    let played = 0;
    for (const c of a.moves) {
      if (near.has(c.move)) n += c.p;
      else if (good.has(c.move)) g += c.p;
      if (c.move === ask.moves[p.ply]) played = c.p;
    }
    out[String(p.ply)] = [r4(Math.min(1, n)), r4(Math.min(1 - Math.min(1, n), g)), r4(played)];
  }
  return out;
}

