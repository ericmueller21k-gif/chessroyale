import { describe, expect, it } from "vitest";
import { N, forEachSquare, keepSeen, newPt, newView, pickSquare, proj, rowsInView, setView, tableLift, wrapF, wrapI, type TableLift } from "../src/town/camera.ts";
import { TOWN_FEEL } from "../src/town/feel.ts";
import { TABLE_BOARD } from "../src/town/houses/park.ts";
import { SHOP_PAWNSHOP_CAM, SHOP_PAWNSHOP_LAYOUT, SHOP_PAWNSHOP_N } from "../src/town/shops/pawnshop-art.ts";
import { SHOP_RECLUSE_CAM, SHOP_RECLUSE_LAYOUT, SHOP_RECLUSE_N } from "../src/town/shops/recluse-art.ts";
import { makeRoom, walkable as inRoom } from "../src/town/shops/room.ts";
import { SHOP_TOWER_CAM, SHOP_TOWER_LAYOUT, SHOP_TOWER_N } from "../src/town/shops/tower-art.ts";
import { SHOP_TOWER_FLOOR_CAM, SHOP_TOWER_FLOOR_LAYOUT, SHOP_TOWER_FLOOR_N } from "../src/town/shops/tower-floor-art.ts";
import { SHOP_ZEBRA_BACK_CAM as DOUGH, SHOP_ZEBRA_BACK_LAYOUT, SHOP_ZEBRA_BACK_MARKS, SHOP_ZEBRA_BACK_N } from "../src/town/shops/zebra-art.ts";
import { HOMES, START, ease, findPath, walkable } from "../src/town/world.ts";

/** The town square's camera (src/town/camera.ts): pure projection math, on a phone's box and a computer's. */
const BOXES = [
  ["phone", 390, 792],
  ["computer", 1440, 848],
] as const;

