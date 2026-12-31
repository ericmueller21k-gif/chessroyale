/**
 * How a piece stands in each frame: the numbers every piece shares (its step, lean, squash, eyes), so one table moves all thirteen. A piece
 * reads them where its own body needs them (pieces.ts).
 */
export type PoseName = "walk" | "push" | "hurt" | "stopped" | "going" | "act" | "tired" | "woken" | "cry" | "rest" | "crank";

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
  eyes: "open" | "half" | "shut" | "hurt";
  /** A loose thing's swing (a scarf, a bell, a sack), -1 to 1. */
  sway: number;
  /** Its war cry: 0 to 1, how far into its own proud pose it is (pieces.ts), and under 0 as it gathers itself. */
  cry: number;
}

const REST: Omit<Pose, "name" | "at"> = { left: [0, 0], right: [0, 0], handL: [0, 0], handR: [0, 0], up: 0, nod: 0, roll: 0, tall: 1, eyes: "open", sway: 0, cry: 0 };

/** Pictures, how long each lasts, ms, and `loop`: it goes round. `order`: which picture when, if not each once in turn. */
export const TIMES: Record<PoseName, { frames: number; ms: number; loop: boolean; order?: readonly number[] }> = {
  walk: { frames: 6, ms: 85, loop: true },
  push: { frames: 4, ms: 95, loop: true },
  hurt: { frames: 2, ms: 80, loop: true },
  stopped: { frames: 2, ms: 900, loop: true },
  going: { frames: 4, ms: 75, loop: false },
  act: { frames: 6, ms: 65, loop: false },
  // Nearly out: it stands, then lurches a short step.
  tired: { frames: 4, ms: 110, loop: true, order: [0, 0, 1, 2, 2, 3] },
  // Wound by a hand: it shudders upright.
  woken: { frames: 4, ms: 50, loop: false, order: [0, 0, 1, 0, 1, 2, 1, 2, 3, 3] },
  cry: { frames: 3, ms: 55, loop: false, order: [0, 1, 1, 1, 1, 2] },
  // Only the king's, between two walks, and only the hand's, as it winds a friend.
  rest: { frames: 2, ms: 700, loop: true },
  crank: { frames: 3, ms: 50, loop: false, order: [0, 0, 1, 2, 0, 1, 2, 0, 1, 2] },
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
      return { ...REST, name, at, left: [1, 0], right: [1, 0], handL: [2, -3], handR: [2, -3], up: -1, nod: 11, roll: 15, tall: 0.82 - 0.025 * i, eyes: "shut" };
    case "tired": {
      const [to, lurch] = [i < 2 ? 1 : -1, i % 2];
      return { ...REST, name, at, left: [1.6 * to, 0], right: [-1.6 * to, 0], handL: [2, -3], handR: [2, -3], up: -1 + lurch * 1.4, nod: 10 + lurch * 5, roll: to * (lurch ? 4 : 11), tall: lurch ? 0.94 : 0.88, eyes: "half", sway: to };
    }
    case "woken":
      return { ...REST, name, at, handL: [i, [-2, 1, 2, 7][i]!], handR: [i, [-2, 1, 2, 7][i]!], up: [-1, 0, 1, 3][i]!, nod: [12, 4, -2, -9][i]!, roll: [10, -9, 8, 0][i]!, tall: [0.86, 0.93, 1.02, 1.1][i]!, eyes: i ? "open" : "half", sway: [0, -1, 1, 0][i]! };
    case "cry": {
      const cry = [-0.4, 1, 0.45][i]!;
      return { ...REST, name, at, left: [3, 0], right: [-3, 0], handL: [-1, 3 * cry], handR: [2, 8 * cry], up: 3 * cry, nod: -11 * cry, tall: 1 + 0.07 * cry, sway: cry, cry };
    }
    case "rest":
      return { ...REST, name, at, tall: 1 - 0.02 * i };
    case "crank":
      return { ...REST, name, at, roll: [14, 25, 36][i]! };
    case "going":
      return { ...REST, name, at, left: [0, i], right: [0, i * 0.5], handL: [0, 2], handR: [0, 4], up: [2, 1.5, 0, 0][i]!, nod: -4, roll: [18, 46, 76, 84][i]!, eyes: "shut", sway: 1 };
    case "act": {
      // A little jump and a jab forward; the knight, the king, the queen and the jester add their own (pieces.ts).
      const j = Math.sin(at * Math.PI);
      return { ...REST, name, at, left: [0, j * 3], right: [0, j * 3], handL: [j * 4, j * 5], handR: [j * 4, j * 5], up: j * 3, nod: j * 12, tall: 1 + 0.06 * j, sway: s };
    }
  }
}

/** The poses only one piece has. */
export const ONLY: Partial<Record<PoseName, string>> = { rest: "king", crank: "hand" };
export const posesOf = (kind: string): PoseName[] => (Object.keys(TIMES) as PoseName[]).filter((name) => (ONLY[name] ?? kind) === kind);
/** How long a pose lasts, or one round of it. */
export const lastsOf = (name: PoseName): number => (TIMES[name].order?.length ?? TIMES[name].frames) * TIMES[name].ms;

/** A champion's small power and his big one: how long each is drawn, and when it lands (the pie leaves his hand). The rules wait `RUSH.champs.windup` for an ult. */
export const CAST_MS = 700;
export const CAST_LANDS = 150;
export const ULT_MS = 1400;
export const ULT_LANDS = 500;
/** Struck, he shows it this long. */
export const HERO_HURT_MS = 300;
/** Beaten, he goes down and fades. */
export const HERO_GOING_MS = 900;
