import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadWords, t } from "../src/i18n/index.ts";
import { HOLIDAY_DUNGEON } from "@chessroyale/core";
import { renderFrame } from "../src/characters/sprite.ts";
import { bakeList } from "../src/town/bake.ts";
import { TRAIL, TRAIL_BLINK_MS, TRAIL_LINES, TRAIL_POLE, TRAIL_START, TRAIL_SWAG, TRAIL_TIE } from "../src/town/candy-trail.ts";
import { trailWorld, type TownPics } from "../src/town/world-town.ts";
import { lotArt, streetBoxes } from "../src/town/boxes.ts";
import { BANG_COLS, BANG_ROWS, bangLift, bangRows } from "../src/town/gate-bang.ts";
import { TOWN_FEEL } from "../src/town/feel.ts";
import { placeName } from "../src/town/place-name.ts";
import { DUNGEON_GATE, daysLeftLine, dungeonDaysLeft, dungeonOpen, gateDress } from "../src/town/dungeon-gate.ts";
import { dungeonAskedFor } from "../src/test-switches.ts";
import { MAP_DUNGEON, MAP_H, MAP_W, colosseumPoint, dungeonPoint } from "../src/town/minimap.ts";
import { makeTownArt, townWants } from "../src/town/pictures.ts";
import { STREET_LOTS } from "../src/town/street.ts";
import { DUNGEON_PLACE, PROPS, onDungeonGate, walkable } from "../src/town/world.ts";

beforeAll(() => loadWords(["town"]));

/**
 * The Holiday Dungeon's way in from Chess Town (Dec 18; Eric's brief, Dec 17: "an entrance, like how the Coliseum is. It can be to the
 * left of where the Coliseum is … it'll be available for 60 days"; town/dungeon-gate.ts, docs/areas/dungeon-gate.md). The west gate
 * wears a holiday dress while the dungeon is open, a tap on it opens its card, and the large map marks it. Both the gate's pictures are
 * in the build's bake and the town picks one once as it loads (Eric, Dec 18: nothing may slow the frame rate; load once).
 */
const WINDOW = { from: "2026-12-20", until: "2027-02-17" };
/** Noon in Central time on a day. */
const noon = (day: string) => new Date(`${day}T18:00:00Z`);

