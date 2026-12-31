/**
 * Stand-in honest players for trying the pipeline before the real ones arrive (never used for a reported number): people who pick as
 * Maia-3 does at their own strength in the fair-play bank's positions, in the case reader's format.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { FAIRPLAY } from "@chessroyale/core";
import type { CaseGame, CasePlayer } from "../../../anticheat/src/case-reader/format.ts";
import type { CaseMove } from "../../../anticheat/src/case-reader-b/encode.ts";
import type { BankGame, BankPosition } from "../fairplay-bank.ts";
import { loadDuelMaia, type DuelMaiaEntry } from "../fairplay-duel-maia.ts";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
export type Rng = () => number;
export const gauss = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const clampLevel = (x: number) => Math.min(2600, Math.max(1000, Math.round(x / 100) * 100));

interface Spot {
  ply: number;
  legal: number;
  exp: number;
  recapture: boolean;
  loss: number[];
  rows: Record<number, number[]>;
}

function spotOf(p: BankPosition, e: DuelMaiaEntry): Spot | null {
  const top = p.top as unknown as [string, number][];
  if (p.legal < 2 || !top?.length) return null;
  const all = new Map<string, number>(top);
  for (const [m, x] of Object.entries(e.extra)) if (!all.has(m)) all.set(m, x);
  const best = Math.max(...all.values());
  const list = [...all].map(([m, x]) => ({ m, l: Math.round((best - x) * 10_000) / 100 })).sort((a, b) => a.l - b.l);
  const rows: Record<number, number[]> = {};
  for (const [r, ms] of Object.entries(e.r)) {
    const by = new Map(ms);
    rows[Number(r)] = list.map((x) => Math.round((by.get(x.m) ?? 0) * 10_000));
  }
  return { ply: p.ply, legal: p.legal, exp: best, recapture: false, loss: list.map((x) => x.l), rows };
}

export function bankSpots(): Spot[][] {
  const games = JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[];
  const maia = loadDuelMaia()!;
  return games.flatMap((g) =>
    [0, 1].map((side) => g.positions.filter((p) => p.ply % 2 === side && p.ply >= 12 && maia[p.fen]).map((p) => spotOf(p, maia[p.fen]!)).filter((x): x is Spot => !!x)),
  );
}

const pickFrom = (row: readonly number[], temp: number, r: Rng): number => {
  const w = row.map((p) => (p > 0 ? Math.pow(p / 10_000, 1 / temp) : 0));
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]!) < 0) return i;
  return row.indexOf(Math.max(...row));
};

export function bankPlayer(spots: Spot[][], id: string, games: number, r: Rng): CasePlayer {
  const strength = 1000 + 1600 * r();
  const rating = strength + 60 * gauss(r);
  const temp = Math.exp(0.15 * gauss(r));
  const pace = Math.exp(0.4 * gauss(r));
  let day = 0;
  const out: CaseGame[] = [];
  for (let k = 0; k < games; k++) {
    day += r() < 0.7 ? 0.02 : 1 + 2 * r();
    const level = clampLevel(rating + 120);
    const levels = [...new Set([clampLevel(level - 400), level, clampLevel(level + 400)])].sort((a, b) => a - b);
    const form = clampLevel(strength + 120 * gauss(r));
    const line = [...spots[Math.floor(r() * spots.length)]!, ...spots[Math.floor(r() * spots.length)]!];
    let clock = 180_000;
    const moves = line.map((s): CaseMove => {
      const at = pickFrom(s.rows[form]!, temp, r);
      const hard = s.loss.length > 1 ? s.loss[1]! : 0;
      const think = Math.min(clock * 0.5, 1000 * pace * Math.exp(1 + 0.03 * Math.min(20, hard) + 0.8 * gauss(r)));
      clock = Math.max(5000, clock - think + 2000);
      const skip = s.exp > 0.97 || s.exp < 0.03 || hard >= FAIRPLAY.signals.onlyGap;
      return {
        ply: s.ply, loss: s.loss, at, exp: s.exp, legal: s.legal,
        ...(skip ? {} : { maia: levels.map((l) => s.rows[l]!) }),
        think: Math.round(think), clock: Math.round(clock),
        alt: [...s.loss.keys()].sort((a, b) => s.loss[a]! + 1.5 * r() - s.loss[b]! - 1.5 * r()).slice(0, 3),
      };
    });
    out.push({ mode: "1v1", speed: "blitz", day: Math.round(day * 100) / 100, before: 100 + k, rating: Math.round(rating), rd: 60, opp: Math.round(rating + 60 * gauss(r)), score: r() < 0.5 ? 1 : 0, levels, own: levels.indexOf(level), moves });
  }
  return { v: 1, id, games: out };
}
