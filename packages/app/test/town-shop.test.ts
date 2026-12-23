import { beforeAll, describe, expect, it } from "vitest";
import { loadWords } from "../src/i18n/index.ts";
import { BOARD_SKINS, SHOP, boardFrame, boardItemId, boardVars } from "@chessroyale/core";
import { SHOP_PAWNSHOP_LAYOUT, SHOP_PAWNSHOP_N, SHOP_PAWNSHOP_SHOPPERS } from "../src/town/shops/pawnshop-art.ts";
import { findPath, inAsideRange, inTalkRange, makeRoom, stepsFrom, tapTarget, walkable } from "../src/town/shops/room.ts";
import { TOWN_SHOP, keeperName, roomDef } from "../src/town/shops/shops.ts";
import { boardRows } from "../src/town/BoardKeeper.tsx";

beforeAll(() => loadWords(["town"]));

/**
 * The town shop (Dec 12; docs/decisions/2026-12-12-town-shop-boards.md): the board keeper's room behind the shop's door (its squares as
 * the art lays them out) and his list's rows (BoardKeeper.tsx `boardRows`: what each board's row says and offers).
 */
const N = SHOP_PAWNSHOP_N;
// (With its second keeper since Dec 17, the walrus at his forge, as the room makes it: ShopRoom.tsx.)
const room = makeRoom(SHOP_PAWNSHOP_LAYOUT, TOWN_SHOP.keeper, N, undefined, TOWN_SHOP.talk, null, TOWN_SHOP.talkAt ?? null, !!TOWN_SHOP.talkNear, TOWN_SHOP.aside ?? null);

describe("the town shop's room", () => {
  it("is the shop's door's room: the board keeper (the polar bear), his card \"Boards\", no crate, no boss to fight", () => {
    expect(roomDef("shop")).toBe(TOWN_SHOP);
    expect(roomDef("shop", "back")).toBeNull();
    expect([TOWN_SHOP.kid, keeperName(TOWN_SHOP), TOWN_SHOP.crate, TOWN_SHOP.title]).toEqual(["pawnkeeper", "Boards", null, "Shop"]);
  });

  it("every square you can stand on is reachable from the door, round the shoppers; the counter, the stalls, the tables and the plinths are solid", () => {
    const shoppers = new Set(SHOP_PAWNSHOP_SHOPPERS.map((s) => `${s.c},${s.r}`));
    const d = stepsFrom(room, room.start);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (walkable(room, c, r) && !shoppers.has(`${c},${r}`)) expect(d[r * N + c], `${c},${r}`).toBeGreaterThanOrEqual(0);
    for (const [c, r] of [[3, 3], [6, 3], [1, 2], [8, 2], [3, 6], [6, 6], [2, 6], [7, 6], [1, 8], [8, 8], [4, 2]] as const) expect(walkable(room, c, r), `${c},${r}`).toBe(false);
  });

  it("the walrus (Dec 17): his squares before his forge are solid; a tap on him walks you to the squares under him, where you talk to him", () => {
    for (const [c, r] of [[7, 2], [8, 2], [7, 1], [8, 1]] as const) expect(walkable(room, c, r), `${c},${r}`).toBe(false);
    const t = tapTarget(room, room.start, 8, 2);
    expect(t.kind).toBe("aside");
    expect(findPath(room, room.start, t.dest!)).not.toBeNull();
    for (const c of [7, 8]) expect(inAsideRange(room, c, 3), `${c},3`).toBe(true);
  });

  it("you talk to him from the four squares under his counter; a tap on him walks you there", () => {
    for (const c of [3, 4, 5, 6]) expect(inTalkRange(room, c, 4), `${c},4`).toBe(true);
    for (const [c, r] of [[2, 4], [7, 4], [4, 5]] as const) expect(inTalkRange(room, c, r), `${c},${r}`).toBe(false);
    const t = tapTarget(room, room.start, 4, 2);
    expect(t.kind).toBe("keeper");
    expect(findPath(room, room.start, t.dest!)).not.toBeNull();
  });
});

