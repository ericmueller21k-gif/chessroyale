/**
 * How a piece stands in each frame: the numbers every piece shares (its step, lean, squash, eyes), so one table moves all thirteen. A piece
 * reads them where its own body needs them (pieces.ts).
 */
export type PoseName = "walk" | "push" | "hurt" | "stopped" | "going" | "act";

export interface Pose {
  name: PoseName;
  /** 0 to 1 through the frames. */
  at: number;
  /** Its feet: forward and up. */
  left: readonly [number, number];
  right: readonly [number, number];
  /** Its hands: forward and up. */
  handL: readonly [number, number];
  handR: readonly [number, number];
  /** The body: up, nodding forward, leaning to a side, squashed (1: as it is). */
  up: number;
  nod: number;
  roll: number;
  tall: number;
  eyes: "open" | "shut" | "hurt";
  /** A loose thing's swing (a scarf, a bell, a sack), -1 to 1. */
  sway: number;
}

const REST: Omit<Pose, "name" | "at"> = { left: [0, 0], right: [0, 0], handL: [0, 0], handR: [0, 0], up: 0, nod: 0, roll: 0, tall: 1, eyes: "open", sway: 0 };

/** Frames and how long each lasts, ms; `loop`: it goes round. */
export const TIMES: Record<PoseName, { frames: number; ms: number; loop: boolean }> = {
  walk: { frames: 6, ms: 85, loop: true },
  push: { frames: 4, ms: 95, loop: true },
  hurt: { frames: 2, ms: 80, loop: true },
  stopped: { frames: 2, ms: 900, loop: true },
  going: { frames: 4, ms: 75, loop: false },
  act: { frames: 6, ms: 65, loop: false },
};

export function poseOf(name: PoseName, i: number): Pose {
  const n = TIMES[name].frames;
  const at = i / n;
  const a = at * Math.PI * 2;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  switch (name) {
    case "walk":
      return { ...REST, name, at, left: [4 * s, Math.max(0, c) * 3.5], right: [-4 * s, Math.max(0, -c) * 3.5], handL: [-3.5 * s, 0], handR: [3.5 * s, 0], up: Math.abs(c) * 1.4, nod: 4, roll: 5 * c, sway: s };
    case "push":
      return { ...REST, name, at, left: [-3 + 3.5 * s, Math.max(0, c) * 2], right: [-3 - 3.5 * s, Math.max(0, -c) * 2], handL: [5, 3], handR: [5, 3], up: -0.6 + Math.abs(s) * 0.7, nod: 17, roll: 2 * s, sway: s };
    case "hurt":
      return { ...REST, name, at, left: [2, 0], right: [2, 1.5 * i], handL: [1, 5], handR: [1, 5], nod: -14 + 5 * i, roll: i ? 6 : -6, tall: 0.93, eyes: "hurt", sway: i ? 1 : -1 };
    case "stopped":
      return { ...REST, name, at, left: [0.5, 0], right: [0.5, 0], handL: [2, -2], handR: [2, -2], up: -1 - 0.5 * i, nod: 7, roll: 9, tall: 0.93 - 0.015 * i, eyes: "shut" };
    case "going":
      return { ...REST, name, at, left: [0, i], right: [0, i * 0.5], handL: [0, 2], handR: [0, 4], up: [2, 1.5, 0, 0][i]!, nod: -4, roll: [18, 46, 76, 84][i]!, eyes: "shut", sway: 1 };
    case "act": {
      // A little jump and a jab forward; the knight, the king, the queen and the jester add their own (pieces.ts).
      const j = Math.sin(at * Math.PI);
      return { ...REST, name, at, left: [0, j * 3], right: [0, j * 3], handL: [j * 4, j * 5], handR: [j * 4, j * 5], up: j * 3, nod: j * 12, tall: 1 + 0.06 * j, sway: s };
    }
  }
}
