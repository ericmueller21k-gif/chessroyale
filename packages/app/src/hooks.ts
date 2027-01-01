import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { applyMove, baseAt } from "@chessroyale/chess";
import { isCrowdFifty, type BoardView, type GameView } from "./game.ts";
import { RANKED_1V1, openingPlies } from "@chessroyale/core";
import { media } from "./media.ts";
import { crowdAnimations, crowdTrail, onPrefsChange } from "./prefs.ts";

const MAX_REPLAY = 5;

type Listen = (changed: () => void) => () => void;

/**
 * Draws the component again at every change of `source`: something with a `subscribe` (a match, a party), or a listener such as
 * `onAccountChange`. None (null) is fine. Returns how many changes it has heard.
 *
 * It listens in a layout effect, in the same task as the drawing, so no message or answer can land between the two. A `useEffect` runs
 * after the paint, and what landed before it was never drawn: a leader alone in a Squads party saw no members and no PLAY (Dec 24,
 * docs/decisions/2026-12-24-listen-hook.md).
 */
export function useRedrawOn(source: Listen | { subscribe: Listen } | null | undefined): number {
  const [changes, changed] = useReducer((n: number, _: void) => n + 1, 0);
  useLayoutEffect(() => {
    const redraw = () => changed();
    return typeof source === "function" ? source(redraw) : source?.subscribe(redraw);
  }, [source]);
  return changes;
}

/** The windows open now that close on Escape (`useEscape`), the one on top last. */
const windows: object[] = [];

/**
 * Escape closes a window: its own, heard before anything under it (a page layer, the town, a match), from the frame that draws it. With
 * several open, the one opened last. `on`: false while it's closed, for a window that draws nothing then, or while a page covers it.
 */
export function useEscape(onClose: () => void, on = true): void {
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    if (!on) return;
    windows.push(close);
    const key = (e: KeyboardEvent) => e.key === "Escape" && windows.at(-1) === close && (e.stopImmediatePropagation(), close.current());
    addEventListener("keydown", key, true);
    return () => {
      removeEventListener("keydown", key, true);
      windows.splice(windows.indexOf(close), 1);
    };
  }, [on]);
}

export const seenKey = (b: Pick<BoardView, "id" | "generation">) => `${b.id}:${b.generation}`;

/** The moves a 50 v 50's board began with: its opening's, or a new game's after "Play on or start over?" (crowdStageFrom). */
const startPlies = (s: GameView["settings"], b: BoardView) => (b.generation && s.crowdStageFrom ? 2 * s.crowdStageFrom.move : openingPlies(s));

/** How often a screen that draws every frame draws its still parts (ms): as often as your move's screen draws (Play). */
export const STILL_MS = 200;

/**
 * For a screen that draws every frame (a boss's effects), when its still parts are drawn: the header, the boss by the
 * board, the chat, the dock. A key that changes whenever the match does, whenever the boss's state does (in solo it can
 * change between the match's changes, e.g. as its ultimate is readied: the boss's view is new then) and every STILL_MS
 * (what they read as they're drawn, such as the admins' brain line or the chat's wait, keeps up as on your move's
 * screen), never every frame. Use it as the dependency of a useMemo that makes the part's element: the same element,
 * and Preact leaves it alone.
 */
export function useStillKey(match: GameView, now: number): string {
  const changes = useRedrawOn(match);
  const boss = useRef<{ board: unknown; n: number }>({ board: null, n: 0 });
  const board = match.boss?.board ?? null;
  if (board !== boss.current.board) boss.current = { board, n: boss.current.n + 1 };
  return `${changes}:${boss.current.n}:${Math.floor(now / STILL_MS)}`;
}

/**
 * Replays the moves played on a board since this player last saw it (up to
 * 5), or the whole game from move 0 on a board that's new to them, then
 * settles on the current position. The steps are paced to fill `withinMs`
 * (the new board's settling-in time). Returns the position to show and
 * whether it's replaying.
 *
 * A 50 v 50 has one board all game, so only its opening is new to you: a page back in a running game (reloaded, or opened on another
 * device) shows the last move alone. Your clock is running and no move can be made while it replays. A boss battle the same: its entrance
 * plays the game so far (Boss.tsx), so a board you come upon here is one you're back on.
 */