describe("the board keeper's list", () => {
  const row = (rows: ReturnType<typeof boardRows>, id: string) => rows.find((r) => r.board.id === id)!;

  it("his fifteen boards, the seven rank boards first, the three winter boards last (Dec 19); each its price from the settings (basic 150, rank 400 for now)", () => {
    const rows = boardRows({ coins: 0, owned: [], worn: null, peak: null, santa: false, guest: false });
    expect(rows.map((r) => r.board.name)).toEqual([
      "Gold Board",
      "Paragon Board",
      "Illustrious Board",
      "Sublime Board",
      "Radiant Board",
      "Pearlescent Board",
      "Transcendent Board",
      "Walnut",
      "Slate",
      "Lagoon",
      "Blossom",
      "Graphite",
      "Peppermint",
      "Snow",
      "Cranberry",
    ]);
    expect(rows.map((r) => r.price)).toEqual([...Array(7).fill(SHOP.boards.rank), ...Array(8).fill(SHOP.boards.basic)]);
  });

  it("each row's state and line: buy, short of coins, a rank not reached, yours (Put on), on your board (✓ On), a guest", () => {
    const rows = boardRows({ coins: 420, owned: [boardItemId("walnut"), boardItemId("slate")], worn: boardItemId("slate"), peak: "Paragon", santa: false, guest: false });
    expect(row(rows, "gold-board")).toMatchObject({ state: "buy", line: "Gold's colors" });
    expect(row(rows, "paragon-board")).toMatchObject({ state: "buy" });
    expect(row(rows, "illustrious-board")).toMatchObject({ state: "rank", line: "Reach Illustrious to buy" });
    expect(row(rows, "walnut")).toMatchObject({ state: "on", line: "Yours" });
    expect(row(rows, "slate")).toMatchObject({ state: "worn", line: "On your board" });
    expect(row(rows, "lagoon")).toMatchObject({ state: "buy", line: "A basic board" });
    const poor = boardRows({ coins: 40, owned: [], worn: null, peak: null, santa: false, guest: false });
    expect(row(poor, "walnut")).toMatchObject({ state: "short", line: `You need ${SHOP.boards.basic - 40} more coins` });
    const guest = boardRows({ coins: 0, owned: [], worn: null, peak: null, santa: false, guest: true });
    expect(guest.filter((r) => !r.board.unlock).every((r) => r.state === "guest" && r.line === "Make a free account to buy")).toBe(true);
  });

  it("the winter boards (Dec 19): greyed with how to unlock them until you've beaten Santa, whatever your rank or coins; then as any basic board", () => {
    const winter = ["peppermint", "snow", "cranberry"];
    const LOCKED = { state: "dungeon", line: "Complete the Holiday Dungeon to unlock" };
    for (const a of [
      { coins: 5000, owned: [], worn: null, peak: "Transcendent", santa: false, guest: false },
      { coins: 0, owned: [], worn: null, peak: null, santa: false, guest: true },
    ])
      for (const id of winter) expect(row(boardRows(a), id), id).toMatchObject(LOCKED);
    const open = boardRows({ coins: 420, owned: [boardItemId("snow")], worn: null, peak: null, santa: true, guest: false });
    expect(row(open, "peppermint")).toMatchObject({ state: "buy", line: "A winter board", price: SHOP.boards.basic });
    expect(row(open, "snow")).toMatchObject({ state: "on", line: "Yours" });
    expect(row(boardRows({ coins: 40, owned: [], worn: null, peak: null, santa: true, guest: false }), "cranberry")).toMatchObject({ state: "short" });
    expect(row(boardRows({ coins: 0, owned: [], worn: null, peak: null, santa: true, guest: true }), "cranberry")).toMatchObject({ state: "guest" });
  });

  it("each board's colors are its stylesheet colors: its two squares, its own last move, its ink at 0.5 for the dots, its frame a blend of its two colors (a winter board's, its lights)", () => {
    for (const b of BOARD_SKINS) {
      const v = boardVars(b);
      expect([v["--sq-light"], v["--sq-dark"], v["--sq-last"], v["--sq-dot"]]).toEqual([b.light, b.dark, b.last, `rgba(${b.ink}, 0.5)`]);
      // (The winter boards' frame is the lights, Dec 19: core crates.test.ts, "the board keeper's winter boards".)
      if (b.edge) {
        expect(v["--sq-edge"]).toBe(b.edge.image);
        continue;
      }
      // Its frame: a soft blend of its own two colors going around it (Eric, Dec 12): dark at the corners, mostly light between.
      expect(v["--sq-edge"]).toMatch(new RegExp(`^conic-gradient\\(from 45deg, ${b.dark}, (#[0-9a-f]{6}), ${b.dark}, \\1, ${b.dark}\\)$`));
    }
    // (Walnut's: its dark at the corners, 70% its light and 30% its dark between.)
    expect(boardFrame(BOARD_SKINS.find((b) => b.id === "walnut")!)).toBe("conic-gradient(from 45deg, #b58863, #dec19c, #b58863, #dec19c, #b58863)");
  });
});

