/**
 * Looking back through a 1 v 1 while it's played (Eric, Dec 30; docs/decisions/2026-12-30-looking-back.md), for both of its screens
 * (screens/duel-game.tsx): the moves so far by the arrows, on the board itself. Nothing can be moved meanwhile, and their move doesn't pull
 * you back: it's heard, and the line says it's your turn. A premove made before still plays as your turn comes.
 */
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Color } from "@chessroyale/chess/duel";
import { inCheckDrawn, premoveQueueTurn } from "./board/logic.ts";
import type { PremoveSeat } from "./board/types.ts";
import { setQueue, yours } from "./board/yours.ts";
import { useHistoryView } from "./components/HistoryNav.tsx";
import type { DuelSession, DuelSnapshot } from "./duel.ts";
import { t } from "./i18n/index.ts";
import { CHECK_GAP_MS, knockAt, moveKnock } from "./move-sound.ts";
import { premovesOn } from "./prefs.ts";
import { play } from "./sound.ts";

const NONE: readonly string[] = [];

/** `premove`: your seat's premoves on the live board. */
export function useLookBack(session: DuelSession, snap: DuelSnapshot, premove: PremoveSeat | undefined) {
  // (Not until both first moves are made: the line counts down the seconds left for yours.)
  const can = snap.phase === "play" && !snap.end && snap.firstMoveBy === null && !snap.loading && !snap.check;
  const view = useHistoryView(can ? snap.moves : NONE);
  const looking = can && view.browsing;
  const toMove: Color = snap.moves.length % 2 ? "b" : "w";
  const myTurn = toMove === snap.you;
  /** The moves made as you began to look back: their move since then is news. */
  const from = useRef(0);
  if (!looking) from.current = snap.moves.length;

  // (The board shows another position: the game's own moves are heard from here, a premove's right after theirs, as on the board.)
  const heard = useRef(snap.fen);
  const last = useRef(-Infinity);
  useLayoutEffect(() => {
    const before = heard.current;
    heard.current = snap.fen;
    const knock = looking && moveKnock(before, snap.fen, snap.lastMove);
    if (!knock) return;
    const check = inCheckDrawn(snap.fen);
    const now = performance.now();
    const at = knockAt(last.current, now, true)!;
    last.current = at + (check ? CHECK_GAP_MS : 0);
    setTimeout(() => play(check ? "check" : knock), at - now);
  }, [snap.fen]);

  // (Your premove, as the live board would have played it.)
  useLayoutEffect(() => {
    if (!looking || !myTurn || snap.pending || !premove || !premovesOn()) return;
    const queue = yours(premove.key).queue;
    if (!queue.length) return;
    const r = premoveQueueTurn(snap.fen, undefined, queue);
    if (r.play) session.move(r.play);
    setQueue(premove.key, r.rest);
  });

  const words = !looking
    ? null
    : myTurn && !snap.pending && snap.moves.length > from.current
      ? t("duel.backYourMove")
      : view.ply === 0
        ? t("duel.backFromStart")
        : t("duel.backFromMove", { n: `${Math.ceil(view.ply / 2)}${view.ply % 2 ? "" : "…"}` });
  return { can, looking, view, words };
}
