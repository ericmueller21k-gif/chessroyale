import type { TutorialPartId } from "@chessroyale/core";
import { START_FEN, applyMove } from "@chessroyale/chess";
import { Board } from "../components/Board.tsx";
import type { TutorialContext, TutorialPart } from "./types.ts";

/**
 * A part until its own is written, (sample/index.tsx is the shape to copy): a board, a lit square to tap, a move, a skip ahead. Each folder's `index.tsx`
 * exports one; the part's helper replaces it there.
 */
export interface PlaceholderDemo {
  ctx: TutorialContext;
  fen: string;
  last: string | null;
}
const played = (d: PlaceholderDemo, uci: string) => {
  d.fen = applyMove(d.fen, uci);
  d.last = uci;
  d.ctx.redraw();
};

export function placeholder(id: TutorialPartId): TutorialPart<PlaceholderDemo> {
  return {
    id,
    opening: [`tutorial.${id}.hello`],
    open: (ctx) => ({ ctx, fen: START_FEN, last: null }),
    steps: [
      { id: "board", say: `tutorial.${id}.board`, light: "board" },
      { id: "move", say: `tutorial.${id}.move`, only: "square:e2", after: async (d) => { played(d, "e2e4"); await d.ctx.wait(500); } },
      { id: "reply", before: async (d) => { played(d, "e7e5"); await d.ctx.wait(500); } },
      { id: "later", skipAhead: true, before: (d) => { played(d, "g1f3"); played(d, "b8c6"); }, say: `tutorial.${id}.later`, light: "under" },
    ],
    View: ({ demo }) => (
      <div class="screen tut-placeholder">
        <div class="tut-placeholder-board" data-tut="board">
          <Board fen={demo.fen} orientation="white" lastMove={demo.last} interactive={false} />
        </div>
        <p class="tut-placeholder-under" data-tut="under">50 v 50</p>
      </div>
    ),
  };
}
