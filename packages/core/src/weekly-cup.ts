import { WEEKLY_CUP, WEEKLY_CUP_TEXT } from "./settings.ts";
import { BOSS_CRATES, ITEM_COLORS, ITEM_DEFS, isHunchess, itemDef, rollBlemish, type CrateRoll } from "./crates.ts";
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

/** Rounds for a field: `rounds`, and one more from each of `moreRoundsFrom` (so one player can still come out on top). */
export function roundsFor(players: number, s: Cup = WEEKLY_CUP): number {
  return s.rounds + s.moreRoundsFrom.filter((n) => players >= n).length;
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
function mustHave(p: SwissPlayer): SwissColor | null {
  const n = p.colors.length;
  const diff = p.colors.filter((c) => c === "w").length - p.colors.filter((c) => c === "b").length;
  if (diff >= 2 || (n >= 2 && p.colors[n - 1] === "w" && p.colors[n - 2] === "w")) return "b";
  if (diff <= -2 || (n >= 2 && p.colors[n - 1] === "b" && p.colors[n - 2] === "b")) return "w";
  return null;
}

/** The color a player would like (fewer of it so far, else the other from their last), or null (none yet). */
function wouldLike(p: SwissPlayer): SwissColor | null {
  const diff = p.colors.filter((c) => c === "w").length - p.colors.filter((c) => c === "b").length;
  if (diff > 0) return "b";
  if (diff < 0) return "w";
  const last = p.colors[p.colors.length - 1];
  return last ? (last === "w" ? "b" : "w") : null;
}

/** Ranked order: points, then seed, then id (so equal seeds still sort the same way everywhere). */
const byRank = (a: SwissPlayer, b: SwissPlayer) => b.points - a.points || b.seed - a.seed || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * White and Black for `a` (ranked above) and `b`: a color one must have wins; then the stronger wish (by how far off balance they are);
 * then the higher-ranked player's wish; with no history (round 1), the higher-ranked player has White on odd boards and Black on even.
 * Null: both must have the same color.
 */
function colorsFor(a: SwissPlayer, b: SwissPlayer, board: number): { white: string; black: string } | null {
  const ma = mustHave(a);
  const mb = mustHave(b);
  if (ma && mb && ma === mb) return null;
  const aWhite = (() => {
    if (ma) return ma === "w";
    if (mb) return mb === "b";
    const la = wouldLike(a);
    const lb = wouldLike(b);
    if (la && lb && la !== lb) return la === "w";
    if (la && !lb) return la === "w";
    if (lb && !la) return lb === "b";
    if (la && lb) {
      const off = (p: SwissPlayer) => Math.abs(p.colors.filter((c) => c === "w").length - p.colors.filter((c) => c === "b").length);
      if (off(a) !== off(b)) return off(a) > off(b) ? la === "w" : lb === "b";
      return la === "w";
    }
    return board % 2 === 1;
  })();
  return aWhite ? { white: a.id, black: b.id } : { white: b.id, black: a.id };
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

/** The rules a pairing keeps: no rematch, colors possible. Relaxed in that order only when no pairing keeps them (a tiny field). */
interface Strict {
  rematch: boolean;
  colors: boolean;
}

function solve(rest: readonly SwissPlayer[], strict: Strict, budget: { n: number }): { a: SwissPlayer; b: SwissPlayer }[] | null {
  if (!rest.length) return [];
  if (--budget.n < 0) return null;
  const p = rest[0]!;
  for (const q of candidates(rest)) {
    if (strict.rematch && p.met.includes(q.id)) continue;
    if (strict.colors && colorsFor(p, q, 1) === null) continue;
    const left = rest.filter((x) => x !== p && x !== q);
    const tail = solve(left, strict, budget);
    if (tail) return [{ a: p, b: q }, ...tail];
    if (budget.n < 0) return null;
  }
  return null;
}

/** Steps the search may take before it relaxes a rule (a big field almost never needs more than its own size). */
const BUDGET = 200_000;

/**
 * A round's pairs and its bye. With an odd number, the bye goes to the lowest-ranked player who hasn't had one and whose sitting out
 * leaves a pairing that keeps the rules. Pairs are boards in ranked order (board 1 the top pair).
 */
export function pairRound(players: readonly SwissPlayer[]): SwissPairs {
  const ranked = [...players].sort(byRank);
  if (ranked.length < 2) return { pairs: [], bye: ranked[0]?.id ?? null };
  const tries: Strict[] = [
    { rematch: true, colors: true },
    { rematch: true, colors: false },
    { rematch: false, colors: false },
  ];
  for (const strict of tries) {
    const byes: (SwissPlayer | null)[] = ranked.length % 2 ? [...ranked].reverse().sort((a, b) => Number(a.hadBye) - Number(b.hadBye)) : [null];
    for (const bye of byes) {
      const left = bye ? ranked.filter((x) => x !== bye) : ranked;
      const found = solve(left, strict, { n: BUDGET });
      if (!found) continue;
      const pairs = found.map(({ a, b }, i) => colorsFor(a, b, i + 1) ?? { white: a.id, black: b.id });
      return { pairs, bye: bye?.id ?? null };
    }
  }
  // (Unreachable: with every rule relaxed any even list pairs. Kept so a bug can't stall a round.)
  const left = ranked.length % 2 ? ranked.slice(0, -1) : ranked;
  const pairs: { white: string; black: string }[] = [];
  for (let i = 0; i + 1 < left.length; i += 2) pairs.push({ white: left[i]!.id, black: left[i + 1]!.id });
  return { pairs, bye: ranked.length % 2 ? ranked[ranked.length - 1]!.id : null };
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
 * opponents' points without the lowest), Buchholz, Sonneborn-Berger, games won over the board, then the game between two tied players. An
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
  rows.sort((a, b) => {
    const l = level(a, b);
    if (l) return l;
    const h = between(a.id, b.id);
    if (h !== null && h !== 0.5) return h === 1 ? -1 : 1;
    return b.seed - a.seed || (a.id < b.id ? -1 : 1);
  });
  // (Places: a player shares the place above only when level on everything, the game between them too.)
  const out: Standing[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const prev = out[i - 1];
    const same = prev && level(rows[i - 1]!, r) === 0 && (between(rows[i - 1]!.id, r.id) ?? 0.5) === 0.5;
    out.push({ id: r.id, points: r.points, cut1: r.cut1, buchholz: r.buchholz, sb: r.sb, wins: r.wins, rounds: r.rounds, place: same ? prev.place : i + 1, tied: 1 });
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
 * cover (only the paid ones), evenly, rounded up to a whole coin. Everyone sharing 1st gets the chest.
 */
export function prizesFor(rows: readonly Standing[], paid: number, s: Cup = WEEKLY_CUP): Prize[] {
  const out: Prize[] = [];
  for (const r of rows) {
    if (r.place > paid) continue;
    let pot = 0;
    for (let p = r.place; p < r.place + r.tied && p <= paid; p++) pot += s.prizes[p - 1] ?? 0;
    out.push({ id: r.id, place: r.place, coins: Math.ceil(pot / r.tied), chest: r.place === 1 });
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
  /** Banned, pooled, in a review, or linked to a pooled account (fair play): never named on screen. */
  held: boolean;
  now: number;
}

/** Why an account can't enter (the line a player reads), or null: it may. */
export function entryRefusal(f: EntryFacts, s: Cup = WEEKLY_CUP): string | null {
  if (!f.signedIn) return WEEKLY_CUP_TEXT.guest;
  if (!f.country || !s.countries.includes(f.country.toUpperCase())) return WEEKLY_CUP_TEXT.region;
  if (f.held) return WEEKLY_CUP_TEXT.ineligible;
  if (f.now - f.createdAt < s.minAccountDays * DAY) return WEEKLY_CUP_TEXT.young(s.minAccountDays);
  if (f.ratedGames < s.minRatedGames) return WEEKLY_CUP_TEXT.games(f.ratedGames, s.minRatedGames);
  return null;
}

// ---------------- The winner's secret chest ----------------

/**
 * The rides the secret chest can give (Eric, Dec 3: one random ride; the director: one the winner doesn't own yet, normal colors): every
 * ride in its usual colors, never a HunChess colorway, and never an admins-first boss's ride while its boss is admins first (as the
 * Welcome Crate's list: welcomeRide).
 */
export function cupChestRides(): string[] {
  return ITEM_DEFS.filter((d) => d.slot === "ride" && !isHunchess(d.id) && !adminFirst({ id: BOSS_CRATES.find((c) => c.ride === d.id)?.boss ?? "" })).map((d) => d.id);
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
  status: "checking" | "paid" | "void";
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
