import { beforeAll, describe, expect, it, vi } from "vitest";
import { FAREWELL_OUT, FAREWELL_PATH, FLOOR_DOOR, FLOOR_IN, FLOOR_TABLE, FLOOR_YOU, MATE_MARKS, STRANGER_ENTRANCE, STRANGER_FAREWELL, TOWER_FLOOR_FEEL, arrowBlink, bossAt, bossMarks, farewellAt, farewellTimes, floorArrow, floorTimes, mateAt, ownEntrance, piecesAt, upWords, whileShown, type BossNow, type FarewellNow } from "../src/town/shops/tower-floor.ts";
import { loadWords, t as words } from "../src/i18n/index.ts";
import { STRANGER } from "../src/characters/stranger.ts";
import { STRANGER_FAREWELL_LINES, STRANGER_FLOOR_LINES, STRANGER_LINES } from "../src/characters/stranger-lines.ts";
import { SHOP_TOWER_FLOOR_CAM, SHOP_TOWER_FLOOR_LAYOUT, SHOP_TOWER_FLOOR_N, SHOP_TOWER_FLOOR_TABLE_SQUARES, towerFloorPieces } from "../src/town/shops/tower-floor-art.ts";
import { SHOP_TOWER_CLERK_AT, SHOP_TOWER_KEEPER, SHOP_TOWER_LAYOUT, SHOP_TOWER_N, SHOP_TOWER_PIECES, SHOP_TOWER_SHOPKEEPER, SHOP_TOWER_SHOPKEEPER_AT, SHOP_TOWER_SHOP_SIGN } from "../src/town/shops/tower-art.ts";
import { SHOPS } from "../src/town/shops/shops.ts";
import { makeRoom, passArrive, isFloor, walkable, findPath, stepRound, stepsFrom, inAsideRange, inTalkRange, tapTarget, atDoor, type Sq } from "../src/town/shops/room.ts";
import { TABLE_BOARD } from "../src/town/houses/park.ts";
import { keepSeen, newPt, newView, proj, setView } from "../src/town/camera.ts";
import { TOWN_FEEL } from "../src/town/feel.ts";
import KEY_SIZES from "../src/sizes/key-sizes.json" with { type: "json" };