describe("when the Holiday Dungeon is open (settings.ts HOLIDAY_DUNGEON; `?dungeon=1|0`)", () => {
  it("`?dungeon=` is a test switch (the director, Dec 18): for a player the address does nothing, so only the dates open the dungeon", () => {
    expect(dungeonAskedFor("1", () => true)).toBe("1");
    expect(dungeonAskedFor("0", () => true)).toBe("0");
    expect(dungeonAskedFor("1", () => false)).toBeNull();
    expect(dungeonAskedFor("0", () => false)).toBeNull();
    expect(dungeonAskedFor(null, () => true)).toBeNull();
    // (A player's address in the dates' window, and outside it: as if it weren't there.)
    expect(gateDress(dungeonAskedFor("0", () => false), noon("2026-12-25"), WINDOW)).toBe("holiday");
    expect(gateDress(dungeonAskedFor("1", () => false), noon("2026-06-01"), WINDOW)).toBeNull();
  });

  it("is open from its first day to its last, both included, by the date in Central time", () => {
    expect(dungeonOpen(null, noon("2026-12-19"), WINDOW)).toBe(false);
    expect(dungeonOpen(null, noon("2026-12-20"), WINDOW)).toBe(true);
    expect(dungeonOpen(null, noon("2027-02-17"), WINDOW)).toBe(true);
    expect(dungeonOpen(null, noon("2027-02-18"), WINDOW)).toBe(false);
    // (Central's midnight, not UTC's: 05:59 UTC on the 20th is still the 19th there; 06:00 is the 20th.)
    expect(dungeonOpen(null, new Date("2026-12-20T05:59:00Z"), WINDOW)).toBe(false);
    expect(dungeonOpen(null, new Date("2026-12-20T06:00:00Z"), WINDOW)).toBe(true);
  });
  it("with no first day it is shut, with no last day it stays open from the first on; the test switch forces it either way", () => {
    expect(dungeonOpen(null, noon("2026-12-25"), { from: "", until: "2027-02-17" })).toBe(false);
    expect(dungeonOpen(null, noon("2026-12-19"), { from: "2026-12-20", until: "" })).toBe(false);
    expect(dungeonOpen(null, noon("2026-12-25"), { from: "2026-12-20", until: "" })).toBe(true);
    expect(dungeonOpen("1", noon("2026-06-01"), { from: "", until: "" })).toBe(true);
    expect(dungeonOpen("0", noon("2026-12-25"), WINDOW)).toBe(false);
    expect(gateDress("1", noon("2026-06-01"), { from: "", until: "" })).toBe("holiday");
    expect(gateDress(null, noon("2026-06-01"), WINDOW)).toBeNull();
  });
  it("is open wherever its page is allowed (admins, the test switches: Dec 19), whatever the date and with no address trick; `?dungeon=0` still shuts it", () => {
    const none = { from: "", until: "" };
    expect(dungeonOpen(null, noon("2026-06-01"), none, true)).toBe(true);
    expect(gateDress(null, noon("2026-06-01"), none, true)).toBe("holiday");
    expect(dungeonOpen("0", noon("2026-06-01"), none, true)).toBe(false);
    expect(dungeonOpen("0", noon("2026-12-25"), WINDOW, true)).toBe(false);
    // (A player: the dates alone.)
    expect(dungeonOpen(null, noon("2026-06-01"), none, false)).toBe(false);
    // The town asks with the same answer the app gives the dungeon's page (App's `dungeonAllowed`), once as it opens.
    const tsx = readFileSync(new URL("../src/town/Town.tsx", import.meta.url), "utf8");
    expect(tsx).toMatch(/useState\(\(\) => gateDress\(dungeonAsked\(\), new Date\(\), HOLIDAY_DUNGEON, testSwitchesAllowed\(\)\)\)/);
  });
  it("the setting: named as Eric named it; its dates are both empty (the gate plain for everyone), a first day alone (open since Jan 1 for the playtesters, no countdown) or 60 days, both included", () => {
    expect(HOLIDAY_DUNGEON.name).toBe("Holiday Dungeon");
    expect(!HOLIDAY_DUNGEON.from && !!HOLIDAY_DUNGEON.until, "a last day with no first").toBe(false);
    if (HOLIDAY_DUNGEON.from) {
      expect(dungeonDaysLeft(noon(HOLIDAY_DUNGEON.from))).toBe(HOLIDAY_DUNGEON.until ? 59 : null);
      expect(dungeonOpen(null, noon(HOLIDAY_DUNGEON.from))).toBe(true);
    } else expect(dungeonOpen(null, new Date())).toBe(false);
  });
  it("the card's line counts whole days to the last day: '42 days left', '1 day left', 'Last day'; nothing with no last day or once it has passed", () => {
    expect(dungeonDaysLeft(noon("2026-12-20"), WINDOW)).toBe(59);
    expect(dungeonDaysLeft(noon("2027-01-06"), WINDOW)).toBe(42);
    expect(dungeonDaysLeft(noon("2027-02-16"), WINDOW)).toBe(1);
    expect(dungeonDaysLeft(noon("2027-02-17"), WINDOW)).toBe(0);
    expect(dungeonDaysLeft(noon("2027-02-18"), WINDOW)).toBeNull();
    expect(dungeonDaysLeft(noon("2026-12-25"), { from: "", until: "" })).toBeNull();
    expect(daysLeftLine(42)).toBe("42 days left");
    expect(daysLeftLine(1)).toBe("1 day left");
    expect(daysLeftLine(0)).toBe("Last day");
    expect(daysLeftLine(null)).toBe("");
  });
});

