/**
 * A board keeper's board, previewed (the town shop, Dec 12; Nov 28's pick): the game's own board (board/OwnBoard.tsx) in the board's
 * colors, playing the Italian (1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6) on a loop, its moves written under it: the played ones
 * white, the last gold, the ones to come grey. A chunk of its own: the keeper's list shows "Loading preview…" in its place while it loads.
 */
import { useEffect, useState } from "preact/hooks";
import type { BoardSkin } from "@chessroyale/core";
import { OwnBoard } from "../board/OwnBoard.tsx";

/** The line's positions: the start, then after each move (its from-to, its name). */
const LINE: readonly (readonly [fen: string, uci: string | null, san: string | null])[] = [
  ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", null, null],
  ["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", "e2e4", "e4"],
  ["rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "e7e5", "e5"],
  ["rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2", "g1f3", "Nf3"],
  ["r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "b8c6", "Nc6"],
  ["r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3", "f1c4", "Bc4"],
  ["r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", "f8c5", "Bc5"],
  ["r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R b KQkq - 0 4", "c2c3", "c3"],
  ["r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5", "g8f6", "Nf6"],
  ["r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R b KQkq - 0 5", "d2d3", "d3"],
  ["r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6", "d7d6", "d6"],
];
/** A move every this many ms; the last position held twice as long before it starts again. */
const STEP_MS = 900;

export function BoardPreview({ board }: { board: BoardSkin }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setI((n) => (n + 1) % LINE.length), i === LINE.length - 1 ? 2 * STEP_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [i]);
  const [fen, uci] = LINE[i]!;
  return (
    <div class="bk-board-wrap">
      <div class="bk-board" data-board-colors={board.id} data-ply={i}>
        <OwnBoard skin={board.id} fen={fen} orientation="white" lastMove={uci} small silent animate />
      </div>
      <p class="bk-moves" aria-hidden="true">
        {LINE.slice(1).map(([, , san], k) => (
          <span key={k} class={k + 1 < i ? "done" : k + 1 === i ? "last" : "next"}>
            {k % 2 === 0 ? `${k / 2 + 1}. ` : ""}
            {san}
          </span>
        ))}
      </p>
    </div>
  );
}
