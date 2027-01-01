/**
 * A 1 v 1's extra check as its screen draws it (Eric, Jan 1, 2027; experimental, not in any game yet: only the scenes `duel-check…` make one).
 * Both clocks stop, the board goes back a few moves and you play them again for both sides, then each side makes a few fast moves.
 */
export interface DuelCheckView {
  step: "notice" | "back" | "jump" | "open" | "wait" | "fastNotice" | "fast" | "done";
  /** The number counting down over the board (the notice's 3, 2, 1). */
  count: number | null;
  /** What the board shows, and how many of the game's moves lead there (the moves and the pieces taken after it stay hidden). */
  fen: string;
  lastMove: string | null;
  ply: number;
  /** An opening is on the board: its moves, in place of the game's. */
  moves?: readonly string[];
  /** The board shows an earlier position or an opening: the real game is waiting. */
  earlier: boolean;
  /** You can move now. */
  yours: boolean;
  /** The seconds left for it, in place of your clock (or of theirs, in the fast moves). */
  seconds: { w: number | null; b: number | null };
  /** The status line, and the card in the chat's place: what this is, and how far you are. */
  line: string;
  title: string;
  words: string;
  steps: readonly ("done" | "missed" | "now" | "next")[];
}