describe("the west gate's holiday dress (wall.ts `dress`)", () => {
  const west = STREET_LOTS.find((l) => l.name === DUNGEON_GATE)!;
  const east = STREET_LOTS.find((l) => l.name === "The east gate")!;
  const plain = lotArt(west);
  const dressed = lotArt(west, "holiday");
  const pixels = (ch: typeof plain.front, k: number) => renderFrame(ch, ch.anims.idle!.frames[k]!);

  it("is the west gate's alone: every other lot's art is its own dressed or not, the east gate's too", () => {
    expect(west.wall?.crest).toBe(true);
    expect(dressed).not.toBe(plain);
    expect(dressed.id).toBe(`${plain.id}-holiday`);
    for (const l of STREET_LOTS) if (l !== west) expect(lotArt(l, "holiday").id, l.name).toBe(lotArt(l).id);
    expect(lotArt(east, "holiday").id).toBe(plain.id);
  });
  it("a list's `map(lotArt)` (an index for its second argument) dresses nothing", () => {
    expect(STREET_LOTS.map(lotArt)[STREET_LOTS.indexOf(west)]).toBe(plain);
  });
  it("is a picture of the gate's own size with two frames, the lights' two turns: the same drawing with only its bulbs' colors swapped", () => {
    expect([dressed.front.w, dressed.front.h]).toEqual([plain.front.w, plain.front.h]);
    expect(plain.front.anims.idle!.frames.length).toBe(1);
    const frames = dressed.front.anims.idle!.frames;
    expect(frames.length).toBe(2);
    expect(frames[0]!.layers).toBe(frames[1]!.layers);
    expect(frames.map((f) => f.ms)).toEqual([640, 640]);
    const [a, b, p] = [pixels(dressed.front, 0), pixels(dressed.front, 1), pixels(plain.front, 0)];
    const differ = (x: typeof a, y: typeof a) => {
      let n = 0;
      for (let i = 0; i < x.data.length; i += 4) if (x.data[i] !== y.data[i] || x.data[i + 1] !== y.data[i + 1] || x.data[i + 2] !== y.data[i + 2] || x.data[i + 3] !== y.data[i + 3]) n++;
      return n;
    };
    // (The dress is drawn: the wreath, the candy canes and the string change thousands of the gate's pixels; a blink changes only bulbs.)
    expect(differ(a, p)).toBeGreaterThan(2000);
    expect(differ(a, b)).toBeGreaterThan(100);
    expect(differ(a, b)).toBeLessThan(500);
    // (Its arch is as open as the plain gate's: the dress hangs on the stones, and nothing is drawn across the way through.)
    const open = (x: typeof a) => {
      let n = 0;
      for (let i = 3; i < x.data.length; i += 4) if (!x.data[i]) n++;
      return n;
    };
    expect(open(a)).toBe(open(p));
  });
  it("its sides, its back and its roof are the plain gate's own; no light of the engine's is added (the bulbs are the picture's colors)", () => {
    // (Under the plain gate's names: the same pictures in the bake, stored and loaded once.)
    expect(dressed.left?.ch.id).toBe(plain.left!.ch.id);
    expect(dressed.right?.ch.id).toBe(plain.right!.ch.id);
    expect(dressed.rear?.ch.id).toBe(plain.rear?.ch.id);
    expect(dressed.roof).toEqual(plain.roof);
    expect(dressed.lights).toEqual([]);
    expect(dressed.lot).toEqual(plain.lot);
  });
  it("the town's boxes: dressed, one box differs (the west gate's), standing where the plain one does", () => {
    const a = streetBoxes(PROPS);
    const b = streetBoxes(PROPS, "holiday");
    expect(b.length).toBe(a.length);
    const changed = b.filter((x, i) => x.box.id !== a[i]!.box.id);
    expect(changed.map((x) => x.box.id)).toEqual([dressed.id]);
    const i = b.indexOf(changed[0]!);
    expect({ ...b[i]!, box: null }).toEqual({ ...a[i]!, box: null });
  });
});

describe("both gates' pictures are in the build's bake (bake.ts): a town picks one as it loads, with no new build and nothing painted on the device", () => {
  it("the dressed town's whole list is baked, the dressed gate's frames, roof, top and frame times with it; the loading screen's order is the plain town's", { timeout: 180_000 }, () => {
    const baked = bakeList();
    const dressed = makeTownArt(undefined, undefined, "holiday");
    const id = dressed.boxes.find((b) => b.lot === DUNGEON_PLACE!.lot)!.box.id;
    expect(id).toMatch(/-holiday$/);
    const missing: string[] = [];
    for (const w of townWants(dressed)) {
      const has = w.kind === "roof" ? w.name in baked.roofs : w.kind === "glow" ? w.name in baked.glows : baked.pictures.has(w.name);
      if (!has) missing.push(w.name);
    }
    expect(missing).toEqual([]);
    expect(baked.pictures.has(`${id}#0`) && baked.pictures.has(`${id}#1`)).toBe(true);
    expect(baked.anims[id]).toEqual([640, 640]);
    expect(baked.tops[id]).toBe(baked.tops[id.replace(/-holiday$/, "")]);
    expect(baked.roofs[`roof:${id}`]).toEqual(baked.roofs[`roof:${id.replace(/-holiday$/, "")}`]);
    // (All the dress adds: the gate's two frames and its roof's sheet under the dressed gate's name, the plain roof's pixels again.)
    expect([...baked.pictures.keys()].filter((n) => n.includes("-holiday")).sort()).toEqual([`${id}#0`, `${id}#1`, `roof:${id}/0`].sort());
    expect(baked.order.filter((n) => n.includes("-holiday"))).toEqual([]);
    // (Filed where the plain gate's picture is: the same districts' pages.)
    expect([...baked.pictures.get(`${id}#0`)!.at]).toEqual([...baked.pictures.get(`${id.replace(/-holiday$/, "")}#0`)!.at]);
  });
});

