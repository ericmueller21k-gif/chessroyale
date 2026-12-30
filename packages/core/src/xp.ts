import type { PlayCoins } from "./play-coins.ts";
import type { QuestPaid } from "./quests.ts";
import { COIN_BOOST, END_SCREEN, FORGE_CRATE_NAME, XP } from "./settings.ts";
import { BOOST_CRATE_NAME, CRATE_BONUS_NAME } from "./coin-boost.ts";

/**
 * XP and levels: the rules (XP in settings.ts; docs/decisions/2026-11-09-xp-rules.md). Pure: the server decides a game's XP with
 * these (server/xp.ts), and the app draws its box with them (components/XpResult.tsx), so the two never disagree.
 */

/** Why a game earned no XP. */
export type XpNone = "short" | "resigned" | "left" | "guest" | "test" | "banned" | "limit" | "paused" | "unchecked" | "missed" | "few";

/** What each reason says on the result screen, in plain words. */
export const XP_NONE_LINES: Readonly<Record<XpNone, string>> = {
  short: `No XP: the game ended before move ${XP.minMoves}.`,
  resigned: `No XP: you resigned before move ${XP.minMoves}.`,
  left: "No XP: you left the match.",
  guest: "Sign in to earn XP.",
  test: "No XP: test game.",
  banned: "No XP: this account is banned.",
  limit: "No XP: daily solo limit reached.",
  // (The kill switch PAUSE_REWARDS, Nov 9: nothing is granted while it's on; the game still plays and its result is kept.)
  paused: "Rewards are paused for a moment.",
  // (A solo result the server's check didn't take (Dec 3; SOLO_CHECK): no game came with it, or not a game of chess. An honest game on
  // an app from before the check, the once.)
  unchecked: "No XP: we couldn't check this game.",
  // (A 50 v 50, Dec 30: cut after missing more than half of your own turns; or under the minimum though the game itself reached it: a
  // Random opening's moves aren't yours, nor is a turn you missed.)
  missed: "No XP: you missed more than half of your turns.",
  few: `No XP: you played fewer than ${XP.minMoves} moves.`,
};
/** The daily reward's part in the box ("Daily reward +200"; Nov 9, phase 2). */
export const XP_DAILY = "Daily reward";
/** A solo game's time XP the daily cap (XP.soloMinutesPerDay) trimmed: its part's words. */
export const XP_SOLO_LIMIT = "Daily solo limit";
/** A private room's, by its own cap (XP.roomMinutesPerDay, Dec 23). */
export const XP_ROOM_LIMIT = "Daily limit";
export const isXpNone = (x: unknown): x is XpNone => typeof x === "string" && Object.hasOwn(XP_NONE_LINES, x);

/** One part of a game's XP ("12 min" +120, "Win" +50); a screen shows them through xpShownParts (never the minutes). */
export interface XpPart {
  label: string;
  xp: number;
}

/**
 * What a game paid beside its XP (Nov 9, phase 2): the daily reward's crate, and each paying level's crates and key (every 2nd level
 * since Nov 20; and every XP.bossCrateEvery-th level's boss crate to pick). `crate`: which series the crates are (XP.rewardCrate when paid); `levels`: the levels whose rewards this game
 * paid (a level reached before, while rewards were paused, is paid at the next counted game).
 */
