import { createContext } from "preact";
import { useContext, useEffect, useState } from "preact/hooks";
import { media } from "./media.ts";

/**
 * Where a computer's game screen takes its three columns (the scoreboard or the boss's column, the board, the moves and chat). The one
 * place that says so: GameFrame (FrontMenu.tsx) puts the answer on the frame as `data-wide`, the stylesheets' three-column rules start with
 * `:where([data-wide])` and the two-column ones with `:where(.gm-frame:not([data-wide]))`, and the code asks `useWide()`.
 *
 * - Every game but a boss battle: from FRAME_FROM px, as the 50 v 50's and Squads' own frames do (CROWD_FRAME, SQ_SIDE).
 * - A boss battle (alone, a raid, a Battle Tower floor, the Hidden Boss): where the board beside three columns is at least as big as it is
 *   beside two (Dec 22: a raid's went from 536 to 320 px as the window reached 1100 px). The two-column board keeps its 1099 px size until
 *   then, so it never shrinks as the window grows: about 1312 px wide for a raid, 1276 px for Boss alone, sooner in a short window.
 *   docs/decisions/2026-12-22-wide-columns.md.
 */
export const FRAME_FROM = 1100;
export const FRAME = `(min-width: ${FRAME_FROM}px) and (min-height: 600px)`;

/** A boss battle's screen, as far as its columns go. */
export interface BossColumns {
  /** The left column is the scoreboard (a raid, a tower party's floor); else the boss's own column, narrower. */
  scoreboard: boolean;
  /** Beside two columns, the scoreboard and the chat are a row under the board (board-size.css, `--bd-under`): a chat that's on. */
  row: boolean;
  /** A Battle Tower floor: its bar is taller. */
  tower: boolean;
}

/** The px each layout leaves the board (board-size.css has the sums; e2e/desktop-board.spec.ts holds the two together). */
const ROOM = {
  /** What three columns take of the window's width: the side menu, the left column, the least right column, the gaps and edges. */
  beside: { scoreboard: 776, boss: 676 },
  /** Over and under the board: the boss's bar and the dock's row; a tower floor's bar is taller. */
  over: 123,
  tower: 28,
  /** The row under the board, and the least board it leaves (`--bd-h`). */
  row: 147,
  rowLeast: 336,
  /** The least board beside three columns with a chat under the moves: two whole lines of it, and two rows of moves (board-size.css). */
  chat: 402,
};
/** The two-column board at its most: its size in a 1099 px window (px; the frame's `--bd-two`). */
export const twoColumnBoard = (b: BossColumns): number => (b.scoreboard ? 536 : 600);

/** Whether a boss battle takes three columns in a window this size (from FRAME_FROM px; pure). */
export function bossWide(w: number, h: number, b: BossColumns): boolean {
  const tall = h - ROOM.over - (b.tower ? ROOM.tower : 0);
  const two = Math.min(b.row ? Math.max(ROOM.rowLeast, tall - ROOM.row) : tall, twoColumnBoard(b));
  return w >= FRAME_FROM && w - (b.scoreboard ? ROOM.beside.scoreboard : ROOM.beside.boss) >= Math.max(two, b.row ? ROOM.chat : 0);
}

const now = (b: BossColumns | null) => matchMedia(media(FRAME)).matches && (!b || bossWide(innerWidth, innerHeight, b));

/** GameFrame's: whether the window has the three columns, followed as it changes. */
export function useWideColumns(b: BossColumns | null): boolean {
  const wide = now(b);
  const [, again] = useState(wide);
  useEffect(() => {
    // (Drawn again only as the answer changes, never at every step of a drag.)
    const fn = () => again(now(b));
    fn();
    addEventListener("resize", fn);
    return () => removeEventListener("resize", fn);
  }, [b?.scoreboard, b?.row, b?.tower]);
  return wide;
}

/** GameFrame's answer for the screen in it: `wide`, its three columns; `column`, a boss's own column (Boss alone, a tower floor), however many. */
export const Columns = createContext({ wide: false, column: false });
/** Whether this game screen has the three columns. */
export const useWide = () => useContext(Columns).wide;
