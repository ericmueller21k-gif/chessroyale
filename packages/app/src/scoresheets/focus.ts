/**
 * Focus mode (Eric, Dec 30; docs/areas/ranked.md, "Focus mode"): a switch on the 1 v 1's search and in Settings → 1 V 1, off unless switched
 * on, kept on the device. With it on, your 1 v 1 games show the board, the names, the clocks and what you need to play. It began (Dec 17)
 * as the scoresheet pops' switch, and whoever had it on then keeps it on.
 *
 * Here too is the one gate for everything that isn't the game (`quietGame`): while such a game is played, the pop-ups over every screen wait
 * (components/Popups.tsx), and only the game's own sounds play (sound.ts).
 */
import { useLayoutEffect } from "preact/hooks";
import { useRedrawOn } from "../hooks.ts";

const FOCUS_KEY = "brc.focusMode";
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
const listen = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

export function focusMode(): boolean {
  try {
    return localStorage.getItem(FOCUS_KEY) === "1";
  } catch {
    return false;
  }
}

export function setFocusMode(on: boolean) {
  try {
    localStorage.setItem(FOCUS_KEY, on ? "1" : "0");
  } catch {
    // No storage: it stays off.
  }
  changed();
}

/** The switch as it is now, drawn again as it changes (the search's and Settings' are the same one). */
export function useFocusMode(): boolean {
  useRedrawOn(listen);
  return focusMode();
}

/** Each game's own answer, read once as the game is found: a change during a game is the next one's. */
const games = new WeakMap<object, boolean>();
export function focusFor(game: object): boolean {
  let on = games.get(game);
  if (on === undefined) games.set(game, (on = focusMode()));
  return on;
}

// ---------------- The gate ----------------

const quiet = new Set<object>();
/** A game in Focus mode is being played: nothing but the game shows or sounds. */
export const quietGame = (): boolean => quiet.size > 0;

/** Drawn again as such a game starts and ends. */
export function useQuiet(): boolean {
  useRedrawOn(listen);
  return quietGame();
}

/** Holds everything that isn't the game while `on` (screens/DuelFocus.tsx, from the game being found to its end). */
export function useHoldQuiet(on: boolean): void {
  useLayoutEffect(() => {
    if (!on) return;
    const game = {};
    quiet.add(game);
    changed();
    return () => {
      quiet.delete(game);
      changed();
    };
  }, [on]);
}
