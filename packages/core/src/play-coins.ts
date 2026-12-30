import { PLAY_COINS, SOLO_PAY, XP } from "./settings.ts";
import { isXpNone, XP_NONE_LINES, type GameXp, type XpGrant, type XpNone } from "./xp.ts";
import { boostTimes, type BoostPaid } from "./coin-boost.ts";

/**
 * Play coins (Eric, Nov 18; the payments design's section 6, docs/decisions/2026-11-17-payments-design.md; PLAY_COINS in
 * settings.ts; docs/decisions/2026-11-25-play-coins.md): the rules, pure. The server pays them with a game's XP, in the same batch
 * (server/xp.ts grantXp), from its own facts and the day's totals in the ledger; `scripts/coin-report.ts` runs them over a day's play.
 */

/**
 * A game whose pay rests on one device's word (SOLO_PAY, Dec 3): a result the device reported (`device`), a Boss Battle party's room
 * (`party`: only friends, nobody to check the boss), a Battle Tower party's floor (`tower`, Dec 4: its party can be strangers), a boss
 * raid's room with one person in it (`alone`), or the Hidden Boss's room (`room`, Dec 4: four players from the town, his first phase on
 * the host's device alone, until our server plays it). No boss token, the levels it reaches pay at the next game a room records, and its
 * coins come from a small allowance all of them share: SOLO_PAY.coinsPerDay an XP day (Dec 5), by the solo rule, with no bonus.
 */
export type SoloPay = "device" | "party" | "alone" | "room" | "tower";
export const isSoloPay = (x: unknown): x is SoloPay => x === "device" || x === "party" || x === "alone" || x === "room" || x === "tower";

/** Why a game paid no coins: XP's reasons for no XP minutes, SOLO_PAY's kinds, or fair play holding the player (in review or banned). */
export type CoinNone = XpNone | SoloPay | "held";

/** The result facts the server already has, for the bonus (each the server's own: the match room's, the duel's, the bracket's). */
export interface CoinResult {
  /** XP's win, as XP paid it (its caps: a friends' lobby pays it once an XP day per opponent). Never a Squads lobby's (its placement pays). */
  won?: boolean;
  /** A ranked 1 v 1 draw. */
  draw?: boolean;
  /** The share of the win's or draw's bonus this game pays (XpFacts.winShare). Absent: all of it. */
  winShare?: number;
  /** One of the first PLAY_COINS.crowdTopPlaces rows of your team's 50 v 50 scoreboard at the end. */
  crowdTop?: boolean;
  /** Squads: your squad's placement (1st, 2nd, 3rd-4th, 5th-8th). */
  squads?: 1 | 2 | 3 | 5;
}

/** One game, as the rules need it. */
export interface CoinGame {
  /** The game's XP before any cap (core's gameXp from the server's facts): its minutes, or why none. The same eligibility as XP's. */
  xp: GameXp;
  /** The minutes XP paid, where a cap trimmed them (a solo game's XP.soloMinutesPerDay). Default: the game's own. */
  paidMinutes?: number;
  /**
   * The device's word stood: a solo game, or an online one that rested on one device's word (XP's "solo" cap). Only the minutes XP
   * paid, with no minimum of 1, and no bonus.
   */
  solo?: boolean;
  /** Fair play is holding the player (in review, or banned): no coins (XP still decides its own). */
  held?: boolean;
  result?: CoinResult;
  /**
   * Its pay rests on one device's word (SOLO_PAY): its play coins come from the day's SOLO_PAY.coinsPerDay (the solo rule, no bonus);
   * with 0 there, none, and this says why.
   */
  soloPay?: SoloPay;
}

/** The XP day's coins so far: play coins, and the bonus paid (after the steps). */
export interface CoinDay {
  play: number;
  bonus: number;
  /** The coins the day's games on one device's word paid (SOLO_PAY.coinsPerDay's share used; Dec 5). Apart from `play`. */
  solo?: number;
}

