/** Hollow's: the wind he drains out of a piece, and Lights Out, his bulbs smashed and the far half of the board gone dark. */
import { hash, painted, rows, stamp } from "./stamp.ts";
import type { At, Fx, Look } from "./types.ts";

const DARK = ["#0b0814", "#211936", "#5b36a3", "#9c6cff", "#e9ddff"];
const GLASS = [{ d: "#1a4fc4", m: "#4b9bff", l: "#d8ebff" }, { d: "#a3141c", m: "#ff4a4a", l: "#ffdcd6" }] as const;

const DRAIN = 620;
/** A mote of its wind, violet and bright, on its way to him. */
const mote = painted("hollow-mote", [12, 12], { n: 2, ms: 70, loop: true }, (dot, _, i) => {
  const r = 3.6 - i * 0.7;
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y) / r; if (d <= 1) dot(x, y, DARK[d < 0.45 ? 4 : d < 0.8 ? 3 : 2]!); }
});
/** Darkness closing round the piece: wisps turning about it, its middle open. */
const grip = painted("hollow-grip", [48, 48], { n: 8, ms: DRAIN / 8 }, (dot, u, i) => {
  for (let y = -22; y <= 22; y++)
    for (let x = -22; x <= 22; x++) {
      const r = Math.hypot(x, y);
      const arm = ((((Math.atan2(y, x) / Math.PI) * 1.5 + r * 0.045 - i * 0.22) % 1) + 1) % 1;
      const wide = 0.5 * Math.sin(Math.min(1, u * 1.1 + 0.12) * Math.PI);
      if (r < 13 || r > 21 || arm > wide) continue;
      dot(x, y, DARK[arm < wide * 0.25 ? 2 : r > 18.5 || r < 14.5 ? 0 : 1]!);
    }
});

const OUT = 900;
const SMASH = 260;
const BULB = ["..ggg..", "..ggg..", ".dmmmd.", "dmllmmd", "dmlmmmd", "dmmmmmd", ".dmmmd.", "..ddd.."];
const bulb = painted("hollow-bulb", [15, 16], { n: 1, ms: SMASH }, (dot, _, __, side) => rows(dot, BULB, { ...GLASS[side], g: "#7d7a88" }, -3, -4));
/** A bulb bursting: a flash, then its glass flying off and falling. */
const smash = painted("hollow-smash", [44, 44], { n: 7, ms: 55 }, (dot, u, i, side) => {
  const { d, m, l } = GLASS[side];
  if (i < 2) for (let n = -9; n <= 9; n++) for (const w of [0, 1]) (dot(n, w, i ? l : "#ffffff"), dot(w, n, i ? l : "#ffffff"));
  for (let n = 0; n < 12; n++) {
    const a = (n / 12) * Math.PI * 2 + hash(n, 4);
    const far = 4 + (10 + hash(n, 5) * 7) * (1 - (1 - u) ** 2);
    const [x, y] = [Math.cos(a) * far, Math.sin(a) * far + u * u * 9];
    if (i > 4 && n % 2) continue;
    dot(x, y, l), dot(x + 1, y, m), dot(x, y + 1, d);
    if (i < 4) dot(x + 1, y + 1, m);
  }
}, true);

const crash = (fx: Fx, at: At, size: number): void =>
  fx.ms < SMASH ? stamp(fx, bulb, { x: at.x + (fx.ms > SMASH / 2 ? ((fx.ms >> 5) % 2 ? 1 : -1) * fx.sq * 0.04 : 0), y: at.y }, { size }) : fx.ms < SMASH + smash.ms ? stamp(fx, smash, at, { t: fx.ms - SMASH, size }) : undefined;

export const LOOKS: Record<string, Look> = {
  drain: {
    touch: {
      ms: DRAIN,
      draw(fx, from, to) {
        for (const at of to) {
          stamp(fx, grip, at, { t: fx.ms });
          // The motes leave one after another and bend on their way into his chest.
          for (let n = 0; n < 6; n++) {
            const u = (fx.ms - n * 55) / 330;
            if (u <= 0 || u >= 1) continue;
            const [x1, y1] = [from.x, from.y - 0.4 * fx.sq];
            const bend = Math.sin(u * Math.PI) * (n % 2 ? 1 : -1) * 0.3 * fx.sq;
            const long = Math.hypot(x1 - at.x, y1 - at.y) || 1;
            stamp(fx, mote, { x: at.x + (x1 - at.x) * u * u - ((y1 - at.y) / long) * bend, y: at.y + (y1 - at.y) * u * u + ((x1 - at.x) / long) * bend });
          }
        }
      },
    },
  },
  // A bulb over him and over each piece of theirs. They burst, the far half goes dark, and the light comes back.
  dark: {
    touch: {
      ms: OUT,
      draw(fx, from, to) {
        const { ctx, sq, board } = fx;
        const night = fx.ms < SMASH ? 0 : Math.min(1, (fx.ms - SMASH) / 60) * Math.min(1, (OUT - fx.ms) / 260);
        if (night > 0) {
          ctx.fillStyle = `rgba(11, 8, 30, ${0.62 * night})`;
          ctx.fillRect(board.x, board.y + (fx.up > 0 ? 0 : 4 * sq), 8 * sq, 4 * sq);
        }
        crash(fx, { x: from.x, y: Math.max(board.y + 0.5 * sq, from.y - 1.75 * sq) }, 2.2);
        for (const at of to) crash(fx, { x: at.x, y: Math.max(board.y + 0.25 * sq, at.y - 0.78 * sq) }, 1.4);
      },
    },
  },
};
export const STEPS = [mote, grip, bulb, smash].flatMap((c) => c.steps);
