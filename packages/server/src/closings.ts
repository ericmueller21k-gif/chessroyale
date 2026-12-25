import { PAYMENTS, PLAYER_AGE, type AgeClosed } from "@chessroyale/core";

/**
 * A closed account's reason and its days (`users.closed_at`, `closed_reason`): the 2nd chargeback's closing (purchases.ts, "chargebacks") is
 * kept PAYMENTS.closed.keepDays days for a Reopen, a player's under the age for an account (purchases.ts closeForAge, "under 13")
 * PLAYER_AGE.closedDays; then the schedule erases it (account-data.ts eraseClosed). While closed it signs in nowhere, plays nothing and is
 * shown to nobody. Imports nothing of the server's, so any file may use it.
 */

const DAY = 86_400_000;

/** The reason of a closing for the player's age, with the age as the rule was where they answered. */
export const ageReason = (min: number): string => `under ${min}`;
/** SQL on a users row: closed for the player's age. */
export const CLOSED_FOR_AGE = "COALESCE(closed_reason, '') LIKE 'under %'";
const minOf = (reason: string | null): number | null => Number(/^under (\d+)$/.exec(reason ?? "")?.[1] ?? 0) || null;

/** The days a closed account is kept before it's erased. */
export const keptDays = (reason: string | null): number => (minOf(reason) ? PLAYER_AGE.closedDays : PAYMENTS.closed.keepDays);
/** SQL on a users row: closed its days or more before ? (now), the moment Reopen stops. */
export const PAST_KEEP = `closed_at IS NOT NULL AND closed_at <= ? - CASE WHEN ${CLOSED_FOR_AGE} THEN ${PLAYER_AGE.closedDays * DAY} ELSE ${PAYMENTS.closed.keepDays * DAY} END`;

/** What a player is told of a closing for their age: the age, and the days left until it's deleted. Null: closed for another reason. */
export function ageClosed(closed: { closed_at: number; closed_reason: string | null }, now: number): AgeClosed | null {
  const min = minOf(closed.closed_reason);
  return min ? { min, days: Math.max(0, Math.ceil((closed.closed_at + PLAYER_AGE.closedDays * DAY - now) / DAY)) } : null;
}
