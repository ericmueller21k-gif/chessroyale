/**
 * Simulated engine users of many kinds, for ../anticheat-ideas/read.ts (ENGINES=1): each follows one engine's own moves (engines.ts)
 * on a real person's positions. Every engine gets the same habits on the same people, so a difference is the engine's. The habits that
 * depend on the game (only when worse, until comfortably ahead, one of its 2nd to 5th choices) follow one engine, `PHONE`.
 */
import { ENGINES } from "./engines.ts";

/** What a habit reads of a position: its best move's expected score for the mover, our judge's best, and each engine's moves, best first. */
export interface Seen {
  bestExp: number;
  judge: string;
  full: string;
  at: Record<string, string[]>;
}
export interface Habit {
  name: string;
  when: (p: Seen, rnd: () => number) => boolean;
  pick: (p: Seen, rnd: () => number) => string | null;
}
export const PHONE = ENGINES[0]!.name;
/** Our judge's own best (too easy: nobody else has it), the full network at 60,000 nodes (what the other lanes plant), then the rest. */
export const SOURCES: { name: string; best: (p: Seen) => string | null }[] = [
  { name: "our judge's own", best: (p) => p.judge },
  { name: "Stockfish 19, full network", best: (p) => p.full },
  ...ENGINES.map((e) => ({ name: e.name, best: (p: Seen) => p.at[e.name]?.[0] ?? null })),
];
/** Behind, and comfortably ahead: the best move's expected score under and over these. */
export const WORSE = 0.45;
export const COMFORTABLE = 0.75;
const phone = (p: Seen) => p.at[PHONE]?.[0] ?? null;
export const HABITS: Habit[] = [
  // (The deep search covers one game in three: too few for a career, so it's only in the table by move.)
  ...SOURCES.filter((s) => !s.name.endsWith("deep")).flatMap((s): Habit[] => [
    { name: `${s.name}: every move`, when: () => true, pick: s.best },
    { name: `${s.name}: 40%`, when: (_p, r) => r() < 0.4, pick: s.best },
  ]),
  { name: "phone: 25%", when: (_p, r) => r() < 0.25, pick: phone },
  { name: "phone: 20%", when: (_p, r) => r() < 0.2, pick: phone },
  { name: "phone: only when worse", when: (p) => p.bestExp < WORSE, pick: phone },
  { name: "phone: until comfortably ahead", when: (p) => p.bestExp < COMFORTABLE, pick: phone },
  { name: "phone: 2nd to 5th choice, every move", when: () => true, pick: (p, r) => ((c) => c[Math.floor(r() * c.length)] ?? null)((p.at[PHONE] ?? []).slice(1)) },
];
