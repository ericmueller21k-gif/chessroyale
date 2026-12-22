import { createContext } from "preact";
import { useContext } from "preact/hooks";
import type { BossDockProps } from "./components/BossDock.tsx";
import type { BankRun } from "./two-boards.ts";

/**
 * One board of a two-board match, as the normal fight's own screens draw it (Eric, Dec 22: "The only difference should be 2 boards than
 * our normal code"; docs/areas/two-boards.md). TwoBoards.tsx draws each board with PlayScreen and BossScreen inside a `Pane`. What a
 * match has once (the gear, your clock, your pawn, the God King) is left out of each board's screen, and TwoBoards.tsx draws it for both.
 */
export interface Pane {
  /** Which board: 0, the left one (a phone: the top one), or 1. */
  i: number;
  /** Your one clock while it runs, for the board's time bars and its last 3-2-1 (`total`: a full bar), or undefined while it stands still. */
  clock?: BankRun;
  total: number;
  /** The board takes no move now: you're picking a board for the God King, or your clock is out. */
  hold: boolean;
  /** The line under the board in place of its own (which board does he play on?), or null. */
  ask: string | null;
  /** What this board's screen asks of the one God King (his command, his fall, your power-ups): kept for TwoBoards.tsx's dock. */
  dock: (props: BossDockProps) => void;
}

const PaneContext = createContext<Pane | null>(null);
export const PaneProvider = PaneContext.Provider;
/** The board of a two-board match this is drawn in, or null in every other match. */
export const usePane = (): Pane | null => useContext(PaneContext);
