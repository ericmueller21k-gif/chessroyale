import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SNOWMAN_SHEET_ANIMS, snowmanSheetHash } from "../../../scripts/bake-dungeon-snowman.ts";
import { animsMade, frameKeys, renderFrame } from "../src/characters/sprite.ts";
import type { Beat } from "../src/characters/boss-beats.ts";
import { ABOMINABLE_SNOWMAN as ch, ABOMINABLE_SNOWMAN_BOSS as boss } from "../src/dungeon/holiday/abominable-snowman.ts";
import { ABOMINABLE_SNOWMAN_KIT as kit } from "../src/dungeon/holiday/abominable-snowman-kit.ts";
import { ABOMINABLE_SNOWMAN_GOODBYES, ABOMINABLE_SNOWMAN_LINES } from "../src/dungeon/holiday/abominable-snowman-lines.ts";
import { ABOMINABLE_SNOWMAN_SHEET as sheet } from "../src/dungeon/holiday/abominable-snowman-sheet.ts";
import { barFit, extentOf, momentOk, restExtent, restOk } from "./bar-fit.ts";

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
    // (The parts his map frames use: his match's moments add their own to the same table, only once a match reads them.)
    expect(new Set(Object.values(ch.anims).flatMap((a) => a.frames.flatMap((f) => f.layers.map((l) => l.part)))).size).toBeLessThan(30);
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

