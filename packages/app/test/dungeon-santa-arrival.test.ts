import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DUNGEON_TOKENS, bossDef } from "@chessroyale/core";
import { SANTA_SHEET_ANIMS, SWIRL, santaSheet, santaSheetHash, swirlHash, swirlPixels } from "../../../scripts/bake-dungeon-santa.ts";
import { SANTA_MAZE, SANTA_MAZE_HANDS } from "../src/characters/santa.ts";
import { frameKeys } from "../src/characters/sprite.ts";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { bossIn, placeOf, reachable, sightOf, stopOf, stormAt, walkable, type Tile } from "../src/dungeon-tokens/rules.ts";
import { bossOf, endWalk, land, newRun, settle, startMove, themeOf, type Run } from "../src/dungeon-tokens/state.ts";
import { BOSS_SHEETS, MINION_SHEETS, heightOf } from "../src/dungeon-tokens/world.ts";
import { SANTA_MAZE_SHEET, SANTA_SWIRL_SHEET } from "../src/dungeon/holiday/santa-maze-sheet.ts";
import { SANTA_ARRIVAL, SANTA_ARRIVAL_NOTES, SANTA_LINES } from "../src/dungeon/holiday/santa-lines.ts";

/**
 * Santa's arrival at the end of the maze's last stretch (Eric, Dec 19; docs/areas/dungeon-tokens.md, "Santa's arrival"): he stands in
 * front of his workshop as the maze's boss, your walk stops where he sees you with the blizzard at its thickest, the snow is drawn into
 * his two hands, he says three lines and his fight starts. Beating him ends the run. His figure and the snow's streams are baked
 * pictures, loaded once with the stretch.
 */
const WHOLE = placeOf(HOLIDAY_MAZE);
const SHUT = placeOf(HOLIDAY_MAZE, false);
const SANTA = bossIn(WHOLE)!;
const A = DUNGEON_TOKENS.arrival;
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");
const png = (f: string) => readFileSync(join(SRC, "dungeon/holiday", f));
/** A run standing on the stretch at row `r`, every minion on the way beaten. */
const onStretch = (r: number): Run => ({ ...newRun(WHOLE, 1), at: { c: SANTA.c, r }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: 9, knight: 1, bishop: 1, rook: 3, queen: 1 } });

