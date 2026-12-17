import { useEffect, useRef, useState } from "preact/hooks";
import { SEARCH_PUZZLES } from "@chessroyale/core";
import { Board } from "./Board.tsx";
import { autoMove, markSolved, puzzleAfter, puzzleStars, puzzleUpNow, solvedWord, startPuzzle, takeBack, tryMove, yourTurn, type PuzzleState } from "../search-puzzles.ts";

/**
 * The puzzle board on the 1 v 1 search (Eric, Dec 17: "a small chessboard that has puzzles with difficulty ratings"; search-puzzles.ts
 * has the rules). Over it, the difficulty in hollow and filled stars and Retry (always there: it starts the puzzle again). There's no
 * skip: a solved puzzle shows a word in the board's middle ("Nice solve!"), then the next one loads. A wrong move shows red on its square
 * and is taken back. All on this device; a found game simply takes over the screen. Classes `dv-pz-`.
 */
export function SearchPuzzle({ initial, initialWord }: { initial?: PuzzleState; initialWord?: string } = {}) {
  const [s, setS] = useState<PuzzleState>(() => initial ?? startPuzzle(puzzleUpNow()));
  const [word, setWord] = useState<string | null>(initialWord ?? null);
  const lastWord = useRef<string | null>(null);
  // What plays itself next, after its pause: the other side's move, a wrong move taken back, or the next puzzle after a solve.
  // (`initial`: a scene's still, held as it is.)
  useEffect(() => {
    if (initial) return;
    if (s.solved) {
      markSolved(s.puzzle.id);
      const w = solvedWord(lastWord.current, Math.random());
      lastWord.current = w;
      setWord(w);
      const t = setTimeout(() => {
        setWord(null);
        setS(startPuzzle(puzzleAfter(s.puzzle.id)));
      }, SEARCH_PUZZLES.nextMs);
      return () => clearTimeout(t);
    }
    if (s.wrong) {
      const t = setTimeout(() => setS(takeBack), SEARCH_PUZZLES.wrongMs);
      return () => clearTimeout(t);
    }
    if (s.ply % 2 === 0 && s.ply < s.line.length) {
      const t = setTimeout(() => setS(autoMove), s.ply === 0 ? SEARCH_PUZZLES.firstMoveMs : SEARCH_PUZZLES.replyMs);
      return () => clearTimeout(t);
    }
  }, [s]);
  const retry = () => {
    setWord(null);
    setS(startPuzzle(s.puzzle));
  };
  const stars = puzzleStars(s.puzzle.rating);
  return (
    <div class="dv-pz" data-puzzle={s.puzzle.id} data-ply={s.ply} data-you={s.you}>
      <div class="dv-pz-head">
        <span class="dv-pz-level" aria-label={`Difficulty: ${stars} of 5 stars`}>
          Difficulty{" "}
          <span class="dv-pz-stars" aria-hidden="true">
            {"★".repeat(stars)}
            <span class="dv-pz-hollow">{"★".repeat(5 - stars)}</span>
          </span>
        </span>
        <button type="button" class="dv-pz-retry" onClick={retry}>
          <span aria-hidden="true">↻</span> Retry
        </button>
      </div>
      <div class="dv-pz-board">
        <Board
          fen={s.fen}
          orientation={s.you === "w" ? "white" : "black"}
          lastMove={s.lastMove}
          interactive={yourTurn(s) && !initial}
          onMove={(uci) => setS((cur) => tryMove(cur, uci))}
          marks={s.wrong ? { [s.wrong.move.slice(2, 4)]: "ls-blunder" } : undefined}
        >
          {word && (
            <div class="dv-pz-solved" role="status">
              <span>{word}</span>
            </div>
          )}
        </Board>
      </div>
    </div>
  );
}