describe("town square camera", () => {
  it.each(BOXES)("a square at the focus projects to the box's middle column (%s)", (_, W, H) => {
    const v = newView();
    setView(v, W, H, 0);
    const p = newPt();
    expect(proj(v, 0, 0, 0, p)).toBe(true);
    expect(p.x).toBeCloseTo(W / 2, 6);
    expect(p.y).toBeGreaterThan(H * 0.4);
    expect(p.y).toBeLessThan(H);
    // ... and the horizon sits about a fifth of the way down the box (the prototype's camera).
    expect(v.hy / H).toBeGreaterThan(0.15);
    expect(v.hy / H).toBeLessThan(0.3);
  });

  it.each(BOXES)("a chess table's board fits its picture anywhere on the screen, near the camera too (Oct 28, Eric's warped boards) (%s)", (shape, W, H) => {
    const p = newPt();
    const q = newPt();
    const L: TableLift = { dz: 0, top: 0, thick: 0, grow: 0 };
    let moved = 0;
    for (const zoom of [0, 0.5, 1])
      for (let dz = -8; dz <= 12; dz += 0.25)
        for (const dx of [-3, -1, 0, 2.5]) {
          const v = newView();
          setView(v, W, H, zoom);
          // (Only tables whose foot is on the screen or just under it.)
          if (!proj(v, dx, dz, 0, p) || p.y > H + 60 || p.y < 0) continue;
          expect(tableLift(v, dx, dz, TABLE_BOARD.top, TABLE_BOARD.thick, L)).toBe(true);
          // Never drawn more than tableBoardGrow times its foot's scale (the warp: 1.5 to 2.5 and more).
          expect(L.grow).toBeLessThanOrEqual(TOWN_FEEL.tableBoardGrow);
          // Where the true lift fits (the usual rows), it's what it always was: worked out where the table stands, its top
          // the picture's pixels through the lift's pixels a unit there.
          const lifts = proj(v, dx, dz, 1, q) && p.y - q.y > 0;
          const top = (TABLE_BOARD.top * (p.k / TOWN_FEEL.housePxPerSquare)) / (p.y - q.y);
          if (lifts && proj(v, dx, dz, top, q) && q.k / p.k <= TOWN_FEEL.tableBoardGrow) {
            expect(L.dz).toBe(dz);
            expect(L.top).toBe(top);
          } else {
            expect(L.dz).toBeGreaterThan(dz);
            moved++;
          }
        }
    // The phone's camera has such rows low on its screen; the computer's doesn't.
    if (shape === "phone") expect(moved).toBeGreaterThan(0);
    else expect(moved).toBe(0);
  });

  it("the world wraps both ways", () => {
    expect(wrapI(-1)).toBe(N - 1);
    expect(wrapI(N)).toBe(0);
    expect(wrapI(3 * N + 5)).toBe(5);
    expect(wrapF(N - 1)).toBe(-1);
    expect(wrapF(-(N - 1))).toBe(1);
    expect(wrapF(N / 2 + 2)).toBe(-N / 2 + 2);
    // A square just across the seam is drawn next to the focus, not a whole world away.
    const v = newView();
    setView(v, 390, 792, 0);
    const a = newPt();
    const b = newPt();
    proj(v, wrapF(N - 1 - 0), wrapF(0 - 0), 0, a); // the square one to the left of column 0, seen from column 0
    proj(v, -1, 0, 0, b);
    expect(a.x).toBeCloseTo(b.x, 6);
  });

  it.each(BOXES)("a tap on a drawn square picks that square, wherever the camera is (%s)", (_, W, H) => {
    const v = newView();
    setView(v, W, H, 0);
    const p = newPt();
    for (const [camX, camY] of [
      [20, 10],
      [0.3, 39.6],
      // (Across the east-west wrap; the street town doesn't wrap north-south: near its south edge, inside it.)
      [53.6, 3.4],
    ] as const) {
      let checked = 0;
      for (const [dc, dr] of [
        [0, 0],
        [0, 3],
        [-2, 5],
        [1, 8],
        [0, -2],
      ] as const) {
        const c = wrapI(Math.round(camX) + dc);
        const r = wrapI(Math.round(camY) + dr);
        // The square's middle on screen, then a tap there.
        if (!proj(v, wrapF(c - camX), wrapF(r - camY), 0, p) || p.y > H || p.y < v.hy) continue;
        expect(pickSquare(v, camX, camY, p.x, p.y), `square ${c},${r} from ${camX},${camY}`).toEqual({ c, r });
        checked++;
      }
      expect(checked).toBeGreaterThanOrEqual(4);
    }
    // The sky picks nothing.
    expect(pickSquare(v, 20, 10, W / 2, 2)).toBeNull();
  });

  it("far squares shrink", () => {
    const v = newView();
    setView(v, 390, 792, 0);
    const p = newPt();
    let last = Infinity;
    for (let dz = -2; dz <= 10; dz++) {
      expect(proj(v, 0, dz, 0, p)).toBe(true);
      expect(p.k).toBeLessThan(last);
      last = p.k;
    }
    // Every drawn square is smaller the farther its row.
    const widths = new Map<number, number>();
    forEachSquare(v, 20, 10, true, (_c, _r, _cu, ru, q) => void widths.set(ru, q[4]! - q[6]!));
    const rows = [...widths.keys()].sort((a, b) => a - b);
    for (let i = 1; i < rows.length; i++) expect(widths.get(rows[i]!)!).toBeLessThan(widths.get(rows[i - 1]!)!);
  });

  it.each(BOXES)("zooming out shows more rows (%s)", (_, W, H) => {
    const v = newView();
    setView(v, W, H, 0);
    const near = rowsInView(v);
    setView(v, W, H, 1);
    const far = rowsInView(v);
    expect(near).toBeGreaterThanOrEqual(10);
    expect(far).toBeGreaterThan(near + 2);
  });

  it("the box's shape blends the phone's camera and the computer's", () => {
    const v = newView();
    setView(v, 390, 792, 0);
    expect(v.P.h).toBeCloseTo(9.3);
    setView(v, 1440, 848, 0);
    expect(v.P.h).toBeCloseTo(7.8);
    setView(v, 800, 800, 0);
    expect(v.P.h).toBeGreaterThan(7.8);
    expect(v.P.h).toBeLessThan(9.3);
  });
});