describe("Santa in the maze", () => {
  it("is the maze's one boss, in front of the workshop's door, and only in the place with its last stretch", () => {
    expect(WHOLE.minions.filter((m) => m.boss).map((m) => m.id)).toEqual(["santa"]);
    expect(bossIn(SHUT)).toBeNull();
    const door = WHOLE.goal[0]!;
    expect([SANTA.c, SANTA.r]).toEqual([door.c, door.r - 1]);
    expect(WHOLE.workshop).toEqual({ c: door.c, r: door.r + 1 });
    expect(SANTA.facing).toBe("S");
    expect(SANTA.name).toBe("Santa Claus");
  });

  it("his fight is against Santa himself at his refereed match's strength, to his own music", () => {
    expect(bossOf(SANTA)).toBe("santa");
    expect(bossDef("santa").id).toBe("santa");
    expect(SANTA.maia).toBe(1600);
    expect(themeOf(SANTA, HOLIDAY_MAZE)).toBe("santa");
  });

  it("sees two tiles down the path, so a walk north stops with him two tiles ahead, 17 tiles past Holly", () => {
    const holly = WHOLE.minions.find((m) => m.id === "holly")!;
    expect(sightOf(SANTA, WHOLE)).toEqual([{ c: SANTA.c, r: SANTA.r - 1 }, { c: SANTA.c, r: SANTA.r - 2 }]);
    const run = onStretch(SANTA.r - 5);
    const board = { beaten: new Set(run.beaten) };
    // (A rook lit there slides up to the tile in front of him; whichever tile is tapped, the walk ends on the first he sees.)
    const far = reachable("rook", run.at, WHOLE, board).filter((t) => t.c === SANTA.c && t.r > run.at.r);
    expect(far.map((t) => t.r)).toEqual([SANTA.r - 4, SANTA.r - 3, SANTA.r - 2, SANTA.r - 1]);
    for (const to of far.slice(2)) {
      const stop = stopOf("rook", run.at, to, WHOLE, board);
      expect(stop.minion?.id).toBe("santa");
      expect(stop.at).toEqual({ c: SANTA.c, r: SANTA.r - 2 });
    }
    expect(SANTA.r - 2 - holly.r).toBe(17);
    // The blizzard is at its thickest exactly there.
    expect(stormAt(WHOLE, SANTA.r - 2)).toBe(1);
    expect(stormAt(WHOLE, SANTA.r - 3)).toBeLessThan(1);
  });

  it("nothing walks round him: the door behind him can't be reached while he stands", () => {
    const blocked = new Set([`${SANTA.c},${SANTA.r}`]);
    const seen = new Set<string>([`${WHOLE.start.c},${WHOLE.start.r}`]);
    const todo: Tile[] = [WHOLE.start];
    while (todo.length) {
      const t = todo.pop()!;
      for (const [dc, dr] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
        const k = `${t.c + dc},${t.r + dr}`;
        if (seen.has(k) || blocked.has(k) || !walkable(WHOLE, t.c + dc, t.r + dr)) continue;
        seen.add(k);
        todo.push({ c: t.c + dc, r: t.r + dr });
      }
    }
    expect(seen.has(`${SANTA.c},${SANTA.r - 1}`)).toBe(true);
    expect(seen.has(`${WHOLE.goal[0]!.c},${WHOLE.goal[0]!.r}`)).toBe(false);
  });
});

describe("his fight's result", () => {
  const met = (): Run => {
    const run = onStretch(SANTA.r - 4);
    const m = startMove(run, WHOLE, "rook", { c: SANTA.c, r: SANTA.r - 1 })!;
    expect(m.walk.minion?.id).toBe("santa");
    return endWalk(m.run, WHOLE, m.walk).run;
  };
  it("a win ends the run where you stand, though you never reach the door", () => {
    const run = met();
    expect(run.fight).toMatchObject({ minion: "santa", at: { c: SANTA.c, r: SANTA.r - 2 }, from: { c: SANTA.c, r: SANTA.r - 4 }, piece: "rook" });
    const won = settle(run, WHOLE, true).run;
    expect(won.beaten).toContain("santa");
    const l = land(won, WHOLE, run.fight!.from, () => 0.5);
    expect(l.done).toBe(true);
    expect(l.run.done).toBe(true);
    expect(l.run.at).toEqual({ c: SANTA.c, r: SANTA.r - 2 });
  });
  it("a loss costs what a minion's does: an extra life, then the run", () => {
    const run = met();
    const lost = settle(run, WHOLE, false);
    expect(lost.over).toBe(false);
    expect(lost.run).toMatchObject({ at: { c: SANTA.c, r: SANTA.r - 4 }, lives: run.lives - 1, fight: null });
    expect(lost.run.tokens.rook).toBe(3);
    expect(settle({ ...run, lives: 0 }, WHOLE, false).over).toBe(true);
  });
  it("beating a minion that isn't the boss never ends the run off the goal", () => {
    const run = { ...newRun(WHOLE, 1), beaten: ["jingle"] };
    expect(land(run, WHOLE, run.at, () => 0.5).done).toBe(false);
  });
});

