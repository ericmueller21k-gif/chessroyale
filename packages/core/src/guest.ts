import { BOSS_ROSTER, playableBosses, type BossDef } from "./boss.ts";
import { GUEST } from "./settings.ts";

/**
 * Guests where sign-in is set up (Eric, Dec 14; docs/decisions/2026-12-14-guests-bosses-only.md, replacing Dec 2's limits), shared by the
 * app (what's greyed, what it asks) and the server (what it refuses). A guest plays the first GUEST.bosses bosses of the boss menu on the
 * device alone, for a trial of GUEST.trialMinutes. Every other mode, the shop, Chess Town, the Battle Tower, chat and profile edits need an
 * account, and nothing of a guest's is kept on our servers: Eric, "the solo boss mode is the only thing that doesn't cost us anything."
 */

/** A guest's bosses: the first GUEST.bosses of the boss menu, in its order (roster order, resting ones counted: the list never shifts). */
export function guestBosses(roster: readonly BossDef[] = BOSS_ROSTER): string[] {
  return playableBosses(roster)
    .slice(0, GUEST.bosses)
    .map((b) => b.id);
}

/** Whether a guest may meet this boss (by id). A random pick (no id) is drawn from a guest's bosses only. */
export const guestMayMeet = (id: string | null | undefined, roster: readonly BossDef[] = BOSS_ROSTER): boolean => !!id && guestBosses(roster).includes(id);

/**
 * What a guest's device may ask our server, where sign-in is set up (Eric, Dec 14: "I don't want anything wasting our server resources
 * for them"): signing in and up (`/api/auth/…`), its own profile (`/api/me`, answered without the database: an empty guest), the kill
 * switches (`/api/status`), the device's crash reports (`/api/problems`; the server takes only errors from a guest) and an invite link's
 * check (GET `/api/lobby/CODE`). The server refuses every other route to a guest (server/guest-gate.ts), and the app never asks one
 * (app/account.ts `api`), so a guest costs a handful of requests and no stored row.
 */
export function guestMayCall(method: string, path: string): boolean {
  const m = method.toUpperCase();
  if (path.startsWith("/api/auth/")) return true;
  if (path === "/api/me") return m === "GET" || m === "POST";
  if (path === "/api/status") return m === "GET";
  if (path === "/api/problems") return m === "POST";
  return m === "GET" && /^\/api\/lobby\/[A-Za-z2-9]{5}$/.test(path);
}

/** The sign-up prompt (tapping anything locked, and once after a guest's first finished game). */
export const SIGN_UP_PROMPT = {
  title: "Sign up to play everything.",
  body: "It's free and takes a few seconds. We keep only what the game needs, and we never email you offers or sponsors' news unless you say yes.",
} as const;

/** What a guest is told where a thing needs an account: the greyed line, and the server's refusal. */
export const GUEST_LINES = {
  /** The server's refusal of any route a guest may not use (server/guest-gate.ts), and the greyed modes' line. */
  account: "Guests can only play the bosses. Sign up to play this.",
  /** A locked mode's line above PLAY (home), its matching options' tip, and the raid screen's ways to play online. */
  mode: "Sign up to play this mode.",
  boss: "Sign up to play this boss.",
  shop: "Sign up to use the shop.",
  town: "Sign up to visit Chess Town.",
  tower: "Sign up to climb the Battle Tower.",
  /** The landing page's line under "Play as a guest". */
  landing: `As a guest you can try ${GUEST.bosses === 3 ? "three" : GUEST.bosses} bosses for ${GUEST.trialMinutes} minutes. Everything else needs an account.`,
  /** The pop-up that opens first when "Play as a guest" is tapped (screens/Landing.tsx): only its "I understand" takes the guest in. */
  popup: {
    title: "Guest play is limited",
    body: `Guests can play the first ${GUEST.bosses} solo boss battles for ${GUEST.trialMinutes} minutes. They can't play against other people. An account makes cheating much harder, which keeps every match fair.`,
    ok: "I understand",
  },
  /** A guest's own profile page, over its sign-in box. */
  profile: "You're playing as a guest, and guests can only try the bosses. Sign up to play everything and keep your results.",
  /** A guest's end screen, in place of the results (Eric, Dec 14: "nothing here, sign in to view"). */
  results: "Sign in to see your results.",
} as const;

/**
 * The trial-ended screen (Eric, Dec 14: "your guest trial has ended... please use an email to sign up... we don't care if you use a fake
 * email... it helps preserve the integrity of the game"). `young`: a device the age gate marked too young, which can't sign up, sees the
 * title and that line alone.
 */
export const TRIAL_ENDED = {
  title: "Your guest trial has ended.",
  body: [
    "To keep playing, sign up with an email address. Any address works, and a throwaway one is fine.",
    "Accounts help us keep cheaters out of HunChess, which is why guests can only try the bosses.",
  ],
  young: "Playing on needs an account.",
} as const;

/** How long a guest's trial has left (ms, never below 0), from when it started on this device. */
export const trialLeft = (startedAt: number, now: number, minutes: number = GUEST.trialMinutes): number => Math.max(0, startedAt + minutes * 60_000 - now);