describe("town square walking", () => {
  it("a path walks around a home", () => {
    const ginger = HOMES.find((h) => h.id === "gingerbread")!;
    // From the start to Ginger Igloo's door square: round the buildings, never through one (the street town's: its door on the sidewalk).
    const goal = ginger.door;
    const path = findPath(START, (c, r) => c === goal.c && r === goal.r, walkable)!;
    expect(path.at(-1)).toEqual(goal);
    for (const s of path) expect(walkable(s.c, s.r)).toBe(true);
    for (let i = 1; i < path.length; i++) expect(Math.abs(wrapF(path[i]!.c - path[i - 1]!.c)) + Math.abs(wrapF(path[i]!.r - path[i - 1]!.r))).toBe(1);
  });

  it("an eased first or last step meets the even steps at the same speed (no jolt between squares)", () => {
    const d = 1e-4;
    for (const a of [0, 0.5, 1]) {
      // A first step ends at full speed; a last one starts at it; each starts at 0 and ends at 1.
      expect((ease(1, true, false, a) - ease(1 - d, true, false, a)) / d).toBeCloseTo(1, 2);
      expect((ease(d, false, true, a) - ease(0, false, true, a)) / d).toBeCloseTo(1, 2);
      for (const [f, l] of [
        [true, true],
        [true, false],
        [false, true],
        [false, false],
      ] as const) {
        expect(ease(0, f, l, a)).toBe(0);
        expect(ease(1, f, l, a)).toBeCloseTo(1, 9);
      }
    }
  });

  // (Dec 24: on a computer, the front row of the tower's lobby was drawn 100 px under the screen's edge, you on it.)
  it.each([
    ["the tower's lobby", SHOP_TOWER_LAYOUT, SHOP_TOWER_N, SHOP_TOWER_CAM],
    ["a tower floor", SHOP_TOWER_FLOOR_LAYOUT, SHOP_TOWER_FLOOR_N, SHOP_TOWER_FLOOR_CAM],
    ["the shop", SHOP_PAWNSHOP_LAYOUT, SHOP_PAWNSHOP_N, SHOP_PAWNSHOP_CAM],
    ["the walk-up's top room", SHOP_RECLUSE_LAYOUT, SHOP_RECLUSE_N, SHOP_RECLUSE_CAM],
    ["Don Dough's room", SHOP_ZEBRA_BACK_LAYOUT, SHOP_ZEBRA_BACK_N, { x: SHOP_ZEBRA_BACK_MARKS.table[0] - DOUGH.west, y: SHOP_ZEBRA_BACK_MARKS.table[1] + DOUGH.south }],
  ] as const)("a room's fixed camera (%s) moves only as far as keeps you on screen, on every square and every size", (_, layout, n, cam) => {
    const room = makeRoom(layout, [], n);
    const p = newPt();
    const to = { x: 0, y: 0 };
    for (const [W, H] of [[360, 588], [390, 612], [390, 792], [768, 972], [1024, 716], [900, 700], [768, 800], [1100, 1080]] as const) {
      const v = newView();
      setView(v, W, H, 0);
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          if (!inRoom(room, c, r)) continue;
          const where = `${c},${r} at ${W} x ${H}`;
          keepSeen(v, cam.x, cam.y, c, r, to);
          expect(proj(v, c - to.x, to.y - r, 0, p), where).toBe(true);
          expect(p.y, `your foot, ${where}`).toBeLessThanOrEqual(H - 7);
          expect(Math.min(p.x, W - p.x), `your sides, ${where}`).toBeGreaterThan(0.38 * p.k);
          if (proj(v, c - cam.x, cam.y - r, 0, p) && p.y < H - 8 && Math.min(p.x, W - p.x) > 0.4 * p.k) expect(to, `it stays put, ${where}`).toEqual({ x: cam.x, y: cam.y });
        }
    }
  });
});
