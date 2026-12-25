import { describe, expect, it } from "vitest";
import { isGroundShadow, renderFrame } from "../src/characters/sprite.ts";
import { BOSS_BODY, covered, seeStep } from "../src/town/boss-body.ts";
import { SHOP_FEEL, TOWN_FEEL } from "../src/town/feel.ts";
import { BOSS_ART, figureArt } from "../src/town/pictures.ts";
import type { HomeId } from "../src/town/world.ts";

/** Everyone who stands out front: the town's bosses, an admin's among them, and the bakery's guard. */
const OUT = [...Object.keys(BOSS_ART), "zebra"] as (keyof typeof BOSS_BODY & HomeId)[];

/** The body measured from the art: the columns at least 45% and the rows at least 30% as full as the fullest, in half his idle frames or more. */
function bodyOf(ch: ReturnType<typeof figureArt>): number[] {
  const frames = ch.anims.idle!.frames;
  const n = new Uint16Array(ch.w * ch.h);
  for (const f of frames) {
    const { data } = renderFrame(ch, { ...f, layers: f.layers.filter((l) => !isGroundShadow(ch, l.part)) });
    for (let i = 0; i < n.length; i++) if (data[i * 4 + 3]! >= 128) n[i]!++;
  }
  const on = (x: number, y: number) => n[y * ch.w + x]! * 2 >= frames.length;
  const span = (a: number[], share: number) => {
    const min = Math.max(...a) * share;
    return [a.findIndex((v) => v >= min), a.length - 1 - [...a].reverse().findIndex((v) => v >= min)] as const;
  };
  const xs = Array.from({ length: ch.w }, (_, x) => Array.from({ length: ch.h }, (_, y) => +on(x, y)).reduce((a, b) => a + b, 0));
  const ys = Array.from({ length: ch.h }, (_, y) => Array.from({ length: ch.w }, (_, x) => +on(x, y)).reduce((a, b) => a + b, 0));
  const [x0, x1] = span(xs, 0.45);
  const [y0, y1] = span(ys, 0.3);
  return [x0, y0, x1, y1];
}

describe("a boss over your pawn is drawn see-through (Dec 24)", () => {
  it("every boss out front has his body, as his art is drawn", () => {
    for (const id of OUT) expect(BOSS_BODY[id], id).toEqual(bodyOf(figureArt(id)));
  }, 30_000);

  it("only his body over your pawn counts, whichever way he faces: right in front of you, not beside you", () => {
    const k = 60;
    for (const id of OUT) {
      const ch = figureArt(id);
      const s = (TOWN_FEEL.bossSquares * (TOWN_FEEL.bossScale[id] ?? 1) * k) / ch.h;
      for (const flip of [false, true]) {
        // (A square nearer the camera: his foot lower on the screen than yours.)
        const at = (dx: number) => covered(BOSS_BODY[id], { x: 400 + dx, y: 340, foot: ch.foot, s, flip }, 400, 300, k);
        expect(at(0), `${id} in front of you`).toBeGreaterThan(TOWN_FEEL.bossSeeOn);
        for (const side of [-3, 3]) expect(at(side * k), `${id} ${side} squares to the side`).toBe(0);
      }
    }
  });

  it("he eases to see-through and back in `bossSeeMs`, and never flickers between the two shares", () => {
    const { bossSeeOn: on, bossSeeOff: off, bossSeeMs: ms } = TOWN_FEEL;
    const run = (a: number, cover: number, t: number) => {
      for (let i = 0; i < t; i += 16) a = seeStep(a, cover, 16);
      return a;
    };
    expect(run(1, 1, ms / 2)).toBeGreaterThan(SHOP_FEEL.seeThrough);
    expect(run(1, 1, ms + 16)).toBe(SHOP_FEEL.seeThrough);
    expect(run(SHOP_FEEL.seeThrough, 0, ms + 16)).toBe(1);
    const edge = (on + off) / 2;
    expect(run(1, edge, 500), "whole, he stays whole").toBe(1);
    expect(run(SHOP_FEEL.seeThrough, edge, 500), "see-through, he stays so").toBe(SHOP_FEEL.seeThrough);
  });
});
