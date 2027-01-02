/**
 * Birdie's Station (Nov 23; docs/areas/town-square.md, "Birdie's Station"): its front, its lobby cut from the art's one picture into the
 * room's pieces (and drawn back as the art drew it), the bartender's pour and dip, the challenge spot at the middle table, his intro as
 * data, and the split-flap board's words and flips. Pure: the art, the room (room.ts), the timeline, the board's text (flap-board.ts).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadWords } from "../src/i18n/index.ts";
import { BOSS_CRATES, BOSS_ROSTER, adminFirst, bossCrateOf, itemDef } from "@chessroyale/core";
import { renderFrame, type Character } from "../src/characters/sprite.ts";
import { SIDEKICK_BIRDIE_BARTENDER } from "../src/characters/sidekicks/birdiebartender.ts";
import { SHOP_BIRDIE_GATE, SHOP_BIRDIE_GATES, SHOP_BIRDIE_INTERIOR_4 } from "../src/town/shops/birdie-lobby-art.ts";
import * as A from "../src/town/shops/birdie-art.ts";
import { SHOPS, holdLine, priceLine, prizeRows } from "../src/town/shops/shops.ts";
import { isFloor, makeRoom, stepsFrom, walkable } from "../src/town/shops/room.ts";
import { introOf, marksOf } from "../src/town/shops/challenge.ts";
import { PARK_TABLE, TABLE_BOARD } from "../src/town/houses/park.ts";
import { BIRDIE_INTRO } from "../src/town/shops/intros/birdie.ts";
import { timelineAt, timelineBeats, timelineCues } from "../src/town/shops/timeline.ts";
import { HOUSE_BIRDIE, HOUSE_BIRDIE_DOOR } from "../src/town/houses/birdie.ts";
import { HOME_SPECS, homeBox } from "../src/town/home-boxes.ts";
import { areaBannerOf } from "../src/town/AreaBanner.tsx";
import { BOARD_NAMES, FLAP_COLS, boardStops, flapSteps, newBoard, pageEntries, pageRows, rng, stepBoard } from "../src/town/shops/flap-board.ts";
import { SHOP_FEEL } from "../src/town/feel.ts";
import { ALL_HOMES } from "../src/town/world.ts";
import { BIRD_HOMES, Flock, PILES, POUR_AT, POUR_LOOP, makeFlock, newPose, pileSize, poseAt } from "../src/town/shops/birdie-birds.ts";

beforeAll(() => loadWords(["town"]));

const T = 37;
const Y0 = 83;
const def = SHOPS.birdie!;
const room = makeRoom(A.SHOP_BIRDIE_ROOM_LAYOUT, def.keeper, A.SHOP_BIRDIE_ROOM_N, undefined, def.talk, null, def.talkAt ?? null);

/** The room drawn as ShopRoom stands its pieces (each foot at its square's middle), at beat 0, into the art's picture's frame. */
function composed(): Uint8ClampedArray {
  const W = SHOP_BIRDIE_INTERIOR_4.w, H = SHOP_BIRDIE_INTERIOR_4.h;
  const out = new Uint8ClampedArray(W * H * 4);
  const blit = (ch: Character, fx: number, fy: number, rot = 0) => {
    const f = renderFrame(ch, ch.anims.idle!.frames[0]!);
    for (let y = 0; y < ch.h; y++)
      for (let x = 0; x < ch.w; x++) {
        const [sx, sy] = rot === 2 ? [ch.w - 1 - x, ch.h - 1 - y] : rot === 3 ? [ch.w - 1 - y, x] : [x, y];
        const s = (sy * ch.w + sx) * 4;
        if (f.data[s + 3]! < 128) continue;
        const X = Math.round(fx - ch.foot[0] + x), Y = Math.round(fy - ch.foot[1] + y);
        if (X >= 0 && Y >= 0 && X < W && Y < H) out.set(f.data.subarray(s, s + 4), (Y * W + X) * 4);
      }
  };
  // (The floor and the plans first, as ShopRoom lays them: a plan's foot its picture's bottom, on its squares' south edge.)
  // (A counter, the bar's arms, stands at its south row as any upright piece: its picture is the art's round that foot.)
  const plan = (p: (typeof A.SHOP_BIRDIE_ROOM_LAYOUT)[number]) => !isFloor(p.name) && (p.d ?? 1) > 1 && !A.SHOP_BIRDIE_UPRIGHT.includes(p.name) && !A.SHOP_BIRDIE_COUNTERS.includes(p.name);
  for (const p of A.SHOP_BIRDIE_ROOM_LAYOUT.filter((q) => isFloor(q.name) || plan(q))) {
    const ch = A.SHOP_BIRDIE_ROOM_PIECES[p.name]!;
    if (plan(p)) blit(ch, p.col * T + ch.foot[0], Y0 + (p.row + 1) * T);
    else blit(ch, (p.col + 0.5) * T, Y0 + (p.row + 0.5) * T, p.rot ?? 0);
  }
  // (His Boss Crate is the room's own, not the art's: left out here, checked on the run below.)
  for (const p of A.SHOP_BIRDIE_ROOM_LAYOUT.filter((q) => !isFloor(q.name) && !plan(q) && q.name !== "crate")) blit(A.SHOP_BIRDIE_ROOM_PIECES[p.name]!, (p.col + ((p.w ?? 1) - 1) / 2 + 0.5) * T, Y0 + (p.row + 0.5) * T);
  return out;
}

