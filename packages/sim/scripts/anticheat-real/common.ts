/**
 * Fair play on real games (docs/decisions/2026-12-02-anticheat-real-games.md; brief notes/briefs/duel-detection-real-games.md on the
 * director's branch): the shared pieces of the offline pipeline that runs real Lichess games (database.lichess.org, CC0) through the same
 * judge, pricing and 1 v 1 level the game uses. Nothing here ships: the scripts read and write a cache that is never committed
 * (`packages/sim/data/anticheat-real/`, gitignored), and the report (`reports/anticheat-real.md`) holds only counts and rates, no names.
 */
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
/** The month read (after Maia-3's training data, old enough for Lichess's marks to have landed). */
export const MONTH = process.env.ANTICHEAT_MONTH ?? "2026-05";
export const CACHE = root + `packages/sim/data/anticheat-real/${MONTH}/`;
export const REPORT = root + "reports/anticheat-real.md";
export const ROOT = root;

/**
 * The players whose games are kept: a fixed eighth of all players by a hash of the name (random with respect to how they play), and every
 * titled player (strong honest players, the hardest case for false reviews). Lichess's own bots are never kept.
 */
export const SAMPLE_MOD = 8;
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
export const sampled = (name: string): boolean =>
  fnv1a(name.toLowerCase()) % SAMPLE_MOD === 0;

/** Lichess's speeds by estimated duration (base + 40 × increment, seconds): what HunChess's ranked clocks map to. */
export type Speed = "bullet" | "blitz" | "rapid";
export function speedOf(tc: string): Speed | null {
  const m = /^(\d+)\+(\d+)$/.exec(tc);
  if (!m) return null;
  const base = Number(m[1]);
  const inc = Number(m[2]);
  const est = base + 40 * inc;
  // (HunChess's fastest clock is 2+1: nothing quicker is read.)
  if (base < 120 || est < 160 || est >= 1500) return null;
  return est < 180 ? "bullet" : est < 480 ? "blitz" : "rapid";
}

/**
 * One kept game: [id, ended-at (UTC s), time control, white, black, white's rating, black's, white's title, black's, white's score
 * (1, 0.5, 0), termination, SAN moves (space-separated), each ply's clock after it (s), each ply's evaluation after it (centipawns
 * from White's side, mate as ±(30000 − moves); null where the game has none)].
 */
export type GameRec = [
  string,
  number,
  string,
  string,
  string,
  number,
  number,
  string,
  string,
  number,
  string,
  string,
  number[],
  (number | null)[] | null,
];

/**
 * The base and increment (s) a side really has: in a tournament a player can give up half the clock and the whole increment ("berserk"),
 * which shows as a first clock at half the base (no other first clock is near it).
 */
export function sideClock(r: GameRec, side: 0 | 1): [base: number, inc: number] {
  const [base, inc] = r[2].split("+").map(Number) as [number, number];
  const first = r[12][side];
  return first !== undefined && first <= base * 0.55 ? [base / 2, 0] : [base, inc];
}

/** Each ply's time taken (ms) and the clock left before it (s). */
export function clocksOf(r: GameRec): { think: number[]; clock: number[] } {
  const own = [sideClock(r, 0), sideClock(r, 1)] as const;
  const clock = r[12].map((_, i) => (i >= 2 ? r[12][i - 2]! : own[i % 2]![0]));
  return { clock, think: r[12].map((c, i) => Math.max(0, Math.round((clock[i]! - c + (i >= 2 ? own[i % 2]![1] : 0)) * 1000))) };
}

/** A Lichess evaluation as centipawns from White's side (mate in n: ±(30000 − n)). */
export function evalCp(e: string): number {
  if (e.startsWith("#")) {
    const n = Number(e.slice(1));
    return n >= 0 ? 30000 - n : -30000 - n;
  }
  return Math.round(Number(e) * 100);
}

/** The judge's expected score for centipawns (core's scale: 1 / (1 + e^(−0.00368208 cp))), White's. */
export const expectedOfCp = (cp: number): number =>
  1 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, cp))));

/** Marked and gone: marked, and not seen after this (two months past the month's end): most likely caught for this month's play. */
export const GONE_BEFORE = Date.parse(
  process.env.ANTICHEAT_GONE ?? "2026-08-01T00:00:00Z",
);
/** A labeled player: marked and gone, marked (still seen later), or clean (never marked, not closed). */
export type Group = "gone" | "marked" | "clean";
/**
 * 0: the fit half, 1: held out (a hash of the name). A high bit: the sample is a hash's low bits (SAMPLE_MOD), and FNV-1a's low bits
 * carry over to a longer string (its parity is the parity of its characters'), so a low bit put every sampled player in one half.
 */
export const splitOf = (key: string): 0 | 1 =>
  ((fnv1a(key + "#split") >>> 16) & 1) as 0 | 1;
/** Lichess's public account data, as labels.ts keeps it. */
export interface LabelLike {
  tos: boolean;
  disabled: boolean;
  seen: number | null;
  missing?: boolean;
}
export const groupOf = (l: LabelLike | undefined): Group | null =>
  !l || l.missing
    ? null
    : l.tos
      ? (l.seen ?? Infinity) < GONE_BEFORE
        ? "gone"
        : "marked"
      : l.disabled
        ? null
        : "clean";
