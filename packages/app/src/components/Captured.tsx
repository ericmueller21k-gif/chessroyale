import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { TAKEN_ORDER } from "../captures.ts";
import type { PieceType } from "../move-list.ts";
import "./captured.css";

/**
 * The pieces a player has taken (Eric, Dec 30): one small pawn on a square of the board's, how many in its corner, greyed until there's one.
 * Tapped, a bubble grows out of it with every piece drawn out, one row a kind. A tap anywhere closes it and is still that tap (a move in a
 * bullet game), and so do Escape and Back. The bubble is placed in the nearest positioned box around it, the player's line; `up`: that line
 * is under the board (captured.css). For every mode; what was taken is captures.ts'.
 */

const NAME: Record<PieceType, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** A piece drawn with the board's own. */
export const Piece = ({ color, type }: { color: "w" | "b"; type: PieceType }) => (
  <span class="cap-pc hb-pieces" aria-hidden="true">
    <piece class={`${color === "w" ? "white" : "black"} ${NAME[type]}`} />
  </span>
);

/** Closes what's open over a game at a press anywhere outside `root`, heard on its way and left to do what it does, and at Escape. */
export function useAway<T extends HTMLElement>(open: boolean, close: () => void) {
  const root = useRef<T>(null);
  const shut = useRef(close);
  shut.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && shut.current();
    const key = (e: KeyboardEvent) => e.key === "Escape" && shut.current();
    addEventListener("pointerdown", away, true);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("keydown", key);
    };
  }, [open]);
  return root;
}

export function Captured({ taken, of, up = false, label, tut }: { taken: readonly PieceType[]; /** The color of the pieces taken. */ of: "w" | "b"; up?: boolean; label: string; tut?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const root = useAway<HTMLSpanElement>(open, close);
  const n = taken.length;
  useEffect(() => void (!n && close()), [!n]);
  return (
    <span ref={root} class="cap" data-tut={tut}>
      <button type="button" class={`cap-btn${open ? " on" : ""}`} aria-label={label} aria-expanded={open} disabled={!n} onClick={() => setOpen(!open)}>
        <Piece color={of} type="p" />
        {n > 0 && <b class="cap-n">{n}</b>}
      </button>
      {open && (
        <span class={`cap-bub${up ? " up" : ""}`} data-testid="cap-bubble" onClick={close}>
          <BackStep onClose={close} />
          {TAKEN_ORDER.filter((k) => taken.includes(k)).map((k) => (
            <span key={k} class="cap-row">
              {taken.map((x, i) => x === k && <Piece key={i} color={of} type={k} />)}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