describe("Birdie's Station: the front (Nov 23)", () => {
  it("its picture is the art's station with the nest on top, its door in the middle, its box's walls and roof under the nest", () => {
    expect([HOUSE_BIRDIE.w, HOUSE_BIRDIE.h, ...HOUSE_BIRDIE.foot]).toEqual([144, 250, 72, 244]);
    expect(HOME_SPECS.birdie.door).toBe(HOUSE_BIRDIE_DOOR);
    expect(HOUSE_BIRDIE_DOOR).toBe(72);
    const b = homeBox("birdie");
    expect(b.left && b.right).toBeTruthy();
  });
  it("is a town boss's home: Birdie out front, admins first (core), its arrival title its name once", () => {
    expect(ALL_HOMES.find((h) => h.id === "birdie")?.name).toBe("Birdie's Station");
    expect(BOSS_ROSTER.some((b) => b.id === "birdie")).toBe(true);
    expect(areaBannerOf(def, "Birdie's Station")).toEqual({ sub: null, title: "BIRDIE'S STATION" });
  });
});

describe("Birdie's Station: the lobby, the art's picture cut into the room's pieces", () => {
  it("is 12 x 12, its way out the art's doorway, every floor square reached from the door", () => {
    expect(A.SHOP_BIRDIE_ROOM_N).toBe(12);
    expect(room.exits.map((s) => `${s.c},${s.r}`)).toEqual(["4,11", "5,11"]);
    const d = stepsFrom(room, room.start);
    for (const s of [...room.talkAt, { c: 4, r: 7 }, { c: 8, r: 7 }, { c: 1, r: 9 }, { c: 10, r: 9 }]) expect(d[s.r * 12 + s.c], `${s.c},${s.r}`).toBeGreaterThanOrEqual(0);
  });
  it("draws back as the art drew it (round 4), pixel for pixel, but where the room moved things (the vat, the pour's feeder, the table)", () => {
    // (The art without its five birds on the stools: the room's flock is drawn in their place, on its own loop: shops/birdie-birds.ts, Nov 26.)
    const f0 = SHOP_BIRDIE_INTERIOR_4.anims.idle!.frames[0]!;
    const art = renderFrame(SHOP_BIRDIE_INTERIOR_4, { ...f0, layers: f0.layers.filter((l) => l.part !== "bird") }).data;
    const ours = composed();
    const W = SHOP_BIRDIE_INTERIOR_4.w;
    // (The vat's old place and new; the east gate's old place and new (a square east, clear of your mark); the row-3 stools' rims tucked
    // against the bar, which the art drew over the run's far edge and the room draws under the run, nearer; the run's feeder's old place
    // and new; the table, the town's at its row's middle: x0, y0, x1, y1 in the art's pixels. Since Nov 26 the arms are longer, so the east
    // gate's raised arm, old place and new, reaches up to y 255: its two narrow columns.)
    const moved = [[220, 110, 270, 215], [183, 195, 190, 206], [329, 195, 336, 206], [200, 200, 222, 222], [270, 180, 292, 203], [185, 320, 297, 382], [248, 335, 396, 416], [296, 254, 302, 335], [333, 254, 339, 335]];
    let diff = 0;
    for (let y = 0; y < SHOP_BIRDIE_INTERIOR_4.h; y++)
      for (let x = 0; x < W; x++) {
        if (moved.some(([x0, y0, x1, y1]) => x >= x0! && x < x1! && y >= y0! && y < y1!)) continue;
        const i = (y * W + x) * 4;
        if (art[i + 3]! < 128 && ours[i + 3]! < 128) continue;
        if (art[i] !== ours[i] || art[i + 1] !== ours[i + 1] || art[i + 2] !== ours[i + 2]) diff++;
      }
    expect(diff).toBe(0);
  });
  it("the bartender is the Shopkeeper: the town's light copy of his place is the art's, drawn 1:1", () => {
    expect(def.kid).toBe("birdiebartender");
    expect(def.at).toEqual(A.SHOP_BIRDIE_BARTENDER_AT);
    expect(def.tall).toBe(A.SHOP_BIRDIE_BARTENDER_TALL);
    expect(def.keeper).toEqual(A.SHOP_BIRDIE_KEEPER);
    expect(def.talkAt).toEqual(A.SHOP_BIRDIE_TALK_AT);
  });
  it("his pour lands in the feeder's top on the run's far edge, and his dip in the vat beside him", () => {
    const at = (name: string) => {
      const p = A.SHOP_BIRDIE_ROOM_LAYOUT.find((q) => q.name === name && (name !== "feeder" || (q.col === 7 && q.row === 4)))!;
      const ch = A.SHOP_BIRDIE_ROOM_PIECES[p.name]!;
      return { x: (p.col + 0.5) * T - ch.foot[0], y: Y0 + (p.row + 0.5) * T - ch.foot[1], w: ch.w, h: ch.h };
    };
    const feeders = A.SHOP_BIRDIE_ROOM_LAYOUT.filter((q) => q.name.startsWith("feeder") && q.row === 4 && q.col === 7);
    expect(feeders).toHaveLength(1);
    const ch = A.SHOP_BIRDIE_ROOM_PIECES[feeders[0]!.name]!;
    const fx = (7 + 0.5) * T - ch.foot[0], fy = Y0 + 4.5 * T - ch.foot[1];
    const [px, py] = A.SHOP_BIRDIE_POUR_AT;
    // (Its roof's top rows: the feeder's own pixels 1 to 5 under the outline.)
    expect(px).toBeGreaterThanOrEqual(fx + 2);
    expect(px).toBeLessThanOrEqual(fx + ch.w - 2);
    expect(py).toBeGreaterThanOrEqual(fy);
    expect(py).toBeLessThanOrEqual(fy + 5);
    // (The dip: his scoop's cup at frames 1 and 2, x 6 to 11, rows 18 to 26 of his frame, over the vat's picture.)
    const B = SIDEKICK_BIRDIE_BARTENDER;
    const foot = [(A.SHOP_BIRDIE_BARTENDER_AT[0] + 0.5) * T, Y0 + (A.SHOP_BIRDIE_BARTENDER_AT[1] + 0.5) * T];
    const vat = at("vat");
    const cup = { x: foot[0]! - B.foot[0] + 8.5, y: foot[1]! - B.foot[1] + 22 };
    expect(cup.x).toBeGreaterThan(vat.x + 4);
    expect(cup.x).toBeLessThan(vat.x + vat.w - 4);
    expect(cup.y).toBeGreaterThan(vat.y);
    expect(cup.y).toBeLessThan(vat.y + vat.h / 2);
    // (The vat behind him, the run in front: drawn before him, and after.)
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.find((q) => q.name === "vat")!.row).toBeLessThan(A.SHOP_BIRDIE_BARTENDER_AT[1]);
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.find((q) => q.name === "counter")!.row).toBeGreaterThan(A.SHOP_BIRDIE_BARTENDER_AT[1]);
  });
  it("its bar's arms are one counter each, rows 1 to 3, at the run's height, their stools against them; no feeder at the table", () => {
    // (Eric, Nov 23: "It should be, actually like risen, and then their stools should actually be there as well." The fix round: one
    // piece an arm, standing up along its depth (ShopRoom's counters), not a piece a row, which showed as three stepped slabs.)
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.filter((q) => q.name.startsWith("counter-arm"))).toEqual([
      { name: "counter-arm-w", col: 5, row: 3, d: 3, solid: true },
      { name: "counter-arm-e", col: 8, row: 3, d: 3, solid: true },
    ]);
    expect(A.SHOP_BIRDIE_COUNTERS).toEqual(["counter-arm-w", "counter-arm-e"]);
    const run = A.SHOP_BIRDIE_ROOM_PIECES.counter!;
    for (const side of ["w", "e"]) {
      const ch = A.SHOP_BIRDIE_ROOM_PIECES[`counter-arm-${side}`]!;
      // (Its bottom card, below its two receding squares of rows, stands as tall over its foot as the run's whole card over the run's.)
      expect(ch.foot[1] - 2 * T, side).toBe(run.foot[1]);
      expect(Math.abs(ch.h - 2 * T - run.h), side).toBeLessThanOrEqual(1);
      // (Its squares are solid, the U's inside behind them.)
      for (let r = 1; r <= 3; r++) expect(walkable(room, side === "w" ? 5 : 8, r), `${side}${r}`).toBe(false);
    }
    // (Listed before the stools against it and the feeders on it, so they draw over it, as the art drew them.)
    const at = (pred: (q: (typeof A.SHOP_BIRDIE_ROOM_LAYOUT)[number]) => boolean) => A.SHOP_BIRDIE_ROOM_LAYOUT.findIndex(pred);
    for (const [arm, c] of [["counter-arm-w", 4], ["counter-arm-e", 9]] as const) {
      expect(at((q) => q.name === arm)).toBeLessThan(at((q) => q.name.startsWith("stool") && q.col === c && q.row === 1));
      expect(at((q) => q.name === arm)).toBeLessThan(at((q) => q.name.startsWith("feeder") && q.col === (c === 4 ? 5 : 8) && q.row === 1));
    }
    expect(A.SHOP_BIRDIE_UPRIGHT).toEqual([]);
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.every((p) => (p.d ?? 1) === 1 || A.SHOP_BIRDIE_COUNTERS.includes(p.name))).toBe(true);
    for (const [c, r] of [[4, 1], [4, 2], [4, 3], [9, 1], [9, 2], [9, 3]]) expect(A.SHOP_BIRDIE_ROOM_LAYOUT.some((p) => p.name.startsWith("stool") && p.col === c && p.row === r), `${c},${r}`).toBe(true);
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.filter((p) => p.name.startsWith("feeder") && p.row >= 5)).toEqual([]);
    // ("make the birdseed pile bigger so it's clear": the vat's heap 40 px across, its top over the run's far edge.)
    expect(A.SHOP_BIRDIE_ROOM_PIECES.vat!.w).toBeGreaterThanOrEqual(42);
  });
  it("its table is the town's, its top the renderer's flat slab and board in the art's colors, three squares across", () => {
    const t = A.SHOP_BIRDIE_TABLE;
    expect([t.w, t.h, ...t.foot]).toEqual([PARK_TABLE.w, PARK_TABLE.h, ...PARK_TABLE.foot]);
    expect(A.SHOP_BIRDIE_ROOM_PIECES["match-table"]).toBe(t);
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.find((p) => p.name === "match-table")).toEqual({ name: "match-table", col: 5, row: 7, w: 3, solid: true });
    expect(A.SHOP_BIRDIE_TABLE_TOP).toEqual({ piece: "match-table", palette: A.SHOP_BIRDIE_TABLE_PALETTE });
    // (Its slab's colors: the art's table's yellow rim, charcoal frame, cream and wood squares.)
    const P = SHOP_BIRDIE_INTERIOR_4.palette;
    expect(A.SHOP_BIRDIE_TABLE_PALETTE).toMatchObject({ "1": P.y, "2": P.m, L: P.i, D: P.o });
    // (Nothing of its picture stands up over the slab's top, across the slab: only its leg under it, so the top reads flat, not a sign.)
    const f = renderFrame(t, t.anims.idle!.frames[0]!);
    const half = Math.ceil(TABLE_BOARD.half * T);
    for (let y = 0; y < t.foot[1] - TABLE_BOARD.top - 1; y++) for (let x = t.foot[0] - half; x <= t.foot[0] + half; x++) expect(f.data[(y * t.w + x) * 4 + 3], `${x},${y}`).toBe(0);
  });
  it("the tracks run across the room under the table, and the front-left corner is plain floor", () => {
    // ("That thing at the bottom, like where the train tracks are, that should move over on top of the table.")
    const flat = (c: number, r: number) => {
      const p = A.SHOP_BIRDIE_ROOM_LAYOUT.find((q) => isFloor(q.name) && q.col === c && q.row === r)!;
      const ch = A.SHOP_BIRDIE_ROOM_PIECES[p.name]!;
      return renderFrame(ch, ch.anims.idle!.frames[0]!).data;
    };
    const steel = (d: Uint8ClampedArray) => {
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] === 0xc6 && d[i + 1] === 0xcc && d[i + 2] === 0xd5) n++;
      return n;
    };
    for (let c = 2; c <= 9; c++) expect(steel(flat(c, 7)), `${c},7`).toBeGreaterThan(30);
    for (const [c, r] of [[2, 8], [3, 9], [2, 10], [3, 10]]) expect(steel(flat(c, r)), `${c},${r}`).toBe(0);
  });
  it("its crossing gates stand at the art's two marks: idle up and dark; `lower` swings the arm down, `down` flashes the lights", () => {
    const gates = A.SHOP_BIRDIE_ROOM_LAYOUT.filter((p) => p.name.startsWith("gate-"));
    // (The art's squares, the east one a square further east, clear of your mark.)
    expect(gates.map((p) => [p.name, p.col, p.row])).toEqual(SHOP_BIRDIE_GATES.map((g, i) => [i ? "gate-e" : "gate-w", g.col + i, g.row]));
    const marks = marksOf(A.SHOP_BIRDIE_ROOM_LAYOUT, "across", A.SHOP_BIRDIE_MARKS)!;
    for (const g of gates) expect([g.col, g.row]).not.toEqual([marks.youSq.c, marks.youSq.r + 1]);
    for (const g of gates) {
      const play = A.SHOP_BIRDIE_GATE_PLAYS[g.name]!;
      const idle = A.SHOP_BIRDIE_ROOM_PIECES[g.name]!.anims.idle!.frames;
      const lower = A.SHOP_BIRDIE_ROOM_PIECES[play.lower]!.anims.idle!.frames;
      const down = A.SHOP_BIRDIE_ROOM_PIECES[play.down]!.anims.idle!.frames;
      expect(idle).toHaveLength(1);
      expect(idle[0]!.pal).toBeUndefined();
      expect(lower.map((f) => f.ms)).toEqual(SHOP_BIRDIE_GATE.anims.lower!.frames.map((f) => f.ms));
      expect(down.map((f) => f.ms)).toEqual(SHOP_BIRDIE_GATE.anims.down!.frames.map((f) => f.ms));
      expect(lower.at(-1)!.layers.some((l) => l.part === "arm-0")).toBe(true);
      expect(down.every((f) => f.pal && f.layers.some((l) => l.part === "arm-0"))).toBe(true);
      // (The two beats of `down` light the two lamps in turn.)
      expect(JSON.stringify(down[0]!.pal)).not.toBe(JSON.stringify(down[1]!.pal));
      expect(g.solid).toBe(true);
    }
  });
});

