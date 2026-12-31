import { WEEKLY_CUP, WEEKLY_CUP_TEXT } from "./settings.ts";
import { CRATE_RIDES, ITEM_COLORS, ITEM_DEFS, bossOfRide, isHunchess, itemDef, rollBlemish, type CrateRoll } from "./crates.ts";
import { adminFirst } from "./boss.ts";
import type { Rng } from "./rng.ts";

/**
 * The Weekly Cup's math (Eric, Dec 3; docs/areas/events.md): when each week's event starts, Swiss pairing (FIDE's Dutch system,
 * simplified), the standings and their tiebreaks, the paid places and the prize split, and who may enter. Pure: the server's event
 * object, its API and the app all read these, never their own copies.
 */

type Cup = typeof WEEKLY_CUP;
export type SwissColor = "w" | "b";

// ---------------- The schedule ----------------

const DAY = 86_400_000;

/** A zone's offset from UTC at `t` (ms; New York in winter: −5 h), from Intl, so daylight saving follows the zone's own rules. */
export function zoneOffsetMs(t: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(t);
  const get = (k: string) => Number(parts.find((p) => p.type === k)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return asUtc - Math.floor(t / 1000) * 1000;
}

/** A wall-clock time in a zone, as UTC ms (the second offset check catches a guess on the far side of a daylight-saving change). */
export function zonedTime(y: number, month: number, d: number, hour: number, minute: number, zone: string): number {
  const guess = Date.UTC(y, month - 1, d, hour, minute);
  const first = guess - zoneOffsetMs(guess, zone);
  return guess - zoneOffsetMs(first, zone);
}

/** The zone's calendar date at `t`: [year, month (1-12), day, weekday (0 Sunday)]. */
function zonedDate(t: number, zone: string): [number, number, number, number] {
  const local = new Date(t + zoneOffsetMs(t, zone));
  return [local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate(), local.getUTCDay()];
}

/** The first scheduled start at or after `t` (UTC ms). */
export function startOnOrAfter(t: number, s: Cup = WEEKLY_CUP): number {
  const { weekday, hour, minute, zone } = s.schedule;
  const [y, m, d, wd] = zonedDate(t, zone);
  for (let k = (weekday - wd + 7) % 7; ; k += 7) {
    const day = new Date(Date.UTC(y, m - 1, d + k));
    const at = zonedTime(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), hour, minute, zone);
    if (at >= t) return at;
  }
}

/** The scheduled start before `start` (a week back, on the zone's own clock). */
export function startBefore(start: number, s: Cup = WEEKLY_CUP): number {
  return startOnOrAfter(start - 7 * DAY - DAY / 2, s);
}