export interface XpRewards {
  crate: string;
  /** The daily reward's crates (0: not today's first counted game of 15 moves). */
  daily: number;
  /** The daily reward's crate keys (Dec 3: a new account's first daily reward has XP.firstDailyKeys). Absent: none. */
  dailyKeys?: number;
  /** Crates and keys from levels, and boss crates to pick. */
  crates: number;
  keys: number;
  bossPicks: number;
  levels: number[];
  /**
   * How many of `crates` the Crate Bonus added (Nov 26; LEVEL_CRATE_BONUS: a paying level's crates twice). Absent: none. The card says
   * "+2 Winter Crates (Crate bonus)".
   */
  doubled?: number;
  /** Quests this game completed (Nov 9, phase 3): each one's XP (also in the box's "Quest" part), crates and keys. Absent: none. */
  quests?: QuestPaid[];
  /**
   * The levels this game reached whose rewards wait (SOLO_PAY.levelsWait, Dec 3: a game whose pay rests on one device's word): paid at
   * the next game that earns coins (server rewards.ts payLevels), not here. The card says so (rewardLines' `wait`). Absent: none.
   */
  wait?: LevelsWaiting;
  /**
   * The day streak's prizes (Dec 3; STREAK, core's streak.ts): a crate key on day 3 of each week, a boss crate to choose on day 7. The
   * streak's days they were for and what they gave: the day whose daily reward this game paid, and (a game that earns coins) up to
   * SOLO_PAY.waitingPerGame earlier days' that waited. Not in `keys` or `bossPicks`. With `wait`, a game whose pay rests on one device's
   * word: its day's prize isn't paid here but waits, as its levels do (SOLO_PAY.levelsWait), for the games that earn coins, within `wait`
   * of them (1: the next). Absent: none.
   */
  streak?: StreakPrizes;
}

/** Levels reached whose rewards wait for a later game (XpRewards.wait): which, and what they owe together. */
export interface LevelsWaiting {
  levels: number[];
  crates: number;
  keys: number;
  bossPicks: number;
  /**
   * How many games that earn coins paying them can take, when more than one (each pays SOLO_PAY.waitingPerGame of the levels owed,
   * lowest first, and these are the highest: server rewards.ts waitingLevels). Absent: the next one.
   */
  games?: number;
}

/** The day streak's prizes a game paid or left waiting (XpRewards.streak). */
export interface StreakPrizes {
  days: number[];
  keys: number;
  bossPicks: number;
  wait?: number;
}

/** A game's XP, as the result screen shows it: your XP before and after, the levels, its parts; or why there was none. */
export interface XpGrant {
  before: number;
  after: number;
  levelBefore: number;
  levelAfter: number;
  parts: XpPart[];
  none?: XpNone;
  /** What else it paid (phase 2): absent when nothing (and on every grant from before). */
  rewards?: XpRewards;
  /** Its coins (PLAY_COINS, Nov 25; play-coins.ts), paid with its XP: absent on a grant from before, and when rewards were paused. */
  coins?: PlayCoins;
}

/**
 * One level's rewards: on every XP.levelRewardEvery-th level (2, 4, 6, …: since Nov 20, when levels halved) XP.levelCrates crates and
 * XP.levelKeys keys, and on every XP.bossCrateEvery-th a boss crate to pick; nothing on the others (their level-up still pops).
 */
export function levelReward(level: number): { crates: number; keys: number; bossPicks: number } {
  const pays = level > 1 && level % XP.levelRewardEvery === 0;
  return { crates: pays ? XP.levelCrates : 0, keys: pays ? XP.levelKeys : 0, bossPicks: level > 1 && level % XP.bossCrateEvery === 0 ? 1 : 0 };
}

/** How often something comes by level, in plain words: "every level", "every other level", "every 20th level" (the FAQ, the Crates tab). */
export function everyLevel(n: number): string {
  if (n <= 1) return "every level";
  if (n === 2) return "every other level";
  return `every ${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")} level`;
}

/** Whether a grant's rewards hold anything. */
export const hasRewards = (r: XpRewards | undefined | null): r is XpRewards =>
  !!r && (r.daily > 0 || r.crates > 0 || r.keys > 0 || r.bossPicks > 0 || !!r.quests?.length || !!r.wait?.levels.length || !!(r.streak && (r.streak.keys || r.streak.bossPicks)));

/**
 * The card's line for levels whose rewards wait (XpRewards.wait; SOLO_PAY, Dec 3): "The crate and key from leveling up come with your next game
 * that earns full coins.", or "… come within your next 3 games that earn full coins." when paying them can take more (`games`; the review of
 * #1204, N1). Null: none wait.
 */
