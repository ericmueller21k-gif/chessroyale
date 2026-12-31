import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { baseAt, fenAtPly, type Base } from "@chessroyale/chess";
import { t } from "../i18n/index.ts";

/**
 * Stepping back and forth through a board's game. `ply` is null while showing
 * the live position; otherwise the position after that many moves.
 */
export function useHistoryView(history: readonly string[], bases?: readonly Base[]) {
  const [ply, setPly] = useState<number | null>(null);
  const live = history.length;
  const at = ply ?? live;
  // (Before any move there is nothing to look back at.)
  const go = (p: number) => setPly(p >= live || live === 0 ? null : Math.max(0, p));
  useLayoutEffect(() => {
    // Desktop: arrow keys step through the game.
    const onKey = (e: KeyboardEvent) => {
      // (Words being written keep their arrows; an empty box doesn't, as the chat's keeps the focus once a line is sent. Alt and Left
      // stays the browser's own, and nothing steps behind a question over the board: Resign's.)
      const on = e.target;
      if (e.altKey || e.ctrlKey || e.metaKey || (on instanceof HTMLElement && (on.isContentEditable || on.closest<HTMLInputElement>("input, textarea, select")?.value))) return;
      if (document.querySelector("[role=alertdialog][aria-modal=true]")) return;
      if (e.key === "ArrowLeft") go(at - 1);
      else if (e.key === "ArrowRight") go(at + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, live]);
  return {
    browsing: ply !== null,
    ply: at,
    // (With its bases: a piece Grex's fire destroyed stays gone; a board that started from an opening starts there.)
    fen: ply === null ? null : ply === 0 ? baseAt(0, bases).fen : fenAtPly(history, ply, bases),
    lastMove: ply === null ? null : (history[ply - 1] ?? null),
    go,
    live: () => setPly(null),
  };
}

export const Chevrons = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={back ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M6 6l6 6-6 6" />
    <path d="M12 6l6 6-6 6" />
  </svg>
);

const backWords = (ply: number, total: number) => t("match.backToLive", { n: `${Math.ceil(ply / 2)}${ply % 2 === 1 ? "" : "…"}`, ply, total });

/**
 * "Move 14 · 27/30 · back to live" as a 50 v 50's status box while you look back (Dec 31: in the arrows' row the words folded over « and
 * pushed everything under it down). No move can be made on an old position: a tap on its board lights the box up.
 */
export function BackToLive({ view, total }: { view: ReturnType<typeof useHistoryView>; total: number }) {
  const box = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const board = document.querySelector(".screen.game .board-wrap");
    const tap = () => box.current?.animate([{ background: "var(--accent)", color: "var(--accent-text)" }, {}], 700);
    board?.addEventListener("pointerdown", tap, true);
    return () => board?.removeEventListener("pointerdown", tap, true);
  }, []);
  return (
    <button ref={box} type="button" class="waiting-banner slot-back" onClick={() => view.live()} aria-label={t("match.backToLiveLabel")}>
      {backWords(view.ply, total)}
    </button>
  );
}

/**
 * The line of controls under the board: back on the left, forward on the
 * right (double chevrons in soft rounded boxes), and between them `clock`
 * (hidden while looking back, when "Move 14 · back to live" shows instead;
 * tap it to return) and `extra` (the power-up). `bare`: those words stand elsewhere (BackToLive), so the row never changes.
 */
export function HistoryNav({
  view,
  total,
  clock,
  extra,
  taken,
  bare,
}: {
  view: ReturnType<typeof useHistoryView>;
  total: number;
  clock?: ComponentChildren;
  extra?: ComponentChildren;
  /** The pieces each side has taken, beside the arrows (Captured.tsx TakenSide). */
  taken?: readonly [left: ComponentChildren, right: ComponentChildren];
  bare?: boolean;
}) {
  return (
    <div class={`history-nav ${view.browsing ? "browsing" : ""}${taken ? " with-taken" : ""}`}>
      <button type="button" class="nav-btn" aria-label={t("match.previousMove")} disabled={view.ply === 0} onClick={() => view.go(view.ply - 1)}>
        <Chevrons back />
      </button>
      {taken?.[0]}
      <div class="nav-middle">
        {view.browsing && !bare ? (
          <button type="button" class="history-label" onClick={() => view.live()} aria-label={t("match.backToLiveLabel")}>
            {backWords(view.ply, total)}
          </button>
        ) : (
          clock && <span class="history-label">{clock}</span>
        )}
        {extra}
      </div>
      {taken?.[1]}
      <button type="button" class="nav-btn" aria-label={t("match.nextMove")} disabled={!view.browsing} onClick={() => view.go(view.ply + 1)}>
        <Chevrons />
      </button>
    </div>
  );
}
