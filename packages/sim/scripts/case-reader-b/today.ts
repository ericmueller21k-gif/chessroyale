/**
 * Today's 1 v 1 rules on the same players, as one number: how many times today's review bars a player's games would still have reached,
 * read after each game as the server does (1 or more: reviewed today). So both can be compared at the same honest rate.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelLockSettings, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import type { CaseGame, CaseMove, CasePlayer } from "../../../anticheat/src/case-reader/format.ts";

const share = (m: CaseMove, row: number, keep: (loss: number) => boolean): number =>
  m.maia![row]!.reduce((t, p, i) => (keep(m.loss[i]!) ? t + p : t), 0) / 10_000;

/** A 1 v 1 game as today's rules read it (`end`: when it ended, ms). Close to what the server reads, not exact: `loss` can hold a few more scored moves than its own list. */
function duelGame(g: CaseGame, end: number): DuelGameInput {
  const nearLoss = FAIRPLAY.deep.nearBestLoss;
  const goodLoss = FAIRPLAY.duel.goodLoss;
  const classes = (m: CaseMove, row: number): readonly [number, number] => [share(m, row, (l) => l <= nearLoss), share(m, row, (l) => l > nearLoss && l <= goodLoss)];
  const moves = g.moves
    .filter((m) => !m.book)
    .map((m): DuelMove => {
      const sorted = [...m.loss].sort((a, b) => a - b);
      return {
        ply: m.ply,
        move: "",
        best: "",
        loss: m.loss[m.at]!,
        rank: sorted.indexOf(m.loss[m.at]!) + 1,
        bestExp: m.exp,
        gap: sorted.length > 1 ? sorted[1]! : null,
        near: m.loss.filter((l) => l <= nearLoss).length,
        sound: m.loss.filter((l) => l <= goodLoss).length,
        legal: m.legal,
        thinkMs: m.think ?? 0,
        ...(m.clock !== undefined ? { clockMs: m.clock } : {}),
        ...(m.recapture ? { recapture: true } : {}),
        ...(m.away ? { away: m.away } : {}),
        ...(m.maia ? { human: classes(m, g.own), ...(g.top !== undefined ? { humanTop: classes(m, g.top) } : {}) } : {}),
      };
    });
  return {
    at: end,
    moves,
    source: "devices",
    score: g.score,
    rating: g.rating,
    rd: g.rd,
    opp: g.opp,
    level: g.levels[g.own]!,
    above: !!g.above,
    speed: g.speed,
    ...(g.top !== undefined ? { top: g.levels[g.top]!, topAbove: !!g.topAbove } : {}),
  };
}

/** The bars at `times` today's (duelLockSettings moves the same ones), with the slow total as it is. */
const at = (times: number): DuelSettings => ({ ...duelLockSettings(times), slow: FAIRPLAY.duel.slow }) as DuelSettings;
const STEPS = Array.from({ length: 41 }, (_, i) => 0.3 * 1.08 ** i);
const SETTINGS = STEPS.map(at);

/** The score after the first of each of `counts` games. */
export function todayScores(p: CasePlayer, counts: readonly number[]): number[] {
  const start = Date.UTC(2026, 0, 1);
  const games = p.games.map((g, i) => duelGame(g, start + g.day * 86_400_000 + i * 1000));
  let step = -1;
  const after: number[] = [];
  games.forEach((g, k) => {
    const seen = games.slice(0, k + 1);
    while (step + 1 < STEPS.length && duelLevel(seen, g.rating, g.at, SETTINGS[step + 1]!).level === "review") step++;
    after.push(step < 0 ? 0 : STEPS[step]!);
  });
  return counts.map((c) => after[Math.min(c, after.length) - 1] ?? 0);
}