export function waitLine(w: LevelsWaiting | undefined): string | null {
  if (!w?.levels.length) return null;
  const things = [
    w.crates ? (w.crates === 1 ? "crate" : `${w.crates} crates`) : "",
    w.keys ? (w.keys === 1 ? "key" : `${w.keys} keys`) : "",
    w.bossPicks ? (w.bossPicks === 1 ? "boss crate" : `${w.bossPicks} boss crates`) : "",
  ].filter(Boolean);
  if (!things.length) return null;
  const list = things.length === 1 ? things[0]! : `${things.slice(0, -1).join(", ")} and ${things.at(-1)!}`;
  const one = things.length === 1 && w.crates + w.keys + w.bossPicks === 1;
  const when = (w.games ?? 1) > 1 ? `within your next ${w.games} games that earn full coins` : "with your next game that earns full coins";
  return `The ${list} from leveling up ${one ? "comes" : "come"} ${when}.`;
}

/**
 * The card's line for the day streak's prizes (XpRewards.streak, Dec 3): "Day 3 of your streak: +1 crate key", "Days 3 and 7 of your streak:
 * +1 crate key · +1 boss crate" (a game that earns coins paying earlier days' too), and one that waits (SOLO_PAY): "Day 7 of your streak: the
 * boss crate comes with your next game that earns full coins.", or "within your next 2 games that earn full coins" when more wait. Null: none.
 */