/** One part of a game's bonus, as earned (before the day's steps): "Win" 15, "Top 3" 10, "1st place" 40. */
export interface CoinPart {
  label: string;
  coins: number;
}

/** A game's coins: what it paid, why none, and where the day stands after it. */
export interface PlayCoins {
  /** Play coins paid (the minutes', under the day's PLAY_COINS.perDay). */
  play: number;
  /** Bonus paid (the parts' sum after the day's steps). */
  bonus: number;
  /** The bonus as earned, part by part, before the steps (their sum is `bonus` only in the first step). */
  parts: CoinPart[];
  /**
   * The step of PLAY_COINS.bonusSteps the bonus fell in (where the day's earned bonus stood as this game's began): 0 in full, 1 at
   * half, 2 at a quarter, bonusSteps.length past them (none paid). Null: no bonus earned.
   */
  step: number | null;
  /** The XP day's totals after this game (for "Play today 186/300"). */
  today: CoinDay;
  none?: CoinNone;
  /**
   * A game whose pay rests on one device's word (SOLO_PAY, Dec 5): its kind, when its coins came from the day's SOLO_PAY.coinsPerDay
   * (`play`, maybe 0 once the day's are used; `today.solo` where the day stands). The strip's line and its (i) say so.
   */
  soloPay?: SoloPay;
  /**
   * With `soloPay`: our server played its boss (Santa's and the Abominable Snowman's matches, Dec 24), so the strip has no (i), whose
   * reason is a boss a player's device moves. A field of its own: an app from before knows only the kinds above.
   */
  refereed?: true;
  /**
   * The coin boost's part of this game (Nov 26; COIN_BOOST, coin-boost.ts): the extra coins paid beside `play` and `bonus` (which stay
   * the base: the day's caps count them), the boost minutes it used and those left after it. Absent: not boosted.
   */
  boost?: BoostPaid;
}

/** The bonus paid for `earned` bonus coins in a day (cumulative), by the steps: continuous, never past the last step's total. */
export function bonusPaidAt(earned: number, steps = PLAY_COINS.bonusSteps): number {
  let paid = 0;
  let from = 0;
  for (const st of steps) {
    paid += Math.max(0, Math.min(earned, st.upTo) - from) * Math.max(0, st.rate);
    if (earned <= st.upTo) break;
    from = st.upTo;
  }
  return paid;
}

/** The most bonus a day can pay (300 by the design's steps). */
export const bonusMax = (steps = PLAY_COINS.bonusSteps): number => Math.floor(bonusPaidAt(steps.at(-1)?.upTo ?? 0, steps));

/** The earned bonus a day's paid bonus stands for (bonusPaidAt's inverse); Infinity past the steps (nothing more pays). */
export function bonusEarnedAt(paid: number, steps = PLAY_COINS.bonusSteps): number {
  let sum = 0;
  let from = 0;
  for (const st of steps) {
    const rate = Math.max(0, st.rate);
    const top = sum + (st.upTo - from) * rate;
    if (paid < top) return rate > 0 ? from + (paid - sum) / rate : from;
    sum = top;
    from = st.upTo;
  }
  return Infinity;
}

/** Which step the next bonus coin is paid at, with `paid` bonus paid today (bonusSteps.length: past them). */
export function bonusStep(paid: number, steps = PLAY_COINS.bonusSteps): number {
  const e = bonusEarnedAt(paid, steps);
  const i = steps.findIndex((st) => e < st.upTo);
  return i < 0 ? steps.length : i;
}

