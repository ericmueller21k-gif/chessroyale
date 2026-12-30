import { expect } from "@playwright/test";
import { test } from "./helpers.ts";
import { BOARD_SEL, soloFromHome } from "./helpers.ts";
const FEN = "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 6 8";
test("castling registers by tap-tap and by drag", async ({ page }, info) => {
  await page.goto("/?debug&mode=classic");
  await soloFromHome(page);
  await page.waitForFunction(() => (window as any).match?.phase.kind === "play", null, { timeout: 20000 });
  await page.evaluate((fen) => {
    const m = (window as any).match;
    clearTimeout(m.timer);
    (window as any).picked = [];
    m.submit = (mv: string) => (window as any).picked.push(mv);
    m.hint = [{ move: "e1g1", san: "O-O", expected: 0.55 }, { move: "a2a3", san: "a3", expected: 0.52 }, { move: "h2h3", san: "h3", expected: 0.51 }];
    const board = { id: 99, generation: 0, ply: 30, fen, lastMove: null, openingName: "Castle test", recent: [], recentFrom: fen, history: [] };
    m.set({ kind: "play", board, startsAt: Date.now() - 1, deadline: Date.now() + 60000, allowedMs: 60000 });
  }, FEN);
  await page.waitForTimeout(500);
  const wrap = page.locator(`.board-area ${BOARD_SEL.wrap}`).first();
  const box = (await wrap.boundingBox())!;
  const at = (sq: string) => ({ x: box.x + (sq.charCodeAt(0) - 97 + 0.5) * box.width / 8, y: box.y + (8 - Number(sq[1]) + 0.5) * box.height / 8 });
  // Tap-tap castling.
  await page.mouse.click(at("e1").x, at("e1").y);
  await page.mouse.click(at("g1").x, at("g1").y);
  await page.waitForTimeout(300);
  const tap = await page.evaluate(() => (window as any).picked);
  console.log(info.project.name, "tap:", JSON.stringify(tap));
  expect(tap).toEqual(["e1g1"]);
  // Drag castling, on a fresh board.
  await page.evaluate((fen) => {
    const m = (window as any).match;
    (window as any).picked = [];
    const board = { id: 98, generation: 0, ply: 30, fen, lastMove: null, openingName: "Castle test", recent: [], recentFrom: fen, history: [] };
    m.set({ kind: "play", board, startsAt: Date.now() - 1, deadline: Date.now() + 60000, allowedMs: 60000 });
  }, FEN);
  await page.waitForTimeout(500);
  await page.mouse.move(at("e1").x, at("e1").y);
  await page.mouse.down();
  await page.mouse.move(at("f1").x, at("f1").y, { steps: 5 });
  await page.mouse.move(at("g1").x, at("g1").y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const drag = await page.evaluate(() => (window as any).picked);
  console.log(info.project.name, "drag:", JSON.stringify(drag));
  expect(drag).toEqual(["e1g1"]);
  // The king onto its own rook castles too (Dec 30), either way, by click-click and by drag.
  for (const [i, rook, castled] of [[0, "h1", "e1g1"], [1, "a1", "e1c1"]] as const) {
    for (const how of ["tap", "drag"]) {
      await page.evaluate(([fen, id]) => {
        const m = (window as any).match;
        (window as any).picked = [];
        const board = { id, generation: 0, ply: 30, fen, lastMove: null, openingName: "Castle test", recent: [], recentFrom: fen, history: [] };
        m.set({ kind: "play", board, startsAt: Date.now() - 1, deadline: Date.now() + 60000, allowedMs: 60000 });
      }, [FEN, 90 + i * 2 + (how === "tap" ? 0 : 1)] as const);
      await page.waitForTimeout(300);
      if (how === "tap") {
        await page.mouse.click(at("e1").x, at("e1").y);
        await page.mouse.click(at(rook).x, at(rook).y);
      } else {
        await page.mouse.move(at("e1").x, at("e1").y);
        await page.mouse.down();
        await page.mouse.move(at(rook).x, at(rook).y, { steps: 6 });
        await page.mouse.up();
      }
      await expect.poll(() => page.evaluate(() => (window as any).picked), { message: `${rook} ${how}` }).toEqual([castled]);
    }
  }
});

// Chess960 (DECISIONS.md, "Chess960's rules"): castling is written as the king taking its own rook (b1h1), and the
// board takes it either way: the king onto its rook, or onto the square it castles to where nothing else goes there.
test("Chess960 castling registers onto the rook and onto its square, by tap-tap and by drag", async ({ page }, info) => {
  await page.goto("/?debug&mode=classic");
  await soloFromHome(page);
  await page.waitForFunction(() => (window as any).match?.phase.kind === "play", null, { timeout: 20000 });
  const show = (fen: string) =>
    page.evaluate((f) => {
      const m = (window as any).match;
      clearTimeout(m.timer);
      (window as any).picked = [];
      m.submit = (mv: string) => (window as any).picked.push(mv);
      m.hint = [];
      const board = { id: 97 + Math.random(), generation: 0, ply: 30, fen: f, lastMove: null, openingName: "Chess960 test", recent: [], recentFrom: f, history: [] };
      m.set({ kind: "play", board, startsAt: Date.now() - 1, deadline: Date.now() + 60000, allowedMs: 60000 });
    }, fen);
  const picked = async () => {
    await page.waitForTimeout(300);
    return page.evaluate(() => (window as any).picked);
  };
  const wrap = page.locator(`.board-area ${BOARD_SEL.wrap}`).first();
  const at = async (sq: string) => {
    const box = (await wrap.boundingBox())!;
    return { x: box.x + ((sq.charCodeAt(0) - 97 + 0.5) * box.width) / 8, y: box.y + ((8 - Number(sq[1]) + 0.5) * box.height) / 8 };
  };
  const tap = async (sq: string) => {
    const p = await at(sq);
    await page.mouse.click(p.x, p.y);
  };
  const drag = async (from: string, to: string) => {
    const a = await at(from);
    const b = await at(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
  };
  // King b1 between rooks a1 and h1.
  const open = "r5kr/pppppppp/8/8/8/8/PPPPPPPP/RK5R w HAha - 0 1";
  const cases: [string, () => Promise<void>, string][] = [
    [open, () => tap("b1").then(() => tap("h1")), "b1h1"],
    [open, () => drag("b1", "h1"), "b1h1"],
    [open, () => drag("b1", "g1"), "b1h1"],
    [open, () => drag("b1", "a1"), "b1a1"],
    // c1 is the king's ordinary step here, so dragging there steps.
    [open, () => drag("b1", "c1"), "b1c1"],
    // King e1, its short rook on g1 (where the king lands) and its long rook on d1 (where that rook lands).
    ["bbnrk1rq/pp2p1pp/2ppn3/5p2/8/3NNP1P/PPPPP1P1/BB1RK1RQ w GDgd - 0 1", () => drag("e1", "c1"), "e1d1"],
    ["bbnrk1rq/pp2p1pp/2ppn3/5p2/8/3NNP1P/PPPPP1P1/BB1RK1RQ w GDgd - 0 1", () => tap("e1").then(() => tap("g1")), "e1g1"],
  ];
  for (const [fen, gesture, want] of cases) {
    await show(fen);
    await page.waitForTimeout(400);
    await gesture();
    const got = await picked();
    console.log(info.project.name, want, JSON.stringify(got));
    expect(got).toEqual([want]);
  }
});

/** Eric, Dec 30 (docs/decisions/2026-12-30-promotion-on-the-file.md): the four pieces on the pawn's own file; the tap that opens them never picks one. */
test("a promotion: the queen on the promotion square, the others down the file, every edge inside the board; the opening tap picks nothing", async ({ page }) => {
  const phone = test.info().project.name === "phone";
  await page.goto("/?debug&mode=classic");
  await soloFromHome(page);
  await page.waitForFunction(() => (window as any).match?.phase.kind === "play", null, { timeout: 20000 });
  const wrap = page.locator(`.board-area ${BOARD_SEL.wrap}`).first();
  const squares = page.locator(`.board-area ${BOARD_SEL.squares}`).first();
  const picks = page.locator(".board-area .promo-piece");
  let id = 60;
  for (const [fen, from, to, pick, uci] of [
    ["6k1/P7/8/8/8/8/8/6K1 w - - 0 40", "a7", "a8", 1, "a7a8n"],
    ["1k6/7P/8/8/8/8/8/6K1 w - - 0 40", "h7", "h8", 0, "h7h8q"],
    ["6k1/8/8/8/8/8/3p4/6K1 b - - 0 40", "d2", "d1", 3, "d2d1b"],
  ] as const) {
    await page.evaluate(([fen, id]) => {
      const m = (window as any).match;
      clearTimeout(m.timer);
      (window as any).picked = [];
      m.submit = (mv: string) => (window as any).picked.push(mv);
      m.hint = [];
      const board = { id, generation: 0, ply: 78, fen, lastMove: null, openingName: "Promotion test", recent: [], recentFrom: fen, history: [] };
      m.set({ kind: "play", board, startsAt: Date.now() - 1, deadline: Date.now() + 60000, allowedMs: 60000 });
    }, [fen, id++] as const);
    await page.waitForTimeout(400);
    // (The 64 squares themselves: the wrap is a few pixels wider.)
    const box = (await squares.boundingBox())!;
    const white = (await wrap.getAttribute("class"))!.includes("orientation-white");
    const sq = box.width / 8;
    const at = (s: string) => ({ x: box.x + ((white ? s.charCodeAt(0) - 97 : 104 - s.charCodeAt(0)) + 0.5) * sq, y: box.y + ((white ? 8 - Number(s[1]) : Number(s[1]) - 1) + 0.5) * sq });
    const press = async (x: number, y: number) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    for (const s of [from, to]) await press(at(s).x, at(s).y);
    await expect(picks).toHaveCount(4);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as any).picked)).toEqual([]);
    const rank = Number(to[1]);
    for (let i = 0; i < 4; i++) {
      const b = (await picks.nth(i).boundingBox())!;
      const c = at(`${to[0]}${rank === 8 ? 8 - i : 1 + i}`);
      for (const [got, want] of [[b.x + b.width / 2, c.x], [b.y + b.height / 2, c.y], [b.width, sq], [b.height, sq]] as const) expect(Math.abs(got - want)).toBeLessThan(1.5);
    }
    // A mouse's click just beside the rook cancels (a thumb's still picks it: a phone's squares are small).
    if (!phone && to === "a8") {
      const rook = (await picks.nth(2).boundingBox())!;
      await press(rook.x + rook.width * (white ? 1.15 : -0.15), rook.y + rook.height / 2);
      await expect(picks).toHaveCount(0);
      expect(await page.evaluate(() => (window as any).picked)).toEqual([]);
      for (const s of [from, to]) await press(at(s).x, at(s).y);
      await expect(picks).toHaveCount(4);
    }
    const c = (await picks.nth(pick).boundingBox())!;
    await press(c.x + c.width / 2, c.y + c.height / 2);
    await expect.poll(() => page.evaluate(() => (window as any).picked)).toEqual([uci]);
    await expect(picks).toHaveCount(0);
  }
});
