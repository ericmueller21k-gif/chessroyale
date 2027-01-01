import type { JSX } from "preact";
import type { Mark, Pt } from "./request.ts";

/** The marks drawn over the screen: strokes, arrows, boxes and pinned notes, all in one color that shows on light and dark. */
const path = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");

/** An arrow's line and its head at `to`. */
function arrow([ax, ay]: Pt, [bx, by]: Pt, head: number): string {
  const a = Math.atan2(by - ay, bx - ax);
  const wing = (turn: number) => `M${bx} ${by}L${bx - head * Math.cos(a + turn)} ${by - head * Math.sin(a + turn)}`;
  return `M${ax} ${ay}L${bx} ${by}${wing(0.45)}${wing(-0.45)}`;
}

export function markShape(m: Mark, line: number, n: number): JSX.Element {
  if (m.kind === "note") {
    const r = line * 4;
    const [x, y] = m.at;
    return (
      <g class="ch-pin">
        <path d={`M${x} ${y}l${-r * 0.7} ${-r * 1.1}h${r * 1.4}z`} />
        <circle cx={x} cy={y - r * 1.8} r={r} />
        <text x={x} y={y - r * 1.8} font-size={r * 1.2} text-anchor="middle" dominant-baseline="central">
          {n}
        </text>
      </g>
    );
  }
  const d =
    m.kind === "pen"
      ? path(m.pts)
      : m.kind === "arrow"
        ? arrow(m.from, m.to, line * 5)
        : `M${m.from[0]} ${m.from[1]}H${m.to[0]}V${m.to[1]}H${m.from[0]}Z`;
  return (
    <g class="ch-stroke">
      <path class="ch-edge" d={d} stroke-width={line * 1.9} />
      <path d={d} stroke-width={line} />
    </g>
  );
}

/** The box a mark covers. */
export function markBox(m: Mark): { x: number; y: number; w: number; h: number } {
  const pts = m.kind === "note" ? [m.at] : m.kind === "pen" ? m.pts : [m.from, m.to];
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