/**
 * A game's bonus paid, with `paid` bonus already paid today: the day's paid total moves from `paid` to the steps' value at the
 * earned bonus it stands for plus `earned`, rounded (half up). So a game's share is its bonus at the steps' rates from where the day's
 * paid total stands, to within half a coin (a win: 15, then 8 for 7.5, then 4 for 3.75), and the day never passes bonusMax. The
 * rounding isn't carried over (the paid total is the only state): over a day the paid total can run a few coins off the steps' exact
 * curve at the bonus earned, most with many small bonuses (only wins: 300 at the 35th, where the exact curve takes about 37; only
 * draws: up to 16.5 ahead midway, 300 at the 113th, the curve's 110th). The review's m4, Nov 25.
 */
export function bonusFor(paid: number, earned: number, steps = PLAY_COINS.bonusSteps): number {
  const max = bonusMax(steps);
  const p = Math.max(0, Math.floor(paid));
  if (earned <= 0 || p >= max) return 0;
  const to = Math.min(max, Math.round(bonusPaidAt(bonusEarnedAt(p, steps) + earned, steps)));
  return Math.max(0, to - p);
}

/** The play coins a game's minutes earn before the day's cap: `perMinute` a minute, rounded, at least 1 online (none for solo's 0). */
export function playCoinsFor(minutes: number, solo = false, s = PLAY_COINS): number {
  const n = Math.round(s.perMinute * Math.max(0, minutes));
  return solo ? n : Math.max(1, n);
}

const SQUADS_PLACE: Readonly<Record<1 | 2 | 3 | 5, string>> = { 1: "1st place", 2: "2nd place", 3: "3rd-4th place", 5: "5th-8th place" };

/** A game's bonus parts as earned (none for a game the device's word decided). */
export function coinParts(r: CoinResult | undefined, solo = false, s = PLAY_COINS): CoinPart[] {
  if (!r || solo) return [];
  const parts: CoinPart[] = [];
  const share = (coins: number) => Math.round(coins * (r.winShare ?? 1));
  if (r.squads) parts.push({ label: SQUADS_PLACE[r.squads], coins: s.bonus.squads[r.squads] });
  else if (r.won) parts.push({ label: "Win", coins: share(s.bonus.win) });
  if (r.draw && !r.won && !r.squads) parts.push({ label: "Draw", coins: share(s.bonus.draw) });
  if (r.crowdTop) parts.push({ label: `Top ${s.crowdTopPlaces}`, coins: s.bonus.crowdTop3 });
  return parts.filter((p) => p.coins > 0);
}

/**
 * One game's coins (PLAY_COINS): none for a game XP gives no minutes (its reasons) or a player fair play holds; else its play
 * coins under the day's `perDay` and its bonus by the day's steps. `day`: the XP day's totals before this game.
 */
export function gameCoins(g: CoinGame, day: CoinDay, s = PLAY_COINS, sp: { coinsPerDay: number } = SOLO_PAY): PlayCoins {
  const today: CoinDay = { play: Math.max(0, day.play), bonus: Math.max(0, day.bonus), ...(g.soloPay ? { solo: Math.max(0, day.solo ?? 0) } : {}) };
  // (XP's reason first, else SOLO_PAY's kind while its allowance is off, else fair play's hold: one check, which also tells the type the
  // game has minutes past it.)
  const off = g.soloPay && sp.coinsPerDay <= 0 ? g.soloPay : undefined;
  if (g.xp.none !== undefined || off || g.held) return { play: 0, bonus: 0, parts: [], step: null, today, none: g.xp.none ?? off ?? "held" };
  const minutes = Math.max(0, Math.min(g.xp.minutes, g.paidMinutes ?? g.xp.minutes));
  // (A game on one device's word, Dec 5: play coins by the solo rule from the day's small allowance, apart from the day's perDay; no bonus.)
  if (g.soloPay) {
    const play = Math.max(0, Math.min(playCoinsFor(minutes, true, s), sp.coinsPerDay - today.solo!));
    return { play, bonus: 0, parts: [], step: null, today: { ...today, solo: today.solo! + play }, soloPay: g.soloPay };
  }
  const solo = !!g.solo;
  const play = Math.max(0, Math.min(playCoinsFor(minutes, solo, s), s.perDay - today.play));
  const parts = coinParts(g.result, solo, s);
  const earned = parts.reduce((n, p) => n + p.coins, 0);
  const bonus = bonusFor(today.bonus, earned, s.bonusSteps);
  return {
    play,
    bonus,
    parts,
    step: earned > 0 ? bonusStep(today.bonus, s.bonusSteps) : null,
    today: { play: today.play + play, bonus: today.bonus + bonus },
  };
}