describe("Birdie's Boss Crate on his bar (Nov 23), as every shop's on its counter", () => {
  it("stands whole on the run's top, right of its middle before his talk squares, clear of the bell; Babur's size, a slow glint", () => {
    const c = A.SHOP_BIRDIE_CRATE;
    expect([c.w, c.h, ...c.foot]).toEqual([30, 27, 15, 25]);
    expect(c.anims.idle!.frames.map((f) => f.ms)).toEqual([450, 450, 450, 450]);
    expect(A.SHOP_BIRDIE_ROOM_LAYOUT.filter((p) => p.name === "crate")).toEqual([{ name: "crate", col: 5, row: 4, solid: false }]);
    // (Where ShopRoom stands it: the run's foot plus SHOP_BIRDIE_CRATE_AT less the run's picture's foot; its box in the art's pixels.)
    const run = A.SHOP_BIRDIE_ROOM_LAYOUT.find((p) => p.name === "counter")!;
    const rp = A.SHOP_BIRDIE_ROOM_PIECES.counter!;
    const runAt = { x: (run.col + ((run.w ?? 1) - 1) / 2 + 0.5) * T - rp.foot[0], y: Y0 + (run.row + 0.5) * T - rp.foot[1] };
    const x0 = runAt.x + A.SHOP_BIRDIE_CRATE_AT[0] - c.foot[0], y1 = runAt.y + A.SHOP_BIRDIE_CRATE_AT[1];
    // (On the run's top: its box's foot above the front lip (the run's picture's row 37), inside its left and right.)
    expect(y1).toBeLessThanOrEqual(runAt.y + 37);
    expect(x0).toBeGreaterThan(runAt.x);
    expect(x0 + c.w).toBeLessThan(runAt.x + rp.w);
    // (Before his talk squares, columns 6 and 7; the seed pile, at column 8, to its right, and the pour's feeder clear of it.)
    expect((x0 + c.w / 2) / T).toBeGreaterThan(6);
    expect((x0 + c.w / 2) / T).toBeLessThan(8);
    const pile = A.SHOP_BIRDIE_ROOM_LAYOUT.find((p) => p.name === "seed-pile")!;
    const pp = A.SHOP_BIRDIE_ROOM_PIECES["seed-pile"]!;
    expect(x0 + c.w).toBeLessThanOrEqual((pile.col + 0.5) * T - pp.foot[0] + 1);
    expect(x0 + c.w).toBeLessThanOrEqual(A.SHOP_BIRDIE_POUR_AT[0] - 6);
  });
});

