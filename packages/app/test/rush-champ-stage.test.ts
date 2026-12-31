import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAMPIONS, championDef, step, TICK_MS, type Part, type RushEvent } from "@chessroyale/chess/rush";
import { dropLooks, hasLook, loadLooks } from "../src/rush/champ-fx/index.ts";
import { lasts, live, setUp, type Power } from "../src/rush/champ-fx/scene-battle.ts";
import { Stage, type View } from "../src/rush/champ-fx/stage.ts";

/** The champions' stage (Rush): a real battle of each one, drawn from start to end at two frames a step. */

const WHO = CHAMPIONS.map((c) => c.id);
let drawn = 0;
const ctx = new Proxy({ globalAlpha: 1, imageSmoothingEnabled: false, canvas: {} } as Record<string, unknown>, {
  get: (t, k) => (k in t ? t[k as string] : (...a: unknown[]) => {
    if (k === "drawImage" || k === "fillRect") drawn++;
    if (a.some((v) => typeof v === "number" && !Number.isFinite(v))) throw new Error(`${String(k)}(${a.join()})`);
  }),
  set: (t, k, v) => ((t[k as string] = v), true),
}) as unknown as CanvasRenderingContext2D;
beforeAll(async () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal("ImageData", class {
    data: Uint8ClampedArray;
    constructor(a: number | Uint8ClampedArray, b: number) {
      this.data = typeof a === "number" ? new Uint8ClampedArray(a * b * 4) : a;
    }
  });
  await loadLooks(WHO);
});
afterAll(() => (dropLooks([]), vi.unstubAllGlobals()));
beforeEach(() => void (drawn = 0));

/** Plays it out. `each` is told what a step brought and how much its first frame drew. */
function play(who: string, power: Power, side: 0 | 1, each: (ev: readonly RushEvent[], drew: number) => void): void {
  const [b, stage] = [setUp(who, power, side), new Stage()];
  for (let n = 1; n <= lasts(who, power); n++) {
    const ev = power === "life" ? live(b, who, side) : step(b, []);
    stage.hear(ev, b, n * TICK_MS);
    for (const part of [0, 0.5]) {
      const v: View = { g: ctx, sq: 40, x: (x) => x / 25, y: (y) => 320 - y / 25, b, part, now: (n + part) * TICK_MS };
      drawn = 0;
      stage.ground(v);
      for (const u of [...b.units].sort((p, q) => stage.depth(q, b) - stage.depth(p, b))) stage.standing(stage.depth(u, b));
      stage.air(v);
      if (!part) each(ev, drawn);
    }
  }
}
const named = (p: Part): (string | undefined)[] => (p.do === "oneOf" ? p.of.flatMap(([, q]) => (q ? named(q) : [])) : [p.do === "send" ? "send" : p.look]);

describe.each(WHO)("%s", (who) => {
  it("has a drawing of his own for everything his powers do", () => {
    const { passive, ult } = championDef(who);
    for (const look of [...passive.parts, ...ult.parts].flatMap(named)) expect((["touch", "shot", "field", "wall"] as const).some((k) => hasLook(who, look, k)), look).toBe(true);
  });
  it.each([[0], [1]] as const)("is drawn through both his powers and his whole life, for side %i", (side) => {
    for (const power of ["passive", "ult", "life"] as const) {
      const heard = new Set<string>();
      let least = Infinity;
      play(who, power, side, (ev, drew) => {
        for (const e of ev) heard.add(e.e);
        if (heard.has("champIn") && !heard.has("champGone")) least = Math.min(least, drew);
      });
      expect(heard, power).toContain(power === "life" ? "champGone" : power);
      if (power === "ult") expect(heard).toContain("part");
      if (power === "life") expect(least, "he's always on the board while he lives").toBeGreaterThan(0);
    }
  });
});

it("a piece that fights him is drawn in front of him, and his own walk whole through his wall", () => {
  const [b, stage] = [setUp("bigboy", "ult", 0), new Stage()];
  const [c, foe, own] = [b.champs[0]!, b.units.find((u) => u.side === 1)!, b.units.find((u) => u.side === 0)!];
  Object.assign(foe, { x: c.x, y: c.y + 1000 });
  expect(stage.depth(foe, b)).toBeLessThan(c.y);
  b.walls.push({ id: 999, side: 0, y: 4000, left: 50, hp: 100, by: "bigboy", look: "candy" });
  own.y = 4300;
  expect(stage.depth(own, b)).toBeLessThan(4000);
});
