import { useContext, useEffect, useState } from "preact/hooks";
import { pieceAt } from "@chessroyale/chess";
import { NAMES, at } from "./CrowdGhosts.tsx";
import { NameTags } from "./NameTags.tsx";
import { BoardTurn } from "../board-view.ts";
import { useBoardAnimations, useMotionTrail } from "../hooks.ts";

export interface ShadeMove {
  move: string;
  names: { name: string; you: boolean }[];
  you: boolean;
}

/**
 * Everyone's pick at once: a see-through copy of each moved piece slides to its
 * square, with the players' names where it lands (`NameTags`). Sits over the
 * board (inside its wrapper) and lets taps through. Settings → Board: without the
 * motion trail the copies appear on their squares; without animations, just the names.
 */
export function ShadeMoves({
  fen,
  moves,
  orientation,
  highlight = null,
  chosen = null,
}: {
  fen: string;
  moves: ShadeMove[];
  orientation: "white" | "black";
  /** The move the "selecting" reel is on right now. */
  highlight?: string | null;
  /** The move that was chosen (the others fade). */
  chosen?: string | null;
}) {
  const turn = useContext(BoardTurn);
  const animate = useBoardAnimations();
  const trail = useMotionTrail();
  const [slid, setSlid] = useState(false);
  const landed = slid || !(animate && trail);
  useEffect(() => {
    const t = setTimeout(() => setSlid(true), 60);
    return () => clearTimeout(t);
  }, [fen]);
  return (
    <>
      <div class="hb-pieces shade-layer" aria-hidden="true">
      {animate &&
        moves.map((m) => {
        const piece = pieceAt(fen, m.move.slice(0, 2));
        if (!piece) return null;
        const from = at(m.move.slice(0, 2), orientation, turn);
        const to = at(m.move.slice(2, 4), orientation, turn);
        const pos = landed ? to : from;
        return (
          <piece
            key={m.move}
            class={`${piece.color === "w" ? "white" : "black"} ${NAMES[piece.type]} shade${m.you ? " shade-you" : ""}${
              highlight === m.move ? " reel-on" : ""
            }${chosen ? (chosen === m.move ? " chosen" : " not-chosen") : ""}`}
            style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
          />
        );
      })}
      </div>
      {landed && (
        <NameTags
          orientation={orientation}
          tags={moves.map((m) => ({
            id: m.move,
            square: m.move.slice(2, 4),
            names: m.names,
            class: `reveal-tag${!animate && highlight === m.move ? " reel-on" : ""}${chosen && chosen !== m.move ? " not-chosen" : ""}`,
          }))}
        />
      )}
    </>
  );
}

// (The green ring round the played move's square is gone: Eric, Nov 14, "Ring off, no question about it". The piece's three green
// blinks and the move itself say it.)
