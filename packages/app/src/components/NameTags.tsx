import { useContext, useLayoutEffect, useRef } from "preact/hooks";
import { BoardTurn, viewSquare } from "../board-view.ts";

/**
 * Players' names over the squares their moves land on (Dec 23): the Squads final's live picks (`PickTags`) and the reveal's ghosts
 * (`ShadeMoves`: the final, Pairs, Classic). Whole names, none over another, all on the board.
 */

/** The longest name an account can have (server accounts.ts, `cut16`): a tag shows it whole. */
export const NAME_LETTERS = 16;

export interface NameTag {
  id: string;
  /** Where the tag goes: the square its move lands on. */
  square: string;
  names: readonly { name: string; you: boolean }[];
  class: string;
}

/** A name tag's landing square (column and row as drawn, from the top left) and its size in px. */
export interface NameTagBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where name tags go on a board `board` px wide (Dec 23): each centered over its square's top edge, held inside the board, and
 * moved to the nearest free place beside, above or below the tags before it when one is there (below counts double, as it covers the
 * square itself). A tag's place depends only on those before it, so a new one never moves them.
 */
export function placeNameTags(tags: readonly NameTagBox[], board: number): { left: number; top: number }[] {
  const GAP = 1;
  /** How far a tag reaches into its square. */
  const OVER = 7;
  const sq = board / 8;
  const placed: { left: number; top: number; w: number; h: number }[] = [];
  for (const { x, y, w, h } of tags) {
    const left = Math.max(0, Math.min(board - w, (x + 0.5) * sq - w / 2));
    const top = Math.max(0, Math.min(board - h, y * sq + OVER - h));
    const lefts = [left, ...placed.flatMap((p) => [p.left - GAP - w, p.left + p.w + GAP])];
    const tops = [top, ...placed.flatMap((p) => [p.top - GAP - h, p.top + p.h + GAP])];
    const free = (l: number, t: number) =>
      l >= 0 && l + w <= board && t >= 0 && t + h <= board && placed.every((p) => l + w + GAP <= p.left || l >= p.left + p.w + GAP || t + h + GAP <= p.top || t >= p.top + p.h + GAP);
    const cost = (l: number, t: number) => Math.abs(l - left) + (t < top ? top - t : 2 * (t - top));
    let best = { left, top };
    let least = Infinity;
    for (const l of lefts)
      for (const t of tops)
        if (cost(l, t) < least && free(l, t)) {
          best = { left: l, top: t };
          least = cost(l, t);
        }
    placed.push({ ...best, w, h });
  }
  return placed.map(({ left, top }) => ({ left, top }));
}

/**
 * The tags, a pill a name. They're measured and set apart only when the names, the squares or the board's size change (never as a reel
 * lights one or the others fade); those already up go first, so a new one doesn't move them.
 */
export function NameTags({ tags, orientation }: { tags: readonly NameTag[]; orientation: "white" | "black" }) {
  const turn = useContext(BoardTurn);
  const root = useRef<HTMLDivElement>(null);
  const order = useRef<string[]>([]);
  const ids = tags.map((t) => t.id);
  order.current = [...order.current.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.current.includes(id))];
  useLayoutEffect(() => {
    const el = root.current!;
    const place = () => {
      const els = order.current.map((id) => el.children[ids.indexOf(id)] as HTMLElement);
      const boxes = order.current.map((id, i): NameTagBox => {
        const sq = viewSquare(tags[ids.indexOf(id)]!.square, turn);
        const f = sq.charCodeAt(0) - 97;
        const r = Number(sq[1]) - 1;
        return { x: orientation === "white" ? f : 7 - f, y: orientation === "white" ? 7 - r : r, w: els[i]!.offsetWidth, h: els[i]!.offsetHeight };
      });
      placeNameTags(boxes, el.clientWidth).forEach((at, i) => {
        els[i]!.style.left = `${at.left}px`;
        els[i]!.style.top = `${at.top}px`;
      });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [JSON.stringify(tags.map((t) => [t.id, t.square, t.names])), orientation, turn]);
  return (
    <div class="name-tags" aria-hidden="true" ref={root}>
      {tags.map((t) => (
        <div key={t.id} class={`name-tag ${t.class}`}>
          {t.names.map((n, i) => (
            <span key={i} class={n.you ? "you" : undefined}>
              {n.name}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
