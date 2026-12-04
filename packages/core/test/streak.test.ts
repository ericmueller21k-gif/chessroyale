import { describe, expect, it } from "vitest";
import { XP, bestStreak, dayStreak, readStreak, streakPrize, streakToday, xpDayStart } from "../src/index.ts";

// (The day streak, a mockup, Dec 3: the rule Eric would approve. Days are XP days: `ago(1)` is yesterday's.)
const now = Date.UTC(2026, 11, 3, 20);
const ago = (n: number) => xpDayStart(now) - n * 86_400_000 + 3_600_000;
const days = (...n: number[]) => n.map(ago);

describe("the day streak (Dec 3)", () => {
  it("counts the XP days in a row that paid the daily reward; today counts once it's paid", () => {
    expect(dayStreak([], now)).toMatchObject({ days: 0, today: false, week: 1, todayCell: 1, played: 0 });
    expect(dayStreak(days(1, 2, 3), now)).toMatchObject({ days: 3, today: false, todayCell: 4, played: 3 });
    expect(dayStreak(days(0, 1, 2), now)).toMatchObject({ days: 3, today: true, todayCell: 3, played: 3 });
  });
  it("the XP day starts at XP.dayStartUtcHour UTC, for everyone", () => {
    const start = xpDayStart(now);
    expect(new Date(start).getUTCHours()).toBe(XP.dayStartUtcHour);
    expect(dayStreak([start - 1], start).days).toBe(1);
  });
  it("forgives one missed day in any 7, adding nothing to the count", () => {
    expect(dayStreak(days(0, 2, 3), now)).toMatchObject({ days: 3, forgivenRecently: true });
    // (Yesterday missed and today not played yet: still alive.)
    expect(dayStreak(days(2, 3), now)).toMatchObject({ days: 2, today: false, forgivenRecently: true });
    // (A second miss within 7 days ends it there.)
    expect(dayStreak(days(0, 2, 4, 5), now).days).toBe(2);
    // (A miss 7 or more days after the last forgiven one is forgiven too.)
    expect(dayStreak(days(0, 2, 3, 4, 5, 6, 7, 8, 10, 11), now)).toMatchObject({ days: 10, forgivenRecently: true });
    expect(dayStreak(days(0, 1, 2, 3, 4, 5, 6, 7, 9, 10), now)).toMatchObject({ days: 10, forgivenRecently: false });
  });
  it("two missed days in a row always end it", () => {
    expect(dayStreak(days(3, 4, 5), now).days).toBe(0);
    expect(dayStreak(days(0, 3, 4), now).days).toBe(1);
  });
  it("the strip: day 8 is week 2's day 1; prizes by the day of the week", () => {
    expect(dayStreak(days(1, 2, 3, 4, 5, 6, 7), now)).toMatchObject({ days: 7, week: 2, todayCell: 1, played: 0 });
    expect(dayStreak(days(0, 1, 2, 3, 4, 5, 6), now)).toMatchObject({ days: 7, week: 1, todayCell: 7, played: 7 });
    expect(streakPrize(3)).toEqual({ keys: 1, bossPicks: 0 });
    expect(streakPrize(7)).toEqual({ keys: 0, bossPicks: 1 });
    expect(streakPrize(10)).toEqual({ keys: 1, bossPicks: 0 });
    expect(streakToday(dayStreak(days(1, 2), now))).toEqual({ xp: XP.dailyBonus, crates: XP.dailyCrates, keys: 1, bossPicks: 0 });
  });

  it("says when yesterday's miss was forgiven (home's \"your streak was saved\")", () => {
    expect(dayStreak(days(2, 3), now)).toMatchObject({ savedYesterday: true });
    expect(dayStreak(days(0, 2, 3), now)).toMatchObject({ savedYesterday: true });
    expect(dayStreak(days(0, 1, 3, 4), now)).toMatchObject({ savedYesterday: false, forgivenRecently: true });
    expect(dayStreak(days(3, 4), now)).toMatchObject({ days: 0, savedYesterday: false });
  });
  it("the longest streak, by the same rule", () => {
    expect(bestStreak([], now)).toBe(0);
    expect(bestStreak(days(0, 1, 5, 6, 7, 8, 10, 11, 20), now)).toBe(6);
    expect(bestStreak(days(0, 1), now)).toBe(2);
  });
  it("reads what /api/me sent, or nothing if it's unreadable", () => {
    const s = { ...dayStreak(days(0, 1), now), best: 9 };
    expect(readStreak(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(readStreak({ ...s, todayCell: 8 })).toBeNull();
    expect(readStreak(null)).toBeNull();
    expect(readStreak({ ...s, best: 1 })?.best).toBe(2);
  });
});