describe("his baked pictures (the maze loads them once, with the stretch)", () => {
  it("his sheet matches his sprite: three rows, idle, draw and speak, four frames each", () => {
    expect(SANTA_MAZE_SHEET.hash, "run npx tsx scripts/bake-dungeon-santa.ts").toBe(santaSheetHash(SANTA_MAZE));
    expect([...SANTA_MAZE_SHEET.rows]).toEqual([...SANTA_SHEET_ANIMS]);
    expect([SANTA_MAZE_SHEET.w, SANTA_MAZE_SHEET.h, [...SANTA_MAZE_SHEET.foot]]).toEqual([SANTA_MAZE.w, SANTA_MAZE.h, [...SANTA_MAZE.foot]]);
    for (const a of SANTA_SHEET_ANIMS) {
      expect([...SANTA_MAZE_SHEET.ms[a]]).toEqual(SANTA_MAZE.anims[a]!.frames.map((f) => f.ms));
      expect(SANTA_MAZE.anims[a]!.loop).toBe(true);
      expect(SANTA_MAZE.anims[a]!.frames).toHaveLength(4);
    }
    expect(SANTA_MAZE_SHEET.top).toBe(santaSheet(SANTA_MAZE).top);
    const pic = png("santa-maze.png");
    expect([pic.readUInt32BE(16), pic.readUInt32BE(20)]).toEqual([4 * SANTA_MAZE.w, 3 * SANTA_MAZE.h]);
    expect(pic.length).toBeLessThan(12 * 1024);
  });

  it("no frame of his touches its frame's sides, and his arms are out only in draw", () => {
    const wide = (a: (typeof SANTA_SHEET_ANIMS)[number]) =>
      SANTA_MAZE.anims[a]!.frames.map((f) => {
        const keys = frameKeys(SANTA_MAZE, f);
        expect([...keys.map((r) => r[0]), ...keys.map((r) => r[SANTA_MAZE.w - 1])].filter(Boolean), a).toEqual([]);
        const xs = keys.flatMap((r) => r.flatMap((k, x) => (k ? [x] : [])));
        return Math.max(...xs) - Math.min(...xs);
      });
    expect(Math.min(...wide("draw"))).toBeGreaterThan(Math.max(...wide("idle"), ...wide("speak")) + 10);
  });

  it("his two hands in draw are his mittens, one each side of him at the same height", () => {
    expect(SANTA_MAZE_SHEET.hands.map((h) => [...h])).toEqual(SANTA_MAZE_HANDS.map((h) => [...h]));
    const [near, far] = SANTA_MAZE_HANDS;
    expect(near![0]).toBeGreaterThan(SANTA_MAZE.foot[0] + 30);
    expect(far![0]).toBeLessThan(SANTA_MAZE.foot[0] - 30);
    expect(near![1]).toBe(far![1]);
    for (const f of SANTA_MAZE.anims.draw!.frames) {
      const keys = frameKeys(SANTA_MAZE, f);
      for (const [x, y] of SANTA_MAZE_HANDS) {
        // (A mitten's green within a pixel or two of the point, whatever the frame's bob.)
        const round = [-2, -1, 0, 1, 2].flatMap((dy) => [-1, 0, 1].map((dx) => keys[y + dy]?.[x + dx]));
        expect(round.some((k) => k === "m" || k === "M" || k === "u")).toBe(true);
      }
    }
  });

  it("the snow's stream matches its bake: eight frames that loop, a flake never on a frame's edge, small", () => {
    expect(SANTA_SWIRL_SHEET.hash, "run npx tsx scripts/bake-dungeon-santa.ts").toBe(swirlHash());
    expect([SANTA_SWIRL_SHEET.px, SANTA_SWIRL_SHEET.frames, SANTA_SWIRL_SHEET.cols, SANTA_SWIRL_SHEET.ms]).toEqual([SWIRL.px, SWIRL.frames, SWIRL.cols, SWIRL.ms]);
    const pic = png("santa-swirl.png");
    expect([pic.readUInt32BE(16), pic.readUInt32BE(20)]).toEqual([SWIRL.cols * SWIRL.px, Math.ceil(SWIRL.frames / SWIRL.cols) * SWIRL.px]);
    expect(pic.length).toBeLessThan(12 * 1024);
    const { w, data } = swirlPixels();
    const counts: number[] = [];
    for (let f = 0; f < SWIRL.frames; f++) {
      const x0 = (f % SWIRL.cols) * SWIRL.px;
      const y0 = Math.floor(f / SWIRL.cols) * SWIRL.px;
      let n = 0;
      for (let y = 0; y < SWIRL.px; y++)
        for (let x = 0; x < SWIRL.px; x++) {
          if (!data[((y0 + y) * w + x0 + x) * 4 + 3]) continue;
          n++;
          expect(x >= 3 && y >= 3 && x < SWIRL.px - 3 && y < SWIRL.px - 3, `frame ${f} at ${x},${y}`).toBe(true);
        }
      counts.push(n);
    }
    // (Every frame holds the stream, about as many flakes drawn in each.)
    expect(Math.min(...counts)).toBeGreaterThan(200);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThan(80);
  });
});

