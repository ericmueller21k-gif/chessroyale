import { useEffect, useLayoutEffect, useMemo, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { useEscape } from "../hooks.ts";
import { START_FEN, applyMove, toSan } from "@chessroyale/chess";
import { Board } from "./Board.tsx";
import { Chevrons } from "./HistoryNav.tsx";
import { TakenLine } from "./Captured.tsx";
import { plyOf, takenAt, takenIn, useMoveRows, type TakenBoard } from "../captures.ts";
import type { MoveRecord, SimulBoardView } from "../game.ts";
import { nth } from "../screens/StageBreak.tsx";
import { dec, t } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { Fit } from "./Fit.tsx";
import { boardSteps } from "../recluse-phase2.ts";
import { Glyph } from "./Glyph.tsx";

const fmt = (x: number, dp = 1) => (x >= 0 ? "+" : "") + dec(x, dp);
const moveNo = (fen: string) => Number(fen.split(" ")[5] ?? 1);

/**
 * Why you went out (or how your game went): your score against the cut line, the moves that cost you the
 * most (what you played, the best move, how many found it), and every move. Tap a move to see the position
 * with your move (red) and the best (green). Close calls were re-checked with a deeper search before the cut.
 */
export function Breakdown({
  moves,
  you,
  line,
  placement,
  lastCut,
  onClose,
  dp = 1,
  inline = false,
  solo = false,
  estRating,
  board,
}: {
  moves: readonly MoveRecord[];
  you?: number;
  line?: number;
  placement?: number | null;
  /** You went out at the last cut before the ending, where a tie is broken (not kept in). */
  lastCut?: boolean;
  /** Tapped closed (the overlay's Close button). Not used inline. */
  onClose?: () => void;
  /** Decimals on the scores (scoreDp: 2 in 50 v 50). */
  dp?: number;
  /**
   * On the result page under the stats (a boss battle, Eric's brief): not an overlay, no Close button, and no note on how
   * scores compare. Crowd's and Classic's breakdowns keep the overlay and the note. Inline is one board stepped with ◀ ▶ (InlineReview).
   */
  inline?: boolean;
  /** Inline, in a solo boss battle: no "Everyone's average loss" and no "found" count (you play alone). */
  solo?: boolean;
  /** Inline: the engine's estimate of your rating this game, in a small centered line under the stepper (Eric, Nov 20). */
  estRating?: number | null;
  /** Inline: the game's board, whose moves say which pieces had been taken. */
  board?: TakenBoard;
}) {
  const played = moves.filter((m) => m.bestMove);
  const costly = [...played].filter((m) => m.roundScore < 0).sort((a, b) => a.roundScore - b.roundScore).slice(0, 3);
  const brilliant = played.filter((m) => m.brilliant);
  // (On the result page the first move's board is open when nothing cost you: the review shows with no tap.)
  const [open, setOpen] = useState<MoveRecord | null>(costly[0] ?? null);
  const short = you !== undefined && line !== undefined ? line - you : null;
  useEscape(() => onClose?.(), !inline);
  if (inline) return <InlineReview moves={moves} dp={dp} solo={solo} estRating={estRating} board={board} />;
  return (
    <div class="breakdown" role="dialog" aria-label={t("results.moveByMove")}>
      <OnTop game close={() => onClose?.()} />
      <div class="breakdown-head">
        <h2>{t(short !== null ? "results.whyOut" : "results.moveByMove")}</h2>
        <button type="button" class="btn btn-secondary breakdown-close" onClick={onClose}>
          {t("results.close")}
        </button>
      </div>
      {short !== null && (
        <div class="breakdown-line">
          <p>
            {placement ? `${t("results.placeLine", { place: nth(placement) })} ` : ""}
            {short >= 0.05 ? (
              <>{rich("results.finishedBelow", { points: <strong>{t("results.points", { n: dec(short, dp) })}</strong> })}</>
            ) : lastCut ? (
              // (A tie at any other cut goes through: only the last cut before the ending breaks one.)
              t("results.finishedLevel")
            ) : (
              t("results.finishedJustBelow")
            )}
          </p>
          <div class="line-scores">
            <span class="line-score you">{t("results.yourScore", { n: fmt(you!, dp) })}</span>
            <span class="line-score line">{t("results.lastThrough", { n: fmt(line!, dp) })}</span>
          </div>
        </div>
      )}
      {brilliant.length > 0 && (
        <p class="brilliant-line you">
          <span class="brilliant-mark" aria-hidden="true">!!</span> {brilliant.length === 1 ? t("results.oneBrilliant") : t("results.brilliants", { n: brilliant.length })}{" "}
          {brilliant.map((m) => `${moveNo(m.fen)}. ${m.san}`).join(", ")}
        </p>
      )}
      {costly.length > 0 && <h3>{t("results.costMost")}</h3>}
      <ol class="breakdown-list">
        {costly.map((m) => (
          <MoveRow key={`c${m.fen}`} m={m} dp={dp} open={open === m} onOpen={() => setOpen(open === m ? null : m)} />
        ))}
      </ol>
      <details class="breakdown-all">
        <summary>{t("results.everyMove", { n: played.length })}</summary>
        <ol class="breakdown-list">
          {played.map((m) => (
            <MoveRow key={`a${m.fen}`} m={m} dp={dp} open={open === m} onOpen={() => setOpen(open === m ? null : m)} />
          ))}
        </ol>
      </details>
      <p class="muted small">{t("results.scoresAbout")}</p>
    </div>
  );
}

/** What you played and what it lost, with the opening allowance: what counted, or why all of it did. */
function playedWords(m: MoveRecord): string {
  if (!m.move) return t("results.noMoveInTime");
  const san = m.san ?? "";
  if (m.loss === null) return t("results.youPlayed", { san });
  const v = { san, loss: dec(m.loss) };
  if (m.material) return t(m.material === "missed" ? "results.youPlayedMissed" : "results.youPlayedGave", v);
  if (m.counted === undefined) return t("results.youPlayedLoss", v);
  return m.counted < 0.05 ? t("results.youPlayedNone", v) : t("results.youPlayedCounted", { ...v, counted: dec(m.counted) });
}
const averageWords = (m: MoveRecord) => {
  const avg = m.avgLoss === undefined || m.avgLoss === null ? "?" : dec(m.avgLoss);
  return m.avgRaw !== undefined ? t("results.averageAfter", { raw: dec(m.avgRaw), avg }) : t("results.average", { avg });
};

function MoveRow({ m, open, onOpen, dp }: { m: MoveRecord; open: boolean; onOpen: () => void; dp: number }) {
  const best = m.bestMove ? toSan(m.fen, m.bestMove) : "?";
  const same = m.move === m.bestMove;
  const side = m.fen.split(" ")[1] === "w" ? "white" : "black";
  return (
    <li class={`breakdown-move${open ? " open" : ""}`}>
      <button type="button" onClick={onOpen} aria-expanded={open}>
        <span class="bm-no">{moveNo(m.fen)}.</span>
        <span class="bm-you">
          {m.move ? m.san : t("results.noMove")}
          {m.brilliant ? " !!" : ""}
          {m.usedPowerUp && <Glyph id="bolt" label={t("results.powerUp")} class="glyph-after" />}
        </span>
        <span class="bm-best">{same ? t("results.isBest") : t("results.bestIs", { best })}</span>
        <span class="bm-found">
          {t("results.found", { n: m.found ?? 0, of: m.pickers ?? 0 })}
        </span>
        <span class={`bm-score ${m.roundScore >= 0 ? "good" : "bad"}`}>{fmt(m.roundScore, dp)}</span>
      </button>
      {open && (
        <div class="bm-board">
          <div class="bm-board-wrap">
          <Board
            fen={m.fen}
            orientation={side}
            small
            animate={false}
            arrows={[...(m.move && !same ? [{ move: m.move, brush: "red" as const }] : []), ...(m.bestMove ? [{ move: m.bestMove, brush: "green" as const }] : [])]}
          />
          </div>
          <p class="small">
            {playedWords(m)} {averageWords(m)}
          </p>
        </div>
      )}
    </li>
  );
}

/**
 * The turns the result page's review steps through: each with the engine's best move, and the turn you missed as you lost on time,
 * whose best move can come after the page is up (solo.ts noteMissed): it's there from the start, so nothing on the page moves then.
 */
export const reviewTurns = (moves: readonly MoveRecord[]) => moves.filter((m) => m.bestMove || m.move === null);

/**
 * The result page's review (a boss battle): one board, stepped with ◀ ▶ (and the ← → keys on a computer). The stepper row, the
 * board and the text under it keep their places from move to move: stepping only changes the board, the arrows and the words.
 */
function InlineReview({ moves, dp, solo, estRating, board }: { moves: readonly MoveRecord[]; dp: number; solo: boolean; estRating?: number | null; board?: TakenBoard }) {
  const played = reviewTurns(moves);
  const brilliant = played.filter((m) => m.brilliant);
  const last = played.length - 1;
  const [at, setAt] = useState(0);
  const step = (d: number) => setAt((p) => Math.min(last, Math.max(0, p + d)));
  useStepKeys(last, setAt);
  const m = played[at];
  const ply = useMemo(() => (board && m ? plyOf(board, m.fen) : 0), [board, m?.fen]);
  if (!m) return null;
  const same = m.move === m.bestMove;
  const best = m.bestMove ? toSan(m.fen, m.bestMove) : "?";
  const side = m.fen.split(" ")[1] === "w" ? "white" : "black";
  return (
    <div class="breakdown inline">
      <div class="breakdown-head">
        <h2>{t("results.moveByMove")}</h2>
      </div>
      {brilliant.length > 0 && (
        <p class="brilliant-line you">
          <span class="brilliant-mark" aria-hidden="true">!!</span> {brilliant.length === 1 ? t("results.oneBrilliant") : t("results.brilliants", { n: brilliant.length })}{" "}
          {brilliant.map((b) => `${moveNo(b.fen)}. ${b.san}`).join(", ")}
        </p>
      )}
      <div class="history-nav bm-step">
        <button type="button" class="nav-btn" aria-label={t("results.previousMove")} disabled={at === 0} onClick={() => step(-1)}>
          <Chevrons back />
        </button>
        <div class="nav-middle bm-step-mid">
          <span class="bm-step-text">
            <span>
              <Fit k="results.moveOf" vars={{ n: at + 1, of: played.length }} /> ·
            </span>{" "}
            <span>
              {m.move ? m.san : t("results.noMove")}
              {m.brilliant ? " !!" : ""}
              {m.usedPowerUp && <Glyph id="bolt" label={t("results.powerUp")} class="glyph-after" />} ·
            </span>{" "}
            <span>{same ? t("results.isBest") : <Fit k="results.bestIs" vars={{ best }} />} ·</span>{" "}
            {!solo && (
              <>
                <span>
                  <Fit k="results.found" vars={{ n: m.found ?? 0, of: m.pickers ?? 0 }} /> ·
                </span>{" "}
              </>
            )}
            <span class={`bm-score ${m.roundScore >= 0 ? "good" : "bad"}`}>{fmt(m.roundScore, dp)}</span>
          </span>
        </div>
        <button type="button" class="nav-btn" aria-label={t("results.nextMove")} disabled={at === last} onClick={() => step(1)}>
          <Chevrons />
        </button>
      </div>
      {estRating !== undefined && <p class="bm-est">{t("results.estRating", { n: estRating ?? "—" })}</p>}
      <div class="bm-board-wrap">
        <Board
          fen={m.fen}
          orientation={side}
          small
          animate={false}
          arrows={[...(m.move && !same ? [{ move: m.move, brush: "red" as const }] : []), ...(m.bestMove ? [{ move: m.bestMove, brush: "green" as const }] : [])]}
        >
          {board && <TakenLine taken={takenAt(board, board, ply)} you={side === "white" ? "w" : "b"} />}
        </Board>
      </div>
      <p class="small bm-text">
        {playedWords(m)}
        {!solo && ` ${averageWords(m)}`}
      </p>
    </div>
  );
}

/** The arrow keys step a review (0 to `last`), but not while typing in a field. */
/**
 * A 1 v 1's move-by-move under its end screen (Eric, Nov 20: "its own result page like the boss/tower end screen, with the
 * move-by-move below"): the game's board, stepped with ◀ ▶ (and ← → on a computer), from the last position. No engine's words: a 1 v 1
 * isn't judged. Its stepper row and board keep their places from move to move, as InlineReview's.
 */
/**
 * A game's moves stepped one at a time (from the last; ← and → step too): the position after the move shown, and its words. Ranked 1 v 1's
 * end page on a computer draws it on the game's own board (Duel.tsx, Nov 25); GameSteps draws it under a heading.
 */
export function useSteps(moves: readonly string[]) {
  const fens = useMemo(() => {
    const out = [START_FEN];
    for (const m of moves) out.push(applyMove(out[out.length - 1]!, m));
    return out;
  }, [moves]);
  const last = moves.length - 1;
  const [at, setAt] = useState(last);
  const step = (d: number) => setAt((p) => Math.min(last, Math.max(0, p + d)));
  useStepKeys(last, setAt);
  const all = useMemo(() => moves.map((m, i) => moveWords(fens[i]!, m)), [fens]);
  return { at, last, step, fen: fens[at + 1] ?? START_FEN, lastMove: moves[at], words: all[at] ?? "", all };
}

/** A 1 v 1's stepper says "2 of 2 · 1… e5" (the director, Dec 30: room for the name); its label keeps "Move 2 of 2 · 1… e5". */
const stepWords = (at: number, last: number) => t("match.stepOf", { n: at + 1, of: last + 1 });
const stepLabel = (at: number, last: number, words: string) => `${t("results.moveOf", { n: at + 1, of: last + 1 })} · ${words}`;
/** A move as its number and its words: "1. e4", "1… e5". */
const moveWords = (before: string, move: string) => `${moveNo(before)}${before.split(" ")[1] === "w" ? "." : "…"} ${toSan(before, move)}`;

/** The stepper alone: ◀ "2 of 2 · 1… e5" ▶, one line (a 1 v 1 end page's strip, Nov 25). */
export function StepNav({ s, class: cls = "" }: { s: ReturnType<typeof useSteps>; class?: string }) {
  if (s.last < 0) return <span class={`dv-steps ${cls}`} />;
  return (
    <span class={`dv-steps ${cls}`} data-testid="dv-steps">
      <button type="button" class="nav-btn" aria-label={t("results.previousMove")} disabled={s.at === 0} onClick={() => s.step(-1)}>
        <Chevrons back />
      </button>
      <span class="dv-steps-text" role="img" aria-label={stepLabel(s.at, s.last, s.words)}>
        <span>
          {stepWords(s.at, s.last)} · {s.words}
        </span>
        {/* (The room of the game's widest move, so the arrows and the name beside them stay put from move to move.) */}
        {s.all.map((w, i) => <span class="dv-steps-room">{`${stepWords(i, s.last)} · ${w}`}</span>)}
      </span>
      <button type="button" class="nav-btn" aria-label={t("results.nextMove")} disabled={s.at === s.last} onClick={() => s.step(1)}>
        <Chevrons />
      </button>
    </span>
  );
}

export function GameSteps({ moves, orientation }: { moves: readonly string[]; orientation: "white" | "black" }) {
  const fens = useMemo(() => {
    const out = [START_FEN];
    for (const m of moves) out.push(applyMove(out[out.length - 1]!, m));
    return out;
  }, [moves]);
  const last = moves.length - 1;
  const [at, setAt] = useState(last);
  const step = (d: number) => setAt((p) => Math.min(last, Math.max(0, p + d)));
  useStepKeys(last, setAt);
  const rows = useMoveRows(moves);
  const taken = useMemo(() => takenIn(rows.slice(0, at + 1)), [rows, at]);
  if (last < 0) return null;
  const words = moveWords(fens[at]!, moves[at]!);
  return (
    <div class="breakdown inline" data-testid="game-steps">
      <div class="breakdown-head">
        <h2>{t("results.gameMoveByMove")}</h2>
      </div>
      <div class="history-nav bm-step">
        <button type="button" class="nav-btn" aria-label={t("results.previousMove")} disabled={at === 0} onClick={() => step(-1)}>
          <Chevrons back />
        </button>
        <div class="nav-middle bm-step-mid">
          <span class="bm-step-text" role="img" aria-label={stepLabel(at, last, words)}>
            {stepWords(at, last)} · {words}
          </span>
        </div>
        <button type="button" class="nav-btn" aria-label={t("results.nextMove")} disabled={at === last} onClick={() => step(1)}>
          <Chevrons />
        </button>
      </div>
      <div class="bm-board-wrap">
        <Board fen={fens[at + 1]!} orientation={orientation} lastMove={moves[at]} small animate={false}>
          <TakenLine taken={taken} you={orientation === "white" ? "w" : "b"} />
        </Board>
      </div>
    </div>
  );
}

function useStepKeys(last: number, setAt: (f: (p: number) => number) => void) {
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const on = e.target;
      if (on instanceof HTMLElement && (on.isContentEditable || on.closest("input, textarea, select"))) return;
      if (e.key === "ArrowLeft") setAt((p) => Math.max(0, p - 1));
      else if (e.key === "ArrowRight") setAt((p) => Math.min(last, p + 1));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);
}

