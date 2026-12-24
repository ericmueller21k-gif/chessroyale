import { describe, expect, it } from "vitest";
import { PLAYER_AGE, SIGN_UP_LINES, ageClosedLine, ageInMonths, birthYears, minAgeIn, noAccountLine, youngerThan } from "../src/index.ts";

/** A day, in local time (as the app's clock reads it). */
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

const oldEnough = (month: number, year: number, today: Date) => !youngerThan(PLAYER_AGE.min, month, year, today);

describe("the age for an account (docs/decisions/2026-12-24-sign-up.md)", () => {
  it("is 13, in whole months: 12 years 11 months is refused, 13 exactly passes", () => {
    expect(PLAYER_AGE.min).toBe(13);
    const today = day(2026, 10, 16);
    expect(ageInMonths(10, 2013, today)).toBe(13 * 12);
    expect(oldEnough(10, 2013, today)).toBe(true); // 13 exactly: born this month, 13 years ago
    expect(ageInMonths(11, 2013, today)).toBe(13 * 12 - 1);
    expect(oldEnough(11, 2013, today)).toBe(false); // 12 years 11 months
    expect(oldEnough(9, 2013, today)).toBe(true); // 13 years 1 month
    expect(oldEnough(10, 2014, today)).toBe(false); // 12 exactly
    expect(oldEnough(1, 1950, today)).toBe(true);
  });

  it("goes by the month, not the day: the first and last day of a month answer alike", () => {
    for (const d of [1, 16, 31]) {
      expect(oldEnough(10, 2013, day(2026, 10, d)), `Oct ${d}`).toBe(true);
      expect(oldEnough(11, 2013, day(2026, 10, d)), `Oct ${d}`).toBe(false);
    }
    // The next month, the one born in November turns 13.
    expect(oldEnough(11, 2013, day(2026, 11, 1))).toBe(true);
    expect(oldEnough(12, 2013, day(2026, 11, 30))).toBe(false);
  });

  it("across the turn of the year", () => {
    // January: born January 13 years ago passes, February doesn't yet; December of the year before has.
    expect(oldEnough(1, 2014, day(2027, 1, 5))).toBe(true);
    expect(oldEnough(2, 2014, day(2027, 1, 5))).toBe(false);
    expect(oldEnough(12, 2013, day(2027, 1, 5))).toBe(true);
    // December: born December 13 years ago passes; January of the next year is 12 years 11 months.
    expect(oldEnough(12, 2013, day(2026, 12, 31))).toBe(true);
    expect(oldEnough(1, 2014, day(2026, 12, 31))).toBe(false);
    expect(ageInMonths(1, 2014, day(2026, 12, 31))).toBe(13 * 12 - 1);
  });

  it("a birth month still to come (a slip) is too young, never old enough", () => {
    expect(oldEnough(12, 2026, day(2026, 10, 16))).toBe(false);
    expect(ageInMonths(12, 2026, day(2026, 10, 16))).toBeLessThan(0);
  });

  it("offers every year from this one back PLAYER_AGE.years, newest first, with no gap at the cutoff", () => {
    const years = birthYears(day(2026, 10, 16));
    expect(years).toHaveLength(PLAYER_AGE.years + 1);
    expect(years[0]).toBe(2026);
    expect(years.at(-1)).toBe(2026 - PLAYER_AGE.years);
    expect(years.every((y, i) => i === 0 || y === years[i - 1]! - 1)).toBe(true);
  });

  it("is 13 everywhere but Quebec, 14; a place not known is 13", () => {
    expect([minAgeIn("CA", "QC"), minAgeIn("CA", "ON"), minAgeIn("US", "QC"), minAgeIn("CA", null), minAgeIn(null, null)]).toEqual([14, 13, 13, 13, 13]);
  });

  it("the lines say the age where the player is, and the days left", () => {
    expect(SIGN_UP_LINES.age(14)).toBe("By playing, you're 14 or older and agree to our");
    expect(ageClosedLine({ min: 13, days: 7 })).toBe(
      "Accounts are for players 13 and older, so we've closed this one. It will be deleted in 7 days. Picked the wrong birthday? Email support@hunchess.com before then.",
    );
    expect(ageClosedLine({ min: 14, days: 1 })).toContain("players 14 and older, so we've closed this one. It will be deleted in 1 day.");
    expect(ageClosedLine({ min: 13, days: 0 })).toContain("It will be deleted today.");
    expect(noAccountLine(14)).toBe("Accounts are for players 14 and older. You can still play as a guest.");
  });
});
