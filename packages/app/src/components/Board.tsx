import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { seenFen } from "../camo.ts";
import { useRedrawOn } from "../hooks.ts";
import { balloonFen, nextPoof, onTigerChange } from "../tiger-show.ts";
import { honeyFen, nextHoney, onBrambleChange } from "../bramble-show.ts";
import { play } from "../sound.ts";
import { CHECK_GAP_MS, boardKnock, knockAt } from "../move-sound.ts";
import { inCheckDrawn } from "../board/logic.ts";
import { OwnBoard } from "../board/OwnBoard.tsx";
import { useBoardColors } from "../board/played.ts";
import type { BoardProps } from "../board/types.ts";

export type { Arrow, BoardProps } from "../board/types.ts";

/**
 * The board every screen draws (board/OwnBoard.tsx: docs/areas/board.md), and the knock for every move it shows. It draws
 * the position as the crowd sees it: while Smudgy's rook hides, that pawn-shaped piece is a pawn here, in every screen
 * and size, with its move dots, its check ring and its knock (camo.ts). `unmasked`: the position as the game holds it. A balloon of
 * Babur's that has just landed isn't on its square until its landing's puff (tiger-show.ts), nor
 * Bramble's bubble until it touches (bramble-show.ts), on every screen alike. Its colors are those of the board you picked for your color
 * in the game it's in (board/played.ts).
 */
export function Board(props: BoardProps) {
  const { lastMove, small, silent, live } = props;
  const fen = honeyFen(balloonFen(props.unmasked ? props.fen : seenFen(props.fen), Date.now()), Date.now());
  useLandingWake();
  const colors = useBoardColors(props.orientation);
  const prevFen = useRef<string | null>(null);
  const lastSound = useRef(-Infinity);

  // A move appearing on a big board makes a sound (a capture sounds different); a small or silent one makes none
  // (boardKnock). Before the paint (a layout effect),
  // and a board that takes over from another screen's knocks for the move made there (knockFor): a screen replaced
  // before it painted never ran its effects, and your own move went silent.
  useLayoutEffect(() => {
    const prev = prevFen.current;
    prevFen.current = fen;
    const knock = boardKnock(prev, fen, lastMove, { small, silent });
    if (!knock) return;
    const now = performance.now();
    const at = knockAt(lastSound.current, now, !!live);
    if (at === null) return;
    // (In a 1 v 1, a move that gives check, mate too, sounds as a check in place of its own knock; Eric, Dec 30.)
    const check = !!live && inCheckDrawn(fen);
    lastSound.current = at + (check ? CHECK_GAP_MS : 0);
    const heard = check ? "check" : knock;
    if (at > now) setTimeout(() => play(heard), at - now);
    else play(heard);
  }, [fen]);

  return <OwnBoard {...props} fen={fen} colors={colors} />;
}

/** Draws the board again as a landing balloon's or bubble's piece goes on, and whenever a landing is noted. */
function useLandingWake(): void {
  const [tick, bump] = useState(0);
  useRedrawOn(onTigerChange);
  useRedrawOn(onBrambleChange);
  useEffect(() => {
    const now = Date.now();
    const at = Math.min(nextPoof(now) ?? Infinity, nextHoney(now) ?? Infinity);
    if (at === Infinity) return;
    const id = window.setTimeout(() => bump((n) => n + 1), at - now + 5);
    return () => clearTimeout(id);
  }, [tick]);
}
