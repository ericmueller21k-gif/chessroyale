/**
 * Rush's picture for home's button, 32 by 32 like the other modes' (home-art/Pic.tsx draws it): a pawn wound up and off, seen over its
 * shoulder, its key turning and dust behind it.
 */
import { lazyAnim, partsOnUse, type Character, type Frame, type Speck } from "../../characters/sprite.ts";
import { PALETTES } from "./palette.ts";
import { build, buildKey } from "./pieces.ts";
import { poseOf } from "./pose.ts";

const FRAMES = 6;
const VIEW = 222;
const AT = [16, 27] as const;
const pawn = (i: number) => build("pawn", poseOf("walk", i), 0.74).draw(32, 32, AT[0] + 1, AT[1], VIEW);

export const RUSH_CARD: Character = {
  id: "rush-card",
  name: "Rush",
  w: 32,
  h: 32,
  foot: AT,
  palette: PALETTES[0],
  parts: partsOnUse({
    ...Object.fromEntries(Array.from({ length: FRAMES }, (_, i) => [`pawn${i}`, () => ({ grid: pawn(i).rows })])),
    ...Object.fromEntries(Array.from({ length: FRAMES }, (_, i) => [`key${i}`, () => ({ grid: buildKey((i / FRAMES) * 180, true).draw(32, 32, 16, 16, VIEW).rows })])),
  }),
  anims: {
    idle: lazyAnim(() => ({
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, i): Frame => {
        const at = pawn(i).key!;
        const dust: Speck[] = [0, 1, 2].flatMap((n): Speck[] => { const u = ((i + n * 2) % FRAMES) / FRAMES; const [x, y] = [Math.round(8 - u * 6 + n), Math.round(29 - u * 4 + n * 0.5)]; return u < 0.8 ? [[x, y, "F"], [x + 1, y, u < 0.4 ? "F" : "D"], [x, y - 1, "X"]] : []; });
        return { ms: 95, layers: [{ part: `pawn${i}`, x: 0, y: 0 }, { part: `key${i}`, x: at[0] - 16, y: at[1] - 16 }], specks: dust };
      }),
    })),
  },
};