describe("how the maze draws him", () => {
  it("his sheet is the boss's own, with his rows, and he stands about two tiles tall, twice a minion", () => {
    const s = BOSS_SHEETS.santa!;
    expect(MINION_SHEETS).not.toHaveProperty("santa");
    expect([s.w, s.h, s.cols, s.rows, s.spot, s.right]).toEqual([116, 108, 4, 3, null, false]);
    expect(s.acts).toEqual({ draw: { row: 1, ms: [110, 110, 110, 110], loopMs: 440 }, speak: { row: 2, ms: [170, 150, 170, 190], loopMs: 680 } });
    expect(s.url).toContain("santa-maze.png");
    const tall = (heightOf(s) * (s.foot[1] - s.top)) / s.h;
    expect(tall).toBeGreaterThan(1.8);
    expect(tall).toBeLessThan(2.2);
    // (A minion's is under a tile.)
    expect(heightOf(MINION_SHEETS["gingerbread-man"]!)).toBeLessThan(1.1);
  });

  const world = read("dungeon-tokens/world.ts");
  const screen = read("dungeon-tokens/DungeonTokens.tsx");
  it("his pictures load with the place that holds him, once, and the two streams are made once", () => {
    expect(world).toMatch(/const swirl = bossIn\(p\) \? Object\.assign\(new Image\(\), \{ src: SWIRL\.url \}\) : null;/);
    expect(world).toMatch(/this\.streams = swirl && this\.bossAt >= 0 && this\.sheets\[this\.bossAt\]!\.s\.hands \? \[mod\.newLabel\(swirl\), mod\.newLabel\(swirl\)\] : null;/);
    expect(world.match(/mod\.newLabel\(/g)).toHaveLength(3);
    // (A frame of the streams: sums and two labels handed to the engine. Nothing is made there.)
    const frame = world.slice(world.indexOf("    if (sc.swirl.a > 0 && this.streams) {"), world.indexOf("    e.draw(dt);"));
    expect(frame.length).toBeGreaterThan(400);
    expect(frame).not.toMatch(/new |\[\]|\.map\(|\.filter\(|document\./);
    expect(frame.match(/e\.label\(l\);/g)).toHaveLength(1);
  });
  it("the screen: his arrival plays where he stands, then he speaks, then his fight starts with the boss's wipe", () => {
    expect(screen).toMatch(/anim\.current = a\.minion\.boss \? \{ kind: "boss", minion: a\.minion, t0: now \} : \{ kind: "spot", minion: a\.minion, group: groupOf\(P, a\.minion\), t0: now \};/);
    expect(screen).toMatch(/startWipe\(m\.boss \? BOSS_WIPE : WIPE\)/);
    expect(screen).toMatch(/setStage\(a\.minion\.intro\?\.length \? "intro" : "fight"\);/);
    // (The arrival's part of a frame makes nothing.)
    const part = screen.slice(screen.indexOf("    if (boss) {\n      const slot = sc.minions[bossAt]!;"), screen.indexOf("    if (storm) blow(lvl);"));
    expect(part.length).toBeGreaterThan(600);
    expect(part).not.toMatch(/new |\[\]|\.map\(|\.filter\(|\.find\(|document\./);
    // (The blizzard eases off in sixteen steps while the snow is drawn in, so the fog and the veil are written sixteen times, not every frame.)
    expect(part).toMatch(/lvl \+= \(v\.calm - lvl\) \* \(Math\.round\(ease \* 16\) \/ 16\);/);
    // (His sight isn't marked on the path, and neither map shows him until he's beaten.)
    expect(screen).toMatch(/filter\(\(m\) => !b\.beaten\.has\(m\.id\) && !m\.boss\)\.flatMap\(\(m\) => sightOf\(m, P, b\)\)/);
    expect(read("dungeon-tokens/minimap.ts")).toMatch(/if \(m && !run\.beaten\.includes\(m\.id\) && !m\.boss\)/);
    expect(read("dungeon-tokens/BigMap.tsx")).toMatch(/if \(seen\(m\.c, m\.r\) && \(!m\.boss \|\| run\.beaten\.includes\(m\.id\)\)\)/);
  });

  it("he isn't drawn until the snow starts into his hands: before that only his \"!\" is, so the snow clearing is what shows him", () => {
    // (Before: he was drawn like any minion and showed faintly through the blizzard two rows off: the director's look, Dec 19.)
    const part = screen.slice(screen.indexOf("    if (boss) {\n      const slot = sc.minions[bossAt]!;"), screen.indexOf("    if (storm) blow(lvl);"));
    // During his arrival: from the moment the drawing in starts (u at 0), never during the "!" before it.
    expect(part).toMatch(/slot\.bang = t < v\.bangMs \+ v\.bangHoldMs;\n[^\n]*\n\s+slot\.show = slot\.show && u >= 0;/);
    // With his fight waiting he stays shown, and with nobody having met him he's never drawn.
    expect(part).toMatch(/\} else \{\n[^\n]*\n[^\n]*\n\s+slot\.show = false;/);
    // The world draws the "!" of a minion that isn't shown, and neither his figure nor his shadow; of him it draws nothing until then.
    const world = read("dungeon-tokens/world.ts");
    expect(world).toMatch(/if \(!m\.show && \(!m\.bang \|\| i === this\.bossAt\)\) return;/);
    expect(world).toMatch(/if \(m\.show\) \{\n\s+e\.shadow\([^\n]*\n\s+e\.figure\(f\);\n\s+\}\n\s+if \(m\.bang && i !== this\.bossAt\) \{/);
    // And at full blow the fog ends nearer than he stands from where your walk stops, so his workshop behind him isn't drawn either.
    const stop = { c: SANTA.c, r: SANTA.r - (SANTA.sight ?? 0) };
    expect(SANTA.r - stop.r).toBeGreaterThanOrEqual(DUNGEON_TOKENS.storm.fogFar - 0.5);
  });

  it("his \"!\" is an element of the page over the blizzard's veil, so the white doesn't wash it out", () => {
    // (Drawn in the world it sat under the veil at 85% white and was near invisible: the director's second browser check, Dec 19.)
    // In the page it comes after the veil and before the header, so it's over the one and under the other, with no order of its own.
    const veil = screen.indexOf('class="dt-storm"');
    const bang = screen.indexOf('class="dt-bang"');
    expect(veil).toBeGreaterThan(0);
    expect(bang).toBeGreaterThan(veil);
    expect(bang).toBeLessThan(screen.indexOf('class="dt-top"'));
    const css = read("dungeon-tokens/dungeon-tokens.css");
    const rule = css.slice(css.indexOf(".dt-bang {"), css.indexOf("/* The boss's line as he speaks"));
    expect(rule).not.toMatch(/opacity|z-index/);
    // The minions' round: the same gold, the same dark edge and mark, the same 30 px (art.ts `paintBang`).
    const art = read("dungeon-tokens/art.ts");
    for (const c of ["#ffd84a", "#3a2a10"]) {
      expect(art).toContain(c);
      expect(rule).toContain(c);
    }
    expect(rule).toMatch(/width: 30px;\n\s+height: 30px;/);
    // A frame writes its place only when that moved by a pixel, and shows or hides it only on a change; its bob is the stylesheet's,
    // by `translate` alone, so nothing is laid out.
    const place = screen.slice(screen.indexOf("  const placeBang = () => {"), screen.indexOf("  const sceneAt = "));
    expect(place).toMatch(/if \(at && at\.x === x && at\.y === y\) return;\n\s+el\.style\.transform = /);
    expect(place.match(/el\.hidden = /g)).toHaveLength(2);
    expect(rule).toMatch(/@keyframes dt-bang-bob \{\n\s+to \{\n\s+translate: 0 -4px;/);
    // Placed once a frame, by the very next statement after the maze's drawing: before it, the camera would be the last frame's.
    const frame = screen.slice(screen.indexOf("    const frame = (now: number) => {"), screen.indexOf("    const figure = import(")).replace(/\/\/.*$/gm, "");
    expect(frame).toMatch(/world\.draw\([^;]*\);\s*placeBang\(\);/);
    expect(frame.match(/placeBang\(\)/g)).toHaveLength(1);
  });

  it("the maze's line at the top has words while he arrives: who it is isn't said before he has shown himself", () => {
    // (Before: an empty bar from his \"!\" to his fight, about 13 seconds: the director's browser check, Dec 19.)
    expect(SANTA.notes).toBe(SANTA_ARRIVAL_NOTES);
    expect(SANTA_ARRIVAL_NOTES.seen).not.toMatch(/Santa|Claus/);
    expect(SANTA_ARRIVAL_NOTES.speaks).toMatch(/^Santa Claus /);
    for (const line of Object.values(SANTA_ARRIVAL_NOTES)) {
      expect(line).toMatch(/^[A-Z].*\.$/);
      expect(line).not.toMatch(/[—–;:!]|jolly|merry|ho ho/i);
      expect(line.length).toBeLessThanOrEqual(60);
    }
    expect(screen).toMatch(/\(\(stage === "intro" \? fightMinion\.notes\?\.speaks : fightMinion\.notes\?\.seen\) \?\? " "\)/);
  });
});

describe("the arrival's timing and his lines", () => {
  it("the \"!\", the snow drawn in and his pause take about four seconds before he speaks", () => {
    const before = A.bangMs + A.drawMs + A.holdMs;
    expect(before).toBeGreaterThanOrEqual(3000);
    expect(before).toBeLessThanOrEqual(5000);
    expect(A.bangHoldMs).toBeLessThan(A.drawMs / 2);
    // (The blizzard is all but gone once the snow is in his hands, and the streams shrink into them.)
    expect(A.calm).toBeLessThan(0.15);
    expect(A.from).toBeGreaterThan(1);
    expect(A.to).toBeLessThan(0.6);
    expect(A.lineMs).toBeGreaterThanOrEqual(3000);
  });
  it("he says three lines, the middle one about chess, none of them jolly, each short enough for its bubble", () => {
    expect(SANTA.intro).toBe(SANTA_ARRIVAL);
    expect(SANTA_ARRIVAL).toHaveLength(3);
    expect(SANTA_ARRIVAL[1]).toMatch(/chess/);
    expect(SANTA_ARRIVAL[0]).not.toMatch(/chess/);
    expect(SANTA_ARRIVAL[2]).not.toMatch(/chess/);
    for (const line of SANTA_ARRIVAL) {
      expect(line.length, line).toBeLessThanOrEqual(100);
      expect(line).toMatch(/^[A-Z].*\.$/);
      expect(line).not.toMatch(/ho, ho|merry|!/i);
      // (docs/rules/writing.md: no dashes, American words.)
      expect(line).not.toMatch(/[—–;]|whilst|amongst/);
    }
    // (None of them is one of his match's lines.)
    const match = Object.values(SANTA_LINES).flat();
    for (const line of SANTA_ARRIVAL) expect(match).not.toContain(line);
  });
});