export function streakLine(s: StreakPrizes | undefined): string | null {
  if (!s?.days.length || !(s.keys || s.bossPicks)) return null;
  const list = (xs: readonly string[]) => (xs.length === 1 ? xs[0]! : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)!}`);
  const which = `${s.days.length === 1 ? "Day" : "Days"} ${list(s.days.map(String))} of your streak`;
  if (!s.wait) {
    const paid = [s.keys ? `+${s.keys} crate ${s.keys === 1 ? "key" : "keys"}` : "", s.bossPicks ? `+${s.bossPicks} boss ${s.bossPicks === 1 ? "crate" : "crates"}` : ""];
    return `${which}: ${paid.filter(Boolean).join(" · ")}`;
  }
  const things = [s.keys ? (s.keys === 1 ? "crate key" : `${s.keys} crate keys`) : "", s.bossPicks ? (s.bossPicks === 1 ? "boss crate" : `${s.bossPicks} boss crates`) : ""].filter(Boolean);
  const when = s.wait > 1 ? `within your next ${s.wait} games that earn full coins` : "with your next game that earns full coins";
  return `${which}: the ${list(things)} ${s.keys + s.bossPicks === 1 ? "comes" : "come"} ${when}.`;
}

/** "1 Winter Crate", "2 Winter Crates" (a crate's name without its series: "Winter Crate · Series 1" says "Winter Crate"). */
export function crateCount(n: number, name: string): string {
  const one = name.split(" · ")[0]!;
  return `${n} ${n === 1 ? one : `${one.replace(/Crate$/, "Crates")}`}`;
}

/**
 * A reward's lines, in plain words: "+1 Winter Crate", "+2 Winter Crates (Crate bonus)", "+1 crate key", "Choose your boss crate", and a
 * daily's drop (Nov 26): "+1 Coin Boost Crate", "Crate Bonus: your next 5 level-ups that give crates give double crates" (only the
 * levels that pay crates use one: the review of #966's m3).
 */
export function rewardLines(r: XpRewards, crateName: string): { daily: string | null; level: string | null; pick: string | null; quests: string[]; drops: string[]; streak: string | null } {
  const things = (crates: number, keys: number, doubled = 0) =>
    [crates ? `+${crateCount(crates, crateName)}${doubled > 0 ? " (Crate bonus)" : ""}` : "", keys ? `+${keys} crate ${keys === 1 ? "key" : "keys"}` : ""].filter(Boolean);
  const level = things(r.crates, r.keys, r.doubled).join(" · ");
  const done = r.quests ?? [];
  const boost = done.reduce((n, q) => n + (q.boost ?? 0), 0);
  const bonus = done.reduce((n, q) => n + (q.crateBonus ?? 0), 0);
  // (The day streak's boss crate, paid: the pick line's too. One that waits isn't yours to choose yet.)
  const picks = r.bossPicks + (r.streak && !r.streak.wait ? r.streak.bossPicks : 0);
  return {
    // (A new account's first daily has its key too, Dec 3: "+1 Winter Crate · +1 crate key".)
    daily: r.daily ? things(r.daily, r.dailyKeys ?? 0).join(" · ") : null,
    level: level || null,
    pick: picks ? (picks === 1 ? "Choose your boss crate" : `Choose your ${picks} boss crates`) : null,
    streak: streakLine(r.streak),
    // (Phase 3: "Quest done: Boss Hunter +300 XP · +1 Winter Crate"; "+300 XP" never split over two lines.)
    // (The Item Forger's, Dec 17: "… · +1 Forge · +1 Forge Crate".)
    quests: done.map((q) => [`Quest done: ${q.name} +${q.xp.toLocaleString("en-US")}\u00a0XP`, ...things(q.crates, q.keys), ...forgeThings(q.forges ?? 0, q.forgeCrates ?? 0)].join(" · ")),
    drops: [
      ...(boost ? [`+${boost} ${BOOST_CRATE_NAME}${boost === 1 ? "" : "s"}: open ${boost === 1 ? "it" : "one"} in Crates for ${COIN_BOOST.multiplier}x coins over ${COIN_BOOST.minutes} minutes of play`] : []),
      ...(bonus ? [`${CRATE_BONUS_NAME}: your next ${bonus} level-ups that give crates give double crates`] : []),
    ],
  };
}

/** The Item Forger's rewards in a quest's line (Dec 17): "+1 Forge", "+1 Forge Crate". */
const forgeThings = (forges: number, crates: number): string[] =>
  [forges ? `+${forges} ${forges === 1 ? "Forge" : "Forges"}` : "", crates ? `+${crates} ${FORGE_CRATE_NAME}${crates === 1 ? "" : "s"}` : ""].filter(Boolean);

/** A reward's drops from daily quests (Nov 26): Coin Boost Crates and the Crate Bonus's level-ups. */
export function rewardDrops(r: XpRewards | null | undefined): { boost: number; bonus: number } {
  const done = r?.quests ?? [];
  return { boost: done.reduce((n, q) => n + (q.boost ?? 0), 0), bonus: done.reduce((n, q) => n + (q.crateBonus ?? 0), 0) };
}

/** A grant's rewards from what's stored (JSON), or none: anything unreadable reads as none. */
export function readRewards(x: unknown): XpRewards | undefined {
  let v: unknown = x;
  if (typeof x === "string") {
    try {
      v = JSON.parse(x);
    } catch {
      return undefined;
    }
  }
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const n = (k: string) => (typeof o[k] === "number" && Number.isInteger(o[k]) && (o[k] as number) >= 0 ? (o[k] as number) : 0);
  const r: XpRewards = {
    crate: typeof o.crate === "string" ? o.crate : XP.rewardCrate,
    daily: n("daily"),
    crates: n("crates"),
    keys: n("keys"),
    bossPicks: n("bossPicks"),
    levels: Array.isArray(o.levels) ? o.levels.filter((l): l is number => typeof l === "number" && Number.isInteger(l) && l > 1) : [],
  };
  const whole = (x: unknown) => (typeof x === "number" && Number.isInteger(x) && x >= 0 ? x : 0);
  const quests = Array.isArray(o.quests)
    ? o.quests.flatMap((q: unknown) => {
        if (!q || typeof q !== "object") return [];
        const v = q as Record<string, unknown>;
        if (typeof v.quest !== "string" || typeof v.name !== "string") return [];
        // (A daily's drop, Nov 26: kept only when there was one.)
        const drop = { ...(whole(v.boost) ? { boost: whole(v.boost) } : {}), ...(whole(v.crateBonus) ? { crateBonus: whole(v.crateBonus) } : {}) };
        // (The Item Forger's, Dec 17.)
        const forge = { ...(whole(v.forges) ? { forges: whole(v.forges) } : {}), ...(whole(v.forgeCrates) ? { forgeCrates: whole(v.forgeCrates) } : {}) };
        return [{ quest: v.quest, name: v.name, xp: whole(v.xp), crates: whole(v.crates), keys: whole(v.keys), ...drop, ...forge }];
      })
    : [];
  if (quests.length) r.quests = quests;
  if (n("doubled")) r.doubled = n("doubled");
  if (n("dailyKeys")) r.dailyKeys = n("dailyKeys");
  // (Levels whose rewards wait, Dec 3: kept only when there are some.)
  const w = (o.wait ?? null) as Record<string, unknown> | null;
  const waiting = w && typeof w === "object" && Array.isArray(w.levels) ? w.levels.filter((l): l is number => typeof l === "number" && Number.isInteger(l) && l > 1) : [];
  if (waiting.length) {
    r.wait = { levels: waiting, crates: whole(w!.crates), keys: whole(w!.keys), bossPicks: whole(w!.bossPicks) };
    if (whole(w!.games) > 1) r.wait.games = whole(w!.games);
  }
  // (The day streak's prizes, Dec 3: kept only when they're something.)
  const st = o.streak && typeof o.streak === "object" ? (o.streak as Record<string, unknown>) : null;
  const days = st && Array.isArray(st.days) ? st.days.filter((d): d is number => typeof d === "number" && Number.isInteger(d) && d > 0) : [];
  if (st && days.length && (whole(st.keys) || whole(st.bossPicks))) {
    r.streak = { days, keys: whole(st.keys), bossPicks: whole(st.bossPicks) };
    if (whole(st.wait) > 0) r.streak.wait = whole(st.wait);
  }
  return hasRewards(r) ? r : undefined;
}

/** Your level at this much XP: 1 at 0, one more every XP.perLevel, no top. */
export const levelOf = (xp: number): number => 1 + Math.floor(Math.max(0, xp) / XP.perLevel);
/** XP into your level, and the share of it done (0 to just under 1). */
export const xpInLevel = (xp: number): number => Math.max(0, xp) % XP.perLevel;
export const levelProgress = (xp: number): number => xpInLevel(xp) / XP.perLevel;

/** What the server knows of one player's game (every fact its own: the match room's, or its clock's). */
export interface XpFacts {
  /** Your time in the game, ms. */
  ms: number;
  /** Your own moves that went in. */
  moves: number;
  won: boolean;
  /** The share of the win bonus this game pays (0 to 1; pairWinShare). Absent: all of it. */
  winShare?: number;
  /** You resigned (a game under the minimum then says so). */
  resigned?: boolean;
  /** A 50 v 50 cut you while it played on: the turns of your own you had until then (picked or missed). Absent: not cut. */
  cutTurns?: number;
  /** The game itself reached move XP.minMoves, so its line never says it ended before it. Known where everyone plays one board (50 v 50, raids). */
  pastMin?: boolean;
  /** You left: gone too long, idle, removed (the match room's `abandoned`). */
  abandoned?: boolean;
  /** A guest, where sign-in is set up. */
  guest?: boolean;
  /** A test switch or control touched the game. */
  test?: boolean;
  banned?: boolean;
  /** A solo result the server's check didn't take (Dec 3, SOLO_CHECK: no game came with it, or not a game of chess): nothing at all. */
  unchecked?: boolean;
}

/** One turn of yours as a game's record keeps it (the app's MoveRecord): your pick (null: none), and why there was none. */
export interface OwnTurn {
  move: unknown;
  /** You called the God King to play this turn's move (a boss battle): your turn, with no pick of your own. */
  abstained?: boolean;
  /** Hollow's dark ended your turn at your last wrong try: your turn, with no pick that went in. */
  darkOut?: boolean;
}

/** A turn you took: you picked, called the God King to play it, or tried into Hollow's dark until it ended your turn. Not a miss. */
export const tookTurn = (t: OwnTurn): boolean => t.move !== null || !!t.abstained || !!t.darkOut;

/**
 * Your own moves in a game's record, for XP's minimum (XpFacts.moves) and every count like it (the daily reward's, the Welcome
 * Crate's, a town challenge's "in 12 moves"): each turn you took (tookTurn). A turn the God King played because you called him is
 * yours (Eric, Nov 21: a floor won on move 12 with 3 calls said "No XP: the game ended before move 10"); a turn you missed isn't.
 * Online, the match room counts the same (server lobby.ts `lock`). docs/decisions/2026-11-21-xp-king-turns.md.
 */
export const ownMoves = (turns: readonly OwnTurn[]): number => turns.filter(tookTurn).length;

/** A game's XP before any cap: none and why, or its whole minutes, time XP and win XP. */
export type GameXp = { none: XpNone } | { none?: undefined; minutes: number; time: number; win: number };

/** The rules of one game's XP (settings: XP). */
export function gameXp(f: XpFacts): GameXp {
  if (f.guest) return { none: "guest" };
  if (f.banned) return { none: "banned" };
  if (f.test) return { none: "test" };
  if (f.unchecked) return { none: "unchecked" };
  if (f.abandoned) return { none: "left" };
  if (!(f.moves >= XP.minMoves)) {
    // (Cut from a 50 v 50, Dec 30: that's finishing it for someone who answered at least half of the turns they had.)
    const cut = f.cutTurns !== undefined;
    if (cut && !(f.moves > 0 && f.moves * 2 >= f.cutTurns!)) return { none: "missed" };
    if (!cut) return { none: f.pastMin ? "few" : f.resigned ? "resigned" : "short" };
  }
  const minutes = Math.min(XP.maxMinutes, Math.floor(Math.max(0, f.ms) / 60_000));
  return { minutes, time: minutes * XP.perMinute, win: f.won ? Math.round(XP.win * (f.winShare ?? 1)) : 0 };
}

/**
 * The box's parts: the time ("12 min"), then the win; a win the cap held back says so, at +0. `timePaid`: the time XP actually paid
 * when a cap (solo's daily minutes) trimmed it: "Daily solo limit" at what was left (+0 for none); a held-back win's +0 is then left
 * out, so the line fits a 320 px phone ("Daily solo limit +300 · Win (paid once today) +0" doesn't). `limit`: the cap's words.
 */
export function xpParts(g: Exclude<GameXp, { none: XpNone }>, winPaid = true, timePaid = g.time, limit = XP_SOLO_LIMIT): XpPart[] {
  const paid = Math.max(0, Math.min(g.time, timePaid));
  const trimmed = !!g.time && paid < g.time;
  const time = !g.time ? [] : trimmed ? [{ label: limit, xp: paid }] : [{ label: `${g.minutes} min`, xp: g.time }];
  return [...time, ...(g.win && (winPaid || !trimmed) ? [winPaid ? { label: "Win", xp: g.win } : { label: "Win (paid once today)", xp: 0 }] : [])];
}

/**
 * The parts as a screen shows them (Eric, Nov 9: "remove the 12 min, we dont want players to know they could just stall to get more
 * XP"): never the time's part; a daily limit as its words alone (no number: its XP is time XP); the win's as it is. The
 * total ("+N XP") still counts them all. `xp` null: no number shown. `of`: the part's index in `parts` (its share of the fill).
 */
export function xpShownParts(parts: readonly XpPart[]): { label: string; xp: number | null; of: number }[] {
  return parts.flatMap((p, of) => (/^\d+ min$/.test(p.label) ? [] : [{ label: p.label, xp: p.label === XP_SOLO_LIMIT || p.label === XP_ROOM_LIMIT ? null : p.xp, of }]));
}

/** A grant as the screen shows it, from your XP before and the parts (or the reason there was none). */
export function xpGrant(before: number, parts: readonly XpPart[], none?: XpNone, rewards?: XpRewards): XpGrant {
  const after = before + (none ? 0 : parts.reduce((s, p) => s + p.xp, 0));
  const paid = !none && hasRewards(rewards) ? { rewards } : {};
  return { before, after, levelBefore: levelOf(before), levelAfter: levelOf(after), parts: none ? [] : [...parts], ...(none ? { none } : {}), ...paid };
}

/** The XP day (the win caps): it starts at XP.dayStartUtcHour UTC. Answers when the day holding `t` began. */
export function xpDayStart(t: number): number {
  const shift = XP.dayStartUtcHour * 3_600_000;
  return Math.floor((t - shift) / 86_400_000) * 86_400_000 + shift;
}

/** One stretch of the bar: a level's fill from one share to another (the bar empties between stretches: a level-up). */
export interface XpStretch {
  level: number;
  from: number;
  to: number;
}

/** How the bar moves from `before` to `after`: one stretch per level it passes through (a level-up ends a stretch at 1). */
export function xpStretches(before: number, after: number): XpStretch[] {
  const a = Math.max(0, before);
  const b = Math.max(a, after);
  const out: XpStretch[] = [];
  for (let level = levelOf(a); ; level++) {
    const start = (level - 1) * XP.perLevel;
    const end = level * XP.perLevel;
    const from = (Math.max(a, start) - start) / XP.perLevel;
    if (b < end) {
      out.push({ level, from, to: (b - start) / XP.perLevel });
      return out;
    }
    out.push({ level, from, to: 1 });
    // (Exactly on a level's end: the next level shows, empty.)
    if (b === end) {
      out.push({ level: level + 1, from: 0, to: 0 });
      return out;
    }
  }
}

/** How long the box's fill takes for a gain (ms): XP.fillMs, longer for more XP, between its two ends. */
export function xpFillMs(gain: number): number {
  const { min, max } = XP.fillMs;
  return gain <= 0 ? 0 : Math.round(min + (max - min) * Math.min(1, gain / XP.perLevel));
}

/**
 * The pitch (Hz) of an end screen ping once `xpSoFar` XP has been counted (END_SCREEN.ping): it follows the XP counted, not the
 * game's share, easing up to its top and holding there. `count`: the count-up's (lower).
 */
export function xpPingHz(xpSoFar: number, count = false): number {
  const { hz, semitones, topXp, holdMs, countRatio } = END_SCREEN.ping;
  const fullAt = topXp * (1 - holdMs / END_SCREEN.fillMs.max);
  const r = Math.max(0, Math.min(1, xpSoFar / fullAt));
  return hz * 2 ** (((1 - (1 - r) ** 2) * semitones) / 12) * (count ? countRatio : 1);
}

/**
 * Where the box is at `t` ms into its fill (`ms` long, `xpFillMs`): the XP counted so far, the level shown and its bar's share. The
 * XP rises at an even pace (eased at the ends), so the bar never jumps: a level-up reaches the end, then starts again from empty.
 */
export function xpAt(before: number, after: number, t: number, ms = xpFillMs(after - before)): { xp: number; level: number; share: number } {
  const gain = Math.max(0, after - before);
  const k = ms <= 0 || t >= ms ? 1 : t <= 0 ? 0 : t / ms;
  // (Ease in and out: smooth at both ends, never backwards.)
  const eased = k * k * (3 - 2 * k);
  const xp = before + gain * eased;
  const shown = Math.round(xp);
  // (At a level's exact end mid-fill, the bar shows it full; it empties only as the next XP comes.)
  const full = shown > before && shown % XP.perLevel === 0 && shown < after;
  return full ? { xp: shown, level: levelOf(shown) - 1, share: 1 } : { xp: shown, level: levelOf(xp), share: levelProgress(xp) };
}
