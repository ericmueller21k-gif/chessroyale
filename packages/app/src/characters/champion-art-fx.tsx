/** Pixel pictures for a champion's board effects (octopus-fx.tsx, t-rex-fx.tsx, turtle-fx.tsx). */
import type { FxAt } from "./champion-fx.tsx";

/** A picture as one SVG path per color, a unit a pixel, its middle at (0, 0). */
export type Art = readonly (readonly [key: string, d: string])[];
export function art(rows: readonly string[]): Art {
  const [w, h] = [Math.max(...rows.map((r) => r.length)), rows.length];
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (const { 0: run, index: x } of row.matchAll(/([^.])\1*/g)) paths.set(run[0]!, `${paths.get(run[0]!) ?? ""}M${x - w / 2} ${y - h / 2}h${run.length}v1h${-run.length}z`);
  });
  return [...paths];
}

export const picture = (a: Art, colors: FxAt["colors"]) => a.map(([k, d]) => <path key={k} d={d} fill={colors[k]} />);
export const fade = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (to - t) / (to - from)));