describe("Birdie's challenge: the middle table and its two stools", () => {
  const marks = marksOf(A.SHOP_BIRDIE_ROOM_LAYOUT, "across", A.SHOP_BIRDIE_MARKS)!;
  it("its battle spot is the table's: you either side, clear of the stools, the boss on the left", () => {
    expect(marks.layout).toBe("across");
    expect(marks.table).toEqual({ c: 6, r: 7 });
    expect([marks.boss.c, marks.you.c]).toEqual([4, 8]);
    for (const s of [marks.bossSq, marks.youSq]) expect(walkable(room, s.c, s.r), `${s.c},${s.r}`).toBe(true);
    for (const c of [5, 6, 7]) expect(walkable(room, c, 7), `${c},7`).toBe(false);
  });
  it("plays his hello as he says his line, the pieces pop onto the board, then the default wipe (his train's toot)", () => {
    const intro = introOf("birdie")!;
    expect(intro.custom).toBe(true);
    expect(intro.cues.hello).toBe("birdieHello");
    expect(intro.cues.wipe).toBe("birdieTrainToot");
    const tl = BIRDIE_INTRO.timeline;
    const beats = timelineBeats(tl);
    expect(beats.map((b) => b.step)).toEqual(["face", "line", "pause", "board", "table", "done"]);
    const line = beats.find((b) => b.step === "line")!;
    expect(timelineCues(tl).find((c) => c.cue === "hello")?.at).toBe(line.at);
    const board = beats.find((b) => b.step === "board")!;
    expect(timelineAt(tl, board.at - 1).cast.board?.on ?? false).toBe(false);
    expect(timelineAt(tl, board.at + 1).cast.board?.on).toBe(true);
    // (Its table and its flat top, as his room has them, from the walk in.)
    expect(timelineAt(tl, 0).cast.table?.on).toBe(true);
    expect(timelineAt(tl, 0).cast.top?.on).toBe(true);
    expect(BIRDIE_INTRO.table).toBe(A.SHOP_BIRDIE_TABLE);
    expect(BIRDIE_INTRO.palette).toBe(A.SHOP_BIRDIE_TABLE_PALETTE);
    // (The pieces it stands in for are the room's.)
    for (const n of BIRDIE_INTRO.stands!) expect(A.SHOP_BIRDIE_ROOM_LAYOUT.some((p) => p.name === n), n).toBe(true);
    expect(A.SHOP_BIRDIE_TABLE.w).toBeGreaterThan(2 * T);
  });
});

