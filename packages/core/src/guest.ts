import { BOSS_ROSTER, playableBosses, type BossDef } from "./boss.ts";
import { GUEST } from "./settings.ts";

/**
 * What a guest may play where sign-in is set up (Eric, Dec 2; docs/decisions/2026-12-02-guest-limits.md), shared by the app (what's
 * greyed) and the server (what's refused). A guest plays the first GUEST.bosses bosses in the boss menu's order, against bots, and one
 * public 50 v 50 a day; ranked, Squads, the shop, Chess Town, the Battle Tower and every other boss need an account.
 */

/** A guest's bosses: the first GUEST.bosses of the boss menu, in its order (roster order, resting ones counted: the list never shifts). */
export function guestBosses(roster: readonly BossDef[] = BOSS_ROSTER): string[] {
  return playableBosses(roster)
    .slice(0, GUEST.bosses)
    .map((b) => b.id);
}

/** Whether a guest may meet this boss (by id). A random pick (no id) is drawn from a guest's bosses only. */
export const guestMayMeet = (id: string | null | undefined, roster: readonly BossDef[] = BOSS_ROSTER): boolean => !!id && guestBosses(roster).includes(id);

/** The sign-up prompt (tapping anything locked, and once after a guest's first finished game). */
export const SIGN_UP_PROMPT = {
  title: "Sign up to play everything.",
  body: "It's free and takes a few seconds. We keep only what the game needs, and we never email you offers or sponsors' news unless you say yes.",
} as const;

/** What a guest is told where a thing needs an account: the greyed line, and the server's refusal. */
export const GUEST_LINES = {
  /** 50 v 50's Solo queue once today's game is played (the greyed line, and the server's refusal). */
  crowdUsed: "Sign up to play more today",
  crowdRefused: "You've played today's 50 v 50 as a guest. Sign up to play more today.",
  boss: "Sign up to play this boss.",
  shop: "Sign up to use the shop.",
  town: "Sign up to visit Chess Town.",
  tower: "Sign up to climb the Battle Tower.",
} as const;
