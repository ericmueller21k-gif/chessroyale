/** Babur's: the balloon with nobody knows what in it, and his burning hoops. */
import { HOOP_RING } from "../../characters/effects/tiger.ts";
import { canvas, inEllipse, roundLight, shade } from "../../characters/paint.ts";
import { art, hash, painted, rows, stamp } from "./stamp.ts";
import type { Look } from "./types.ts";

const RUBBER = [{ a: "#12357f", b: "#2563cf", c: "#5b9cff", d: "#d3e6ff" }, { a: "#7a0f18", b: "#cf2733", c: "#ff6a63", d: "#ffd9d3" }] as const;
const INK = "#1f1210";
const MARK = [".www.", "ww.ww", "...ww", "..ww.", "..w..", ".....", "..w.."];
/** A round balloon in his side's color with a question mark on it, its string under it. */
const balloon = painted("tiger-balloon", [28, 48], { n: 4, ms: 130, loop: true }, (dot, _, i, side) => {
  for (let y = 5; y < 20; y++) dot(Math.sin(y * 0.5 + i * 1.57) * 1.6, y, INK);
  const cv = canvas(23, 26);
  shade(cv, inEllipse(11, 11.5, 11.4, 12.4), "kkkkk", () => 0.5);
  shade(cv, inEllipse(11, 11.5, 10.4, 11.4), "abbcd", roundLight(9.5, 9, 11, 12, 0.05));
  rows(dot, cv.map((r) => r.join("")), { ...RUBBER[side], k: INK }, -11, -22);
  rows(dot, [".kkk.", "kbbbk", ".kkk."], { ...RUBBER[side], k: INK }, -2, 2);
  rows(dot, MARK, { w: "#ffffff" }, -2, -14);
});
/** It pops: a puff of smoke, and scraps of rubber flying off. */
const pop = painted("tiger-pop", [56, 56], { n: 7, ms: 55 }, (dot, u, i, side) => {
  const r = 11 + 9 * u;
  for (let y = -26; y <= 26; y++)
    for (let x = -26; x <= 26; x++) {
      const d = Math.hypot(x, y) / (r * (0.82 + 0.18 * Math.abs(Math.sin(Math.atan2(y, x) * 3.5))));
      if (d > 1 || d < u * 1.2 || (i > 3 && hash(x >> 1, y >> 1) < u * 0.7)) continue;
      dot(x, y, x + y > r * 0.5 ? "#a19cad" : d > 0.75 ? "#d8d4e0" : "#ffffff");
    }
  for (let n = 0; n < 10; n++) {
    const a = (n / 10) * Math.PI * 2 + 0.2;
    const far = 9 + 17 * (1 - (1 - u) ** 2);
    const [x, y] = [Math.cos(a) * far, Math.sin(a) * far + u * u * 8];
    if (i < 6) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [n % 2, 1]] as const) dot(x + dx, y + dy, RUBBER[side][n % 2 ? "b" : "c"]);
  }
}, true);

const land = art(HOOP_RING, "land");
const burn = art(HOOP_RING, "burn");
const dying = art(HOOP_RING, "dying");
const out = art(HOOP_RING, "out");

export const LOOKS: Record<string, Look> = {
  balloon: {
    // It comes down slowly on the wind, and hangs a moment over the square.
    field: { draw: (fx, at, _, left) => stamp(fx, balloon, { x: at.x + Math.sin(fx.ms / 330) * fx.sq * 0.1 * left, y: at.y - left * 1.5 * fx.sq }) },
    end: { ms: pop.ms, draw: (fx, at) => stamp(fx, pop, at) },
  },
  // (The balloon has come down as a piece: it bursts around who was in it.)
  send: { touch: { ms: pop.ms, draw: (fx, _, to) => to.forEach((p) => stamp(fx, pop, p, { size: 1.5 })) } },
  hoop: {
    field: {
      draw(fx, at, half, left) {
        // (It's drawn round two squares each way.)
        const size = half.w / fx.sq;
        if (fx.ms < land.ms) stamp(fx, land, at, { size });
        else stamp(fx, left < 0.25 ? dying : burn, at, { t: fx.ms - land.ms, size });
      },
    },
    end: { ms: out.ms, draw: (fx, at, why) => void (why !== "hit" && stamp(fx, out, at, { size: 0.9 })) },
  },
  // (Held by the hoop round it: nothing more on the piece.)
  "on:stuck": { worn: { draw() {} } },
};
export const STEPS = [balloon, pop, land, burn, dying, out].flatMap((c) => c.steps);
