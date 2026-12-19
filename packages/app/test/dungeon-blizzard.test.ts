import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { placeOf, stormAt, stormOf, stormSpan, veilAt, type MazeData } from "../src/dungeon-tokens/rules.ts";

/**
 * The blizzard on the maze's last stretch (Eric, Dec 19: "a blizzard starts ... more snow, more flurry as you go ... until like your
 * pawn is basically invisible"; docs/areas/dungeon-tokens.md, "The blizzard"): how hard it blows goes by your row, from nothing at
 * Holly to full at the stretch's end. It reuses the engine's one snowfall (a share of its flakes showing) and the engine's fog, plus
 * a veil over the canvas; all three are written when your row changes, and nothing is made or built while the maze is up.
 */
const WHOLE = placeOf(HOLIDAY_MAZE);
const SHUT = placeOf(HOLIDAY_MAZE, false);
const HOLLY = WHOLE.minions.find((m) => m.id === "holly")!;
const SANTA = WHOLE.minions.find((m) => m.boss)!;
const S = DUNGEON_TOKENS.storm;
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");

describe("how hard it blows, by your row", () => {
  it("nothing up to Holly, then harder with every row north, full where Santa's sight stops your walk", () => {
    // (Santa looks two tiles down the path from in front of the door: your walk north stops on the further one.)
    const stop = SANTA.r - SANTA.sight;
    expect(stormSpan(WHOLE)).toEqual([HOLLY.r, stop]);
    expect(stop - HOLLY.r).toBe(17);
    for (let r = 0; r <= HOLLY.r; r++) expect(stormAt(WHOLE, r), `row ${r}`).toBe(0);
    let last = 0;
    for (let r = HOLLY.r + 1; r <= stop; r++) {
      const a = stormAt(WHOLE, r);
      expect(a, `row ${r}`).toBeGreaterThan(last);
      last = a;
    }
    expect(last).toBe(1);
    expect(stormAt(WHOLE, HOLLY.r + 10)).toBeCloseTo(10 / 17, 6);
    expect(stormAt(WHOLE, WHOLE.d + 5)).toBe(1);
    // (The frame loop's form of it gives the same numbers.)
    const span = stormSpan(WHOLE)!;
    for (let r = 0; r < WHOLE.d; r++) expect(stormOf(span, r)).toBe(stormAt(WHOLE, r));
  });

  it("with no boss on the stretch it's full at the goal's row", () => {
    const { C: _c, ...rest } = HOLIDAY_MAZE.minions;
    const plain = placeOf({ ...HOLIDAY_MAZE, rows: HOLIDAY_MAZE.rows.map((row) => row.replace("C", ".")), minions: rest });
    expect(stormSpan(plain)).toEqual([HOLLY.r, plain.goal[0]!.r]);
  });

  it("never blows in the place without its stretch, or in a maze that has none", () => {
    expect(stormSpan(SHUT)).toBeNull();
    for (let r = 0; r < SHUT.d; r++) expect(stormAt(SHUT, r)).toBe(0);
    const { last: _l, ...plain } = HOLIDAY_MAZE;
    expect(stormSpan(placeOf(plain as MazeData))).toBeNull();
  });
});

describe("its settings", () => {
  it("the calm snowfall is the maze's own 500 flakes, a share of the blizzard's", () => {
    expect(S.calm).toBe(500);
    expect(S.flakes).toBeGreaterThan(S.calm * 3);
    // (One set of points, small ones: a few thousand at most on a phone.)
    expect(S.flakes).toBeLessThanOrEqual(3000);
  });
  it("at full blow the fog closes in round your pawn and the veil is near white; three rows earlier it's still under half white, so the tiles to tap show", () => {
    // (Before: the veil stayed under half white to the end, 0.42, and the fog reached 3.4 tiles. The director's look at the game,
    // Dec 19: two rows from the end the pawn was plain and Santa showed through, where Eric asked for "basically invisible".)
    expect(S.fogFar).toBeLessThan(DUNGEON_TOKENS.fogFar / 2);
    // (Nothing two tiles off or more is drawn where the walk stops: Santa, two tiles ahead, and his workshop behind him.)
    expect(S.fogFar).toBeGreaterThanOrEqual(2);
    expect(S.fogFar).toBeLessThan(3);
    expect(S.fogNear).toBeLessThan(0);
    expect(veilAt(0, S)).toBe(0);
    expect(veilAt(1, S)).toBeCloseTo(S.veilEnd, 9);
    expect(S.veilEnd).toBeGreaterThanOrEqual(0.8);
    expect(S.veilEnd).toBeLessThanOrEqual(0.9);
    // It only ever whitens as you go, slowly for most of the walk, then fast.
    const steps = Array.from({ length: 21 }, (_, i) => veilAt(i / 20, S));
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
    expect(veilAt(0.5, S)).toBeLessThan(0.15);
    expect(veilAt(0.82, S)).toBeLessThan(0.5);
    expect(veilAt(0.94, S)).toBeGreaterThan(0.55);
  });
  it("the tiles you can move to show at 35% or more on every row but the last, where the walk stops (the director, Dec 19)", () => {
    // (A lit tile is one of the engine's marks, which no fog touches (engine.ts FLAT_FS), so the veil alone hides it. The storm's
    // spans are 17 rows with Santa at the door and 20 without him; on the last row your walk has stopped and no tile is lit.)
    for (const rows of [17, 20]) for (let r = 0; r < rows; r++) expect(1 - veilAt(r / rows, S), `${r} of ${rows}`).toBeGreaterThanOrEqual(0.35);
    // (Before, with the sixth power: 33% on the last row but one of 17.)
    expect(1 - veilAt(16 / 17, { ...S, late: 6 })).toBeLessThan(0.35);
    // (Your pawn is another matter: the fog round it does most of its fading, and the last row's veil the rest.)
    expect(1 - veilAt(1, S)).toBeLessThan(0.2);
  });
});