/** A game's coins as stored (JSON on its result row), or none: anything unreadable reads as none. */
export function readPlayCoins(x: unknown): PlayCoins | undefined {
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
  const whole = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : 0);
  const t = (o.today ?? {}) as Record<string, unknown>;
  const parts = Array.isArray(o.parts)
    ? o.parts.flatMap((p: unknown) => {
        const q = (p ?? {}) as Record<string, unknown>;
        return typeof q.label === "string" ? [{ label: q.label, coins: whole(q.coins) }] : [];
      })
    : [];
  const out: PlayCoins = {
    play: whole(o.play),
    bonus: whole(o.bonus),
    parts,
    step: typeof o.step === "number" && Number.isInteger(o.step) && o.step >= 0 ? o.step : null,
    today: { play: whole(t.play), bonus: whole(t.bonus), ...(t.solo !== undefined ? { solo: whole(t.solo) } : {}) },
  };
  if (isSoloPay(o.soloPay)) out.soloPay = o.soloPay;
  if (out.soloPay && o.refereed === true) out.refereed = true;
  if (isXpNone(o.none) || isSoloPay(o.none) || o.none === "held") out.none = o.none;
  // (The boost's part, Nov 26: kept only when it paid.)
  const b = (o.boost ?? null) as Record<string, unknown> | null;
  if (b && typeof b === "object" && whole(b.coins) > 0) out.boost = { coins: whole(b.coins), minutes: whole(b.minutes), left: whole(b.left) };
  return out;
}

// ---- The end screen's coin strip (Nov 25; docs/decisions/2026-11-17-payments-design.md section 11, 2026-11-25-coin-strip.md) ----

/** Why a game paid no coins, in the strip's own words (short: the strip is the XP box's width, in the pixel type). */
export const COIN_NONE_LINES: Readonly<Record<CoinNone, string>> = {
  short: `No coins: under ${XP.minMoves} moves.`,
  resigned: `No coins: resigned before move ${XP.minMoves}.`,
  left: "No coins: you left the match.",
  guest: "Sign in to earn coins.",
  test: "No coins: test game.",
  banned: "No coins: this account is banned.",
  limit: "No coins: daily solo limit reached.",
  paused: "Rewards are paused for a moment.",
  held: "No coins while your account is in review.",
  unchecked: "No coins: we couldn't check this game.",
  missed: "No coins: you missed most of your turns.",
  few: `No coins: under ${XP.minMoves} moves.`,
  // (SOLO_PAY, Dec 3.)
  device: "Games on your device don't earn coins.",
  party: "Boss battles with friends don't earn coins.",
  alone: "Boss raids on your own don't earn coins.",
  // (The Hidden Boss's room, Dec 4: never his name, as the Handbook never says it.)
  room: "This boss fight doesn't earn coins.",
  // (A tower party's floor, Dec 4: its party can be strangers from the clerk's list, so never "with friends".)
  tower: "Battle Tower floors don't earn coins.",
};

/**
 * The strip's lines for a game whose pay rests on one device's word (SOLO_PAY.coinsPerDay, Eric, Dec 5: "Just say offline games earn no
 * coins with a little i ... you've reached your maximum coins that can be earned offline for the day"): what such games earn, beside the
 * coins this one paid (`earn`), and the line once the day's are earned (`full`). "Solo games", never "offline": these games need no
 * other player, and they're played online too. All these kinds share one allowance, so a kind other than the device's says it's "shared with
 * solo games" once it's used (Dec 5, review N6: "from games like this" read as if only this kind had counted). Each has an (i) for `soloCoinInfo`.
 */