describe("the split-flap board (flap-board.ts)", () => {
  const ids = ALL_HOMES.map((h) => h.id);
  const stops = boardStops(ids);
  it("goes to the town's buildings by their names: the Colosseum, the Battle Tower, the bosses' homes; never the Hidden Boss's or his", () => {
    expect(stops).toContain("COLOSSEUM");
    expect(stops).toContain("BATTLE TOWER");
    expect(stops).toContain("CHANDY'S SWAMP");
    const hidden = BOSS_ROSTER.find((b) => b.id === "recluse")!.name.toUpperCase();
    for (const s of stops) {
      expect(s).not.toMatch(/WALK-?UP/);
      expect(s).not.toContain(hidden);
      expect(s.length).toBeLessThanOrEqual(14);
    }
    expect(stops).not.toContain(BOARD_NAMES.birdie);
    // (Only this town's homes: a player's town has no admin-first homes on it.)
    expect(boardStops(ids.filter((i) => i !== "chandy"))).not.toContain("CHANDY'S SWAMP");
  });
  it("keeps its size: every row the same flaps, times as a board writes them, times rising down the page", () => {
    const r = rng(7);
    for (const page of ["dep", "arr"] as const) {
      const e = pageEntries(page, stops, r);
      const rows = pageRows(page, e);
      expect(rows).toHaveLength(4);
      for (const row of rows) {
        expect(row).toHaveLength(FLAP_COLS);
        expect(row.slice(0, 5)).toMatch(/^\d\d:\d\d$/);
      }
      for (let i = 1; i < e.length; i++) expect(e[i]!.mins).toBeGreaterThan(e[i - 1]!.mins);
      expect(new Set(e.map((x) => x.dest)).size).toBe(4);
    }
  });
  it("flips now and then: a row's status every few seconds, the page now and then, each flap through a few letters to its own", () => {
    const F = SHOP_FEEL.flaps;
    const r = rng(3);
    const b = newBoard(stops, r, 0);
    expect(stepBoard(b, stops, r, F.statusMs - 1)).toBe(false);
    const before = pageRows(b.page, b.entries).join("|");
    expect(stepBoard(b, stops, r, F.statusMs)).toBe(true);
    expect(pageRows(b.page, b.entries).join("|")).not.toBe(before);
    expect(b.page).toBe("dep");
    expect(stepBoard(b, stops, r, F.pageMs)).toBe(true);
    expect(b.page).toBe("arr");
    for (const [a, z] of [["A", "Z"], ["Z", "A"], [" ", "9"], ["1", "1"]] as const) {
      const s = flapSteps(a, z);
      expect(s.length).toBeLessThanOrEqual(F.maxSteps);
      if (a === z) expect(s).toEqual([]);
      else expect(s.at(-1)).toBe(z);
    }
  });
});

