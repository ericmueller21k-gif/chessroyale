import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SNOWMAN_SHEET_ANIMS, snowmanSheetHash } from "../../../scripts/bake-dungeon-snowman.ts";
import { animsMade, frameKeys, renderFrame } from "../src/characters/sprite.ts";
import { ABOMINABLE_SNOWMAN as ch } from "../src/dungeon/holiday/abominable-snowman.ts";
import { ABOMINABLE_SNOWMAN_LINES } from "../src/dungeon/holiday/abominable-snowman-lines.ts";
import { ABOMINABLE_SNOWMAN_SHEET as sheet } from "../src/dungeon/holiday/abominable-snowman-sheet.ts";

// The Holiday Dungeon's mini boss (Eric, Dec 18: "an abominable snowman, it really just a glorified minion"): a minion's sprite and
// lines with more to them. docs/decisions/2026-12-18-abominable-snowman.md.
describe("the Abominable Snowman (the Holiday Dungeon's mini boss)", () => {
  it("has a minion's animations: a looping idle and walk, and the moment he spots you with its roar's cue", () => {
    expect(Object.keys(ch.anims).sort()).toEqual(["idle", "spot", "walk"]);
    expect(ch.anims.idle!.loop).toBe(true);
    expect(ch.anims.walk!.loop).toBe(true);
    expect(ch.anims.spot!.loop).toBe(false);
    expect(ch.anims.spot!.frames.some((f) => f.cue === "roar")).toBe(true);
  });

  it("draws every part only with colors in his palette, and a frame's own colors only for keys he has", () => {
    for (const anim of Object.values(ch.anims)) for (const f of anim.frames) for (const k of Object.keys(f.pal ?? {})) expect(ch.palette).toHaveProperty(k);
    for (const [name, part] of Object.entries(ch.parts))
      for (const row of part.grid) for (const k of row) if (k !== "." && k !== " ") expect(ch.palette, `${name}: "${k}"`).toHaveProperty(k);
  });

  it("renders every frame whole, with nothing cut off at the frame's edge, standing on his ground point", () => {
    for (const [name, anim] of Object.entries(ch.anims))
      anim.frames.forEach((f, i) => {
        expect(renderFrame(ch, f).data.length).toBe(ch.w * ch.h * 4);
        const keys = frameKeys(ch, f);
        const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
        expect(edge.filter(Boolean), `${name} frame ${i + 1}`).toEqual([]);
        const [fx, fy] = ch.foot;
        expect(keys[fy - 1]!.slice(fx - 14, fx + 14).some(Boolean), `${name} frame ${i + 1}'s feet`).toBe(true);
      });
  });

  it("is bigger than a minion's frame and smaller than two of them", () => {
    // (A minion's frame is 40 x 44, about 30 px of figure: scripts/dungeon-stills/minions on claude/dungeon-stills.)
    const keys = frameKeys(ch, ch.anims.idle!.frames[0]!);
    const rows = keys.map((r) => r.some(Boolean));
    const tall = rows.lastIndexOf(true) - rows.indexOf(true) + 1;
    expect(tall).toBeGreaterThan(40);
    expect(tall).toBeLessThan(60);
  });

  it("costs nothing until he is shown, and little then (Eric, Dec 18: nothing may slow the frame rate)", () => {
    // Reading an animation paints it once: a second read makes nothing new.
    for (const anim of Object.values(ch.anims)) void anim.frames.length;
    const made = animsMade();
    const parts = Object.keys(ch.parts).length;
    for (let i = 0; i < 3; i++) for (const anim of Object.values(ch.anims)) for (const f of anim.frames) expect(f.layers.length).toBe(5);
    expect(animsMade()).toBe(made);
    expect(Object.keys(ch.parts).length).toBe(parts);
    // A canvas drawn again is the same part: standing, his feet are one part in all fourteen frames, and the lights blink by the palette.
    expect(new Set([ch.anims.idle!, ch.anims.spot!].flatMap((a) => a.frames.map((f) => f.layers[0]!.part))).size).toBe(1);
    expect(parts).toBeLessThan(30);
  });

  it("has a baked sheet that matches the sprite, so a screen loads one picture and runs none of his art code", () => {
    expect(sheet.hash, "run node scripts/bake-dungeon-snowman.ts").toBe(snowmanSheetHash(ch));
    expect([...sheet.rows]).toEqual([...SNOWMAN_SHEET_ANIMS]);
    expect([sheet.id, sheet.w, sheet.h, [...sheet.foot]]).toEqual([ch.id, ch.w, ch.h, [...ch.foot]]);
    for (const a of SNOWMAN_SHEET_ANIMS) expect([...sheet.ms[a]]).toEqual(ch.anims[a]!.frames.map((f) => f.ms));
    expect(ch.anims.spot!.frames[sheet.roarAt]!.cue).toBe("roar");
    // (The picture's size, from its header: a column a frame of the longest row, a row an animation.)
    const png = readFileSync(new URL("../src/dungeon/holiday/abominable-snowman.png", import.meta.url));
    const cols = Math.max(...SNOWMAN_SHEET_ANIMS.map((a) => ch.anims[a]!.frames.length));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([cols * ch.w, SNOWMAN_SHEET_ANIMS.length * ch.h]);
    expect(png.length).toBeLessThan(16 * 1024);
  });

  it("says three lines for each moment, each a whole sentence", () => {
    for (const lines of [ABOMINABLE_SNOWMAN_LINES.spot, ABOMINABLE_SNOWMAN_LINES.beaten]) {
      expect(lines.length).toBe(3);
      expect(new Set(lines).size).toBe(3);
      for (const l of lines) expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
    }
  });
});
