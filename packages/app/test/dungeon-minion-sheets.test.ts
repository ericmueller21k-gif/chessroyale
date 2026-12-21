import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasKingAttack } from "@chessroyale/chess";
import { DUNGEON_TOKENS, bossDef, dungeonOnly } from "@chessroyale/core";
import { MINION_SHEET_ANIMS, MINION_SPRITES, minionSheet, minionSheetHash } from "../../../scripts/bake-dungeon-minions.ts";
import { frameKeys, type Character } from "../src/characters/sprite.ts";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { bossOf } from "../src/dungeon-tokens/state.ts";
import { MINION_SHEETS, frameAt } from "../src/dungeon-tokens/world.ts";
import { MINION_GINGERBREAD_MAN } from "../src/dungeon/holiday/minions/gingerbread-man.ts";
import { MINION_LITTLE_REINDEER } from "../src/dungeon/holiday/minions/little-reindeer.ts";
import { MINION_LITTLE_SNOWMAN } from "../src/dungeon/holiday/minions/little-snowman.ts";
import { GINGERBREAD_MAN_SHEET, LITTLE_REINDEER_SHEET, LITTLE_SNOWMAN_SHEET } from "../src/dungeon/holiday/minions/sheets.ts";
import { ABOMINABLE_SNOWMAN } from "../src/dungeon/holiday/abominable-snowman.ts";
import { ABOMINABLE_SNOWMAN_SHEET } from "../src/dungeon/holiday/abominable-snowman-sheet.ts";

// The Holiday Dungeon's minions in the token maze (Eric, Dec 18: "plug them into that module"): each stands in the maze as its own
// baked sheet, and its fight is its own kind's boss. docs/areas/dungeon-minions.md, docs/areas/dungeon-tokens.md.
const ALL: readonly (readonly [Character, typeof GINGERBREAD_MAN_SHEET | typeof LITTLE_SNOWMAN_SHEET | typeof LITTLE_REINDEER_SHEET])[] = [
  [MINION_GINGERBREAD_MAN, GINGERBREAD_MAN_SHEET],
  [MINION_LITTLE_SNOWMAN, LITTLE_SNOWMAN_SHEET],
  [MINION_LITTLE_REINDEER, LITTLE_REINDEER_SHEET],
];

