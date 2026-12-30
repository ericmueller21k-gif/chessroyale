import { t } from "../i18n/index.ts";
import { Fit } from "./Fit.tsx";
import { useEffect, useRef, useState } from "preact/hooks";
import { SEARCH_PUZZLES } from "@chessroyale/core";
import { Board } from "./Board.tsx";
import { savePuzzlesHidden } from "../account.ts";
import { searchPuzzlesHidden, setSearchPuzzlesHidden } from "../prefs.ts";
import { useAccount } from "../screens/Profile.tsx";
import { autoMove, loadPuzzles, markSolved, puzzleAfter, puzzleStars, puzzleUpNow, solvedWord, startPuzzle, takeBack, tryMove, yourTurn, type Puzzle, type PuzzleState } from "../search-puzzles.ts";

/** The board with no pieces: while the puzzles load. */
const EMPTY = "8/8/8/8/8/8/8/8 w - - 0 1";

/** When the choice last changed, on either button (the two are never on screen together). */
let changedAt = 0;

/**
 * Whether the search screens' puzzles are hidden, and the change (Eric, Dec 26: "When you tap hide puzzle, it should remove the whole
 * thing, the whole container … it should switch to show there, and then it should stay there forever"). Hidden, nothing of a puzzle loads
 * or takes room, and "Show puzzles" sits in the corner over the row of buttons (ShowPuzzles). The account's choice (account.ts), kept on
 * the device too. A tap within SEARCH_PUZZLES.hideTapMs of the last change is ignored.
 */
export function usePuzzles(): { hidden: boolean; hide: () => void; show: () => void } {
  const mine = useAccount().profile?.puzzlesHidden;
  const [, redraw] = useState(0);
  const hidden = mine ?? searchPuzzlesHidden();
  useEffect(() => {
    if (mine !== undefined) setSearchPuzzlesHidden(mine);
  }, [mine]);
  const change = (next: boolean) => {
    const now = Date.now();
    if (now - changedAt < SEARCH_PUZZLES.hideTapMs) return;
    changedAt = now;
    // (The account first: it reads the device's copy as it was, to go back to.)
    void savePuzzlesHidden(next);
    setSearchPuzzlesHidden(next);
    redraw((n) => n + 1);
  };
  return { hidden, hide: () => change(true), show: () => change(false) };
}

/** "Show puzzles", in the puzzles' place while they're hidden: small, over the row's right end. */
export function ShowPuzzles({ onShow }: { onShow?: () => void }) {
  return (
    <div class="dv-pz-hidden">
      <button type="button" class="dv-pz-show" onClick={onShow}>
        <Fit k="queue.showPuzzles" />
      </button>
    </div>
  );
}

/**
 * The puzzle board on the 1 v 1 search (Eric, Dec 17: "a small chessboard that has puzzles with difficulty ratings"; search-puzzles.ts
 * has the rules). Over it, the difficulty in hollow and filled stars and "Hide puzzles"; under it, flush right, Retry (it starts the
 * puzzle again). There's no skip: a solved puzzle shows a word in the board's middle ("Nice solve!"), then the next one loads. A wrong
 * move shows red on its square and is taken back. All on this device; a found game simply takes over the screen. Classes `dv-pz-`.
 * "Hide puzzles" takes the whole of it off the screen (`onHide`; usePuzzles). `initial`: a scene's still, held as it is.
 */
export function SearchPuzzle({ initial, initialWord, onHide }: { initial?: PuzzleState; initialWord?: string; onHide?: () => void } = {}) {
  const still = !!initial;
  const [s, setS] = useState<PuzzleState | null>(initial ?? null);
  const [word, setWord] = useState<string | null>(initialWord ?? null);
  const lastWord = useRef<string | null>(null);
  const list = useRef<readonly Puzzle[]>([]);
  // The list loads (once for the app), then the puzzle up now starts.
  useEffect(() => {
    if (still) return;
    let live = true;
    loadPuzzles().then(
      (l) => {
        if (!live) return;
        list.current = l;
        setS(startPuzzle(puzzleUpNow(l)));
      },
      () => {
        // (Offline: the board stays empty; the next search tries again.)
      },
    );
    return () => {
      live = false;
    };
  }, []);
  // What plays itself next, after its pause: the other side's move, a wrong move taken back, or the next puzzle after a solve.
  useEffect(() => {
    if (still || !s) return;
    if (s.solved) {
      markSolved(s.puzzle.id);
      const w = solvedWord(lastWord.current, Math.random());
      lastWord.current = w;
      setWord(w);
      const t = setTimeout(() => {
        setWord(null);
        setS(startPuzzle(puzzleAfter(s.puzzle.id, list.current)));
      }, SEARCH_PUZZLES.nextMs);
      return () => clearTimeout(t);
    }
    if (s.wrong) {
      const t = setTimeout(() => setS((cur) => cur && takeBack(cur)), SEARCH_PUZZLES.wrongMs);
      return () => clearTimeout(t);
    }
    if (s.ply % 2 === 0 && s.ply < s.line.length) {
      const t = setTimeout(() => setS((cur) => cur && autoMove(cur)), s.ply === 0 ? SEARCH_PUZZLES.firstMoveMs : SEARCH_PUZZLES.replyMs);
      return () => clearTimeout(t);
    }
  }, [s]);
  const retry = () => {
    if (!s) return;
    setWord(null);
    setS(startPuzzle(s.puzzle));
  };
  const on = !!s;
  const stars = s ? puzzleStars(s.puzzle.rating) : 0;
  return (
    <div class="dv-pz" data-puzzle={s?.puzzle.id} data-ply={s?.ply} data-you={s?.you}>
      <div class="dv-pz-head">
        <span class="dv-pz-level" aria-label={s ? t("queue.stars", { n: stars }) : t("queue.difficulty")}>
          <Fit k="queue.difficulty" hold />{" "}
          <span class="dv-pz-stars" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <svg key={n} class={n > stars ? "dv-pz-hollow" : ""} viewBox="0 0 20 18.6">
                <path d="M10.0 1.2L12.3 7.0L18.6 7.4L13.7 11.4L15.3 17.5L10.0 14.1L4.7 17.5L6.3 11.4L1.4 7.4L7.7 7.0Z" />
              </svg>
            ))}
          </span>
        </span>
        <button type="button" role="checkbox" aria-checked={false} class="dv-pz-hide" onClick={onHide}>
          <span class="dv-pz-box" aria-hidden="true" />
          <Fit k="queue.hidePuzzles" />
        </button>
      </div>
      <div class="dv-pz-board">
        <Board
          fen={s ? s.fen : EMPTY}
          orientation={s?.you === "b" ? "black" : "white"}
          lastMove={on ? s!.lastMove : null}
          interactive={on && yourTurn(s!) && !still}
          onMove={(uci) => setS((cur) => cur && tryMove(cur, uci))}
          marks={on && s!.wrong ? { [s!.wrong.move.slice(2, 4)]: "ls-blunder" } : undefined}
        >
          {word && on && (
            <div class="dv-pz-solved" role="status">
              <span>{word}</span>
            </div>
          )}
        </Board>
      </div>
      <div class="dv-pz-foot">
        <button type="button" class="dv-pz-retry" onClick={retry} disabled={!on}>
          {/* (Drawn: a letter's arrow is another height in every font, and the row is 7 px from the board.) */}
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M10.2 6.6A4.3 4.3 0 1 1 9 3.4M9.6 1v2.8H6.8" />
          </svg>
          <Fit k="common.retry" />
        </button>
      </div>
    </div>
  );
}