describe("Birdie's Boss Crate and his Train (Nov 23)", () => {
  it("the bartender sells it as every Shopkeeper does: his Train first (a Mythic ride), the boss crates' price; for everyone, as he is since Jan 1", () => {
    const crate = bossCrateOf("birdie")!;
    expect(BOSS_CRATES).toContain(crate);
    expect([crate.id, crate.name, crate.ride, def.crate]).toEqual(["boss-birdie", "Birdie's Boss Crate", "birdie-train", "Birdie's Boss Crate"]);
    expect(adminFirst({ id: crate.boss })).toBe(false);
    expect(itemDef("birdie-train")).toMatchObject({ name: "Birdie's Train", tier: "mythic", slot: "ride" });
    expect(def.prizes).toEqual(["birdie-train"]);
    expect(prizeRows(def)[0]).toMatchObject({ id: "birdie-train", name: "Birdie's Train", kind: "Mythic ride" });
    expect(priceLine(def)).toBe("3 Birdie tokens, or 1 Birdie token + 1 crate key");
    expect(holdLine(def, { tokens: 1, keys: 0 })).toBe("You have 1 Birdie token and 0 crate keys.");
    // (His crate on his bar is his lobby's own drawing, so the card shows it, as every shop's (below). His lines are kept.)
    expect(A.SHOP_BIRDIE_ROOM_PIECES.crate).toBe(A.SHOP_BIRDIE_CRATE);
    expect(def.says).toHaveLength(3);
  });
});