/** How your phase 2 board ended, in words (the board's own tag says it the same way: Won, Lost on time, Lost: resigned, Too slow, Draw). */
export function boardEndWords(r: SimulBoardView["result"]): string {
  if (!r) return "";
  if (r.winner === "draw") return t("results.boardDrawn");
  if (r.winner === "crowd") return t("results.boardWon");
  return t(r.how === "time" ? "results.boardLostTime" : r.how === "resign" ? "results.boardLostResigned" : r.how === "slow" ? "results.boardLostSlow" : "results.boardLost");
}

/**
 * The result page's review after the Hidden Boss's phase 2 (QA #12, Nov 14: it replayed phase 1's first form, "Move 1 of 11", not
 * the fight just won): the board you played, from its Chess960 start to its end, stepped with ◀ ▶ (and the ← → keys) in
 * InlineReview's places (the same stepper, board and text under it). It opens on the end. Phase 2's moves aren't judged: it says
 * who moved and what, no scores (you're White on every board, he's Black).
 */
export function BoardReview({ board }: { board: Pick<SimulBoardView, "id" | "history" | "bases" | "result"> }) {
  const steps = useMemo(() => boardSteps(board), [board]);
  const last = steps.length - 1;
  const [at, setAt] = useState(last);
  const step = (d: number) => setAt((p) => Math.min(last, Math.max(0, p + d)));
  useStepKeys(last, setAt);
  const s = steps[Math.min(at, last)]!;
  const said = s.ply === 0 ? t(last === 0 ? "results.boardNoMoves" : "results.boardStart") : t(steps[s.ply - 1]!.fen.split(" ")[1] === "w" ? "results.youPlayed" : "results.hePlayed", { san: s.san ?? "" });
  return (
    <div class="breakdown inline board-review">
      <div class="breakdown-head">
        <h2>{t("results.boardMoveByMove")}</h2>
      </div>
      <div class="history-nav bm-step">
        <button type="button" class="nav-btn" aria-label={t("results.previousMove")} disabled={at === 0} onClick={() => step(-1)}>
          <Chevrons back />
        </button>
        <div class="nav-middle bm-step-mid">
          <span class="bm-step-text">{s.ply === 0 ? t("results.theStart") : <><Fit k="results.moveOf" vars={{ n: s.ply, of: last }} /> · {s.san}</>}</span>
        </div>
        <button type="button" class="nav-btn" aria-label={t("results.nextMove")} disabled={at === last} onClick={() => step(1)}>
          <Chevrons />
        </button>
      </div>
      <div class="bm-board-wrap">
        <Board fen={s.fen} orientation="white" lastMove={s.move} small animate={false} silent>
          <TakenLine taken={takenAt(board, board, s.ply)} you="w" />
        </Board>
      </div>
      <p class="small bm-text">
        {said}
        {at === last && board.result ? ` ${boardEndWords(board.result)}` : ""}
      </p>
    </div>
  );
}
