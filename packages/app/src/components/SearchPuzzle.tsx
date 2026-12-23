import { useEffect, useRef, useState } from "preact/hooks";
import { SEARCH_PUZZLES } from "@chessroyale/core";
import { Board } from "./Board.tsx";
import { searchPuzzlesHidden, setSearchPuzzlesHidden } from "../prefs.ts";
import { autoMove, loadPuzzles, markSolved, puzzleAfter, puzzleStars, puzzleUpNow, solvedWord, startPuzzle, takeBack, tryMove, yourTurn, type Puzzle, type PuzzleState } from "../search-puzzles.ts";
import { t } from "../i18n/index.ts";

/** The board with no pieces: while the puzzles load, or with "Hide puzzles" checked. */
const EMPTY = "8/8/8/8/8/8/8/8 w - - 0 1";

/** The solved words (SEARCH_PUZZLES.solvedWords, picked by their English) in the language shown. */
const SOLVED = ["duel.solvedGreat", "duel.solvedNice", "duel.solvedWell", "duel.solvedSolved", "duel.solvedBrilliant"] as const;
const solvedShown = (word: string): string => {
  const key = SOLVED[(SEARCH_PUZZLES.solvedWords as readonly string[]).indexOf(word)];
  return key ? t(key) : word;
};

/**
 * The puzzle board on the 1 v 1 search (Eric, Dec 17: "a small chessboard that has puzzles with difficulty ratings"; search-puzzles.ts
 * has the rules). Over it, the difficulty in hollow and filled stars and "Hide puzzles"; under it, flush right, Retry (it starts the
 * puzzle again). There's no skip: a solved puzzle shows a word in the board's middle ("Nice solve!"), then the next one loads. A wrong
 * move shows red on its square and is taken back. All on this device; a found game simply takes over the screen. Classes `dv-pz-`.
 * "Hide puzzles" (Eric, Dec 21): checked, the puzzles never load (not even their list) and the board stays in its place, empty and
 * dimmed, the difficulty and Retry greyed; it's remembered (prefs.ts). A tap while the list loads, or within SEARCH_PUZZLES.hideTapMs of
 * the last change, is ignored. `initial` / `initialHidden`: a scene's still, held as it is.
 */
export function SearchPuzzle({ initial, initialWord, initialHidden }: { initial?: PuzzleState; initialWord?: string; initialHidden?: boolean } = {}) {
  const still = !!initial || initialHidden !== undefined;
  const [hidden, setHidden] = useState(() => initialHidden ?? (initial ? false : searchPuzzlesHidden()));
  const [s, setS] = useState<PuzzleState | null>(initial ?? null);
  const [word, setWord] = useState<string | null>(initialWord ?? null);
  const lastWord = useRef<string | null>(null);
  const list = useRef<readonly Puzzle[]>([]);
  const loading = useRef(false);
  const lastTap = useRef(0);
  // Puzzles on: the list loads (once for the app), then the puzzle up now starts.
  useEffect(() => {
    if (still || hidden) return;
    let live = true;
    loading.current = true;
    loadPuzzles().then(
      (l) => {
        loading.current = false;
        if (!live) return;
        list.current = l;
        setS(startPuzzle(puzzleUpNow(l)));
      },
      () => {
        // (Offline: the board stays empty; the next search tries again.)
        loading.current = false;
      },
    );
    return () => {
      live = false;
    };
  }, [hidden]);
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
    if (!s || hidden) return;
    setWord(null);
    setS(startPuzzle(s.puzzle));
  };
  const toggle = () => {
    const now = Date.now();
    if (still || loading.current || now - lastTap.current < SEARCH_PUZZLES.hideTapMs) return;
    lastTap.current = now;
    const next = !hidden;
    setSearchPuzzlesHidden(next);
    setHidden(next);
    if (next) {
      setS(null);
      setWord(null);
    }
  };
  const on = !hidden && !!s;
  const stars = s ? puzzleStars(s.puzzle.rating) : 0;
  return (
    <div class={`dv-pz${hidden ? " dv-pz-off" : ""}`} data-puzzle={s?.puzzle.id} data-ply={s?.ply} data-you={s?.you} data-hidden={hidden ? "1" : "0"}>
      <div class="dv-pz-head">
        <span class="dv-pz-level" aria-label={s ? t("duel.difficultyOf", { n: stars }) : t("duel.difficulty")}>
          {t("duel.difficulty")}{" "}
          <span class="dv-pz-stars" aria-hidden="true">
            {"★".repeat(stars)}
            <span class="dv-pz-hollow">{"★".repeat(5 - stars)}</span>
          </span>
        </span>
        <button type="button" role="checkbox" aria-checked={hidden} class="dv-pz-hide" onClick={toggle}>
          <span class="dv-pz-box" aria-hidden="true" />
          {t("duel.hidePuzzles")}
        </button>
      </div>
      <div class="dv-pz-board">
        <Board
          fen={s && !hidden ? s.fen : EMPTY}
          orientation={s?.you === "b" ? "black" : "white"}
          lastMove={on ? s!.lastMove : null}
          interactive={on && yourTurn(s!) && !still}
          onMove={(uci) => setS((cur) => cur && tryMove(cur, uci))}
          marks={on && s!.wrong ? { [s!.wrong.move.slice(2, 4)]: "ls-blunder" } : undefined}
        >
          {word && on && (
            <div class="dv-pz-solved" role="status">
              <span>{solvedShown(word)}</span>
            </div>
          )}
        </Board>
      </div>
      <div class="dv-pz-foot">
        <button type="button" class="dv-pz-retry" onClick={retry} disabled={!on}>
          <span aria-hidden="true">↻</span> {t("duel.retry")}
        </button>
      </div>
    </div>
  );
}