/** The Battle Tower's floor room (PR 11b, Eric, Nov 19): where everyone stands and when, its doors, its floor tiles. */
describe("the tower's floor room", () => {
  const room = makeRoom(SHOP_TOWER_FLOOR_LAYOUT, [], SHOP_TOWER_FLOOR_N);

  it("has two doors: the elevator up (top) and the way down to the lobby (front); you come in at the way down", () => {
    expect(room.passes.map((p) => p.to).sort()).toEqual(["front", "top"]);
    expect(room.exits).toHaveLength(0);
    const at = passArrive(room, "front")!;
    expect(at.r).toBe(SHOP_TOWER_FLOOR_N - 2);
    // (Your mark is a walk away from there, round nothing.)
    expect(walkable(room, FLOOR_YOU.sq.c, FLOOR_YOU.sq.r)).toBe(true);
    expect(findPath(room, at, FLOOR_YOU.sq)).not.toBeNull();
  });

  it("lays every square's floor tile (named floor-, circle- or ring-) and none mirrored (the game ignores flip on floor tiles)", () => {
    const tiles = SHOP_TOWER_FLOOR_LAYOUT.filter((p) => isFloor(p.name));
    expect(tiles).toHaveLength(SHOP_TOWER_FLOOR_N * SHOP_TOWER_FLOOR_N);
    expect(tiles.filter((p) => p.flip)).toEqual([]);
  });

  it("shows the floor's number on its back wall's panels, one picture a floor, and has its elevator open", () => {
    const four = towerFloorPieces(4);
    const fifty = towerFloorPieces(57);
    expect(four["number-panel"]!.id).not.toBe(fifty["number-panel"]!.id);
    expect(towerFloorPieces(57)).toBe(fifty);
    expect(four["elevator-open"]).toBeTruthy();
  });

  it("spreads 1, 2 or 3 bosses' marks across the table's far side, in the room, clear of each other", () => {
    for (const n of [1, 2, 3]) {
      const m = bossMarks(n);
      expect(m).toHaveLength(n);
      for (const p of m) {
        expect(p.r).toBeLessThan(FLOOR_TABLE.r - 1.5);
        expect(p.c).toBeGreaterThan(1);
        expect(p.c).toBeLessThan(SHOP_TOWER_FLOOR_N - 2);
      }
      for (let i = 1; i < n; i++) expect(m[i]!.c - m[i - 1]!.c).toBeGreaterThan(1.5);
    }
    expect(FLOOR_YOU.at.r).toBeGreaterThan(FLOOR_TABLE.r + 1.5);
  });

  it("brings the bosses out one after another, then the board up, then the match; each walks from the elevator's doorway to his mark", () => {
    const t = floorTimes(3, 1, false);
    expect(t.bossGo[1]! - t.bossGo[0]!).toBe(TOWER_FLOOR_FEEL.gapMs);
    expect(t.doorsOpen).toBeLessThan(t.bossGo[0]!);
    expect(t.doorsShut).toBeGreaterThan(t.bossGo[2]!);
    expect(t.board).toBeGreaterThanOrEqual(Math.max(t.youOn, ...t.bossOn));
    expect(t.go).toBeGreaterThan(t.board + TOWER_FLOOR_FEEL.boardMs);
    const b: BossNow = { c: 0, r: 0, a: 0, walking: false };
    expect(bossAt(2, 3, t.bossGo[2]! - 1, t, b).a).toBe(0);
    bossAt(0, 3, t.bossGo[0]!, t, b);
    expect([b.c, b.r, b.walking]).toEqual([FLOOR_DOOR.c, FLOOR_DOOR.r, true]);
    bossAt(0, 3, t.bossOn[0]! + 1, t, b);
    expect([b.c, b.r, b.a, b.walking]).toEqual([bossMarks(3)[0]!.c, bossMarks(3)[0]!.r, 1, false]);
    expect(piecesAt(t.board - 1, t)).toBe(0);
    expect(piecesAt(t.board + TOWER_FLOOR_FEEL.boardMs, t)).toBe(1);
  });

  it("a party (Nov 20): the others walk in after you, one a step apart, to their marks beside yours, walkable and clear of each other; the board waits for them", () => {
    const n = 2;
    const solo = floorTimes(n, 1, false);
    const t = floorTimes(n, 1, false, TOWER_FLOOR_FEEL, 3);
    expect(t.mateGo).toHaveLength(3);
    expect(t.mateGo[0]).toBeGreaterThan(t.youGo);
    expect(t.mateGo[1]! - t.mateGo[0]!).toBe(TOWER_FLOOR_FEEL.stepMs);
    expect(t.board).toBeGreaterThanOrEqual(Math.max(...t.mateOn) + TOWER_FLOOR_FEEL.beatMs);
    expect(t.board).toBeGreaterThanOrEqual(solo.board);
    const out: BossNow = { c: 0, r: 0, a: 0, walking: false };
    for (const [i, m] of MATE_MARKS.entries()) {
      expect(walkable(room, Math.floor(m.c), Math.floor(m.r))).toBe(true);
      expect(Math.hypot(m.c - FLOOR_YOU.at.c, m.r - FLOOR_YOU.at.r)).toBeGreaterThan(0.9);
      expect(mateAt(i, t, t.mateGo[i]! - 1, out)).toMatchObject({ c: FLOOR_IN.c, r: FLOOR_IN.r, a: 0 });
      expect(mateAt(i, t, (t.mateGo[i]! + t.mateOn[i]!) / 2, out).walking).toBe(true);
      expect(mateAt(i, t, t.mateOn[i]!, out)).toMatchObject({ c: m.c, r: m.r, a: 1, walking: false });
      // (Back from a match, or reduced motion: on their marks.)
      expect(mateAt(i, null, 0, out)).toMatchObject({ c: m.c, r: m.r, a: 1 });
    }
    // (Solo: none.)
    expect(solo.mateGo).toEqual([]);
  });

  it("a party's others stand whole on every key size's screen, clear of each other, of you and of the Stranger's way out (Dec 30)", () => {
    // (The room's canvas at each key size as measured in the game: a phone's under its top bar, a computer's between its two side columns.)
    const boxes: Record<string, [number, number]> = { "360x640": [360, 588], "390x844": [390, 792], "430x932": [430, 880], "768x1024": [768, 972], "1024x768": [854, 768], "900x700": [900, 648], "1366x768": [854, 768], "1920x1080": [1368, 1080] };
    const v = newView();
    const pt = newPt();
    for (const s of KEY_SIZES) {
      const size = `${s.width}x${s.height}`;
      const [w, h] = boxes[size]!;
      setView(v, w, h, 0);
      const cam = keepSeen(v, SHOP_TOWER_FLOOR_CAM.x, SHOP_TOWER_FLOOR_CAM.y, FLOOR_YOU.at.c, FLOOR_YOU.at.r, { x: 0, y: 0 });
      for (const m of MATE_MARKS) {
        proj(v, m.c - cam.x, cam.y - m.r, 0, pt);
        const half = 0.3 * TOWN_FEEL.youSquares * pt.k;
        expect(h - pt.y, `${size}: feet over the bottom edge at ${m.c}, ${m.r}`).toBeGreaterThan(0);
        expect(pt.x - half, `${size}: inside the left edge at ${m.c}, ${m.r}`).toBeGreaterThan(0);
        expect(w - pt.x - half, `${size}: inside the right edge at ${m.c}, ${m.r}`).toBeGreaterThan(0);
      }
    }
    const all = [FLOOR_YOU.at, ...MATE_MARKS];
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(a.c - b.c, a.r - b.r)).toBeGreaterThan(1.2);
    const bye = farewellTimes(false);
    const at: FarewellNow = { c: 0, r: 0, a: 1, walking: false, face: 1, line: null };
    for (let ms = 0; ms < bye.end; ms += 50) {
      farewellAt(ms, bye, at);
      for (const m of MATE_MARKS) expect(Math.hypot(m.c - at.c, m.r - at.r), `his way out at ${ms} past ${m.c}, ${m.r}`).toBeGreaterThan(0.8);
    }
  });

  it("the Stranger's own entrance on a floor of his alone (Eric, Nov 27): about 10 s, out of the elevator, his two lines one after the other, then his blades as the pieces come up", () => {
    expect(ownEntrance(["stranger"])).toBe("stranger");
    expect(ownEntrance(["stranger", "clown"])).toBeNull();
    expect(ownEntrance(["clown"])).toBeNull();
    const usual = floorTimes(1, 1, false);
    expect(usual.entrance).toBeUndefined();
    const t = floorTimes(1, 1, false, TOWER_FLOOR_FEEL, 0, "stranger");
    const [first, second] = t.entrance!.say;
    // (He walks out slower than a floor's bosses do; his lines only once everyone's on their marks.)
    expect(t.bossOn[0]! - t.bossGo[0]!).toBeGreaterThan(usual.bossOn[0]! - usual.bossGo[0]!);
    expect(t.doorsShut).toBeGreaterThan(t.bossGo[0]! + STRANGER_ENTRANCE.stepMs);
    expect(first![0]).toBeGreaterThan(Math.max(t.youOn, t.bossOn[0]!));
    expect(first![1] - first![0]).toBe(STRANGER_ENTRANCE.readMs);
    expect(second![0]).toBeGreaterThan(first![1]);
    expect(t.entrance!.draw).toBeGreaterThan(second![1]);
    // (The pieces come up as his blades do; the match once they're out and held.)
    expect(t.board).toBe(t.entrance!.draw);
    expect(t.go).toBeGreaterThanOrEqual(t.entrance!.draw + STRANGER_ENTRANCE.drawMs + STRANGER_ENTRANCE.readyMs);
    expect(t.go).toBeGreaterThan(9000);
    expect(t.go).toBeLessThan(11_000);
    // (His draw's length is his own animation's.)
    expect(STRANGER.anims.draw!.frames.reduce((ms, f) => ms + f.ms, 0)).toBe(STRANGER_ENTRANCE.drawMs);
    // (His floor lines: his alone, short enough for two rows.)
    for (const set of STRANGER_FLOOR_LINES) {
      for (const l of set) {
        expect(l.length).toBeLessThan(48);
        expect(Object.values(STRANGER_LINES).flat()).not.toContain(l);
      }
    }
  });

  it("the Stranger's farewell (Eric, Nov 27): on his mark, his first line, a beat, his turn, round the table's east side clear of it and of your mark, his second line at the way down, then out through it, gone; about 10 s", () => {
    const T = farewellTimes(false);
    const b: FarewellNow = { c: 0, r: 0, a: 0, walking: false, face: 1, line: null };
    const E = STRANGER_FAREWELL;
    expect(T.end).toBeGreaterThan(8000);
    expect(T.end).toBeLessThanOrEqual(10_000);
    // (His lines: Eric's two, short enough for two rows of the bubble at 320 px.)
    expect(STRANGER_FAREWELL_LINES[0]).toEqual(["Don't think that was my real strength.", "I look forward to our next battle."]);
    for (const set of STRANGER_FAREWELL_LINES) for (const l of set) expect(l.length).toBeLessThan(48);
    expect(STRANGER_FLOOR_LINES).toHaveLength(5);
    expect(STRANGER_FAREWELL_LINES).toHaveLength(5);
    // On the boss's mark from the first frame, facing you; his first line, then nothing for about a second, then his turn.
    expect(farewellAt(0, T, b)).toMatchObject({ ...bossMarks(1)[0], a: 1, walking: false, face: 1, line: null });
    expect(farewellAt(E.leadMs + 10, T, b)).toMatchObject({ ...bossMarks(1)[0], line: 0 });
    expect(T.turn - T.say[0]![1]).toBe(E.beatMs);
    expect(farewellAt(T.turn - 1, T, b)).toMatchObject({ ...bossMarks(1)[0], line: null, face: 1, walking: false });
    expect(farewellAt(T.turn + E.turnMs / 2, T, b).face).toBeCloseTo(0, 5);
    expect(farewellAt(T.walk, T, b).face).toBe(-1);
    // His walk: every 50 ms off the table's squares and a square clear of your mark, rows only going down after his first step aside.
    let last = -Infinity;
    for (let t = T.walk; t < T.end; t += 50) {
      farewellAt(t, T, b);
      expect(b.a).toBeGreaterThan(0);
      expect(Math.abs(b.c - FLOOR_TABLE.c) < 1.1 && Math.abs(b.r - FLOOR_TABLE.r) < 1.1, `off the table at ${t}`).toBe(false);
      expect(Math.hypot(b.c - FLOOR_YOU.at.c, b.r - FLOOR_YOU.at.r), `clear of your mark at ${t}`).toBeGreaterThan(1);
      expect(b.r).toBeGreaterThanOrEqual(last - 1e-9);
      last = b.r;
    }
    // His second line as he reaches the way down; out through it over its end, fading; gone after.
    const door = FAREWELL_PATH.at(-1)!;
    expect(farewellAt(T.door, T, b)).toMatchObject({ c: door.c, r: door.r, line: 1, a: 1 });
    expect(T.say[1]![0]).toBeLessThan(T.door);
    expect(farewellAt(T.end - 1, T, b).a).toBeLessThan(0.05);
    expect(farewellAt(T.end, T, b)).toMatchObject({ a: 0, line: null, ...FAREWELL_OUT });
    // (Toward the way down, the room's front door (columns 4-5 of its last row), as far as a phone's view shows him whole: row 8.1.)
    const way = { c: 4.5, r: SHOP_TOWER_FLOOR_N - 1 };
    expect(Math.hypot(FAREWELL_OUT.c - way.c, FAREWELL_OUT.r - way.r)).toBeLessThan(Math.hypot(door.c - way.c, door.r - way.r));
    expect(Math.max(...FAREWELL_PATH.map((p) => p.r), FAREWELL_OUT.r)).toBeLessThanOrEqual(8.1);
    // Reduced motion: on his mark throughout, both lines, then he fades.
    const S = farewellTimes(true);
    for (let t = 0; t < S.end; t += 100) expect(farewellAt(t, S, b)).toMatchObject({ ...bossMarks(1)[0], walking: false });
    expect([farewellAt(S.say[0]![0], S, b).line, farewellAt(S.say[1]![0], S, b).line, farewellAt(S.end, S, b).a]).toEqual([0, 1, 0]);
  });

  it("plays his farewell only while the page shows: hidden, it stops (its end never reached unseen); shown again, from its start", () => {
    // (The review of #1079, 1: a hidden tab's timers run on, and the end's word to the server cleared his farewell before it was seen.)
    vi.useFakeTimers();
    try {
      const page = { hidden: true, f: null as (() => void) | null, addEventListener: (_: string, f: () => void) => void (page.f = f), removeEventListener: () => void (page.f = null) };
      const flip = (hidden: boolean) => ((page.hidden = hidden), page.f?.());
      const T = farewellTimes(false);
      let starts = 0;
      let ends = 0;
      const stop = whileShown(page, () => {
        starts++;
        const id = setTimeout(() => ends++, T.end);
        return () => clearTimeout(id);
      });
      // Hidden from the start: not begun. Shown: from its start; hidden near its end, then long after: never ended.
      vi.advanceTimersByTime(T.end * 2);
      expect([starts, ends]).toEqual([0, 0]);
      flip(false);
      vi.advanceTimersByTime(T.end - 100);
      flip(true);
      vi.advanceTimersByTime(T.end * 3);
      expect([starts, ends]).toEqual([1, 0]);
      // Shown again: again from its start, the whole of it, then its end once.
      flip(false);
      vi.advanceTimersByTime(T.end - 1);
      expect([starts, ends]).toEqual([2, 0]);
      vi.advanceTimersByTime(1);
      expect([starts, ends]).toEqual([2, 1]);
      // Stopped (the room gone): no more watching.
      stop();
      expect(page.f).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("with reduced motion, nobody walks: everyone on their marks from the start, the pieces come up, then the match", () => {
    const t = floorTimes(2, 1, true);
    const b: BossNow = { c: 0, r: 0, a: 0, walking: false };
    for (const i of [0, 1]) {
      bossAt(i, 2, 0, t, b);
      expect([b.c, b.r, b.a, b.walking]).toEqual([bossMarks(2)[i]!.c, bossMarks(2)[i]!.r, 1, false]);
    }
    expect(t.doorsShut).toBe(t.doorsOpen);
    expect(t.go).toBeGreaterThan(t.board);
  });

  beforeAll(() => loadWords(["tower", "town"]));
  it("opens the elevator up only once a floor's won; shut (greyed, why under it) otherwise", () => {
    expect(upWords("won", 4)).toEqual({ word: "Up to floor 5", on: true, note: null });
    expect(upWords("out", 4).on).toBe(false);
    expect(upWords("out", 4).note).toContain("run is over");
    expect(upWords("fight", 4).on).toBe(false);
  });

  // (Eric, Nov 21: "make it so you can't run through the chessboard ... if you just press like up while you're on like near your side of
  // the chessboard, it would just make you run around it." The room as ShopRoom builds it: the table's squares blocked and walked round.)
  const N = SHOP_TOWER_FLOOR_N;
  const solid = makeRoom(SHOP_TOWER_FLOOR_LAYOUT, [], N);
  const round = new Uint8Array(N * N);
  for (const q of SHOP_TOWER_FLOOR_TABLE_SQUARES) solid.blocked[q.r * N + q.c] = round[q.r * N + q.c] = 1;
  const onTable = (s: Sq) => !!round[s.r * N + s.c];
  /** Holding one arrow key (`dc` across, `dr` along the rows) from `from`, `n` steps (or until it stops): every square stood on. */
  const hold = (from: Sq, dc: number, dr: number, n: number): Sq[] => {
    const out = [from];
    for (let i = 0; i < n; i++) {
      const at = out.at(-1)!;
      const s = stepRound(solid, round, at.c, at.r, dc, dr);
      if (!s || !walkable(solid, s.c, s.r)) break;
      expect(Math.abs(s.c - at.c) + Math.abs(s.r - at.r), "one square a step").toBe(1);
      out.push(s);
    }
    return out;
  };

  it("the table is solid, its squares under its drawing; every other square still reachable, your mark and both doors too", () => {
    // (The table's board on the circle's middle, `TABLE_BOARD.half` each way: on the four squares, no other.)
    for (const q of SHOP_TOWER_FLOOR_TABLE_SQUARES) {
      expect(Math.abs(q.c - FLOOR_TABLE.c)).toBeLessThan(0.5 + TABLE_BOARD.half);
      expect(Math.abs(q.r - FLOOR_TABLE.r)).toBeLessThan(0.5 + TABLE_BOARD.half);
    }
    const from = passArrive(solid, "front")!;
    const d = stepsFrom(solid, from);
    const open = makeRoom(SHOP_TOWER_FLOOR_LAYOUT, [], N);
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        if (onTable({ c, r })) expect(walkable(solid, c, r)).toBe(false);
        else if (walkable(open, c, r)) expect(d[r * N + c], `${c},${r} reachable`).toBeGreaterThanOrEqual(0);
      }
    expect(d[FLOOR_YOU.sq.r * N + FLOOR_YOU.sq.c]).toBeGreaterThanOrEqual(0);
    for (const to of ["top", "front"] as const) expect(solid.passes.find((p) => p.to === to)!.inside.some((s) => d[s.r * N + s.c]! >= 0)).toBe(true);
  });

  it("up held from your side walks you round the table (its nearer side) and on north; down, left and right likewise; never onto it", () => {
    const up = hold(FLOOR_YOU.sq, 0, -1, 12);
    expect(up.some(onTable)).toBe(false);
    expect(up.at(-1)!.r, "past the table to the back wall's row").toBe(1);
    // (From column 4 round its west side, the nearer; from column 5 round its east.)
    expect(up.at(-1)!.c).toBe(3);
    expect(hold({ c: 5, r: 7 }, 0, -1, 12).at(-1)!.c).toBe(6);
    // (Down from the far side, and across from either side: round it and on.)
    const down = hold({ c: 4, r: 2 }, 0, 1, 12);
    expect(down.some(onTable)).toBe(false);
    expect(down.at(-1)!.r).toBe(N - 2);
    const right = hold({ c: 2, r: 4 }, 1, 0, 12);
    expect(right.some(onTable)).toBe(false);
    expect(right.at(-1)!.c).toBe(N - 2);
    const left = hold({ c: 7, r: 5 }, -1, 0, 12);
    expect(left.some(onTable)).toBe(false);
    expect(left.at(-1)!.c).toBe(1);
    // (Into a wall, or a room with nothing to walk round: the plain step, as before.)
    expect(stepRound(solid, round, 3, 1, 0, -1)).toEqual({ c: 3, r: 0 });
    expect(stepRound(solid, null, 4, 6, 0, -1)).toEqual({ c: 4, r: 5 });
  });

  it("a tap on the table walks you beside it; one beyond it, round it", () => {
    const t = tapTarget(solid, FLOOR_YOU.sq, 4, 4);
    expect(t.dest && onTable(t.dest)).toBe(false);
    const path = findPath(solid, FLOOR_YOU.sq, { c: 4, r: 2 })!;
    expect(path.some(onTable)).toBe(false);
    expect(path.at(-1)).toEqual({ c: 4, r: 2 });
  });

  it("a floor arrow (Nov 21) after a floor, right in front of the door you go through next, pointing at it; none in a fight", () => {
    expect(floorArrow("fight")).toBeNull();
    const up = floorArrow("won")!;
    const down = floorArrow("out")!;
    expect([up.to, up.dir, down.to, down.dir]).toEqual(["top", -1, "front", 1]);
    for (const a of [up, down]) {
      const inside = solid.passes.find((p) => p.to === a.to)!.inside;
      // (On the floor just inside its door, across its middle: between its two squares.)
      expect(inside.map((s) => s.c).sort()).toEqual([4, 5]);
      expect(a.c).toBe(4.5);
      expect(Math.abs(a.r - inside[0]!.r)).toBeLessThanOrEqual(0.35);
      // (Its whole length, nudged, on the room's floor: never under the door's own picture or the table.)
      const tip = a.r + a.dir * (TOWER_FLOOR_FEEL.arrowLen / 2 + TOWER_FLOOR_FEEL.arrowNudge);
      const tail = a.r - a.dir * (TOWER_FLOOR_FEEL.arrowLen / 2);
      for (const r of [tip, tail]) {
        expect(r).toBeGreaterThan(0.5);
        // (Clear of the front's hem and way in standing up at the last row, which would hide it.)
        expect(r).toBeLessThan(N - 1.4);
        expect(Math.abs(r - FLOOR_TABLE.r)).toBeGreaterThan(1.5);
      }
      expect(atDoor(solid, Math.round(a.c - 0.5), Math.round(a.r), a.to)).toBe(true);
    }
  });

  it("the arrow blinks: full, dimmest and nudged toward its door mid-blink, full again; held full with reduced motion", () => {
    const F = TOWER_FLOOR_FEEL;
    const b = { a: 0, nudge: 0 };
    expect(arrowBlink(0, false, b)).toEqual({ a: 1, nudge: 0 });
    arrowBlink(F.arrowBlinkMs / 2, false, b);
    expect(b.a).toBeCloseTo(F.arrowLow);
    expect(b.nudge).toBeCloseTo(F.arrowNudge);
    expect(arrowBlink(F.arrowBlinkMs, false, b).a).toBeCloseTo(1);
    expect(arrowBlink(F.arrowBlinkMs / 2, true, b)).toEqual({ a: 1, nudge: 0 });
  });
});

/**
 * The lobby's clerk (Eric, Nov 21: "This menu should only be coming up if you click like right in front of the clerk, or if you click on
 * the penguin guy ... but not anywhere else on this floor"): his card shows only on the floor right in front of his counter.
 */
describe("the tower's clerk", () => {
  const def = SHOPS.tower!;
  const lobby = makeRoom(SHOP_TOWER_LAYOUT, def.keeper, SHOP_TOWER_N, undefined, def.talk, null, def.talkAt ?? null, !!def.talkNear);
  const N = SHOP_TOWER_N;

  it("talks only from the three squares under his counter, never anywhere else on the floor", () => {
    expect(def.keeper).toEqual(SHOP_TOWER_KEEPER);
    const talk: string[] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (walkable(lobby, c, r) && inTalkRange(lobby, c, r)) talk.push(`${c},${r}`);
    expect(talk.sort()).toEqual(["1,4", "2,4", "3,4"]);
  });

  it("a tap on him or his counter walks you in front of it; a tap on the floor near him walks you there, no card", () => {
    const from = lobby.start;
    for (const at of [...def.keeper, { c: 2, r: 3 }]) {
      const t = tapTarget(lobby, from, at.c, at.r);
      expect(t.kind).toBe("keeper");
      expect(t.dest!.r).toBe(4);
      expect(inTalkRange(lobby, t.dest!.c, t.dest!.r)).toBe(true);
    }
    // (Eric's screenshot: a tap a few squares out from him, in the old talking range.)
    for (const sq of [
      { c: 5, r: 5 },
      { c: 4, r: 3 },
      { c: 1, r: 5 },
    ]) {
      const t = tapTarget(lobby, from, sq.c, sq.r);
      expect(t).toEqual({ kind: "square", dest: sq });
      expect(inTalkRange(lobby, sq.c, sq.r)).toBe(false);
    }
  });
});

/**
 * The seal's shop (Eric, Dec 5: "another shopkeeper who is on the other side ... he has his little shop there, and then it should say shop
 * above it"): the clerk's mirror across the lobby, his own squares and talk squares, the elevator's way and the clerk's left as they were.
 */
describe("the tower's shopkeeper", () => {
  const def = SHOPS.tower!;
  const a = def.aside!;
  const lobby = makeRoom(SHOP_TOWER_LAYOUT, def.keeper, SHOP_TOWER_N, undefined, def.talk, null, def.talkAt ?? null, !!def.talkNear, a);
  const N = SHOP_TOWER_N;

  it("stands where the art puts him, the clerk's mirror across the room, his tag Shop and his lines in hand", () => {
    expect([a.keeper, a.at]).toEqual([SHOP_TOWER_SHOPKEEPER, SHOP_TOWER_SHOPKEEPER_AT]);
    // (Across the room from the clerk, a little nearer his counter, his tag clear of his sign: tower-art.ts.)
    expect(a.at[0]).toBe(N - 1 - SHOP_TOWER_CLERK_AT[0]);
    expect(a.at[1] > SHOP_TOWER_CLERK_AT[1] && a.at[1] < 3).toBe(true);
    expect(words(a.called)).toBe("Shop");
    expect(a.says.length).toBeGreaterThan(0);
    // (His sign's face fits inside his shelf, and is big enough to write SHOP on.)
    const shelf = SHOP_TOWER_PIECES["shop-shelf"]!;
    const f = SHOP_TOWER_SHOP_SIGN;
    expect(f.x >= 0 && f.y >= 0 && f.x + f.w <= shelf.w && f.y + f.h <= shelf.h && f.w >= 44 && f.h >= 16).toBe(true);
  });

  it("the staff walls (Dec 9): nobody walks behind either counter; the lobby opens its keepers' cards only from a tap", () => {
    expect(def.tapOnly).toBe(true);
    for (const [c, r] of [[1, 1], [2, 1], [3, 1], [1, 2], [8, 2]] as const) expect(walkable(lobby, c, r), `${c},${r}`).toBe(false);
    // (The elevator's alcove between the walls stays open.)
    for (const [c, r] of [[4, 1], [5, 1], [4, 2], [5, 2]] as const) expect(walkable(lobby, c, r), `${c},${r}`).toBe(true);
    // (Every other shop still opens on walk-up: Eric, "you can just keep the other ones like they are".)
    expect(Object.values(SHOPS).filter((s) => s?.tapOnly).map((s) => s!.home)).toEqual(["tower"]);
  });

  it("talks only from the three squares under his counter; the clerk's three stay the clerk's", () => {
    const his: string[] = [];
    const clerk: string[] = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        if (!walkable(lobby, c, r)) continue;
        if (inAsideRange(lobby, c, r)) his.push(`${c},${r}`);
        if (inTalkRange(lobby, c, r)) clerk.push(`${c},${r}`);
      }
    expect([his.sort(), clerk.sort()]).toEqual([["6,4", "7,4", "8,4"], ["1,4", "2,4", "3,4"]]);
  });

  it("a tap on him, his counter or his shelf walks you in front of his counter; the clerk's taps are as before", () => {
    const from = lobby.start;
    for (const at of [...a.keeper, { c: 8, r: 3 }, { c: 6, r: 1 }]) {
      const t = tapTarget(lobby, from, at.c, at.r);
      expect(t.kind).toBe("aside");
      expect(inAsideRange(lobby, t.dest!.c, t.dest!.r)).toBe(true);
    }
    expect(tapTarget(lobby, from, 2, 3).kind).toBe("keeper");
    expect(tapTarget(lobby, from, 6, 5)).toEqual({ kind: "square", dest: { c: 6, r: 5 } });
  });

  it("leaves the way from the door to the elevator and to both counters open", () => {
    for (const to of [{ c: 4, r: 1 }, { c: 5, r: 1 }, ...def.talkAt!, ...a.talkAt]) expect(findPath(lobby, lobby.start, to), `${to.c},${to.r}`).not.toBeNull();
    for (const sq of [...a.keeper, { c: 6, r: 1 }, { c: 7, r: 1 }, { c: 8, r: 1 }, { c: 6, r: 3 }, { c: 7, r: 3 }, { c: 8, r: 3 }]) expect(walkable(lobby, sq.c, sq.r)).toBe(false);
  });
});

