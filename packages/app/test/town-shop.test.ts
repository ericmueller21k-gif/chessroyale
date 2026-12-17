import { describe, expect, it } from "vitest";
import { BOARD_SKINS, SHOP, boardFrame, boardItemId, boardVars } from "@chessroyale/core";
import { SHOP_PAWNSHOP_LAYOUT, SHOP_PAWNSHOP_N, SHOP_PAWNSHOP_SHOPPERS } from "../src/town/shops/pawnshop-art.ts";
import { findPath, inAsideRange, inTalkRange, makeRoom, stepsFrom, tapTarget, walkable } from "../src/town/shops/room.ts";
import { TOWN_SHOP, roomDef } from "../src/town/shops/shops.ts";
import { boardRows } from "../src/town/BoardKeeper.tsx";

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
    expect([TOWN_SHOP.kid, TOWN_SHOP.name, TOWN_SHOP.crate, TOWN_SHOP.title]).toEqual(["pawnkeeper", "Boards", null, "Shop"]);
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

  it("his twelve boards, the seven rank boards first; each its price from the settings (basic 150, rank 400 for now)", () => {
    const rows = boardRows({ coins: 0, owned: [], worn: null, peak: null, guest: false });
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
    ]);
    expect(rows.map((r) => r.price)).toEqual([...Array(7).fill(SHOP.boards.rank), ...Array(5).fill(SHOP.boards.basic)]);
  });

  it("each row's state and line: buy, short of coins, a rank not reached, yours (Put on), on your board (✓ On), a guest", () => {
    const rows = boardRows({ coins: 420, owned: [boardItemId("walnut"), boardItemId("slate")], worn: boardItemId("slate"), peak: "Paragon", guest: false });
    expect(row(rows, "gold-board")).toMatchObject({ state: "buy", line: "Gold's colors" });
    expect(row(rows, "paragon-board")).toMatchObject({ state: "buy" });
    expect(row(rows, "illustrious-board")).toMatchObject({ state: "rank", line: "Reach Illustrious to buy" });
    expect(row(rows, "walnut")).toMatchObject({ state: "on", line: "Yours" });
    expect(row(rows, "slate")).toMatchObject({ state: "worn", line: "On your board" });
    expect(row(rows, "lagoon")).toMatchObject({ state: "buy", line: "A basic board" });
    const poor = boardRows({ coins: 40, owned: [], worn: null, peak: null, guest: false });
    expect(row(poor, "walnut")).toMatchObject({ state: "short", line: `You need ${SHOP.boards.basic - 40} more coins` });
    const guest = boardRows({ coins: 0, owned: [], worn: null, peak: null, guest: true });
    expect(guest.every((r) => r.state === "guest" && r.line === "Make a free account to buy")).toBe(true);
  });

  it("each board's colors are its stylesheet colors: its two squares, its own last move, its ink at 0.5 for the dots, its frame a blend of its two colors", () => {
    for (const b of BOARD_SKINS) {
      const v = boardVars(b);
      expect([v["--sq-light"], v["--sq-dark"], v["--sq-last"], v["--sq-dot"]]).toEqual([b.light, b.dark, b.last, `rgba(${b.ink}, 0.5)`]);
      // Its frame: a soft blend of its own two colors going around it (Eric, Dec 12): dark at the corners, mostly light between.
      expect(v["--sq-edge"]).toMatch(new RegExp(`^conic-gradient\\(from 45deg, ${b.dark}, (#[0-9a-f]{6}), ${b.dark}, \\1, ${b.dark}\\)$`));
    }
    // (Walnut's: its dark at the corners, 70% its light and 30% its dark between.)
    expect(boardFrame(BOARD_SKINS.find((b) => b.id === "walnut")!)).toBe("conic-gradient(from 45deg, #b58863, #dec19c, #b58863, #dec19c, #b58863)");
  });
});