describe("it reuses the engine's snowfall and fog, written when your row changes and never built again", () => {
  const engine = read("world/engine.ts");
  const world = read("dungeon-tokens/world.ts");
  const screen = read("dungeon-tokens/DungeonTokens.tsx");
  const css = read("dungeon-tokens/dungeon-tokens.css");

  it("the engine: one uniform for the share of flakes that shows, all of them unless told (the town's snow is as it was)", () => {
    expect(engine).toMatch(/uniform float uShow;/);
    expect(engine).toMatch(/if \(fract\(aSeed\.w \* 97\.0 \+ aSeed\.x\) > uShow\) \{/);
    expect(engine).toMatch(/uShow: \{ value: 1 \}/);
    const show = engine.slice(engine.indexOf("  snowShow(share: number): void {"), engine.indexOf("  /**", engine.indexOf("  snowShow(share: number): void {")));
    expect(show).toMatch(/uniforms\.uShow!\.value = Math\.min\(1, Math\.max\(0, share\)\);/);
    expect(show).not.toMatch(/new |dispose|setAttribute/);
    // (The town still asks for its snowfall the old way, and never for a share.)
    expect(read("town/engine3d.ts")).not.toMatch(/snowShow/);
  });

  it("the world: the snowfall is made once, as the world is, and `storm` only writes numbers", () => {
    expect(world.match(/engine\.setSnow\(/g)).toHaveLength(1);
    expect(world).toMatch(/engine\.setSnow\(this\.stormy \? s\.flakes : s\.calm, 0xf4f8fc, 0\);/);
    expect(world).toMatch(/if \(this\.stormy\) engine\.snowShow\(s\.calm \/ s\.flakes\);/);
    const storm = world.slice(world.indexOf("  storm(a: number): void {"), world.indexOf("\n  }\n", world.indexOf("  storm(a: number): void {")));
    expect(storm).toMatch(/if \(!this\.stormy \|\| a === this\.blow\) return;/);
    expect(storm).toMatch(/this\.engine\.snowShow\(/);
    expect(storm).toMatch(/this\.engine\.setFog\(/);
    expect(storm).not.toMatch(/setSnow|setLight|new |\[\]|\{ /);
  });

  it("the screen: a frame only compares the blow with the last one set", () => {
    const blow = screen.slice(screen.indexOf("  const blow = (a: number) => {"), screen.indexOf("  const sceneAt = "));
    expect(blow).toMatch(/if \(!w \|\| a === blown\.current\) return;/);
    expect(blow).toMatch(/w\.storm\(a\);/);
    expect(blow).toMatch(/veilRef\.current\.style\.opacity = String\(veilAt\(a, DUNGEON_TOKENS\.storm\)\);/);
    // (By your row; the boss's arrival eases it down from there: dungeon-santa-arrival.test.ts.)
    expect(screen).toMatch(/let lvl = storm \? stormOf\(storm, Math\.round\(you\.y\)\) : 0;/);
    expect(screen).toMatch(/if \(storm\) blow\(lvl\);/);
    expect(screen).toMatch(/const storm = useMemo\(\(\) => stormSpan\(P\), \[P\]\);/);
    // The veil is there only where a blizzard can blow, and only its opacity ever changes.
    expect(screen).toMatch(/\{storm && <div ref=\{veilRef\} class="dt-storm" aria-hidden="true" \/>\}/);
    const veil = css.slice(css.indexOf(".dt-storm {"), css.indexOf("}", css.indexOf(".dt-storm {")));
    expect(veil).toMatch(/pointer-events: none;/);
    expect(veil).toMatch(/transition: opacity /);
    expect(veil).not.toMatch(/filter|backdrop|blur/);
  });
});
