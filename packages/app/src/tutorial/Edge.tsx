import type { SpotBox } from "../components/SpotLight.tsx";
import { areaOf, covers, inside } from "./light.ts";

/**
 * The gold edge round what's lit (Eric, Dec 26: "things that are being highlighted ... should have a soft ... glow"): thin, soft and still, where
 * the glow of the one thing to tap is thick and pulses. A few plain strokes, each wider and fainter, cut off where anything is lit: things side
 * by side (four squares, a board and its row) have one edge round them all. Nothing is redrawn while the light stands still.
 */
const STROKES = [[16, 0.1], [11, 0.14], [6.5, 0.24], [3, 0.85]] as const;
/** Along the screen's own side the line comes in this far (px), so it's never cut off there. */
const SIDE = 2;

const at = (s: SpotBox, grow = 0) => {
  const [x, y, width, height] = [s.left - grow, s.top - grow, Math.max(0, s.width + 2 * grow), Math.max(0, s.height + 2 * grow)];
  return { x, y, width, height, rx: s.radius ? s.radius + grow : 0, style: `x:${x}px;y:${y}px;width:${width}px;height:${height}px` };
};

/** `tapped`: the glow up now. What it's on has no edge of its own, nor has a name on it (a vote zone's). */
export function Edge({ lit, tapped, glide, W, H }: { lit: readonly SpotBox[]; tapped: SpotBox | null; glide: boolean; W: number; H: number }) {
  const boxes = lit.map((s) => inside(s, W, H, SIDE));
  const glows = (s: SpotBox) => !!tapped && covers(areaOf(tapped), [s]) && s.width * s.height < tapped.width * tapped.height * 1.3;
  const cls = glide ? "glide" : undefined;
  return (
    <svg class="wt-dim tut-edge" aria-hidden="true">
      <mask id="tut-edge" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <rect x="0" y="0" width="100%" height="100%" fill="#fff" />
        {/* (Half a px over, so no line shows between two squares side by side.) */}
        {boxes.map((s, i) => <rect key={i} class={cls} {...at(s, 0.5)} fill="#000" />)}
      </mask>
      <g mask="url(#tut-edge)" fill="none" stroke="#ffd65c">
        {STROKES.map(([width, opacity]) => (
          <g key={width} stroke-width={width} opacity={opacity}>
            {boxes.map((s, i) => !glows(s) && <rect key={i} class={cls} {...at(s, 0.5)} />)}
          </g>
        ))}
      </g>
    </svg>
  );
}