describe("where the gate is (world.ts DUNGEON_PLACE; minimap.ts)", () => {
  it("is the west gate's lot; you walk to the square before it under its arch, and never onto the wall's own squares", () => {
    const p = DUNGEON_PLACE!;
    const l = STREET_LOTS[p.lot]!;
    expect(l.name).toBe(DUNGEON_GATE);
    expect(PROPS[p.prop]).toMatchObject({ kind: "front" });
    expect(walkable(p.door.c, p.door.r)).toBe(true);
    expect(p.door.r).toBe(l.r0 - 1);
    for (let c = l.c0; c < l.c0 + l.w; c++) {
      expect(onDungeonGate(c, l.r0), `${c}`).toBe(true);
      expect(walkable(c, l.r0), `${c}`).toBe(false);
      expect(onDungeonGate(c, l.r0 - 1), `${c}`).toBe(false);
    }
    expect(onDungeonGate(l.c0 - 1, l.r0)).toBe(false);
    expect(onDungeonGate(l.c0 + l.w, l.r0)).toBe(false);
    const east = STREET_LOTS.find((x) => x.name === "The east gate")!;
    expect(onDungeonGate(east.c0 + 1, east.r0)).toBe(false);
  });
  it("the large map's wreath stands on the map, on its top edge west of the Colosseum's icon and clear of it", () => {
    expect(MAP_DUNGEON?.name).toBe(DUNGEON_GATE);
    const s = 10;
    const g = { x: 0, y: 0 };
    const c = { x: 0, y: 0 };
    dungeonPoint(s, g);
    colosseumPoint(s, c);
    expect(g.x).toBeGreaterThan(0);
    expect(g.x).toBeLessThan(MAP_W * s);
    expect(g.y).toBeGreaterThanOrEqual(0);
    expect(g.y).toBeLessThan((MAP_H * s) / 4);
    // (An icon is 2.8 squares across: TownMap's `iconPx`.)
    expect(c.x - g.x).toBeGreaterThan(2.8 * s);
  });
});