describe("the minions' baked sheets (the maze loads one picture each, once)", () => {
  it("bakes every minion the bake script lists, in the roster's order", () => {
    expect(MINION_SPRITES.map(([file]) => file)).toEqual(ALL.map(([ch]) => ch.id));
  });

  it.each(ALL.map(([ch, sheet]) => [ch.id, ch, sheet] as const))("%s: the sheet matches its sprite, so the maze runs none of its art code", (_, ch, sheet) => {
    expect(sheet.hash, "run npx tsx scripts/bake-dungeon-minions.ts").toBe(minionSheetHash(ch));
    expect([...sheet.rows]).toEqual([...MINION_SHEET_ANIMS]);
    expect([sheet.id, sheet.w, sheet.h, [...sheet.foot]]).toEqual([ch.id, ch.w, ch.h, [...ch.foot]]);
    for (const a of MINION_SHEET_ANIMS) expect([...sheet.ms[a]]).toEqual(ch.anims[a]!.frames.map((f) => f.ms));
    expect(sheet.top).toBe(minionSheet(ch).top);
    // (The picture's size, from its header: a column a frame of the longest row, a row an animation. And it's small.)
    const png = readFileSync(new URL(`../src/dungeon/holiday/minions/${ch.id}.png`, import.meta.url));
    const cols = Math.max(...MINION_SHEET_ANIMS.map((a) => ch.anims[a]!.frames.length));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([cols * ch.w, MINION_SHEET_ANIMS.length * ch.h]);
    expect(png.length).toBeLessThan(6 * 1024);
  });

  it.each(ALL.map(([ch]) => [ch.id, ch] as const))("%s: idle and walk loop, spot plays once, and no frame of them touches its frame's sides", (_, ch) => {
    expect(ch.anims.idle!.loop).toBe(true);
    expect(ch.anims.walk!.loop).toBe(true);
    expect(ch.anims.spot!.loop).toBe(false);
    for (const a of MINION_SHEET_ANIMS)
      ch.anims[a]!.frames.forEach((f, i) => {
        // (Its sides: the frames beside it on the sheet. The outline under its feet is the frame's last row by design.)
        const keys = frameKeys(ch, f);
        const sides = [...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
        expect(sides.filter(Boolean), `${a} frame ${i + 1}`).toEqual([]);
      });
    // A walk is steps on the spot (the maze moves the minion): every other frame has it back on the ground, at its foot.
    const [fx, fy] = ch.foot;
    const grounded = ch.anims.walk!.frames.filter((f) => frameKeys(ch, f)[fy - 1]!.slice(fx - 12, fx + 12).some(Boolean));
    expect(grounded.length).toBeGreaterThanOrEqual(2);
    // (A walk adds few pictures: its frames are the figure's own parts.)
    expect(ch.anims.walk!.frames.length).toBe(4);
  });
});

describe("the minions in the token maze", () => {
  const kinds = Object.values(HOLIDAY_MAZE.minions);

  it("every kind the maze stands has its own sheet, the Abominable Snowman's too; only a kind with no sheet of its own plays the elf's", () => {
    // (The boss has a sheet of his own kind, with his own rows: world.ts `BOSS_SHEETS`, dungeon-santa-arrival.test.ts. The Snowman's is
    // his baked map figure, #1504, in the maze since Dec 21.)
    for (const m of kinds.filter((k) => !k.boss)) expect(MINION_SHEETS, m.name).toHaveProperty(m.sheet!);
    for (const [id, s] of Object.entries(MINION_SHEETS)) {
      const ch = id === "abominable-snowman" ? ABOMINABLE_SNOWMAN : ALL.find(([c]) => c.id === id)![0];
      expect([s.w, s.h, [...s.foot], s.rows]).toEqual([ch.w, ch.h, [...ch.foot], 3]);
      expect(s.cols).toBe(Math.max(s.idle.length, s.walk.length, s.spot!.length));
      expect([s.idleMs, s.walkMs]).toEqual([s.idle.reduce((a, b) => a + b, 0), s.walk.reduce((a, b) => a + b, 0)]);
      expect(s.url).toContain(`${id}.png`);
    }
    // (Front on, the gingerbread man is never mirrored; the other two are drawn facing our right.)
    expect(Object.entries(MINION_SHEETS).map(([id, s]) => [id, s.right])).toEqual([["gingerbread-man", false], ["little-snowman", true], ["little-reindeer", true], ["abominable-snowman", true]]);
    // (He stands his own height against them, about half again: his earmuffs to his feet against a minion's hat to its feet.)
    expect(MINION_SHEETS["abominable-snowman"]!.tall).toBeGreaterThan(1.2);
    expect(MINION_SHEETS["little-snowman"]!.tall).toBeUndefined();
  });

  it("picks a frame by time: a loop goes round, the moment it sees you holds its last frame", () => {
    const ms = [100, 50, 200];
    expect([0, 99, 100, 149, 150, 349].map((t) => frameAt(ms, t, 350))).toEqual([0, 0, 1, 1, 2, 2]);
    expect([350, 460, 700 + 120].map((t) => frameAt(ms, t, 350))).toEqual([0, 1, 1]);
    expect([0, 120, 349, 350, 5000].map((t) => frameAt(ms, t, 0))).toEqual([0, 1, 2, 2, 2]);
    // The moment a minion sees you is done before it starts to walk up (the maze waits `spotMs`): its hop shows whole. (The Snowman's is
    // his roar, longer: it has begun by then, and the wall of ice plays it whole, over and over.)
    for (const [id, s] of Object.entries(MINION_SHEETS)) {
      const upTo = id === "abominable-snowman" ? ABOMINABLE_SNOWMAN_SHEET.roarAt + 1 : s.spot!.length - 1;
      expect(s.spot!.slice(0, upTo).reduce((a, b) => a + b, 0), id).toBeLessThan(DUNGEON_TOKENS.spotMs);
    }
  });

  it("a minion's fight is its own kind's boss; a kind with no battle kit yet keeps the stand-in", () => {
    const by = (id: string) => bossOf(kinds.find((k) => k.id === id)!);
    expect(["jingle", "tinsel", "sprout", "holly"].map(by)).toEqual(["gingerbread-man", "little-snowman", "little-reindeer", "gingerbread-man"]);
    // The Abominable Snowman joined the day his kit did (Dec 21): he fights as himself, his dungeon's own boss with his powers.
    const snowman = bossDef("abominable-snowman")!;
    // (bossOf's own condition: a dungeon's minion or own boss on the roster with an attack of its own on a king, the sign of a kit.)
    expect(dungeonOnly(snowman) && hasKingAttack(snowman.id)).toBe(true);
    expect(by("abominable-snowman")).toBe("abominable-snowman");
    // A name the roster doesn't know, no name, and a boss who isn't a minion: the stand-in.
    expect([bossOf({ sheet: "nobody" }), bossOf({}), bossOf({ sheet: "clown" })]).toEqual([DUNGEON_TOKENS.standIn, DUNGEON_TOKENS.standIn, DUNGEON_TOKENS.standIn]);
    // (Every minion's fight is against a boss the roster has.)
    for (const k of kinds) expect(bossDef(bossOf(k)), k.name).not.toBeNull();
  });
});