describe("out front (Dec 17): the shop on the map, its BIG SALE sign and its sign pawn", () => {
  it("the minimap draws the shop's lot as a home's block, and the large map's shop bag sits on it", async () => {
    const { MAP_SHOP, shopPoint, mapPoint, MAP_W, MAP_H } = await import("../src/town/minimap.ts");
    const { SHOP_PLACE } = await import("../src/town/world.ts");
    expect(MAP_SHOP?.look?.store).toBe(true);
    const s = 4;
    const at = { x: 0, y: 0 };
    shopPoint(s, at);
    const door = { x: 0, y: 0 };
    mapPoint(SHOP_PLACE!.door.c, SHOP_PLACE!.door.r, s, door);
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(MAP_W * s);
    expect(at.y).toBeLessThan(MAP_H * s);
    // (Over its door, a square or two north of it.)
    expect(Math.abs(at.x - door.x)).toBeLessThan(1.5 * s);
    expect(door.y - at.y).toBeGreaterThan(0);
    expect(door.y - at.y).toBeLessThan(3 * s);
  });

  it("the sign stands on the sidewalk before the shop, west of its door, walked round as a lamp is; the door stays open", async () => {
    const { PROPS, SALE_SIGN_PROP, SHOP_PLACE, onShop, walkable } = await import("../src/town/world.ts");
    const sign = PROPS[SALE_SIGN_PROP]!;
    const s = SHOP_PLACE!;
    expect(sign.kind).toBe("sign");
    expect(sign.r).toBe(s.door.r);
    expect(sign.c).not.toBe(s.door.c);
    expect(onShop(sign.c, sign.r)).toBe(true);
    expect(walkable(sign.c, sign.r)).toBe(false);
    expect(walkable(s.door.c, s.door.r)).toBe(true);
  });

  it("the sign pawn paces the shop's width both ways, rests between walks, and tosses his sign every 10 to 20 s or so", async () => {
    const { ShopPenguin, newPenguinPose, PENGUIN_BODY_PX } = await import("../src/town/shop-penguin.ts");
    const { PENGUIN_BODY } = await import("../src/characters/sidekicks/shoppenguin.ts");
    const { TOWN_W, wrapF } = await import("../src/town/camera.ts");
    const { TOWN_FEEL } = await import("../src/town/feel.ts");
    expect(PENGUIN_BODY_PX).toBe(PENGUIN_BODY);
    const x0 = 52;
    const x1 = 55.4;
    const pg = new ShopPenguin(x0, x1, 38.9, 1540);
    const p = newPenguinPose();
    const ways = new Set<number>();
    const tricks: number[] = [];
    let last = "";
    let lastX = NaN;
    for (let t = 0; t <= 180_000; t += 16) {
      pg.at(t, p);
      expect(p.y).toBe(38.9);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(TOWN_W);
      // (Within his ends, the town wrapping past its east edge.)
      const off = wrapF(p.x - x0);
      expect(off).toBeGreaterThanOrEqual(-1e-9);
      expect(off).toBeLessThanOrEqual(x1 - x0 + 1e-9);
      if (p.anim === "walk") {
        ways.add(p.facing);
        // (Smooth: never more than a frame's pace at once.)
        if (!Number.isNaN(lastX)) expect(Math.abs(wrapF(p.x - lastX))).toBeLessThanOrEqual((TOWN_FEEL.penguinPace * 16) / 1000 + 1e-9);
      }
      if (p.anim === "wave" && last !== "wave") tricks.push(t);
      // (A trick is played from its start, standing still.)
      if (p.anim === "wave" && last === "wave") expect(Math.abs(wrapF(p.x - lastX))).toBeLessThan(1e-9);
      last = p.anim;
      lastX = p.x;
    }
    expect([...ways].sort()).toEqual([-1, 1]);
    expect(tricks.length).toBeGreaterThanOrEqual(7);
    const legMs = ((x1 - x0) / TOWN_FEEL.penguinPace) * 1000;
    for (let i = 1; i < tricks.length; i++) {
      const gap = tricks[i]! - tricks[i - 1]!;
      expect(gap).toBeGreaterThanOrEqual(TOWN_FEEL.penguinTrickMs[0]);
      expect(gap).toBeLessThanOrEqual(TOWN_FEEL.penguinTrickMs[1] + legMs + TOWN_FEEL.penguinStopMs[1] + 1540);
    }
  });
});
