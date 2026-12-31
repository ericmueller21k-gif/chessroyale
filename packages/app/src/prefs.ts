import { BOARD_SKINS, CRATE_BOARDS, DEFAULT_PAWN_COLOR, RANDOM_BOARD, SQUADS_LOBBY, boardVars, pawnColorOf, randomBoard, type BoardPicks, type BoardSide, type PawnColor } from "@chessroyale/core";
import { testSwitchesAllowed } from "./test-switches.ts";
import { drawingSearch } from "./drawing-switches.ts";

/** Small per-device preferences. */

const ANIM_KEY = "brc.crowdAnim";
const listeners = new Set<() => void>();

/**
 * Settings → Board, "Animations": every pick as a ghost piece on its square (on), or just name tags and only the chosen
 * piece moves (off). Wherever picks show: Crowd, raids, Classic's and Squads' reveals.
 */
export function crowdAnimations(): boolean {
  const q = new URLSearchParams(drawingSearch()).get("anim");
  if (q !== null) return q !== "0";
  try {
    return localStorage.getItem(ANIM_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setCrowdAnimations(on: boolean) {
  try {
    localStorage.setItem(ANIM_KEY, on ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

export function onPrefsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const JUMP_NEXT_KEY = "brc.squads.jumpNext";

/**
 * Squads, Relay: "Jump to my next board" (Eric, Oct 14). On: once you've moved, the big board goes to the board you
 * play next turn, to study it while you wait. Off: you stay on your board until the game moves you. Remembered on the
 * device; a device that hasn't set it gets SQUADS_LOBBY.watching.jumpToNext (on).
 */
export function squadsJumpNext(): boolean {
  try {
    const v = localStorage.getItem(JUMP_NEXT_KEY);
    return v === null ? SQUADS_LOBBY.watching.jumpToNext : v === "1";
  } catch {
    return SQUADS_LOBBY.watching.jumpToNext;
  }
}

export function setSquadsJumpNext(on: boolean) {
  try {
    localStorage.setItem(JUMP_NEXT_KEY, on ? "1" : "0");
  } catch {
    // Not important: it lasts until a reload.
  }
  listeners.forEach((l) => l());
}

const TRAIL_KEY = "brc.crowdTrail";

/**
 * Settings → Board, "Motion trail" (with animations on): every new pick flies from its piece's square to where it lands
 * (in Crowd and raids with a short trail), then hands over to the one fixed ghost on that square. Off: picks just pop
 * in place.
 */
export function crowdTrail(): boolean {
  const q = new URLSearchParams(drawingSearch()).get("trail");
  if (q !== null) return q !== "0";
  try {
    return localStorage.getItem(TRAIL_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setCrowdTrail(on: boolean) {
  try {
    localStorage.setItem(TRAIL_KEY, on ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

/**
 * Board colors (Eric, Oct 18; the locker's Boards tab since Dec 19, Settings before): the squares of every board this device draws. One pick
 * for the board you play on as White and one for Black's since Dec 30, each a free board or RANDOM_BOARD ("?"). Only this device: never sent
 * anywhere, and other players see their own. Remembered in localStorage; Black's follows White's until it has its own.
 */
export const BOARD_COLORS = ["classic", "green", "gold"] as const;
export type BoardColors = (typeof BOARD_COLORS)[number];
export type DeviceBoard = BoardColors | typeof RANDOM_BOARD;
export const BOARD_SIDES = ["w", "b"] as const;

const BOARD_COLORS_KEY: Record<BoardSide, string> = { w: "brc.boardColors", b: "brc.boardColorsBlack" };

/** What a stored value means: one of the three, or "?"; anything else (nothing, junk, a newer build's name) is Classic. */
export function parseBoardColors(stored: unknown): DeviceBoard {
  return stored === RANDOM_BOARD ? RANDOM_BOARD : (BOARD_COLORS.find((c) => c === stored) ?? "classic");
}

/** (Without storage, a pick lasts as long as the page.) */
let boardColorsMemory: Partial<Record<BoardSide, DeviceBoard>> = {};

export function boardColors(side: BoardSide = "w"): DeviceBoard {
  const memory = boardColorsMemory[side] ?? boardColorsMemory.w;
  if (memory) return memory;
  try {
    return parseBoardColors((side === "b" ? localStorage.getItem(BOARD_COLORS_KEY.b) : null) ?? localStorage.getItem(BOARD_COLORS_KEY.w));
  } catch {
    return "classic";
  }
}

/**
 * The boards on your account, by their colors' ids (a board keeper's skin, Dec 12: "walnut"; a crate board's, Dec 19: "christmas"): White's
 * and Black's place (RANDOM_BOARD: "?"; null: this device's pick), and every one you own, for "?". They win over the device's picks. Set
 * from the account as it loads and changes (main.tsx), and kept on the device, so a page that opens into a game has them before the account
 * answers; a sign-out clears them with the rest (account.ts).
 */
export interface AccountBoards extends BoardPicks {
  owned: readonly string[];
}
const NO_BOARDS: AccountBoards = { w: null, b: null, owned: [] };
const ACCOUNT_BOARDS_KEY = "brc.accountBoards";
const isBoard = (id: unknown): id is string => BOARD_SKINS.some((b) => b.id === id) || CRATE_BOARDS.some((b) => b.id === id);
const placeOf = (id: unknown): string | null => (id === RANDOM_BOARD || isBoard(id) ? id : null);
let accountBoards: AccountBoards = ((): AccountBoards => {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(ACCOUNT_BOARDS_KEY) ?? "null") as Partial<AccountBoards> | null;
    return v ? { w: placeOf(v.w), b: placeOf(v.b), owned: Array.isArray(v.owned) ? v.owned.filter(isBoard) : [] } : NO_BOARDS;
  } catch {
    return NO_BOARDS;
  }
})();
/** Whether the account has answered (or there's none): until then "?" is drawn from what this device last knew, and not held to it. */
let boardsKnown = false;
/** What this device has kept (a pick shows before it's kept: showAccountBoard). */
let boardsKept = JSON.stringify(accountBoards);
export function setAccountBoards(boards: AccountBoards | null) {
  const next = boards ?? NO_BOARDS;
  boardsKnown = true;
  const text = JSON.stringify(next);
  if (text !== boardsKept) {
    boardsKept = text;
    try {
      if (boards) localStorage.setItem(ACCOUNT_BOARDS_KEY, text);
      else localStorage.removeItem(ACCOUNT_BOARDS_KEY);
    } catch {
      // Not important: the next page shows the device's pick until the account answers.
    }
  }
  if (text === JSON.stringify(accountBoards)) return;
  accountBoards = next;
  applyBoardColors();
  listeners.forEach((l) => l());
}

/** A pick on its way to the account, shown at once in `sides` (`colors` null: this device's pick); setAccountBoards says what became of it. */
export function showAccountBoard(colors: string | null, sides: readonly BoardSide[] = BOARD_SIDES) {
  accountBoards = { ...accountBoards, ...Object.fromEntries(sides.map((s) => [s, colors])) };
  applyBoardColors();
  listeners.forEach((l) => l());
}

/** What a place holds now: a board's colors, or RANDOM_BOARD. */
export const boardPick = (side: BoardSide): string => accountBoards[side] ?? boardColors(side);
/** Where there's no game (a puzzle, a preview, a board watched with no id): "?" is one board for this visit. */
const VISIT = Math.random().toString(36).slice(2);
/**
 * The boards "?" has drawn, by game and color, the last few games' kept on this device: a game keeps its board while you own it, whatever you
 * win or trade away meanwhile and however often the page loads again.
 */
const DRAWN_KEY = "brc.boardsDrawn";
const DRAWN_KEPT = 12;
const drawnKept = (): [string, string][] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(DRAWN_KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((e) => Array.isArray(e) && typeof e[0] === "string" && (isBoard(e[1]) || BOARD_COLORS.includes(e[1]))) : [];
  } catch {
    return [];
  }
};
const drawn = new Map(drawnKept());
/** The colors a board draws: the place's own, or "?"'s in the game `game` (core randomBoard), the same for the whole game and after a reload. */
export function boardColorsShown(side: BoardSide = "w", game: string = VISIT): string {
  const pick = boardPick(side);
  if (pick !== RANDOM_BOARD) return pick;
  const key = `${game}|${side}`;
  const owned = [...BOARD_COLORS, ...accountBoards.owned];
  const had = drawn.get(key);
  if (had && owned.includes(had)) return had;
  const board = randomBoard(game, side, owned);
  if (!boardsKnown) return board;
  drawn.set(key, board);
  try {
    if (game !== VISIT) localStorage.setItem(DRAWN_KEY, JSON.stringify([...new Map([...drawnKept(), [key, board]])].slice(-DRAWN_KEPT)));
  } catch {
    // Not important: the game's id gives the same board again while you own the same ones.
  }
  return board;
}

/**
 * The board keeper's boards' colors (core's BOARD_SKINS, boardVars) and the crate boards' (CRATE_BOARDS, Dec 19: their own frames) as the
 * stylesheet's rules, one `[data-board-colors="<id>"]` each, put on the page once: every board, and every preview that carries the
 * attribute, colors itself from them as from the free three.
 */
function installBoardSkins() {
  if (typeof document === "undefined" || !document.head || document.getElementById("board-skins")) return;
  const style = document.createElement("style");
  style.id = "board-skins";
  style.textContent = [...BOARD_SKINS, ...CRATE_BOARDS].map((b) => `[data-board-colors="${b.id}"]{${Object.entries(boardVars(b)).map(([k, v]) => `${k}:${v}`).join(";")}}`).join("\n");
  document.head.append(style);
}

/**
 * Puts White's board on the page (`<html data-board-colors>`): the colors of whatever draws squares outside a board. Each board carries its
 * own (components/Board.tsx). Called once at start-up (main.tsx) and by every pick.
 */
export function applyBoardColors() {
  if (typeof document === "undefined") return;
  installBoardSkins();
  const c = boardColorsShown();
  if (document.documentElement.getAttribute("data-board-colors") !== c) document.documentElement.setAttribute("data-board-colors", c);
}

/** This device's pick for `sides`: a place left out keeps what it had (Black's, which followed White's, is written down first). */
export function setBoardColors(c: DeviceBoard, sides: readonly BoardSide[] = BOARD_SIDES) {
  const pick = parseBoardColors(c);
  const next = { w: boardColors("w"), b: boardColors("b") };
  for (const s of sides) next[s] = pick;
  try {
    localStorage.setItem(BOARD_COLORS_KEY.w, next.w);
    if (next.b === next.w) localStorage.removeItem(BOARD_COLORS_KEY.b);
    else localStorage.setItem(BOARD_COLORS_KEY.b, next.b);
    boardColorsMemory = {};
  } catch {
    boardColorsMemory = next;
  }
  applyBoardColors();
  listeners.forEach((l) => l());
}

const PREMOVES_KEY = "brc.premoves";
const BOARD_MARKS_KEY = "brc.boardMarks";

/**
 * Settings → Board, "Premoves" (chess.com's; on unless switched off): moving ahead while it's the other side's turn
 * (docs/areas/board.md, "Arrows, highlights and premoves"). Per device.
 */
export function premovesOn(): boolean {
  try {
    return localStorage.getItem(PREMOVES_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setPremovesOn(on: boolean) {
  try {
    localStorage.setItem(PREMOVES_KEY, on ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

/**
 * Settings → Board, "Arrows and highlights" (chess.com's right-click arrows and squares, with a mouse; on unless switched
 * off). Per device; what you draw is never sent anywhere.
 */
export function boardMarksOn(): boolean {
  try {
    return localStorage.getItem(BOARD_MARKS_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setBoardMarksOn(on: boolean) {
  try {
    localStorage.setItem(BOARD_MARKS_KEY, on ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

const VIBRATION_KEY = "brc.vibration";

/**
 * Settings → Sound, "Vibration" (Eric, Nov 9; on unless switched off): every haptic (haptics.ts), the board's taps and
 * moves and the boss moments. Per device; greyed where the device can't vibrate.
 */
export function vibrationOn(): boolean {
  try {
    return localStorage.getItem(VIBRATION_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setVibrationOn(on: boolean) {
  try {
    localStorage.setItem(VIBRATION_KEY, on ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

const PRACTICE_KEY = "brc.practice";

/*
 * The testers' options (Settings → Testing, shown to admins; Eric, Oct 15: "The engine moves and eval settings will be
 * phased to an admin only menu for testers"). They count only where the test switches do (an admin, a test server, the
 * dev server: test-switches.ts). For players the eval bar is off and practice mode is off, whatever a device stored.
 */

/**
 * The eval bar (the engine's winning chances, left of the board): off for everyone (Eric, Nov 1: "it should never actually
 * be displayed… disable it across the board… Nothing gets resized when the eval bar isn't enabled"). Settings → Testing shows
 * its row switched off and not tappable ("Off for now"), and a device's stored choice is ignored. Nothing draws the bar, so
 * every board lays out as a player's does. The value is worked out only where it's read: a boss battle (EvalBar's `read`; `knownEval`:
 * the God King's word on how it's going).
 */
export const evalBarOn = (): boolean => false;

/** Practice mode (unlimited power-ups, the engine's top 3 at any time): for testers, off unless switched on. */
export function practiceOn(): boolean {
  if (!testSwitchesAllowed()) return false;
  try {
    return localStorage.getItem(PRACTICE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPracticeOn(on: boolean) {
  try {
    localStorage.setItem(PRACTICE_KEY, on ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

const PUZZLES_HIDDEN_KEY = "brc.searchPuzzlesHidden";

/**
 * "Hide puzzles" on the search screens (Eric, Dec 21; components/SearchPuzzle.tsx usePuzzles): the device's copy of the account's choice
 * (Dec 26, account.ts puzzlesHidden), for before the account has loaded and for one that never chose. Null: nothing chosen on this device.
 */
export function searchPuzzlesChoice(): boolean | null {
  try {
    const kept = localStorage.getItem(PUZZLES_HIDDEN_KEY);
    return kept === null ? null : kept === "1";
  } catch {
    return null;
  }
}

/** Never chosen is hidden (Eric, Dec 30: "We can just hide puzzles by default"). */
export const searchPuzzlesHidden = (): boolean => searchPuzzlesChoice() ?? true;

export function setSearchPuzzlesHidden(hidden: boolean) {
  try {
    localStorage.setItem(PUZZLES_HIDDEN_KEY, hidden ? "1" : "0");
  } catch {
    // Not important.
  }
}

/** The search's "Want puzzles while you wait?" (SearchPuzzle.tsx ShowPuzzles), once per account on this device: true the first time it's asked for. */
export function firstPuzzlesOffer(uid: string): boolean {
  const key = `brc.puzzlesOffered.${uid}`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
    return true;
  } catch {
    // (No storage: it couldn't be kept to once.)
    return false;
  }
}

const CHAT_OFF_KEY = "brc.chatOff";

/** Quick chat off: nothing shows and nothing can be sent (remembered on the device). */
export function chatOff(): boolean {
  try {
    return localStorage.getItem(CHAT_OFF_KEY) === "1";
  } catch {
    return false;
  }
}

export function setChatOff(off: boolean) {
  try {
    localStorage.setItem(CHAT_OFF_KEY, off ? "1" : "0");
  } catch {
    // Not important.
  }
  listeners.forEach((l) => l());
}

/**
 * Phone: the space under the board. One view, remembered on the device, so its buttons can never disagree:
 * - `layout`: the scoreboard and chat side by side (split), or one of them full width (board, chat);
 * - `open`: false folds it to just its header bar (the board takes the room).
 * Showing a layout (a panel full width, or side by side again) always opens it; folding keeps the layout.
 * Without chat (solo, Classic, or chat off) the scoreboard is alone, full width, whatever the layout says.
 */
export type UnderBoardLayout = "split" | "board" | "chat";
export interface UnderBoardView {
  layout: UnderBoardLayout;
  open: boolean;
}

const UNDER_BOARD_VIEW_KEY = "brc.underBoardView";
/** An older build's two settings, one per button (Oct 7, 2026): the layout, and the fold ("0": folded). */
const LEGACY_LAYOUT_KEY = "brc.underBoard";
const LEGACY_OPEN_KEY = "brc.miniTower";

const layoutOf = (v: unknown): UnderBoardLayout => (v === "board" || v === "chat" ? v : "split");
let view: UnderBoardView | null = null;

export function underBoardView(): UnderBoardView {
  if (view) return view;
  view = { layout: "split", open: true };
  try {
    const saved = localStorage.getItem(UNDER_BOARD_VIEW_KEY);
    if (saved) {
      const v = JSON.parse(saved) as Partial<UnderBoardView> | null;
      view = { layout: layoutOf(v?.layout), open: v?.open !== false };
    } else {
      // From an older build: its layout, and its fold, except that a full-width panel opens (folded, it could be
      // a full-height empty box, and in this view a full-width panel is always shown open).
      const layout = layoutOf(localStorage.getItem(LEGACY_LAYOUT_KEY));
      view = { layout, open: layout !== "split" || localStorage.getItem(LEGACY_OPEN_KEY) !== "0" };
      localStorage.setItem(UNDER_BOARD_VIEW_KEY, JSON.stringify(view));
      localStorage.removeItem(LEGACY_LAYOUT_KEY);
      localStorage.removeItem(LEGACY_OPEN_KEY);
    }
  } catch {
    // No storage: the default, kept in memory.
  }
  return view;
}

function saveUnderBoardView(next: UnderBoardView) {
  view = next;
  try {
    localStorage.setItem(UNDER_BOARD_VIEW_KEY, JSON.stringify(next));
  } catch {
    // Not important: it lasts until a reload.
  }
  listeners.forEach((l) => l());
}

/** A panel full width, or both side by side: always shown open (bigger means you see what's in it). */
export const showUnderBoard = (layout: UnderBoardLayout) => saveUnderBoardView({ layout, open: true });

/** Folds the space under the board to its header bar, or opens it again, keeping the layout. */
export const foldUnderBoard = (open: boolean) => saveUnderBoardView({ ...underBoardView(), open });

const PAWN_KEY = "brc.pawnColor";
let pawnMemory: PawnColor | null = null;

/**
 * The default pawn color on this device (Eric, Nov 7): a guest's (a signed-in player's is on the account: account.ts,
 * `myPawnColor`). Without storage it lasts as long as the page. Nothing else is sent anywhere.
 */
export function devicePawnColor(): PawnColor {
  if (pawnMemory) return pawnMemory;
  try {
    return pawnColorOf(localStorage.getItem(PAWN_KEY));
  } catch {
    return DEFAULT_PAWN_COLOR;
  }
}

export function setDevicePawnColor(c: PawnColor) {
  try {
    localStorage.setItem(PAWN_KEY, c);
    pawnMemory = null;
  } catch {
    pawnMemory = c;
  }
}
