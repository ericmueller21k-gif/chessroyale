import { SIDE_FEEL, SIDE_TALLEST, SIDE_WIDEST, bigScale, stackScale } from "./side-size.ts";

/**
 * A two-board match's sizes (Eric, Dec 22: the figures "reasonable", as in a normal minion's fight; docs/areas/two-boards.md). The figures
 * come first: your pawn, the God King and the two minions are the size a fight of one board draws them at in the same window, and the two
 * boards take the room left. Pure: TwoBoards.tsx measures the window and sets what this answers. e2e/two-boards.spec.ts holds each size
 * against a real fight at every key size.
 */

/** The window: its width and height, and which of the three layouts it has. */
export interface FightWindow {
  w: number;
  h: number;
  /** A computer or a tablet across (COMPUTER_LAYOUT): the figures beside the board. Else a phone or a tablet upright. */
  computer: boolean;
  /** The side menu stands beside the match (GAME_MENU). */
  menu: boolean;
}

/** The side menu's width (px; game-frame.css): its icons alone, or with their labels. */
const MENU = { icons: 80, labels: 232 };

const down = (v: number, step: number) => Math.round(Math.floor(v / step + 1e-6) * step * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** What a one-board fight's strip leaves for the panel, your pawn and the God King (px): the window less its board and this. */
const STRIP_REST = 205;
/** The gap between the two of them stacked there (px). */
const STRIP_GAP = 6;
/** Your pawn's box and the God King's drawing beside it at 1× (px), as BossCharacter.tsx fitSides measures them. */
const PAWN_AND_KING = 248;

/**
 * The sizes a one-board fight has in this window: its minion's screen px a sprite px (`s`), your pawn's and the God King's (`k`). `labels`:
 * its side menu shows its labels.
 */
export function oneBoardFigures(win: FightWindow): { s: number; k: number; labels: boolean } {
  if (!win.computer) {
    const board = Math.min(win.w - 28, win.h - 330);
    const strip = win.h - STRIP_REST - board;
    // (Its squares are whole pixels, from its left edge: the few it leaves are room too.)
    const right = (win.w - board) / 2 + (board % 8);
    const k = stackScale(strip - STRIP_GAP, right) || bigScale(board, strip, right) || 1;
    return { s: 2, k: Math.floor(k * 100) / 100, labels: false };
  }
  // (The menu's labels show where the board keeps its size with them: FrontMenu.tsx useMenuLabels.)
  const most = (w: number) => Math.min(win.h - 123, w - 316 - 280);
  const fit = (w: number) => Math.floor(most(w) / 8) * 8;
  const icons = win.w - (win.menu ? MENU.icons : 0);
  const labels = win.w - (win.menu ? MENU.labels : 0);
  const shows = win.menu && labels >= 1100 && fit(labels) === fit(icons);
  const w = shows ? labels : icons;
  if (win.w < 1100) return { s: 2, k: 1, labels: false };
  // The board and its left edge (board-size.css, `.bf-frame`).
  const board = fit(w);
  const left = 278 + Math.floor(Math.max(0, w - 316 - most(w) - 340) / 2);
  const over = board * SIDE_FEEL.over;
  const s = Math.max(SIDE_FEEL.min, down(Math.min(SIDE_FEEL.max, board / SIDE_FEEL.boardPerPx, (left + over - 10 - SIDE_FEEL.margin) / SIDE_WIDEST, (board + 50) / SIDE_TALLEST), SIDE_FEEL.step));
  const k = clamp(down(Math.min(s / 2, (SIDE_FEEL.kingFill * (w - SIDE_FEEL.margin - (left + board - over))) / PAWN_AND_KING), SIDE_FEEL.step), 1, SIDE_FEEL.kingMax);
  return { s, k, labels: shows };
}

/** The room round the boards (px), matched by two-boards.css. */
export const TWO_BOARDS_ROOM = {
  /** The top line (your clock, the challenges, the gear) with the padding over it: a computer's, and a phone's, whose clock stands 7 px over the board. */
  top: 32,
  topPhone: 36,
  /** The gap between the two boards' panes, and the screen's side padding (each side). */
  gap: 12,
  edge: 14,
  /** From a board to the nearest drawing over and under it (styles.css `--edge`), the pieces taken in their line (`--cap-line`) too. */
  line: 7,
  /** A computer's pane: the boss's bar over the board; the row under the pieces taken. */
  bar: 45,
  row: 34,
  /** Between the panes and the figures' line, and under it. */
  foot: 8,
  /** A phone's pane: the column left of its board (the boss's name, figure, line and arrows). */
  who: 78,
} as const;

/** A line of pieces taken under a board (px), and under one of 591 px or more. */
const CAP = 16.8;
const WIDE_CAP = 20.8;

/** What the screen is laid out from: `side`, the boards side by side; `board`, each board's side; `who`, the column left of each. */
export interface TwoBoardSizes {
  s: number;
  k: number;
  side: boolean;
  board: number;
  who: number;
  /** The height the line under the boards keeps for your pawn and the God King. */
  strip: number;
  /** The line of pieces taken under each board (px): `--cap-line`, by the board's width (components/captured.css). */
  cap: number;
  /** A computer's move lists, side by side under the left board. */
  list: number;
  /** The widest box for the God King's words, left of your pawn (a computer: from the left board's edge); `over`: over his head, a phone's. */
  say: number;
  over: boolean;
  /** The side menu shows its labels: where it does in a fight of one board. */
  labels: boolean;
}

/** `reach`: the widest of the two bosses' drawings (sprite px), for a computer's column left of each board. */
export function twoBoardSizes(win: FightWindow, reach: number): TwoBoardSizes {
  const R = TWO_BOARDS_ROOM;
  const fig = oneBoardFigures(win);
  const step = (v: number) => Math.max(64, Math.floor(v / 8) * 8);
  if (win.computer) {
    // (The boards' room: the window less the side menu, as wide as a fight of one board has it.)
    const full = win.w - (win.menu ? (fig.labels ? MENU.labels : MENU.icons) : 0);
    const w = full - 2 * R.edge;
    // (A roster boss, the test page's, may be twice a minion's width: at most a fifth of the window for his column.)
    const s = Math.min(fig.s, down((full / 5 - 12) / reach, SIDE_FEEL.step));
    const who = Math.ceil(reach * s) + 12;
    // (His feet, and the crowns under them.)
    const strip = Math.ceil(150 * fig.k);
    const fits = (cap: number) => step(Math.min(win.h - R.top - R.bar - R.row - 3 * R.line - cap - strip - 2 * R.foot, (w - R.gap) / 2 - who));
    const cap = fits(WIDE_CAP) >= 591 ? WIDE_CAP : CAP;
    const board = fits(cap);
    const list = Math.floor(Math.min(340, (who + board - 8) / 2));
    const say = Math.floor(Math.min(200, full / 2 - 290 * fig.k - 8));
    return { s, k: fig.k, side: true, board, cap, who, strip, list, say, over: false, labels: fig.labels };
  }
  const w = win.w - 2 * R.edge;
  const strip = Math.ceil(62 * fig.k);
  const cap = win.w < 390 ? 15.2 : CAP;
  const under = R.line + cap;
  const h = win.h - R.topPhone - strip - R.foot;
  const stacked = Math.min((h - R.line) / 2 - under, w - R.who);
  const beside = Math.min(h - under, (w - R.gap) / 2 - R.who);
  const side = beside > stacked;
  const board = step(Math.max(stacked, beside));
  // (Room under the boards for three rows of words and their tail.)
  const over = h - R.foot - (side ? board + under : 2 * (board + under) + R.line) >= 50;
  const say = Math.floor(over ? Math.min(340, w) : Math.min(300, win.w - R.edge - 116 * fig.k - 22));
  return { ...fig, side, board, cap, who: R.who, strip, list: 0, say, over, labels: false };
}
