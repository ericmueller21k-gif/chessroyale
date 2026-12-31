import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { ROOM, ROW, layTaken, type RowEnd, type Taken, type TakenKind } from "../captures.ts";
import { BOARD_SIZED } from "../board/logic.ts";
import { pieceWord } from "../boss-words.ts";
import { t } from "../i18n/index.ts";
import type { PieceType } from "../move-list.ts";
import "./captured.css";

/**
 * The pieces a player has taken, left of their clock, straight on the page (Eric, Dec 30). The kind taken first is beside the clock, the
 * next to its left, and so on, the same small gap between the drawings: one is the piece, two a small stack, three or more the stack with
 * its count. The room is the same from the start and fits all fifteen, so nothing beside it moves as it fills. For every mode: what was
 * taken and where each piece goes are captures.ts'; a piece's size is `--cap` (captured.css).
 */

const NAME: Record<PieceType, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** A piece drawn with the board's own. */
export const Piece = ({ color, type, style }: { color: "w" | "b"; type: PieceType; style?: Record<string, string> }) => (
  <span class="cap-pc hb-pieces" aria-hidden="true" style={style}>
    <piece class={`${color === "w" ? "white" : "black"} ${NAME[type]}`} />
  </span>
);

const caps = (n: number) => `calc(var(--cap) * ${n.toFixed(4)})`;

export const Captured = ({ taken, of, label, end = "right", tut }: { taken: readonly TakenKind[]; /** The color of the pieces taken. */ of: "w" | "b"; label: string; /** The end the kind taken first is at. */ end?: RowEnd; tut?: string }) => (
  <span class={`cap cap-${end}`} role="img" aria-label={label} data-tut={tut} style={{ width: caps(ROOM), height: caps(ROW) }}>
    {layTaken(taken, end).map(({ piece, n, pieces, count }) => (
      <span key={piece} class="cap-kind" data-kind={piece} data-n={n}>
        {pieces.map((p, i) => (
          <Piece key={i} color={of} type={piece} style={{ width: caps(p.size), height: caps(p.size), [end]: caps(p.at), bottom: caps(p.bottom) }} />
        ))}
        {count !== null && (
          <small class="cap-n" style={{ [end]: caps(count) }}>
            ×{n}
          </small>
        )}
      </span>
    ))}
  </span>
);

/**
 * One side's pieces taken on the board's edge (Eric, Dec 30: "the same distance from the board"): yours from its left edge, theirs from its
 * right. In a line under a 50 v 50's board (`TakenLine`), or in a boss fight's dock (BossDock.tsx).
 */
export const TakenSide = ({ taken, by, end }: { taken: Taken; /** The side that took them. */ by: "w" | "b"; end: RowEnd }) => {
  const of = by === "w" ? "b" : "w";
  const said = taken[by].map((k) => `${t("match.takes", { piece: pieceWord(k.piece) })}${k.n > 1 ? ` ×${k.n}` : ""}`).join(", ");
  return <Captured taken={taken[by]} of={of} end={end} label={`${t(by === "w" ? "match.white" : "match.black")}: ${said || "0"}`} />;
};

/**
 * What stands under a board on a phone is as wide as the board as drawn, by --board-px, --board-x and --board-slack, which this writes on
 * the screen: `inside`, anything drawn on that board (a boss fight's dock does the same: BossDock.tsx lineUpWithBoard).
 */
export function useBoardEdges(inside: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const wrap = inside.current?.closest<HTMLElement>(".board-wrap");
    const el = wrap?.querySelector<HTMLElement>(".hb-container");
    const screen = wrap?.closest<HTMLElement>(".screen");
    if (!wrap || !el || !screen) return;
    const write = () => {
      const x = el.getBoundingClientRect().left - screen.getBoundingClientRect().left - parseFloat(getComputedStyle(screen).paddingLeft);
      screen.style.setProperty("--board-px", `${el.offsetWidth}px`);
      screen.style.setProperty("--board-x", `${x}px`);
      screen.style.setProperty("--board-slack", `${Math.max(0, wrap.clientHeight - el.offsetWidth)}px`);
    };
    // (Again as the board sizes itself, on its first layout and on every resize: nothing under it is ever drawn at another width.)
    write();
    const watch = new ResizeObserver(write);
    watch.observe(el);
    watch.observe(screen);
    wrap.addEventListener(BOARD_SIZED, write);
    return () => {
      wrap.removeEventListener(BOARD_SIZED, write);
      watch.disconnect();
    };
  }, []);
}

/** The line under a board (a Board child): the drawn board's width, `--edge` under it. */
export const TakenLine = ({ taken, you }: { taken: Taken; you: "w" | "b" }) => {
  const line = useRef<HTMLDivElement>(null);
  useBoardEdges(line);
  return (
    <div ref={line} class="cap-line edge-under">
      <TakenSide taken={taken} by={you} end="left" />
      <TakenSide taken={taken} by={you === "w" ? "b" : "w"} end="right" />
    </div>
  );
};
