import { STREAK, XP } from "./settings.ts";
import { xpDayStart } from "./xp.ts";

/**
 * The day streak (Dec 3; STREAK in settings.ts; docs/decisions/2026-12-03-day-streak.md). Pure: the server reads the XP days that paid the daily reward from the ledger
 * (`daily:<XP day start>:<ledger id>` ops) and this says what home shows.
 */
export interface Streak {
  /** Days played in a row (forgiven misses add nothing). 0: no streak. */
  days: number;
  /** Today's daily reward is paid (today counts already). */
  today: boolean;
  /** A missed day the streak was forgiven within the last STREAK.week days (so a second miss now would end it). */
  forgivenRecently: boolean;
  /** Yesterday was missed and forgiven: home says "You missed yesterday, and your streak was saved." */
  savedYesterday: boolean;
  /** The strip's week (1: days 1 to 7) and how many of its days are played. */
  week: number;
  played: number;
  /** The strip's day today is (1 to 7): today's cell, played or not. */
  todayCell: number;
}

const DAY = 86_400_000;

/**
 * The streak at `now`, from the XP days that paid the daily reward, in any order: times in them (a list), or their starts (xpDayStart)
 * as a set, which a caller asking about many days builds once. Only days up to `now` are read.
 */
export function dayStreak(paidDays: readonly number[] | ReadonlySet<number>, now: number): Streak {
  const paid: ReadonlySet<number> = paidDays instanceof Set ? paidDays : new Set((paidDays as readonly number[]).map((d) => xpDayStart(d)));
  const today = xpDayStart(now);
  const todayPaid = paid.has(today);
  let days = 0;
  let lastForgiven: number | null = null;
  let newestForgiven: number | null = null;
  // (From today if it's paid, else from yesterday: today isn't missed until it's over.)
  for (let d = todayPaid ? today : today - DAY; ; d -= DAY) {
    if (paid.has(d)) {
      days++;
      continue;
    }
    // A miss: forgiven only if the day before it was played and no other was forgiven in the STREAK.week days after it.
    const room = lastForgiven === null || (lastForgiven - d) / DAY >= STREAK.week;
    if (days > 0 || d === today - DAY) {
      if (STREAK.forgivenPerWeek > 0 && room && paid.has(d - DAY)) {
        lastForgiven = d;
        newestForgiven ??= d;
        continue;
      }
    }
    break;
  }
  const forgivenRecently = days > 0 && newestForgiven !== null && (today - newestForgiven) / DAY < STREAK.week;
  // The strip: today's cell is the streak's next day, or its last if today is played.
  const n = todayPaid ? days : days + 1;
  const week = Math.floor((n - 1) / STREAK.week) + 1;
  const todayCell = ((n - 1) % STREAK.week) + 1;
  const savedYesterday = days > 0 && newestForgiven === today - DAY;
  return { days, today: todayPaid, forgivenRecently, savedYesterday, week, played: todayPaid ? todayCell : todayCell - 1, todayCell };
}

/** The longest streak in these XP days (by the same rule as dayStreak: one miss in any STREAK.week days forgiven), up to `now`. */
export function bestStreak(paidDays: readonly number[], now: number): number {
  const set = new Set(paidDays.map((d) => xpDayStart(d)));
  let best = 0;
  // (Each paid day as the streak's last: its count is dayStreak's on that day, one more than the day before's when that was played, so
  // only a day after a gap walks back.)
  let prev = { at: Number.NaN, days: 0 };
  for (const d of [...set].filter((x) => x <= now).sort((a, b) => a - b)) {
    prev = { at: d, days: d - DAY === prev.at ? prev.days + 1 : dayStreak(set, d).days };
    best = Math.max(best, prev.days);
  }
  return best;
}

/** Home's streak, as /api/me sends it: today's (dayStreak) and the longest you've had. */
export interface StreakView extends Streak {
  best: number;
}

/** A StreakView from what the server sent, or null if it's unreadable (an older server sends none). */
export function readStreak(x: unknown): StreakView | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const n = (k: string, min = 0) => (typeof o[k] === "number" && Number.isInteger(o[k]) && (o[k] as number) >= min ? (o[k] as number) : null);
  const days = n("days"), week = n("week", 1), played = n("played"), todayCell = n("todayCell", 1), best = n("best");
  if (days === null || week === null || played === null || todayCell === null || best === null || todayCell > STREAK.week || played > STREAK.week) return null;
  return { days, today: o.today === true, forgivenRecently: o.forgivenRecently === true, savedYesterday: o.savedYesterday === true, week, played, todayCell, best: Math.max(best, days) };
}

/** What day `n` of a streak pays besides the daily reward (STREAK.prizes, by its day of the week). */
export function streakPrize(n: number): { keys: number; bossPicks: number } {
  const p = STREAK.prizes[((n - 1) % STREAK.week) + 1] ?? {};
  return { keys: p.keys ?? 0, bossPicks: p.bossPicks ?? 0 };
}

/** Today's reward, shown before it's paid: the daily reward and the streak's prize for the day it would make. */
export function streakToday(s: Streak): { xp: number; crates: number; keys: number; bossPicks: number } {
  return { xp: XP.dailyBonus, crates: XP.dailyCrates, ...streakPrize(s.today ? s.days : s.days + 1) };
}
