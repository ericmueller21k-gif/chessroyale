/**
 * A champion's effects on the board as he acts from his spot (KingCommand, components/GodKing.tsx): what leaves him for the piece he moves
 * (Play move) and his three hits on the boss's king (Strike). The God King's bolt and slashes are here; another champion may have his own,
 * in `characters/<id>-fx.tsx`, as `fx` in his row of CHAMPIONS (either one left out is the God King's).
 *
 * To draw one: a plain function from the time to SVG shapes in the page's pixels, called again every frame, so the same time gives the same
 * picture (no Math.random, hooks or components). The slot keeps the rest the same for every champion: the times below (KING_COMMAND's), the
 * numbers, the banner. test/champion-fx.test.ts holds each to the reach: a hit stays within a square of its target's middle, the flight within
 * half a square of the line from him to it, and all of it has faded by its last frame. It reads `g`, `path` (no arcs), `circle`, `ellipse`,
 * `line`, `rect`, `polygon` and `polyline`, placed by the `transform` attribute. One that throws gives way to the God King's for the page.
 */
import type { ComponentChild } from "preact";

export type Xy = { x: number; y: number };

/** How long each shows (ms): Play move's from his bolt's time, and each hit from `lead` before it lands to `strike` after. */
export const FX_MS = { move: 450, lead: 60, strike: 380 } as const;

export interface FxAt {
  /** Ms since KING_COMMAND.boltAt (0 to FX_MS.move; the piece moves at 350), or since this hit's slashAt (-FX_MS.lead to FX_MS.strike). */
  t: number;
  /** His tip (`Champion.tip`): pointing for Play move, raised for Strike. */
  from: Xy;
  /** The target square's middle. */
  at: Xy;
  /** A hundredth of a square: every size is a number of these. */
  u: number;
  /** The board's top left corner; its side is 800 u. So an effect can end where the board does. */
  board?: Xy;
  /** His palette as he's drawn now, his chroma's primary or secondary colors in it: key -> color. */
  colors: Readonly<Record<string, string>>;
  /** False when the player asks for reduced motion: draw the hit without the flight. */
  flight: boolean;
}
export interface ChampionFx {
  move(a: FxAt): ComponentChild;
  /** Each of the three hits, `i` 0 to 2. */
  strike(a: FxAt & { i: number }): ComponentChild;
}

/** A thin jagged bolt from (x1, y1) to (x2, y2); `amp`: how far it zigzags (in the board's 0-800 units by default). */
export function boltPath(x1: number, y1: number, x2: number, y2: number, seed: number, amp = 46) {
  const steps = 6;
  let d = `M${x1} ${y1}`;
  const nx = -(y2 - y1);
  const ny = x2 - x1;
  const len = Math.hypot(nx, ny) || 1;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const jitter = (((seed * 9301 + i * 49297) % 233280) / 233280 - 0.5) * amp * (1 - t * 0.6);
    d += ` L${x1 + (x2 - x1) * t + (nx / len) * jitter} ${y1 + (y2 - y1) * t + (ny / len) * jitter}`;
  }
  return `${d} L${x2} ${y2}`;
}

/** The God King's: a bolt from his blade and a ring where it lands; three bolts, each with a cut across the square. In his shop effect's colors. */
export const KING_FX: ChampionFx = {
  move: ({ t, from, at, u }) => (
    <>
      {t < 300 && <path class="ks-bolt" d={boltPath(from.x, from.y, at.x, at.y, 13, 46 * u)} style={{ strokeWidth: Math.max(2, 3.5 * u * 1.6), opacity: t < 150 ? 1 : (300 - t) / 150 }} />}
      {t >= 50 && <circle class="ks-hit" cx={at.x} cy={at.y} r={(20 + (t - 50) / 8) * u} style={{ strokeWidth: 3 * u, opacity: 1 - (t - 50) / 400 }} />}
    </>
  ),
  strike: ({ t, i, from, at, u }) => {
    // Alternate the cut's direction: \, /, then straight across.
    const dir = [
      [-1, -1, 1, 1],
      [1, -1, -1, 1],
      [-1, 0, 1, 0],
    ][i]!;
    const r = 46 * u;
    const sweep = Math.min(1, Math.max(0, (t + 60) / 110));
    const x1 = at.x + dir[0]! * r;
    const y1 = at.y + dir[1]! * r;
    const x2 = x1 + (at.x + dir[2]! * r - x1) * sweep;
    const y2 = y1 + (at.y + dir[3]! * r - y1) * sweep;
    const fade = t < 160 ? 1 : Math.max(0, 1 - (t - 160) / 220);
    return (
      <g>
        {t < 120 && <path class="ks-bolt strike" d={boltPath(from.x, from.y, at.x, at.y, 21 + i, 46 * u)} style={{ strokeWidth: Math.max(2, 3 * u * 1.6), opacity: t < 0 ? 0.6 : 1 - t / 120 }} />}
        <line class="ks-slash" x1={x1} y1={y1} x2={x2} y2={y2} style={{ strokeWidth: 7 * u, opacity: fade }} />
        {t >= 0 && <circle class="ks-hit" cx={at.x} cy={at.y} r={(18 + t / 7) * u} style={{ strokeWidth: 3 * u, opacity: Math.max(0, 1 - t / 380) }} />}
      </g>
    );
  },
};
