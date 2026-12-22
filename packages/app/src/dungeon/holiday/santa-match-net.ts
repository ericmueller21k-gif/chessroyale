import { SANTA_MATCH } from "@chessroyale/core";
import { api } from "../../account.ts";

/**
 * Santa's refereed match, the app's side (the server's: server/src/santa-match.ts; docs/areas/santa-match.md). The token maze's host
 * (App.tsx) asks for it as he sees you (his "!", so a refusal comes before his lines), with where the account's Claus Crate is
 * then, keeps the answer for his fight, and asks for the crate again once he's beaten. Three requests a fight at the most; nothing
 * here runs in a frame loop.
 */

/** A seat in his match: a one-seat lobby only this account can sit in, joined as a party battle with this pass. */
export interface SantaSeat {
  lobby: string;
  pass: string;
  seat: number;
}

/** Why the server won't start his match now: one of yours is still on ("on"), or the day's matches are used up ("day"). */
export interface SantaRefusal {
  limit: "on" | "day";
}

/**
 * In place of a match: this run lost to him in a match the device never heard the end of (the app closed during it, or on its result), and
 * `left` is the extra lives the server counts left (-1: the run is over). The maze shows that loss (DungeonTokens.tsx).
 */
export interface SantaMissed {
  left: number;
}

/**
 * What the maze says when the server won't start his match (docs/rules/writing.md). Nothing is lost in the maze either way. Each fits
 * the maze's line in two rows at a phone's narrowest (the director's second browser check, Dec 19: the longer lines took three and
 * the line's box grew over the minimap): `SANTA_LINE_MAX` characters at the most, held by a test and measured in a browser on the PR.
 */
export const SANTA_REFUSED_LINES: Readonly<Record<SantaRefusal["limit"], string>> = {
  on: "Your last match with Santa is still closing. Try again soon.",
  day: "Santa has no more matches today. Come back tomorrow.",
};
/** The most characters a line of the maze's about his match has. */
export const SANTA_LINE_MAX = 62;

/**
 * How long an answer asked for at his "!" is kept for his fight: the server's lobby waits `SANTA_MATCH.joinWaitSec` for you to sit
 * down, his arrival takes about 15 s of that, and an answer older than this (a page left in the background) is asked for again.
 */
export const SANTA_ASK_KEEP_MS = (SANTA_MATCH.joinWaitSec - 15) * 1000;

/**
 * Asks the server for his match (POST /api/dungeon/santa) from `run`: the maze's run, its own number and its extra lives. A refusal by one of
 * the account's two limits (the answer's `limit`, "on" or "day": SANTA_MATCH.atOnce and perDay): the caller calls the fight off and says why.
 * A loss it missed (`SantaMissed`): the caller shows it. Null: it can't be had now (no answer, Santa or boss
 * battles resting, any other refusal): the caller plays him on the device instead, which wins no crate.
 */
export async function askSantaMatch(run: { id: number; lives: number }): Promise<SantaSeat | SantaRefusal | SantaMissed | null> {
  try {
    const r = await api<Partial<SantaSeat & SantaMissed>>("/api/dungeon/santa", { method: "POST", body: JSON.stringify({ run: { id: run.id, lives: run.lives } }) });
    // (Below its own lives only: an answer that isn't changes nothing.)
    if (typeof r.left === "number" && Number.isInteger(r.left) && r.left < run.lives) return { left: r.left };
    return typeof r.lobby === "string" && !!r.lobby && typeof r.pass === "string" && typeof r.seat === "number" ? { lobby: r.lobby, pass: r.pass, seat: r.seat } : null;
  } catch (e) {
    // (By the answer's own `limit`, never its status alone: the play rate limit answers 429 too, and "Come back tomorrow." would be
    // wrong for it. The delta review of #1560, Dec 19.)
    const limit = (e as { limit?: unknown } | null)?.limit;
    return limit === "on" || limit === "day" ? { limit } : null;
  }
}

/** Where the account's Claus Crate is: given, held for a person to look at the win, waiting for the run that got to him to be saved, or not won yet. */
export type SantaPrize = "granted" | "held" | "waiting" | "open";

/** Where it is now (GET /api/dungeon/santa), or null when the server can't be asked. */
export async function santaPrizeNow(): Promise<SantaPrize | null> {
  try {
    const r = await api<{ prize?: string }>("/api/dungeon/santa");
    return r.prize === "granted" || r.prize === "held" || r.prize === "waiting" || r.prize === "open" ? r.prize : null;
  } catch {
    return null;
  }
}

/**
 * What the end of the dungeon says about the Claus Crate (docs/rules/writing.md). `won`: this run's win gave it. `have`: the account
 * has it, from this run or an earlier one (which of the two isn't known). `had`: it had it before this fight. `held`: a win waits for a
 * person's look. `waiting`: a win waits for the run through the maze to be saved (server santa-run.ts). `saving`: the server refereed this win and its save hasn't finished. `device`: he was fought on the device, which
 * wins no crate.
 */
export const SANTA_PRIZE_LINES = {
  won: "You won the Claus Crate. Each account can win it once.",
  have: "The Claus Crate is yours. Each account can win it once.",
  had: "You already have the Claus Crate. Each account can win it once.",
  held: "Your win is being looked over before the Claus Crate is handed out.",
  waiting: "You beat Santa. You'll get the Claus Crate as soon as your run through the maze is saved.",
  saving: "Your win is still being saved, so the Claus Crate isn't here yet. Check back in a minute.",
  device: "Our server couldn't referee this match, so it didn't win the Claus Crate. Beat him again to win it.",
} as const;

/**
 * How the boss was just fought, for the line: `refereed` (the server's match, vouched to its end; false: on the device, or a match
 * that fell back to the device's word), and whether the account had the crate before it (`had`; null: not known).
 */
export interface SantaFought {
  refereed: boolean;
  had: boolean | null;
  /** "Santa is now available in Boss Battle" has shown for this win (Dec 21): the end card opened again doesn't show it again. */
  told?: boolean;
}

/** Whether the end card's line is the win that gave the crate, and so unlocked him, with his notice still to show; marks it shown. */
export function santaJustUnlocked(line: string | null, f: SantaFought): boolean {
  if (line !== SANTA_PRIZE_LINES.won || f.told) return false;
  return (f.told = true);
}

/** The line for where the crate is after that fight (the review of #1560, N1: "won" only on the run that won it, "device" only after a device fight). */
export function prizeLineFor(prize: SantaPrize, f: SantaFought): string {
  if (prize === "held" || prize === "waiting") return SANTA_PRIZE_LINES[prize];
  if (prize === "granted") return f.had ? SANTA_PRIZE_LINES.had : f.refereed && f.had === false ? SANTA_PRIZE_LINES.won : SANTA_PRIZE_LINES.have;
  return f.refereed ? SANTA_PRIZE_LINES.saving : SANTA_PRIZE_LINES.device;
}

/** The line for the end of the dungeon, or null when the server can't be asked (the card then says nothing of it; its room stays). */
export async function santaPrizeLine(f: SantaFought): Promise<string | null> {
  const prize = await santaPrizeNow();
  return prize ? prizeLineFor(prize, f) : null;
}