export const SOLO_COIN_LINES: Readonly<Record<SoloPay, { earn: string; full: string }>> = {
  device: { earn: `Solo games earn up to ${SOLO_PAY.coinsPerDay} coins a day.`, full: `You've earned today's ${SOLO_PAY.coinsPerDay} coins from solo games.` },
  party: { earn: `Boss battles with friends earn up to ${SOLO_PAY.coinsPerDay} coins a day.`, full: `You've earned today's ${SOLO_PAY.coinsPerDay} coins, shared with solo games.` },
  alone: { earn: `Boss raids on your own earn up to ${SOLO_PAY.coinsPerDay} coins a day.`, full: `You've earned today's ${SOLO_PAY.coinsPerDay} coins, shared with solo games.` },
  room: { earn: `This boss fight earns up to ${SOLO_PAY.coinsPerDay} coins a day.`, full: `You've earned today's ${SOLO_PAY.coinsPerDay} coins, shared with solo games.` },
  tower: { earn: `Battle Tower floors earn up to ${SOLO_PAY.coinsPerDay} coins a day.`, full: `You've earned today's ${SOLO_PAY.coinsPerDay} coins, shared with solo games.` },
};

/**
 * The (i)'s pop-up beside those lines (Eric, Dec 5: "a little pop-up, not a blue pop-up, just a normal one ... because coins can be
 * purchased with real money ... concise"): why such a game pays only a little, in one sentence. The device's kind, or the rooms'.
 */
export function soloCoinInfo(kind: SoloPay, s: { coinsPerDay: number } = SOLO_PAY): { title: string; body: string } {
  const pays = s.coinsPerDay > 0;
  if (kind === "device")
    return {
      title: "Coins from solo games",
      body: `Coins can also be bought with real money, and we can't check a game played only on your device, so solo games ${pays ? "pay just a few coins a day" : "don't earn coins"}.`,
    };
  return {
    title: "Coins from this game",
    body: `Coins can also be bought with real money, and we can't check a boss whose moves come from one player's device, so ${pays ? `games like this and solo games share up to ${s.coinsPerDay} coins a day` : "games like this don't earn coins"}.`,
  };
}

/** What the coin strip shows for a game's grant: the total and its parts (in the order they're counted), the day's play, or why none. */
export interface CoinStripView {
  total: number;
  /** Play coins first ("Play"; never the minutes: XP's rule, Nov 9), then the bonus parts as paid (the steps' share of each). */
  parts: { label: string; coins: number }[];
  /** "PLAY TODAY 186/300" or "PLAY TODAY 300/300 · FULL". */
  today: string;
  /** Why none (the strip greyed): null when it pays. */
  why: string | null;
  /**
   * The coin boost (Nov 26; COIN_BOOST): the badge's "x2.5" and the boost's minutes left after this game, when it boosted the game (its
   * extra is the parts' last, "Boost"). Absent: not boosted.
   */
  boost?: { times: string; left: number };
  /** A game on one device's word that paid (SOLO_PAY, Dec 5): its line in the parts' place (SOLO_COIN_LINES' `earn`; no day's play line). */
  line?: string;
  /**
   * The (i) beside the line or the why: the pop-up of this kind (soloCoinInfo), in its "don't earn coins" form when `pays` is false (a
   * game whose reason is the kind itself: the allowance off, or a row saved Dec 3 to 5). Absent: no (i).
   */
  info?: { kind: SoloPay; pays: boolean };
}

/**
 * The strip's view of a game's grant (the result row's first answer: the game's own, never a later replay's day). `none`: the screen's
 * line for a game with no grant (an XP_NONE_LINES line maps to its coins' line). A bonus the day's steps cut is split over its parts
 * by their shares, largest remainder first, so the parts always add up to what was paid.
 */