export function useReplay(
  match: GameView,
  board: BoardView,
  withinMs = 2500,
): { fen: string; lastMove: string | null; replaying: boolean; fromStart: boolean } {
  const [frames] = useState(() => {
    const key = seenKey(board);
    const last = match.seen.get(key) ?? (match.boss || (isCrowdFifty(match) && board.ply > startPlies(match.settings, board)) ? board.ply - 1 : undefined);
    match.seen.set(key, board.ply);
    if (last === undefined && board.history.length) {
      // First time on this board: the whole game from its start (the starting position, or Freestyle's in a base at ply 0).
      let fen = baseAt(0, board.bases).fen;
      const out = [{ fen, lastMove: null as string | null }];
      board.history.forEach((m, i) => {
        fen = applyMove(fen, m);
        // (A piece Grex's fire destroyed after this move: gone from here on.)
        const base = baseAt(i + 1, board.bases);
        if (base.ply === i + 1) fen = base.fen;
        out.push({ fen, lastMove: m });
      });
      return out;
    }
    const missed = last === undefined ? 0 : board.ply - last;
    const k = Math.max(0, Math.min(MAX_REPLAY, missed, board.recent.length));
    if (k === 0) return [];
    const head = board.recent.slice(0, board.recent.length - k);
    let fen = head.reduce((f, m) => applyMove(f, m), board.recentFrom);
    const out = [{ fen, lastMove: head[head.length - 1] ?? null }];
    for (const m of board.recent.slice(board.recent.length - k)) {
      fen = applyMove(fen, m);
      out.push({ fen, lastMove: m });
    }
    return out;
  });
  const [step, setStep] = useState(0);
  const moves = Math.max(1, frames.length - 1);
  // A long game from move 0 plays quickly; a few missed moves play at a readable pace.
  const stepMs = Math.max(moves > MAX_REPLAY ? 90 : 350, Math.min(800, (withinMs - 1000) / moves));
  useEffect(() => {
    if (step >= frames.length - 1) return;
    return afterDrawn(step === 0 ? 400 : stepMs, () => setStep((s) => s + 1));
  }, [step, frames.length]);
  // A replay from move 0 starts at the initial position.
  const fromStart = frames[0]?.fen === baseAt(0, board.bases).fen && frames.length > 1;
  if (!frames.length || step >= frames.length - 1) return { fen: board.fen, lastMove: board.lastMove, replaying: false, fromStart };
  return { ...frames[step]!, replaying: true, fromStart };
}

/** What `afterDrawn` waits on: the page's frames, its timers and whether it's hidden (stand-ins in the unit tests). */
export type FrameClock = {
  frame: (fn: () => void) => () => void;
  timer: (fn: () => void, ms: number) => () => void;
  hidden: () => boolean;
  onHidden: (fn: () => void) => () => void;
};

const PAGE: FrameClock = {
  frame: (fn) => {
    const id = requestAnimationFrame(() => fn());
    return () => cancelAnimationFrame(id);
  },
  timer: (fn, ms) => {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
  hidden: () => document.hidden,
  onHidden: (fn) => {
    const on = () => document.hidden && fn();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  },
};

/**
 * Runs `fn` `ms` after the next frame the page draws, so what's on screen now is seen before `fn` changes it (each step of a
 * replay). A timer alone could run two steps between frames, so a ply never showed: a busy or loaded page draws no frame for
 * 100 ms or more as a match starts (main run 48786116042, Dec 11). A hidden page draws nothing, so there the wait is the clock's
 * alone. Returns a cancel.
 */
export function afterDrawn(ms: number, fn: () => void, clock: FrameClock = PAGE): () => void {
  let stopFrame = () => {};
  let stopHidden = () => {};
  let stopTimer = () => {};
  const wait = () => {
    stopFrame();
    stopHidden();
    stopTimer = clock.timer(fn, ms);
  };
  if (clock.hidden()) wait();
  else {
    stopFrame = clock.frame(wait);
    stopHidden = clock.onHidden(wait);
  }
  return () => {
    stopFrame();
    stopHidden();
    stopTimer();
  };
}

/** Settings → Board, "Animations" (picks as ghost pieces), kept in sync if it changes. */
export function useBoardAnimations(): boolean {
  const [on, setOn] = useState(crowdAnimations());
  useLayoutEffect(() => onPrefsChange(() => setOn(crowdAnimations())), []);
  return on;
}

/** Settings → Board, "Motion trail" (picks fly to their squares, with animations on), kept in sync if it changes. */
export function useMotionTrail(): boolean {
  const [on, setOn] = useState(crowdTrail());
  useLayoutEffect(() => onPrefsChange(() => setOn(crowdTrail())), []);
  return on;
}

/** A media query, drawn again as its answer changes. */
export function useMedia(query: string): boolean {
  // (Every width with the upright-tablet rule: media.ts.)
  const [on, setOn] = useState(() => matchMedia(media(query)).matches);
  useEffect(() => {
    const mq = matchMedia(media(query));
    const fn = () => setOn(mq.matches);
    mq.addEventListener("change", fn);
    fn();
    return () => mq.removeEventListener("change", fn);
  }, [query]);
  return on;
}

/**
 * False for a moment after buttons come up where others were, or over the board: they take no tap till then, as one already on its way
 * wasn't meant for them (`drawAnswerWaitMs`, Dec 30). Theirs: `aria-disabled={!ready}`, which looks no different.
 */
export function useTapReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), RANKED_1V1.drawAnswerWaitMs);
    return () => clearTimeout(id);
  }, []);
  return ready;
}