describe("the gate's card (Town.tsx; town.css)", () => {
  const css = readFileSync(new URL("../src/town/town.css", import.meta.url), "utf8");
  const tsx = readFileSync(new URL("../src/town/Town.tsx", import.meta.url), "utf8");
  it("its text is centered as every town card's is (Eric, Nov 5): its own rules set no alignment of their own", () => {
    const rules = [...css.matchAll(/\.town-(?:card\.town-dungeon[^{]*|dungeon-left)\s*\{[^}]*\}/g)].map((m) => m[0]);
    expect(rules.length).toBe(2);
    for (const r of rules) expect(r).not.toMatch(/text-align/);
    expect(rules[1]).toMatch(/justify-content: center;/);
  });
  it("shows the dungeon's name, the days left beside a clock, and Enter, which takes you in with where you stand; with no way in given, Enter is greyed and says 'Coming soon'", () => {
    const at = tsx.indexOf('{card?.kind === "dungeon" && (');
    expect(at).toBeGreaterThan(0);
    const block = tsx.slice(at, tsx.indexOf('{card?.kind === "coliseum" && (', at));
    expect(block).toMatch(/<h2>\{placeName\("dungeon"\)\}<\/h2>/);
    expect(block).toMatch(/<ClockIcon \/>\s*<span>\{dungeonLeft\}<\/span>/);
    expect(block).toMatch(/disabled=\{!onDungeon\} onClick=\{\(\) => onDungeon\?\.\(ctl\.current\?\.standNow\(\) \?\? null\)\}>\s*<Fit k="town\.enter" \/>\s*<\/button>/);
    expect(block).toMatch(/\{!onDungeon && <div class="town-soon">\{t\("town\.comingSoon"\)\}<\/div>\}/);
    expect([placeName("dungeon"), t("town.enter"), t("town.comingSoon")]).toEqual([HOLIDAY_DUNGEON.name, "Enter", "Coming soon"]);
  });
  it("the app gives the gate its way in only where the dungeon's page is allowed, and the maze's Back puts you back in the town where you stood", () => {
    const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
    // One answer for the page and for Enter: Enter can never open a page that then refuses you.
    expect(app).toMatch(/const dungeonAllowed = testSwitchesAllowed\(\) \|\| \(!!profile && dungeonOpen\(null, new Date\(\)\)\);/);
    expect(app).toMatch(/<DungeonTokensScreen\s+allowed=\{dungeonAllowed\}/);
    expect(app).toMatch(/onDungeon=\{dungeonAllowed \? enterDungeon : undefined\}/);
    expect(app.slice(app.indexOf("<DungeonTokensScreen"))).toMatch(/^[^>]*[\s\S]*?onLeave=\{\(\) => askLeaveMaze\(townLive\.current\.maze!\)\}/);
    const leave = app.slice(app.indexOf("const leaveDungeon = "));
    const back = leave.slice(0, leave.indexOf("\n  };"));
    expect(back).toMatch(/setDungeonResult\(null\);/);
    expect(back).toMatch(/const back = dungeonFromTown\.current;\s*dungeonFromTown\.current = null;[\s\S]*?if \(!page && \(back \|\| town\)\) \{\s*setTownStand\(back && back\.c >= 0 \? back : null\);/);
    expect(back).toMatch(/history\.replaceState\(step, "", "\/town"\);/);
  });
});

describe("the \"!\" over the gate while it is open (gate-bang.ts; Eric, Dec 19)", () => {
  it("is pixel art in the maze's \"!\" colors: a gold face lit on its top and left, a darker side, a dark edge round it all, and one clear row between the bar and the dot", () => {
    const rows = bangRows();
    expect(rows).toHaveLength(BANG_ROWS);
    for (const r of rows) expect(r).toHaveLength(BANG_COLS);
    const all = rows.join("");
    for (const c of ["o", "l", "s", "e"]) expect(all, c).toContain(c);
    // (Every row with any paint is the bar's or the dot's, but for one wholly clear row between them.)
    const clear = rows.map((r, y) => (/^\.+$/.test(r) ? y : -1)).filter((y) => y >= 0);
    expect(clear).toHaveLength(1);
    expect(clear[0]).toBeGreaterThan(rows.length / 2);
    expect(rows.slice(clear[0]! + 1).join("")).toContain("o");
    // (The side is to the right of the face and below it, never on its top or left.)
    for (const r of rows) expect(r.indexOf("s") === -1 || r.indexOf("s") > r.search(/[ol]/)).toBe(true);
  });
  it("bobs slowly and gently: from its rest up to its height and back once every 1.5 to 2 s, never below its rest", () => {
    const ms = TOWN_FEEL.gateBang.bobMs;
    expect(ms).toBeGreaterThanOrEqual(1500);
    expect(ms).toBeLessThanOrEqual(2000);
    expect(bangLift(0, 6)).toBeCloseTo(0, 6);
    expect(bangLift(ms / 2, 6)).toBeCloseTo(6, 6);
    expect(bangLift(ms, 6)).toBeCloseTo(0, 6);
    for (let t = 0; t < ms; t += 37) {
      const v = bangLift(t, 6);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(6);
    }
  });
});

describe("the candy-cane trail to the gate while the dungeon is open (Eric, Dec 20; candy-trail.ts)", () => {
  const poles = TRAIL_LINES.flat();
  it("is an L of 10 to 15 squares: from where Eric stood on Colosseum Row west along it to the gate's column, then straight up to the square before the gate; every square walked", () => {
    expect(TRAIL.length).toBeGreaterThanOrEqual(10);
    expect(TRAIL.length).toBeLessThanOrEqual(15);
    expect(TRAIL[0]).toEqual(TRAIL_START);
    expect(TRAIL.at(-1)).toEqual(DUNGEON_PLACE!.door);
    const turn = TRAIL.findIndex((s) => s.c === DUNGEON_PLACE!.door.c);
    TRAIL.forEach((s, i) => {
      if (i) expect(Math.abs(s.c - TRAIL[i - 1]!.c) + Math.abs(s.r - TRAIL[i - 1]!.r), "one step at a time").toBe(1);
      if (i <= turn) expect(s.r, "the leg along the row").toBe(TRAIL_START.r);
      else expect([s.c, s.r > TRAIL[i - 1]!.r], "then straight up").toEqual([DUNGEON_PLACE!.door.c, true]);
      expect(walkable(s.c, s.r), `(${s.c}, ${s.r}) walked`).toBe(true);
    });
  });
  it("its poles stand on both edges, on the lines between squares, never where anyone stands, every square they touch walked, and clear of the lamps, tables, statues and pieces", () => {
    expect(TRAIL_LINES).toHaveLength(2);
    for (const [x, y] of poles) {
      expect(Math.abs((x % 1) - 0.5) < 1e-9 || Math.abs((y % 1) - 0.5) < 1e-9, `(${x}, ${y}) on a line between squares`).toBe(true);
      for (const c of new Set([Math.floor(x + 0.01), Math.ceil(x - 0.01)]))
        for (const r of new Set([Math.floor(y + 0.01), Math.ceil(y - 0.01)])) expect(walkable(c, r), `(${x}, ${y}) touches (${c}, ${r}), walked`).toBe(true);
      for (const p of PROPS) if (["lamp", "table", "statue", "piece"].includes(p.kind)) expect(Math.hypot(p.x - x, p.y - y), `(${x}, ${y}) clear of the ${p.kind} at (${p.c}, ${p.r})`).toBeGreaterThanOrEqual(1);
      expect(onDungeonGate(Math.round(x), Math.round(y)), "not on the gate's wall").toBe(false);
    }
    // (About two squares apart: the strings' picture is stretched at most a little.)
    for (const line of TRAIL_LINES) for (let k = 1; k < line.length; k++) expect(Math.hypot(line[k]![0] - line[k - 1]![0], line[k]![1] - line[k - 1]![1])).toBeGreaterThanOrEqual(1.5);
  });
  it("is in the dressed town's list alone: its pole and its string's two frames, which blink slowly (only the bulbs' colors change)", () => {
    const names = (dress: "holiday" | null) => townWants(makeTownArt(undefined, undefined, dress)).map((w) => w.name).filter((n) => n.startsWith("candy-trail"));
    expect(names(null)).toEqual([]);
    expect([...new Set(names("holiday"))].sort()).toEqual([`${TRAIL_POLE.id}#0`, `${TRAIL_SWAG.id}#0`, `${TRAIL_SWAG.id}#1`].sort());
    const [da, db] = [0, 1].map((k) => renderFrame(TRAIL_SWAG, TRAIL_SWAG.anims.idle!.frames[k]!).data);
    expect(TRAIL_SWAG.anims.idle!.frames.map((f) => f.ms)).toEqual([TRAIL_BLINK_MS, TRAIL_BLINK_MS]);
    expect(TRAIL_BLINK_MS).toBeGreaterThan(640);
    let differ = 0;
    for (let i = 3; i < da!.length; i += 4) {
      expect(da![i]! > 0, "the same drawing").toBe(db![i]! > 0);
      if (da![i - 3] !== db![i - 3] || da![i - 2] !== db![i - 2] || da![i - 1] !== db![i - 1]) differ++;
    }
    expect(differ).toBeGreaterThan(0);
  });
  it("in the world: a pole at each point, a string from each pole to the next, as tall as the strings' picture (its wire tied at the pole's shaft top), never solid", () => {
    const pic = { page: 0, x: 0, y: 0, w: 1, h: 1 };
    const gaps = { pictures: [] as string[], roofs: [] as string[] };
    const t = trailWorld({ manifest: { anims: { [TRAIL_SWAG.id]: [TRAIL_BLINK_MS, TRAIL_BLINK_MS] } }, pic: () => pic } as unknown as TownPics, gaps);
    expect(gaps.pictures).toEqual([]);
    expect(t.sprites.map((s) => [s.x, s.y])).toEqual(poles);
    expect(t.blocks).toHaveLength(poles.length - TRAIL_LINES.length);
    for (const b of t.blocks) {
      expect(b.fill).toBe(false);
      expect(b.walls.every((w) => w === null)).toBe(true);
      expect(b.extras![0]!.frames?.pics).toHaveLength(2);
      expect(b.extras![0]!.h).toBeCloseTo(TRAIL_SWAG.h / 37);
    }
    // The pole's shaft top (its first striped row of the shaft, up from its foot) is where the string is tied.
    expect(TRAIL_POLE.foot[1] - 7).toBeGreaterThanOrEqual(TRAIL_TIE);
    expect(TRAIL_POLE.foot[1] - 7 - TRAIL_TIE).toBeLessThanOrEqual(2);
  });
});