/**
 * Its music (Eric, Nov 19): the tower's own theme in its lobby and floor room ("just for when you're idling in the tower"); a floor's
 * battle plays one of its bosses' themes, picked once and kept, avoiding the last floors' ("it doesn't reuse the same one for, 5 or 6 rounds").
 */
describe("the tower's music", () => {
  it("the lobby and the floor room's theme is `tower` (in themes.json, a loop from `pad`, 160 s); walking in, it doesn't play (Nov 23): the town's carries on", async () => {
    const { readFileSync } = await import("node:fs");
    const { TOWER_FLOOR, homeTheme, roomDef, roomMusicFor, roomTheme } = await import("../src/town/shops/shops.ts");
    const { musicPlan } = await import("../src/music.ts");
    const themes = JSON.parse(readFileSync(new URL("../public/music/themes.json", import.meta.url), "utf8"));
    expect([roomTheme(roomDef("tower")!), roomTheme(TOWER_FLOOR), homeTheme("tower")]).toEqual(["tower", "tower", "tower"]);
    // (Eric, Nov 23: "walking into a building no longer triggers the boss's music": ROOM_BOSS_MUSIC off; Nov 28: but the Battle Tower
    // "the moment you walk in, it should switch to its own soundtrack": ROOM_OWN_MUSIC.)
    expect([roomMusicFor(roomDef("tower")!), roomMusicFor(TOWER_FLOOR)]).toEqual(["tower", "tower"]);
    expect(musicPlan(themes, "tower", 0)).toMatchObject({ intro: null, loop: { name: "tower-loop", offset: 0.5, loopStart: 0.5, loopEnd: 160.5 } });
  });

  it("a floor's battle: one of its bosses' themes, kept (a reload too), avoiding the last floors', else the least recent", async () => {
    const { FloorPlay, pickFloorTheme, readKept, recentFloorThemes } = await import("../src/tower.ts");
    const has = (id: string) => id !== "nomusic";
    // (Not a recent one; none fresh: the least recently played; no boss with a theme: none.)
    expect(pickFloorTheme(["grex", "zebra", "moo"], ["grex", "zebra"], has, () => 0)).toBe("moo");
    expect(pickFloorTheme(["grex", "zebra"], ["zebra", "pig", "grex"], has, () => 0.99)).toBe("zebra");
    expect(pickFloorTheme(["nomusic", "grex"], [], has, () => 0)).toBe("grex");
    expect(pickFloorTheme(["nomusic"], [], has)).toBeNull();
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    try {
      const play = new FloorPlay({ v: 1, fight: "f1", floor: 3, bosses: ["grex", "zebra"], settings: {}, beaten: [] }, 0);
      expect(play.music(null)).toBeNull(); // (themes.json not read yet: no pick yet)
      const pick = play.music(has)!;
      expect(["grex", "zebra"]).toContain(pick);
      // (The same for the whole match, whatever is asked after, and after a reload.)
      expect(play.music(() => false)).toBe(pick);
      expect(new FloorPlay(readKept(store.get("brc.tower.solo")!)!, 0).music(has)).toBe(pick);
      expect(recentFloorThemes()).toEqual([pick]);
      // (The next floor with the same bosses plays the other.)
      const next = new FloorPlay({ v: 1, fight: "f2", floor: 4, bosses: ["grex", "zebra"], settings: {}, beaten: [] }, 0);
      expect(next.music(has)).toBe(pick === "grex" ? "zebra" : "grex");
      // (Only the last MUSIC.towerRecent are remembered.)
      for (const [i, b] of ["a", "b", "c", "d", "e", "f"].entries()) new FloorPlay({ v: 1, fight: `g${i}`, floor: 5, bosses: [b], settings: {}, beaten: [] }, 0).music(has);
      expect(recentFloorThemes()).toEqual(["b", "c", "d", "e", "f"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