// His match (docs/decisions/2026-12-18-abominable-snowman-kit.md): a boss kit in the minions' form, with no powers.
describe("the Abominable Snowman in his match", () => {
  /** Every moment a boss character plays (characters/boss-beats.ts; test/boss-kits.test.ts). */
  const BEATS: Beat[] = ["entrance", "idle", "thinking", "move", "capture", "hurt", "check", "smug", "rattled", "defeat", "victory", "strike"];
  /** The rows a line takes in the boss bar's bubble on a small phone: 20 characters a row, words whole (test/boss-bar-lines.test.ts). */
  const rowsOf = (text: string): number => {
    let rows = 1;
    let len = 0;
    for (const word of text.split(/\s+/).filter(Boolean)) {
      if (len === 0) len = word.length;
      else if (len + 1 + word.length <= 20) len += 1 + word.length;
      else {
        rows++;
        len = word.length;
      }
    }
    return rows;
  };

  it("is the map's figure with a battle's moments and without the map's own", () => {
    // (His id in a match is his roster id, as every kit's figure's: boss-kits.test.ts. The map's figure keeps its own.)
    expect([boss.id, boss.w, boss.h, [...boss.foot]]).toEqual(["abominable-snowman", ch.w, ch.h, [...ch.foot]]);
    expect(boss.parts).toBe(ch.parts);
    expect(boss.boss).toBe(true);
    expect(boss.anims.idle).toBe(ch.anims.idle);
    expect(Object.keys(boss.anims)).not.toContain("walk");
    expect(Object.keys(boss.anims)).not.toContain("spot");
  });

  it("has an animation for every moment of a boss battle: four loops, the rest played once", () => {
    for (const beat of BEATS) expect(kit.ch.anims[kit.anims[beat] ?? beat], beat).toBeTruthy();
    for (const name of ["idle", "thinking", "smug", "rattled", "victory"]) expect(boss.anims[name]!.loop, name).toBe(true);
    for (const name of ["entrance", "move", "capture", "hurt", "check", "defeat"]) expect(boss.anims[name]!.loop, name).toBe(false);
    // Beaten, he holds his last frame: sitting, his lights out.
    expect(boss.anims.defeat!.frames.at(-1)!.ms).toBeGreaterThanOrEqual(900);
  });

  it("renders every battle frame whole, inside the frame's edge, with colors he has, on his ground point", () => {
    for (const [name, anim] of Object.entries(boss.anims))
      anim.frames.forEach((f, i) => {
        for (const k of Object.keys(f.pal ?? {})) expect(boss.palette).toHaveProperty(k);
        expect(f.layers.length).toBe(5);
        const keys = frameKeys(boss, f);
        const edge = [...keys[0]!, ...keys[boss.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[boss.w - 1])];
        expect(edge.filter(Boolean), `${name} frame ${i + 1}`).toEqual([]);
        const [fx, fy] = boss.foot;
        expect(keys[fy - 1]!.slice(fx - 14, fx + 14).some(Boolean), `${name} frame ${i + 1}'s feet`).toBe(true);
      });
    for (const [name, part] of Object.entries(boss.parts))
      for (const row of part.grid) for (const k of row) if (k !== "." && k !== " ") expect(boss.palette, `${name}: "${k}"`).toHaveProperty(k);
  });

  it("has no sound of its own yet, and no cue in a battle frame", () => {
    expect(kit.sounds).toEqual({});
    for (const anim of Object.values(boss.anims)) for (const f of anim.frames) expect(f.cue).toBeUndefined();
  });

  it("says three lines for every moment, each a whole sentence that fits the bar's bubble in two rows", () => {
    for (const beat of BEATS.filter((b) => b !== "idle")) {
      const lines = kit.lines[beat] ?? [];
      expect(lines.length, beat).toBe(3);
      expect(new Set(lines).size, beat).toBe(3);
      for (const l of lines) {
        expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
        expect(rowsOf(l), l).toBeLessThanOrEqual(2);
        expect(/\p{Extended_Pictographic}/u.test(l), l).toBe(false);
      }
    }
    // (His powers, Dec 21: three lines each for his Snowball, the Avalanche's warning and the Avalanche; none for a hit they don't have.)
    for (const beat of ["power", "ultimateWarn", "ultimate"] as const) {
      const lines = kit.lines[beat] ?? [];
      expect(lines.length, beat).toBe(3);
      for (const l of lines) {
        expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
        expect(rowsOf(l), l).toBeLessThanOrEqual(2);
      }
      expect(kit.ch.anims[kit.anims[beat]!], beat).toBeTruthy();
    }
    for (const beat of ["powerHit", "ultimateHit"] as const) expect(kit.lines[beat]).toBeUndefined();
    // The result screen always says his line, and his goodbyes fit the town's bubble (test/boss-result-lines.test.ts).
    expect([kit.chance.victory, kit.chance.defeat, kit.chance.entrance]).toEqual([1, 1, 1]);
    expect(ABOMINABLE_SNOWMAN_GOODBYES.length).toBe(3);
    for (const l of ABOMINABLE_SNOWMAN_GOODBYES) {
      expect(l, l).toMatch(/^[A-Z].*[.?!]$/);
      expect(l.length, l).toBeLessThanOrEqual(60);
    }
  });

  it("fits a phone's boss bar whole at the size and place his kit gives, as every boss does", () => {
    // (The roster's own measure, test/bar-fit.ts. He faces the board as drawn, so nothing is mirrored.)
    const rest = restExtent(boss);
    const all = extentOf(boss, Object.keys(boss.anims));
    const { barScale, barShift, barName } = kit;
    expect({ barScale, barShift, barName }).toEqual(barFit(rest, all));
    expect(restOk(rest, barScale!, barShift!, barName!)).toBe(true);
    expect(momentOk(all, barScale!, barShift!)).toBe(true);
  });

  it("has a portrait inside his frame that shows his face", () => {
    const p = kit.portrait;
    expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= boss.w && p.y + p.h <= boss.h).toBe(true);
    const keys = frameKeys(boss, boss.anims[p.anim]!.frames[p.frame]!);
    // (His eyes' dark key, inside the portrait's box.)
    const inBox = keys.slice(p.y, p.y + p.h).flatMap((r) => r.slice(p.x, p.x + p.w));
    expect(inBox.filter(Boolean).length).toBeGreaterThan((p.w * p.h) / 2);
  });

  it("costs nothing until a match reads a moment, and that moment only", () => {
    const made = animsMade();
    void kit.portrait;
    void kit.lines;
    expect(animsMade()).toBe(made);
    const again = boss.anims.victory!.frames.length;
    const after = animsMade();
    expect(boss.anims.victory!.frames.length).toBe(again);
    expect(animsMade()).toBe(after);
  });
});
