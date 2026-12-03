import { CROWD_COACH } from "@chessroyale/core";
import { isCrowdFifty, type GameView } from "./game.ts";

/**
 * A first 50 v 50's coaching (Dec 3, the first-hour review; docs/decisions/2026-12-03-first-50v50.md): in a player's first
 * CROWD_COACH.matches 50 v 50s on this device, the status line on their own pick (the gray "Waiting…", SlotIdle) says one short
 * line instead: how to pick on their first pick, what the reveal's score means on the next, and when the first cut comes until it has.
 * Each line fits the phone's one-line status box at 320 px. A match counts as it's first coached (kept in storage), so leaving one
 * early still counts.
 */
export const COACHED_KEY = "hunchess.crowdCoached";

export const COACH_LINES = {
  pick: "Tap a piece, then a square. Your team's picks decide.",
  score: "You score more the closer you get to the best move.",
  cut: (lowest: number, after: number) => `The lowest ${lowest} on each side are cut after move ${after}.`,
} as const;

const coached = new WeakMap<object, boolean>();

/** Whether this match coaches: decided (and counted) the first time it's asked, per match. */
export function coaching(match: GameView): boolean {
  const had = coached.get(match);
  if (had !== undefined) return had;
  let n = 0;
  try {
    n = Math.max(0, Number(localStorage.getItem(COACHED_KEY)) || 0);
  } catch {
    /* no storage: every match coaches */
  }
  const on = isCrowdFifty(match) && !match.boss && n < CROWD_COACH.matches;
  if (on) {
    try {
      localStorage.setItem(COACHED_KEY, String(n + 1));
    } catch {
      /* no storage */
    }
  }
  coached.set(match, on);
  return on;
}

/**
 * The coach's line for your pick now (null: the usual "Waiting…"). `fen`: the position you're picking in. Your first pick: how to pick.
 * Your second: what the score means. Then the first cut, until its move has passed.
 */
export function coachLine(match: GameView, fen: string): string | null {
  if (!coaching(match)) return null;
  const picks = match.moves.length;
  if (picks === 0) return COACH_LINES.pick;
  if (picks === 1) return COACH_LINES.score;
  const cut = match.settings.crowdCuts?.[0];
  const moveNo = Number(fen.split(" ")[5]) || 1;
  if (!cut || moveNo > cut.after) return null;
  return COACH_LINES.cut(match.settings.lobbySize / 2 - cut.keep, cut.after);
}
