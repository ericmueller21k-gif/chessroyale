/**
 * A champion's own effects on the board (characters/champion-fx.tsx), as the shop's preview shows them: a square of the board up on his
 * stage's left while he plays a move or strikes, with the pawn he moves or the boss's king he hits on it, and his effect flying to it.
 */
import { render } from "preact";
import king from "../board/pieces/hunchess/bk.svg?url";
import pawn from "../board/pieces/hunchess/wp.svg?url";
import { FX_MS, type Xy } from "../characters/champion-fx.tsx";
import { fxIn, type Champion } from "../characters/champions.ts";
import { GOD_KING, GOD_KING_BOX } from "../characters/god-king.ts";
import type { Look } from "./figures.ts";
import type { Clip } from "./moves.ts";

/** The square's side, and how far its middle is from his feet to the left and up, in his pixels. */
const SQUARE = 24;
const AWAY = { x: 72, y: 82 } as const;
/** The least its middle is from the stage's left and top edges, in its sides. */
const IN = 0.97;
/** How long the square comes and goes for (ms). */
const FADE_MS = 150;

/** Where it all is on a stage `w` by `h` px with him at `s` px a pixel (champions-tab.css `.ct-stage canvas`). */
export function placed(w: number, h: number, s: number, tip: readonly [number, number]): { from: Xy; at: Xy; u: number } {
  const feet = { x: w / 2, y: h - 22 - s };
  const [fx, fy] = GOD_KING.foot;
  const side = SQUARE * s;
  return {
    from: { x: feet.x + (GOD_KING_BOX.x + tip[0] * GOD_KING_BOX.size - fx) * s, y: feet.y + (GOD_KING_BOX.y + tip[1] * GOD_KING_BOX.size - fy) * s },
    // (In from the stage's edges, whatever its size: the effects reach up to 0.95 of a side from its middle, Reina's rays the farthest.)
    at: { x: Math.max(side * IN, feet.x - AWAY.x * s), y: Math.max(side * IN, feet.y - AWAY.y * s) },
    u: side / 100,
  };
}

/** Draws the effect of `clip` at `t` into the stage's layer, or clears it. */
export function drawEffect(svg: SVGSVGElement, c: Champion, look: Look, clip: Clip | null, t: number, flight: boolean): void {
  if (!clip?.fx) return void (svg.childNodes.length && render(null, svg));
  const { what, at } = clip.fx;
  const stage = svg.parentElement!;
  const p = placed(stage.clientWidth, stage.clientHeight, parseFloat(stage.style.getPropertyValue("--ct-s")), what === "move" ? c.tip.point : c.tip.raised);
  const side = 100 * p.u;
  const box = { x: p.at.x - side / 2, y: p.at.y - side / 2, width: side, height: side };
  const [lead, stay] = what === "move" ? [0, FX_MS.move] : [FX_MS.lead, FX_MS.strike];
  const hit = (i: number) => {
    const a = { ...p, t: t - at[i]!, flight };
    if (a.t < -lead || a.t > stay) return null;
    try {
      return <g key={i}>{what === "move" ? fxIn(c, "move", look, a) : fxIn(c, "strike", look, { ...a, i })}</g>;
    } catch {
      // (A champion never breaks a page: he moves without it.)
      return null;
    }
  };
  render(
    <>
      <g opacity={Math.max(0, Math.min(1, t / FADE_MS, (clip.ms - t) / FADE_MS))}>
        <rect {...box} fill="#b3a4e2" stroke="#0b0b1a" stroke-width={2} />
        <image {...box} href={what === "move" ? pawn : king} />
      </g>
      {at.map((_, i) => hit(i))}
    </>,
    svg,
  );
}