/** An event's id from its start: "wc-2026-12-05" (the date in the schedule's zone). */
export function cupId(start: number, s: Cup = WEEKLY_CUP): string {
  const [y, m, d] = zonedDate(start, s.schedule.zone);
  return `wc-${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** The start an event id names (null: not one). */
export function cupStart(id: string, s: Cup = WEEKLY_CUP): number | null {
  const m = /^wc-(\d{4})-(\d{2})-(\d{2})$/.exec(id);
  if (!m) return null;
  return zonedTime(Number(m[1]), Number(m[2]), Number(m[3]), s.schedule.hour, s.schedule.minute, s.schedule.zone);
}

/** When an event's sign-up opens (a few hours after last week's started: about when it ended), and when check-in opens. */
export const signUpOpensAt = (start: number, s: Cup = WEEKLY_CUP) => startBefore(start, s) + s.signUpOpensAfterHours * 3_600_000;
export const checkInOpensAt = (start: number, s: Cup = WEEKLY_CUP) => start - s.checkInMinutes * 60_000;

/** When a round paired at `pairedAt` starts: the first whole minute at least `roundStartSeconds` later. */
export const roundStartAt = (pairedAt: number, s: Cup = WEEKLY_CUP) => Math.ceil((pairedAt + s.roundStartSeconds * 1000) / 60_000) * 60_000;

/**
 * Rounds for a field: `rounds`, and one more from each of `moreRoundsFrom` (so one player can still come out on top); never more than the
 * field can play without a rematch (everyone meeting everyone: one fewer than an even field, as many as an odd one, each sitting out once).
 */
export function roundsFor(players: number, s: Cup = WEEKLY_CUP): number {
  return Math.max(1, Math.min(s.rounds + s.moreRoundsFrom.filter((n) => players >= n).length, players % 2 ? players : players - 1));
}

// ---------------- Pairing (FIDE's Dutch system, simplified) ----------------

/** A player as pairing sees them before a round. */
export interface SwissPlayer {
  id: string;
  /** The seed (the 1 v 1 hidden rating): higher is stronger. */
  seed: number;
  points: number;
  /** Everyone they've played (a forfeit counts: never paired twice). */
  met: readonly string[];
  /** Their colors in the games they were paired in, oldest first. */
  colors: readonly SwissColor[];
  /** They've had the bye. */
  hadBye: boolean;
}

export interface SwissPairs {
  /** Board 1 first. */
  pairs: { white: string; black: string }[];
  bye: string | null;
}

/** The color a player must have (two of one color in a row, or two more of one than the other), or null. */
function mustHave(colors: readonly SwissColor[]): SwissColor | null {
  const n = colors.length;
  const diff = colors.filter((c) => c === "w").length - colors.filter((c) => c === "b").length;
  if (diff >= 2 || (n >= 2 && colors[n - 1] === "w" && colors[n - 2] === "w")) return "b";
  if (diff <= -2 || (n >= 2 && colors[n - 1] === "b" && colors[n - 2] === "b")) return "w";
  return null;
}

/** The color a player would like (fewer of it so far, else the other from their last), or null (none yet). */
function wouldLike(colors: readonly SwissColor[]): SwissColor | null {
  const diff = colors.filter((c) => c === "w").length - colors.filter((c) => c === "b").length;
  if (diff > 0) return "b";
  if (diff < 0) return "w";
  const last = colors[colors.length - 1];
  return last ? (last === "w" ? "b" : "w") : null;
}

/** Ranked order: points, then seed, then id (so equal seeds still sort the same way everywhere). */
const byRank = (a: SwissPlayer, b: SwissPlayer) => b.points - a.points || b.seed - a.seed || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Whether `a` (ranked above) has White against `b`, from their colors so far: a color one must have wins; then the stronger wish (by how far
 * off balance they are); then the higher-ranked player's wish; with no history (round 1), the higher-ranked player has White on odd boards
 * and Black on even. Null: both must have the same color.
 */
function aHasWhite(a: readonly SwissColor[], b: readonly SwissColor[], board: number): boolean | null {
  const ma = mustHave(a);
  const mb = mustHave(b);
  if (ma && mb && ma === mb) return null;
  if (ma) return ma === "w";
  if (mb) return mb === "b";
  const la = wouldLike(a);
  const lb = wouldLike(b);
  if (la && lb && la !== lb) return la === "w";
  if (la && !lb) return la === "w";
  if (lb && !la) return lb === "b";
  if (la && lb) {
    const off = (c: readonly SwissColor[]) => Math.abs(c.filter((x) => x === "w").length - c.filter((x) => x === "b").length);
    if (off(a) !== off(b)) return off(a) > off(b) ? la === "w" : lb === "b";
    return la === "w";
  }
  return board % 2 === 1;
}

/**
 * The candidates for `p`, the top of what's left (`rest`, ranked, `p` first), in the Dutch system's order: in a score group the top half
 * meets the bottom half (1 v 5, 2 v 6 … in a group of 8), so `p`'s first choice is the player half the group below; then the rest of the
 * group's bottom half, then its top half; then the groups below, highest first (a player left over floats down to meet the next group's top).
 */
function candidates(rest: readonly SwissPlayer[]): SwissPlayer[] {
  const p = rest[0]!;
  const group = rest.filter((x) => x.points === p.points);
  const below = rest.filter((x) => x.points !== p.points);
  if (group.length === 1) return below;
  const half = Math.floor(group.length / 2);
  const others = group.slice(1);
  const ideal = Math.max(0, half - 1);
  const s2 = [...others.slice(ideal), ...others.slice(0, ideal).reverse()];
  return [...s2, ...below];
}

/** A pair: `a` ranked above `b`, and whether `a` has White. */
type Pair = { a: SwissPlayer; b: SwissPlayer; aWhite: boolean };

/**
 * One round's pairs over `rest` in the Dutch order, never a rematch, colors kept when `colors`; `accept` has the last word on a whole
 * round (the look-ahead). Each pair's colors are aHasWhite's on its board; with `flip` (the look-ahead's tries), a pair level on their
 * wishes may also take the other way round (as if the lower-ranked player were above), so a plan the look-ahead found can be played.
 */
function solve(rest: readonly SwissPlayer[], colors: boolean, flip: boolean, budget: { n: number }, chosen: Pair[], accept: (pairs: readonly Pair[]) => boolean): Pair[] | null {
  if (!rest.length) return accept(chosen) ? [...chosen] : null;
  if (--budget.n < 0) return null;
  const p = rest[0]!;
  const board = chosen.length + 1;
  for (const q of candidates(rest)) {
    if (p.met.includes(q.id)) continue;
    const first = aHasWhite(p.colors, q.colors, board);
    if (colors && first === null) continue;
    const other = flip && first !== null ? aHasWhite(q.colors, p.colors, board) : null;
    const ways = [first ?? true, ...(other !== null && !other !== first ? [!other] : [])];
    for (const aWhite of ways) {
      chosen.push({ a: p, b: q, aWhite });
      const found = solve(
        rest.filter((x) => x !== p && x !== q),
        colors,
        flip,
        budget,
        chosen,
        accept,
      );
      chosen.pop();
      if (found) return found;
      if (budget.n < 0) return null;
    }
  }
  return null;
}

/**
 * The search's steps for one whole round, every try and every bye candidate together (the Weekly Cup audit's issue 3: a per-try budget let
 * an odd field of 261 take over a minute, each bye candidate in turn spending it all). Each step looks over every player left, so the steps
 * scale down with the field: ROUND_WORK player-looks in all, at least MIN_STEPS steps. Past it, the fallback pairs the round (`fallback`).
 * Measured Dec 3 (a dev container): a step is 1.4 to 2.4 µs with 261 left, so a round's whole search is at most about 0.2 s at any size
 * (the probe's slowest round: 68.8 s before, 155 ms at most now); a tenth of this budget fell back twice as often.
 */
const ROUND_WORK = 30_000_000;
const MIN_STEPS = 20_000;
/** The fallback's steps, per player: the first pairing in the Dutch order with no rematch, colors as the pairs' wishes allow. */
const FALLBACK_STEPS_PER_PLAYER = 40;
/** The look-ahead (canFinish) runs for fields up to this size, where pairing a round at a time can leave a later round with no pairing
 *  (8 players over 7 rounds is everyone meeting everyone), and takes at most this many steps per round. */
const AHEAD_UP_TO = 16;
const AHEAD_BUDGET = 400_000;

/**
 * Whether `ps` (after this round) can still play `left` more rounds with no rematch, every round paired in full (an odd number: one sits
 * out, someone who hasn't yet while there is one), keeping colors when `colors` (each pair colored as aHasWhite would, either of them
 * ranked above). A search over the rounds left; out of steps counts as yes (the round-by-round rules still hold).
 */
function canFinish(ps: readonly { id: string; met: readonly string[]; colors: readonly SwissColor[]; hadBye: boolean }[], left: number, colors: boolean, budget: { n: number }): boolean {
  const n = ps.length;
  if (left <= 0 || n < 2) return true;
  const at = new Map(ps.map((p, i) => [p.id, i]));
  const met = ps.map((p) => p.met.reduce((m, id) => (at.has(id) ? m | (1 << at.get(id)!) : m), 0));
  const col = ps.map((p) => [...p.colors]);
  const bye = ps.map((p) => p.hadBye);
  const all = (1 << n) - 1;
  const round = (k: number): boolean => {
    if (k === 0) return true;
    if (n % 2 === 0) return fill(0, k);
    const fresh = bye.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
    for (const i of fresh.length ? fresh : ps.map((_, j) => j)) {
      const had = bye[i]!;
      bye[i] = true;
      const ok = fill(1 << i, k);
      bye[i] = had;
      if (ok) return true;
      if (budget.n < 0) return true;
    }
    return false;
  };
  const fill = (used: number, k: number): boolean => {
    if (--budget.n < 0) return true;
    if (used === all) return round(k - 1);
    let i = 0;
    while (used & (1 << i)) i++;
    for (let j = i + 1; j < n; j++) {
      if (used & (1 << j) || met[i]! & (1 << j)) continue;
      const ways: boolean[] = [];
      if (colors) {
        // (i White: as aHasWhite gives it with i ranked above, or with j ranked above.)
        const x = aHasWhite(col[i]!, col[j]!, 1);
        const y = aHasWhite(col[j]!, col[i]!, 1);
        if (x !== null) ways.push(x);
        if (y !== null && !ways.includes(!y)) ways.push(!y);
      } else ways.push(true);
      for (const iWhite of ways) {
        met[i]! |= 1 << j;
        met[j]! |= 1 << i;
        if (colors) {
          col[i]!.push(iWhite ? "w" : "b");
          col[j]!.push(iWhite ? "b" : "w");
        }
        const ok = fill(used | (1 << i) | (1 << j), k);
        met[i]! &= ~(1 << j);
        met[j]! &= ~(1 << i);
        if (colors) {
          col[i]!.pop();
          col[j]!.pop();
        }
        if (ok) return true;
        if (budget.n < 0) return true;
      }
    }
    return false;
  };
  return round(left);
}

/** How strict a try is: colors kept this round; the look-ahead (off, rematches only, or colors too); a second bye allowed. */
interface Strict {
  colors: boolean;
  ahead: "off" | "rematch" | "colors";
  secondBye: boolean;
}

/**
 * A round's pairs and its bye. Never a rematch: when no pairing avoids one, there are no pairs (the event ends: the rounds follow the field,
 * docs/decisions/2026-12-03-weekly-cup-review-fixes.md). With an odd number, the bye goes to the lowest-ranked player who hasn't had one and
 * whose sitting out leaves a pairing that keeps the rules. `roundsLeft` (this one included): in a small field (AHEAD_UP_TO) a round is
 * paired only if the rounds after it can still be paired too, colors kept, before the rules relax in order: colors in a later round,
 * colors this round, the look-ahead, then a second bye. Pairs are boards in ranked order (board 1 the top pair).
 *
 * The whole round's search has one budget (roundSteps). If it runs out before a pairing is found, the fallback pairs the round: the first
 * pairing in the Dutch order with no rematch, colors as each pair's wishes allow, the bye to the lowest-ranked player who hasn't had one
 * (then anyone, lowest first), within its own few steps. So a round is paired in a bounded time whatever the field. `steps`: the search's
 * budget instead of roundSteps' (tests).
 */
export function pairRound(players: readonly SwissPlayer[], roundsLeft = 1, steps?: number): SwissPairs {
  const ranked = [...players].sort(byRank);
  if (ranked.length < 2) return { pairs: [], bye: ranked[0]?.id ?? null };
  const ahead = ranked.length <= AHEAD_UP_TO && roundsLeft > 1;
  const tries: Strict[] = [];
  for (const secondBye of [false, true]) {
    if (secondBye && !(ranked.length % 2 && ranked.some((p) => p.hadBye))) break;
    if (ahead) tries.push({ colors: true, ahead: "colors", secondBye }, { colors: true, ahead: "rematch", secondBye }, { colors: false, ahead: "rematch", secondBye });
    tries.push({ colors: true, ahead: "off", secondBye }, { colors: false, ahead: "off", secondBye });
  }
  const aheadBudget = { n: AHEAD_BUDGET };
  const budget = { n: steps ?? roundSteps(ranked.length) };
  for (const strict of tries) {
    const byes: (SwissPlayer | null)[] = ranked.length % 2 ? [...ranked].reverse().filter((p) => p.hadBye === strict.secondBye) : [null];
    for (const bye of byes) {
      if (budget.n < 0) return fallback(ranked);
      const left = bye ? ranked.filter((x) => x !== bye) : ranked;
      const accept = (chosen: readonly Pair[]): boolean => {
        if (strict.ahead === "off") return true;
        const after = new Map(ranked.map((p) => [p.id, { id: p.id, met: [...p.met], colors: [...p.colors], hadBye: p.hadBye || p === bye }]));
        chosen.forEach(({ a, b, aWhite }) => {
          const c = aWhite ? { white: a.id, black: b.id } : { white: b.id, black: a.id };
          after.get(c.white)!.met.push(c.black);
          after.get(c.black)!.met.push(c.white);
          after.get(c.white)!.colors.push("w");
          after.get(c.black)!.colors.push("b");
        });
        return canFinish([...after.values()], roundsLeft - 1, strict.ahead === "colors", aheadBudget);
      };
      const found = solve(left, strict.colors, strict.ahead !== "off", budget, [], accept);
      if (!found) continue;
      return { pairs: asPairs(found), bye: bye?.id ?? null };
    }
  }
  return budget.n < 0 ? fallback(ranked) : { pairs: [], bye: null };
}

/** The whole round's search steps for a field of `n` (ROUND_WORK player-looks, at least MIN_STEPS). */
const roundSteps = (n: number) => Math.max(MIN_STEPS, Math.floor(ROUND_WORK / Math.max(1, n)));

const asPairs = (found: readonly Pair[]) => found.map(({ a, b, aWhite }) => (aWhite ? { white: a.id, black: b.id } : { white: b.id, black: a.id }));

/**
 * The fallback past the search's budget: the first pairing in the Dutch order with no rematch and no color rule (each pair colored as
 * their wishes allow), the bye to the lowest-ranked player who hasn't had one, then anyone, lowest first; within
 * FALLBACK_STEPS_PER_PLAYER steps a player in all. None found in them: no pairs (the event ends, as when none exists).
 */
function fallback(ranked: readonly SwissPlayer[]): SwissPairs {
  const budget = { n: FALLBACK_STEPS_PER_PLAYER * ranked.length };
  const byes: (SwissPlayer | null)[] = ranked.length % 2 ? [...[...ranked].reverse().filter((p) => !p.hadBye), ...[...ranked].reverse().filter((p) => p.hadBye)] : [null];
  for (const bye of byes) {
    if (budget.n < 0) break;
    const found = solve(bye ? ranked.filter((x) => x !== bye) : ranked, false, false, budget, [], () => true);
    if (found) return { pairs: asPairs(found), bye: bye?.id ?? null };
  }
  return { pairs: [], bye: null };
}

// ---------------- Standings ----------------

/** A game as standings read it: "0-0" is a double forfeit (neither moved); `forfeit`: decided without a game (a no-show). */
export interface SwissGame {
  round: number;
  white: string;
  black: string;
  result: "1-0" | "0-1" | "1/2-1/2" | "0-0";
  forfeit?: boolean;
}

export interface SwissEntrant {
  id: string;
  seed: number;
  /** Rounds they had the bye in. */
  byes: readonly number[];
}

export interface Standing {
  id: string;
  points: number;
  /** Buchholz Cut 1, Buchholz, Sonneborn-Berger, games won over the board. */
  cut1: number;
  buchholz: number;
  sb: number;
  wins: number;
  /** 1-based; players level on everything share the place of the highest of them. */
  place: number;
  /** How many share this place (1: none). */
  tied: number;
  /** Each round's result for them: "W", "D", "L", "+" (a bye or a win by forfeit), "-" (a loss by forfeit), "" (not paired). */
  rounds: string[];
}

const scoreIn = (g: SwissGame, id: string): number => {
  if (g.result === "0-0") return 0;
  if (g.result === "1/2-1/2") return 0.5;
  return (g.result === "1-0") === (g.white === id) ? 1 : 0;
};

/**
 * The standings after `rounds` rounds. Points: 1 a win (a bye or a forfeit win too), ½ a draw. Tiebreaks in order: Buchholz Cut 1 (the
 * opponents' points without the lowest), Buchholz, Sonneborn-Berger, games won over the board, then, among players level on all of those who all met each other, their points in the
 * games among them (otherwise they share the place). An
 * unplayed round (a bye, a forfeit, a round not paired) counts in the tiebreaks as a game against an opponent with the player's own
 * points, as FIDE's rules for unplayed games say. `struck`: players disqualified (fair play): left out, and every game against them a
 * forfeit win for the other player.
 */
export function swissStandings(entrants: readonly SwissEntrant[], games0: readonly SwissGame[], rounds: number, struck: ReadonlySet<string> = new Set()): Standing[] {
  const games = games0.map((g): SwissGame => {
    if (struck.has(g.white) && !struck.has(g.black)) return { ...g, result: "0-1", forfeit: true };
    if (struck.has(g.black) && !struck.has(g.white)) return { ...g, result: "1-0", forfeit: true };
    return g;
  });
  const people = entrants.filter((e) => !struck.has(e.id));
  const points = new Map<string, number>();
  for (const e of people) {
    let p = e.byes.filter((r) => r <= rounds).length;
    for (const g of games) if (g.round <= rounds && (g.white === e.id || g.black === e.id)) p += scoreIn(g, e.id);
    points.set(e.id, p);
  }
  const rows = people.map((e) => {
    const mine = games.filter((g) => g.round <= rounds && (g.white === e.id || g.black === e.id));
    const own = points.get(e.id) ?? 0;
    const opp: number[] = [];
    let sb = 0;
    let wins = 0;
    const res: string[] = [];
    for (let r = 1; r <= rounds; r++) {
      const g = mine.find((x) => x.round === r);
      if (!g) {
        opp.push(own);
        if (e.byes.includes(r)) sb += own;
        res.push(e.byes.includes(r) ? "+" : "");
        continue;
      }
      const s = scoreIn(g, e.id);
      const them = g.white === e.id ? g.black : g.white;
      if (g.forfeit || g.result === "0-0" || struck.has(them)) {
        opp.push(own);
        sb += s * own;
        res.push(s === 1 ? "+" : "-");
        continue;
      }
      const theirs = points.get(them) ?? 0;
      opp.push(theirs);
      sb += s * theirs;
      if (s === 1) wins++;
      res.push(s === 1 ? "W" : s === 0 ? "L" : "D");
    }
    const buchholz = opp.reduce((a, x) => a + x, 0);
    const cut1 = opp.length ? buchholz - Math.min(...opp) : 0;
    return { id: e.id, seed: e.seed, points: own, cut1, buchholz, sb, wins, rounds: res };
  });
  // (The game between two players, as a tiebreak: their score in it, or null if they didn't meet.)
  const between = (a: string, b: string): number | null => {
    const g = games.find((x) => x.round <= rounds && !x.forfeit && x.result !== "0-0" && ((x.white === a && x.black === b) || (x.white === b && x.black === a)));
    return g ? scoreIn(g, a) : null;
  };
  const level = (a: (typeof rows)[number], b: (typeof rows)[number]) => b.points - a.points || b.cut1 - a.cut1 || b.buchholz - a.buchholz || b.sb - a.sb || b.wins - a.wins;
  // (Within a shared place, by id: never by seed, which would show the hidden ratings. The audit's promises.)
  const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  rows.sort((a, b) => level(a, b) || byId(a, b));
  // (Players level on everything form a group. The games among them order it only when every two of them met: each one's points in
  // those games. Otherwise, and among those still level, they share the place. Inside the sort, the game between two could go round
  // in a circle, A over B over C over A, and the order was the input's: the audit's item 11, Dec 6.)
  const out: Standing[] = [];
  for (let i = 0, j = 1; i < rows.length; i = j, j = i + 1) {
    while (j < rows.length && level(rows[i]!, rows[j]!) === 0) j++;
    const group = rows.slice(i, j);
    const met = group.every((a) => group.every((b) => a === b || between(a.id, b.id) !== null));
    const h2h = new Map(group.map((a) => [a.id, met ? group.reduce((n, b) => n + (a === b ? 0 : between(a.id, b.id)!), 0) : 0]));
    group.sort((a, b) => h2h.get(b.id)! - h2h.get(a.id)! || byId(a, b));
    group.forEach((r, k) => {
      const place = k > 0 && h2h.get(r.id) === h2h.get(group[k - 1]!.id) ? out[out.length - 1]!.place : i + k + 1;
      out.push({ id: r.id, points: r.points, cut1: r.cut1, buchholz: r.buchholz, sb: r.sb, wins: r.wins, rounds: r.rounds, place, tied: 1 });
    });
  }
  for (const s of out) s.tied = out.filter((x) => x.place === s.place).length;
  return out;
}

// ---------------- Prizes ----------------

/** Paid places for this many checked-in players: one per `paidPer`, up to the table's length; 1st is always paid. */
export function paidPlaces(checkedIn: number, s: Cup = WEEKLY_CUP): number {
  return Math.max(1, Math.min(s.prizes.length, Math.floor(checkedIn / s.paidPer)));
}

export interface Prize {
  id: string;
  place: number;
  coins: number;
  /** 1st place's secret chest (each player tied for 1st gets one). */
  chest: boolean;
}

/**
 * Each prize from the standings: the table's coins for places 1 to `paid`; players sharing a place split the coins of the places they
 * cover (only the paid ones), evenly, rounded up to a whole coin. Everyone sharing 1st gets the chest. A place with no coins in the table
 * is no prize (an admin's short table: never a prize of 0, which the ledger refuses).
 */
export function prizesFor(rows: readonly Standing[], paid: number, s: Cup = WEEKLY_CUP): Prize[] {
  const out: Prize[] = [];
  for (const r of rows) {
    if (r.place > paid) continue;
    let pot = 0;
    for (let p = r.place; p < r.place + r.tied && p <= paid; p++) pot += s.prizes[p - 1] ?? 0;
    const coins = Math.ceil(pot / r.tied);
    if (coins > 0) out.push({ id: r.id, place: r.place, coins, chest: r.place === 1 });
  }
  return out;
}

// ---------------- Who may enter ----------------

export interface EntryFacts {
  signedIn: boolean;
  /** The request's country (two letters), or null. */
  country: string | null;
  createdAt: number;
  ratedGames: number;
  now: number;
}

/**
 * Why an account can't enter (the line a player reads), or null: it may. Fair play never refuses an entry: a refusal only some accounts
 * get would tell a held player they're held (review M5, docs/decisions/2026-12-03-weekly-cup-review-fixes.md). Their prizes go to a
 * person instead (the server's personWhy), and a banned account can't sign in at all.
 */
export function entryRefusal(f: EntryFacts, s: Cup = WEEKLY_CUP): string | null {
  if (!f.signedIn) return WEEKLY_CUP_TEXT.guest;
  if (!f.country || !s.countries.includes(f.country.toUpperCase())) return WEEKLY_CUP_TEXT.region;
  if (f.now - f.createdAt < s.minAccountDays * DAY) return WEEKLY_CUP_TEXT.young(s.minAccountDays);
  if (f.ratedGames < s.minRatedGames) return WEEKLY_CUP_TEXT.games(f.ratedGames, s.minRatedGames);
  return null;
}

// ---------------- The winner's secret chest ----------------

/**
 * The rides the secret chest can give (Eric, Dec 3: one random ride; the director: one the winner doesn't own yet, normal colors): every
 * ride in its usual colors, never a HunChess colorway, never an admins-first boss's ride while its boss is admins first (as the
 * Welcome Crate's list: welcomeRide), never a crate rider (`CRATE_RIDES`: Eric, Dec 5, they come "only from a boss crate"), and never a
 * ride that comes from one crate only (`only`: Santa's Sleigh, the Claus Crate's, Dec 17).
 */
export function cupChestRides(): string[] {
  return ITEM_DEFS.filter(
    (d) => d.slot === "ride" && !isHunchess(d.id) && !CRATE_RIDES.includes(d.id) && !d.only && !adminFirst({ id: bossOfRide(d.id) ?? "" }),
  ).map((d) => d.id);
}

function weighted<T extends { weight: number }>(rng: Rng, list: readonly T[]): T {
  let r = rng() * list.reduce((a, x) => a + x.weight, 0);
  for (const x of list) if ((r -= x.weight) < 0) return x;
  return list[list.length - 1]!;
}

/**
 * The chest's ride: one of `cupChestRides` the winner doesn't own (`owned`: their items' defs), each as likely, or any of them if they own
 * them all; its color by the crates' odds (a second for a two-color ride), its purity by the purity bands. The server's randomness only.
 */
export function rollCupChest(rng: Rng, owned: readonly string[] = []): CrateRoll {
  const all = cupChestRides();
  const left = all.filter((d) => !owned.includes(d));
  const list = left.length ? left : all;
  const def = list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;
  const color = weighted(rng, ITEM_COLORS).id;
  const color2 = itemDef(def)?.colors === 2 ? weighted(rng, ITEM_COLORS).id : undefined;
  const blemish = rollBlemish(rng);
  const seed = Math.floor(rng() * 2 ** 31);
  return { fischer: true, def, color, ...(color2 ? { color2 } : {}), blemish, seed };
}

// ---------------- What the server answers (the app reads these) ----------------

export type CupStatus = "scheduled" | "running" | "checking" | "done" | "cancelled" | "called_off";

/** An event as the pop-up and the page show it. */
export interface CupSummary {
  id: string;
  name: string;
  startsAt: number;
  status: CupStatus;
  /** The round being played (0 before it starts) and how many there are (null until it starts). */
  round: number;
  rounds: number | null;
  /** When the round being played starts (its clocks; null before round 1 is paired): shown until then. */
  roundStartsAt: number | null;
  /** Who's in (registered, not withdrawn); the screens show it only while PLAYER_COUNTS.show is on. */
  entrants: number;
  signUpAt: number;
  checkInAt: number;
  /** A cancelled or called-off week's line. */
  note: string | null;
  /** The prize table (coins, 1st to 8th) and the paid places (null until it starts: the table's length shows). */
  prizes: readonly number[];
  paid: number | null;
}

/** A player as the event's lists show them. */
export interface CupPlayer {
  uid: string;
  name: string;
  look: import("./crates.ts").ItemLook | null;
  rank: import("./ranked.ts").RankView;
}

/** Your game in the round being played. */
export interface CupYourGame {
  code: string;
  round: number;
  board: number;
  color: SwissColor;
  opponent: { uid: string; name: string };
  /** Over (its result in): the next round's pairing is what you wait for. */
  over: boolean;
}

/** You in an event. */
export interface CupYou {
  registered: boolean;
  checkedIn: boolean;
  paused: boolean;
  withdrawn: boolean;
  points: number;
  place: number | null;
  game: CupYourGame | null;
  /** This round's bye is yours. */
  bye: boolean;
}

export interface CupStandingRow extends CupPlayer {
  place: number;
  points: number;
  rounds: string[];
}

export interface CupGameRow {
  board: number;
  white: CupPlayer & { points: number };
  /** Null: a bye. */
  black: (CupPlayer & { points: number }) | null;
  result: string | null;
  code: string | null;
}

/** A prize as players see it: "checking" until it's paid (a person's look included), "void" for a struck player's. */
export interface CupPayout extends CupPlayer {
  place: number;
  coins: number;
  chest: boolean;
  /** The same for every payout of the event (events.ts payoutShown); missing while some are paid and some aren't. */
  status?: "checking" | "paid" | "void";
}

/** GET /api/events/:id */
export interface CupPage {
  now: number;
  event: CupSummary;
  /** Who's in (before it starts), else everyone who played. */
  players: (CupPlayer & { checkedIn: boolean })[];
  standings: CupStandingRow[] | null;
  /** The round shown's games (the round being played, or the last). */
  games: CupGameRow[];
  gamesRound: number;
  you: CupYou | null;
  /** Why you can't sign up (null: you may, or you're in). */
  refusal: string | null;
  payouts: CupPayout[] | null;
}

/** A prize you won, paid, whose notice you haven't closed. */
export interface CupPrizeNotice {
  event: string;
  place: number;
  coins: number;
  chest: boolean;
}

/** GET /api/events: the pop-up's and the Events card's. */
export interface CupList {
  now: number;
  /** The live or next event first, then the ones after it. */
  events: CupSummary[];
  you: Record<string, CupYou>;
  /** Why you can't sign up for the first (null: you may). */
  refusal: string | null;
  prizes: CupPrizeNotice[];
  /** Your secret chest: none, waiting to be opened, or opened. */
  chest: "none" | "ready" | "opened";
  paused: boolean;
}

/** One past event in Past winners: its date and its top 3 (or paid places). */
export interface CupPast {
  id: string;
  startsAt: number;
  status: CupStatus;
  top: CupPayout[];
}

/** The live window's board (the event's board 1; in the last round, the final). */
export interface CupFeatured {
  event: string;
  round: number;
  rounds: number;
  final: boolean;
  code: string;
  white: { name: string; points: number };
  black: { name: string; points: number };
  fen: string;
  lastMove: string | null;
  ply: number;
  result: string | null;
}
