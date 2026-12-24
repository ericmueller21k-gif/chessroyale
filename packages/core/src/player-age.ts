import { PLAYER_AGE } from "./settings.ts";
import { SUPPORT_EMAIL } from "./support.ts";

/**
 * How old a player with an account is (Eric, Dec 24: "I don't like how it asks for your birthday first"): signing up asks nothing and says the
 * rule; the only question is the coin shop's at the first Buy (payments.ts), which takes a birth month and year, worked out on the device.
 * Age is counted in whole months: you're 13 from the start of the month you turn 13. docs/decisions/2026-12-24-sign-up.md.
 */

/** Whole months from a birth month (1-12) and year to `today`'s month: born this month, 0. */
export function ageInMonths(month: number, year: number, today: Date): number {
  return (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month);
}

/** The youngest age that may have an account where a request comes from (PLAYER_AGE; a place not known is the general rule). */
export function minAgeIn(country: string | null, region: string | null): number {
  return (country && region ? PLAYER_AGE.byRegion[`${country}-${region}`] : undefined) ?? PLAYER_AGE.min;
}

/** Younger than `min` years, in whole months (12 years 11 months is under 13; the month you turn 13 isn't). */
export const youngerThan = (min: number, month: number, year: number, today: Date): boolean => ageInMonths(month, year, today) < min * 12;

/** The years the question offers, newest first: this year back PLAYER_AGE.years. */
export function birthYears(today: Date): number[] {
  const now = today.getFullYear();
  return Array.from({ length: PLAYER_AGE.years + 1 }, (_, i) => now - i);
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** An account closed because its player is under the age (`min`: as the rule was where they answered), and the days until it's deleted. */
export interface AgeClosed {
  min: number;
  days: number;
}

const inDays = (days: number) => (days <= 0 ? "today" : days === 1 ? "in 1 day" : `in ${days} days`);

/** What the player sees as the account closes, and at every sign-in to it until it's deleted. */
export const ageClosedLine = ({ min, days }: AgeClosed): string =>
  `Accounts are for players ${min} and older, so we've closed this one. It will be deleted ${inDays(days)}. Picked the wrong birthday? Email ${SUPPORT_EMAIL} before then.`;

/** A new account from a browser whose account was closed for its player's age within PLAYER_AGE.browserHours. */
export const noAccountLine = (min: number): string => `Accounts are for players ${min} and older. You can still play as a guest.`;