describe("Birdie's birds at the bar (Nov 26, shops/birdie-birds.ts)", () => {
  const F = SHOP_FEEL.birds;
  it("are `count` birds on fixed loops from the seed: the same pose at the same time, every one home on the bar, the floor or a stool", () => {
    expect(F.count).toBe(50);
    expect(BIRD_HOMES).toBeGreaterThanOrEqual(F.count);
    const a = makeFlock();
    const b = makeFlock();
    expect(a).toHaveLength(F.count);
    for (const t of [0, 12_345, 987_654]) for (let i = 0; i < a.length; i++) expect(poseAt(a[i]!, t, newPose())).toEqual(poseAt(b[i]!, t, newPose()));
    // (Homes: the run's top clear of the crate (x 229 to 259) and the pour's feeder (274 to 292); the arms' tops; by the stools; a seat.)
    const on = new Set(a.map((q) => q.home.on));
    expect([...on].sort()).toEqual(["arm", "floor", "run", "stool"]);
    for (const q of a) if (q.home.on === "run") expect(q.home.x <= 222 || (q.home.x >= 266 && q.home.x <= 268) || q.home.x >= 298).toBe(true);
    // (At any moment most are on show, some flying or away: the loop has them come and go.)
    const flock = new Flock();
    flock.step(60_000, false);
    const c = flock.counts(60_000);
    expect(c.shown).toBeGreaterThan(F.count * 0.7);
    expect(c.shown).toBeLessThan(F.count);
  });
  it("the bartender's pour fills the run's piles in turn, each eaten down before his next pour onto it", () => {
    const t0 = 100 * POUR_LOOP + POUR_AT;
    const k = 100 % PILES.length;
    expect(pileSize(k, t0 - 1)).toBe(0);
    expect(pileSize(k, t0 + 1)).toBe(3);
    expect(pileSize(k, t0 + F.pileEatMs / 2)).toBe(2);
    expect(pileSize(k, t0 + F.pileEatMs + 1)).toBe(0);
  });
  it("you near the bar: every bird flies up and away; none back until `scatterAwayMs` after you've gone, then all back over `returnSpreadMs`", () => {
    expect(Flock.near(6.5, 6)).toBe(true); // (the talk squares)
    expect(Flock.near(8, 7)).toBe(false); // (your mark in his challenge)
    expect(Flock.near(4.5, 10)).toBe(false); // (the door)
    const flock = new Flock();
    let t = 50_000;
    for (; t < 50_000 + F.flyMs + 100; t += 16) flock.step(t, true);
    expect(flock.counts(t)).toMatchObject({ shown: 0, flying: 0, fled: F.count });
    for (; t < 50_000 + F.scatterAwayMs - 100; t += 50) flock.step(t, false);
    expect(flock.counts(t)).toMatchObject({ shown: 0, fled: F.count });
    for (; t < 50_000 + F.scatterAwayMs + F.returnSpreadMs + 2 * F.flyMs; t += 50) flock.step(t, false);
    expect(flock.counts(t).fled).toBe(0);
    expect(flock.counts(t).shown).toBeGreaterThan(F.count * 0.6);
  });
});
