import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { BoardSide } from "@chessroyale/core";
import { myTeam, type GameView } from "../game.ts";
import { useRedrawOn } from "../hooks.ts";
import { boardColorsShown, onPrefsChange } from "../prefs.ts";

/**
 * The game a board is drawn in (Eric, Dec 30: a board for White and a board for Black): its id, for "?" (core randomBoard), and your color in
 * it. `side` null: a game with no color of your own (Classic, where you move for the side whose turn it is), so the side at the bottom.
 * A board outside every game (a puzzle, a preview, a game watched) is White's.
 */
export interface Played {
  game: string;
  side: BoardSide | null;
}
const PlayedContext = createContext<Played | null>(null);
export const PlayedIn = PlayedContext.Provider;

const made = new Map<string, Played>();
/** The same object for the same game and color, so a screen drawn again doesn't draw its boards again for it. */
export function played(game: string, side: BoardSide | null): Played {
  const key = `${game}|${side}`;
  const p = made.get(key) ?? { game, side };
  made.set(key, p);
  return p;
}

const ids = new WeakMap<object, string>();
/** A game with no id of its own (played on this device, gone with the page): one made up for it. */
export function gameId(game: object): string {
  const id = ids.get(game) ?? Math.random().toString(36).slice(2);
  ids.set(game, id);
  return id;
}

/** The colors for a board drawn here with `orientation` at the bottom. */
export function useBoardColors(orientation: "white" | "black"): string {
  useRedrawOn(onPrefsChange);
  const p = useContext(PlayedContext);
  if (!p) return boardColorsShown("w");
  return boardColorsShown(p.side ?? (orientation === "white" ? "w" : "b"), p.game);
}

/**
 * A match's: your team's color, or the crowd's against a boss (never the way the board is turned: Boingo turns it over); none in Classic.
 * Its id is an online match's code, or the one a game on this device is kept with (solo.ts gameId).
 */
export const playedMatch = (m: Pick<GameView, "standings" | "boss"> & { code?: string; gameId?: string }): Played =>
  played(m.code ?? m.gameId ?? gameId(m), myTeam(m) ?? m.boss?.crowdSide ?? null);

/** A 1 v 1's, on its normal screen and Focus mode's: your color, and its code (one with none: a game on this device). */
export const playedDuel = (session: object, snap: { code?: string | null; you: BoardSide }): Played => played(snap.code ?? gameId(session), snap.you);