export function coinStripView(xp: XpGrant | null, none?: string, s = PLAY_COINS): CoinStripView {
  const c = xp?.coins;
  const off = (why: string): CoinStripView => ({ total: 0, parts: [], today: c ? todayLine(c.today.play, s) : "", why });
  if (!xp) {
    const k = (Object.keys(XP_NONE_LINES) as XpNone[]).find((k) => XP_NONE_LINES[k] === none);
    return off(k ? COIN_NONE_LINES[k] : "No coins for this game.");
  }
  const reason = c?.none ?? xp.none;
  // (SOLO_PAY's kind as the reason (its allowance off, or a row from Dec 3 to 5): its line, with the (i).)
  // (Its card says such games don't earn coins, as its line does, whatever the allowance is now.)
  if (reason) return { ...off(COIN_NONE_LINES[reason]), ...(isSoloPay(reason) ? { info: { kind: reason, pays: false } } : {}) };
  if (!c) return off("No coins for this game.");
  // (A game on one device's word, Dec 5: the coins it paid with what such games earn, or the line that the day's are earned. Never the
  // day's play line: these coins are apart from it.)
  // (The game that uses up the day's (Eric: "after that, it can just say you've reached your maximum"): its coins with the `full` line in
  // the same place. One that paid none for another reason (under a counted minute): a whole sentence, no (i), as the allowance isn't why.)
  if (c.soloPay) {
    const lines = SOLO_COIN_LINES[c.soloPay];
    const full = (c.today.solo ?? 0) >= SOLO_PAY.coinsPerDay;
    const info = c.refereed ? {} : { info: { kind: c.soloPay, pays: true } };
    if (c.play > 0) return { total: c.play, parts: [], today: "", why: null, line: full ? lines.full : lines.earn, ...info };
    if (full) return { total: 0, parts: [], today: "", why: lines.full, ...info };
    return { total: 0, parts: [], today: "", why: "This game was too short to earn coins." };
  }
  // (A coin boost's extra, Nov 26: in the total, the parts' last, and the badge.)
  const extra = c.boost?.coins ?? 0;
  const total = c.play + c.bonus + extra;
  if (total <= 0) return off(c.today.play >= s.perDay ? `No coins: today's ${s.perDay} play coins are earned.` : "No coins this game.");
  return {
    total,
    parts: [...(c.play > 0 ? [{ label: "Play", coins: c.play }] : []), ...splitBonus(c.parts, c.bonus), ...(extra > 0 ? [{ label: "Boost", coins: extra }] : [])],
    today: todayLine(c.today.play, s),
    why: null,
    ...(extra > 0 ? { boost: { times: boostTimes(), left: c.boost!.left } } : {}),
  };
}

const todayLine = (play: number, s = PLAY_COINS) => `PLAY TODAY ${Math.min(play, s.perDay)}/${s.perDay}${play >= s.perDay ? " · FULL" : ""}`;

/** The bonus paid, split over the parts as earned by their shares (largest remainder), summing to `paid`; parts at 0 left out. */
export function splitBonus(parts: readonly CoinPart[], paid: number): { label: string; coins: number }[] {
  const earned = parts.reduce((n, p) => n + p.coins, 0);
  if (earned <= 0 || paid <= 0) return [];
  const raw = parts.map((p) => (p.coins * paid) / earned);
  const out = raw.map((r, i) => ({ label: parts[i]!.label, coins: Math.floor(r), rem: r - Math.floor(r), i }));
  let left = paid - out.reduce((n, p) => n + p.coins, 0);
  for (const p of [...out].sort((a, b) => b.rem - a.rem || a.i - b.i)) {
    if (left <= 0) break;
    p.coins++;
    left--;
  }
  return out.filter((p) => p.coins > 0).map(({ label, coins }) => ({ label, coins }));
}
