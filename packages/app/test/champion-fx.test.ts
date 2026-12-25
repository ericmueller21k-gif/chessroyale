import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { KING_COMMAND } from "@chessroyale/chess";
import { setChampion } from "../src/champion-on.ts";
import { FX_MS, KING_FX, type ChampionFx, type FxAt, type Xy } from "../src/characters/champion-fx.tsx";
import { CHAMPIONS } from "../src/characters/champions-all.ts";
import { championFx } from "../src/characters/champions.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../src/characters/champion-voices.ts";
import { shapes, type Shape } from "./fx-shapes.ts";

/** A phone's board and a computer's, him below, beside and close by the target: his tip, the target, and a hundredth of a square. */
const PLACES: { from: Xy; at: Xy; u: number }[] = [
  { from: { x: 330, y: 640 }, at: { x: 215, y: 160 }, u: 0.47 },
  { from: { x: 330, y: 640 }, at: { x: 360, y: 505 }, u: 0.47 },
  { from: { x: 1010, y: 760 }, at: { x: 400, y: 120 }, u: 1 },
  { from: { x: 1010, y: 760 }, at: { x: 960, y: 760 }, u: 1 },
];
const beats = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 10) + 1 }, (_, i) => from + i * 10);
const apart = (p: readonly [number, number], q: Xy) => Math.max(Math.abs(p[0] - q.x), Math.abs(p[1] - q.y));
/** How far a point is from the line between two others. */
function offLine([x, y]: readonly [number, number], a: Xy, b: Xy): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const k = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a.x - dx * k, y - a.y - dy * k);
}
/** His palette, where asking for a color it doesn't have fails. */
const strict = (colors: Readonly<Record<string, string>>) =>
  new Proxy(colors, {
    get: (c, k) => {
      if (typeof k === "string" && !(k in c)) throw new Error(`no color "${k}" in his palette`);
      return Reflect.get(c, k);
    },
  });

afterEach(() => setChampion(DEFAULT_CHAMPION));

describe("the slot for a champion's effects (Eric, Dec 21)", () => {
  it("lasts as long as the God King's: his bolt gone before the piece he moves has landed, each hit before the next one's ring is through", () => {
    expect(FX_MS).toEqual({ move: 450, lead: 60, strike: 380 });
    // (The piece leaves its square at moveAt and slides on: the effect is over within a tenth of a second of it.)
    expect(KING_COMMAND.boltAt + FX_MS.move - KING_COMMAND.moveAt).toBe(100);
    expect(KING_COMMAND.slashAt.at(-1)! + FX_MS.strike).toBeLessThan(KING_COMMAND.strikeLowerAt);
  });
  it("draws the God King's bolt and slashes as main did on Dec 21", () => {
    const h = createHash("sha256");
    for (const p of PLACES) {
      for (const t of beats(0, 440)) h.update(JSON.stringify(shapes(KING_FX.move({ ...p, t, colors: {}, flight: true }))));
      for (const i of [0, 1, 2]) for (const t of beats(-60, 380)) h.update(JSON.stringify(shapes(KING_FX.strike({ ...p, t, i, colors: {}, flight: true }))));
    }
    expect(h.digest("hex").slice(0, 16)).toBe("4fe1e6ad0995c9b6");
  });
  it("gives each effect his palette's colors, and one left out is the God King's", () => {
    setChampion("storm-wizard");
    const mine = vi.fn(() => null);
    const row = CHAMPIONS["storm-wizard"] as { fx?: Partial<ChampionFx> };
    const was = row.fx;
    try {
      row.fx = { move: mine };
      const a = { ...PLACES[0]!, t: 100, flight: true };
      expect(championFx("move", "w", a)).toBeNull();
      expect(mine).toHaveBeenCalledWith({ ...a, colors: CHAMPIONS["storm-wizard"].ch.palette });
      expect(shapes(championFx("strike", "w", { ...a, i: 1 }))).toEqual(shapes(KING_FX.strike({ ...a, i: 1, colors: {} })));
    } finally {
      row.fx = was;
    }
  });
  it("one that throws gives way to the God King's for the page, without an error", async () => {
    vi.resetModules();
    const on = await import("../src/champion-on.ts");
    const all = { ...(await import("../src/characters/champions.ts")), ...(await import("../src/characters/champions-all.ts")) };
    on.setChampion("storm-wizard");
    Object.assign(all.CHAMPIONS["storm-wizard"], {
      fx: {
        move: () => {
          throw new Error("no star");
        },
      },
    });
    const a = { ...PLACES[0]!, t: 100, flight: true };
    expect(shapes(all.championFx("move", "w", a))).toEqual(shapes(KING_FX.move({ ...a, colors: {} })));
    expect(on.championId()).toBe(DEFAULT_CHAMPION);
  });
});

for (const { id, ch, fx } of Object.values(CHAMPIONS).filter((c) => c.fx || c.id === DEFAULT_CHAMPION)) {
  const all: ChampionFx = { ...KING_FX, ...fx };
  /** Everything he draws, a hundredth of a second at a time: Play move's, then each hit's. */
  const drawn = (flight: boolean): { name: string; p: (typeof PLACES)[number]; t: number; list: Shape[] }[] =>
    PLACES.flatMap((p) => {
      const a = (t: number): FxAt => ({ ...p, t, colors: strict(ch.palette), flight });
      return [
        ...beats(0, FX_MS.move - 1).map((t) => ({ name: "move", p, t, list: shapes(all.move(a(t))) })),
        ...[0, 1, 2].flatMap((i) => beats(-FX_MS.lead, FX_MS.strike).map((t) => ({ name: `hit ${i + 1}`, p, t, list: shapes(all.strike({ ...a(t), i })) }))),
      ];
    });
  describe(`${CHAMPION_VOICES[id].title}'s effects keep the champions' contract`, () => {
    it("stay in reach: a hit within a square of its target's middle, the flight within half a square of the line from him to it", () => {
      for (const { name, p, t, list } of drawn(true))
        for (const s of list)
          for (const q of s.points)
            if (apart(q, p.at) + s.half > 100 * p.u && offLine(q, p.from, p.at) + s.half > 50 * p.u) expect.fail(`${name} at ${t} ms: a <${s.what}> at ${q.map(Math.round)}, aimed from ${p.from.x},${p.from.y} at ${p.at.x},${p.at.y}, a square ${100 * p.u}`);
    });
    it("show something as each lands, and have faded by their last frame", () => {
      const strongest = (list: Shape[]) => Math.max(0, ...list.map((s) => s.opacity));
      const every = drawn(true);
      for (const { name, t, list } of every) {
        if (t === 100) expect(strongest(list), `${name} at ${t} ms`).toBeGreaterThan(0.4);
        if (t >= (name === "move" ? FX_MS.move : FX_MS.strike) - 10) expect(strongest(list), `${name} at ${t} ms`).toBeLessThan(0.06);
      }
      // The same moment is the same picture, however often it's drawn.
      expect(drawn(true)).toEqual(every);
    });
    it.skipIf(id === DEFAULT_CHAMPION)("with reduced motion, hit without the flight", () => {
      for (const { name, p, t, list } of drawn(false)) for (const s of list) for (const q of s.points) if (apart(q, p.at) + s.half > 100 * p.u) expect.fail(`${name} at ${t} ms: a <${s.what}> at ${q.map(Math.round)}`);
      expect(drawn(false).some((d) => d.list.length)).toBe(true);
    });
  });
}
