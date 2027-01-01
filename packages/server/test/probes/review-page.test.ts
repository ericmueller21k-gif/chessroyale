import { it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { fullFile, matchSignals, type DuelGameInput, type FairMove, type PlayerGames } from "@chessroyale/anticheat";
import { fileCard } from "../../src/admin.ts";
const T = Date.UTC(2027, 0, 1), DAY = 86_400_000;
const picks = (n: number, e: boolean): FairMove[] => Array.from({ length: n }, (_, i) => ({ ply: 14 + 2 * i, fen: "8/8/8/8/8/8/8/K6k w - - 0 1", move: e ? "a1a2" : "a1b1", best: "a1a2", loss: e ? 0 : 12, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: e ? 4 : 24, thinkMs: 5000, away: 0, legal: 27 }));
const crowd = (n: number, e: boolean, o: { moves?: number; gone?: boolean } = {}) => Array.from({ length: n }, (_, i) => { const m = picks(o.moves ?? 12, e); return { at: T - i * DAY, mode: "crowd", summary: matchSignals(m, 1500), moves: o.gone ? null : m, deepWait: false }; });
const kept = (i: number, deep = false): DuelGameInput => ({ id: `k${i}`, at: T - (31 + i) * DAY, moves: [], source: "devices", score: null, rating: null, opp: null, kept: { a: [[0.7, 0.9, 1.1, 0.8, 0.9, 1, 0.6], [0.9]] } }) as never;
const show = (name: string, g: Partial<PlayerGames>, askedAt = T) => {
  const f = fullFile({ duel: [], crowd: [], duelWaiting: 0, ...g });
  console.log(`== ${name}\n` + fileCard({ why: "an admin asked", askedAt, builtAt: T, file: f }).replace(/<h2>.*?<div class="card">/s, "").replace(/<form.*/s, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
};
it("words", () => {
  show("no games", {});
  show("one crowd match", { crowd: crowd(1, false) });
  show("one crowd match, short and cleared", { crowd: crowd(1, false, { moves: 3, gone: true }) });
  show("crowd only, 5 honest", { crowd: crowd(5, false, { gone: true }) });
  show("crowd only, 5 engine", { crowd: crowd(5, true) });
  show("5 crowd + 2 kept 1v1", { crowd: crowd(5, false), duel: [kept(0), kept(1)] });
  show("8 kept 1 v 1 only", { duel: Array.from({ length: 8 }, (_, i) => kept(i)) });
  show("100 crowd (the cap)", { crowd: crowd(FAIRPLAY.file.games, false, { gone: true }) });
  show("waiting one", { crowd: crowd(3, false), duelWaiting: 1 });
});
