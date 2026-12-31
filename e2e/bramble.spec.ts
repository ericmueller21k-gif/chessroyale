import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BRAMBLE_BEATS, combCells } from "@chessroyale/chess";
import { FLY_MS, HUNT } from "../packages/app/src/bramble-show.ts";
import { REFUSED } from "../packages/app/src/refused.ts";
import { test, asAdmin, bossAloneFromHome, openBossRaid, submitMove, watchFrames } from "./helpers.ts";
import { phase, quiet, recordFrames, recorded, tap, yourMove } from "./boss-battle.ts";

/**
 * Bramble, the honey bear (id bramble, admins first; docs/decisions/2026-12-27-bramble-rules.md and 2026-12-27-bramble-wired.md), played
 * alone as an admin, the state read from the game and what the page draws read every frame:
 * - A bubble beside him, then over the board as your turn begins: one that pops (`?balloon=fakequeen`) and one that lands
 *   (`?balloon=pawn`), both flying the same way; his pawn drawn only once the bubble touches its square.
 * - The Honeycomb (`?power=honeycomb`): HONEYCOMB!, the comb under the pieces; your king wiping his cell; the comb drying up after your
 *   fourth move; and a catch from the net to his move: the hunt, your piece off the board only in his jaws, never cut by the page's edge.
 * - A piece he can't eat yet drawn in its honey, refused with its words.
 */
const URL = "/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=bramble";
const him = (page: Page) => page.evaluate(() => (window as any).match.boss.powers.bramble as { sent: number; last: { square: string | null } | null; comb: { cells: string[]; left: number } | null; sealed: string | null });
const fenNow = (page: Page) => page.evaluate(() => (window as any).match.phase.board.fen as string);

type Seen = {
  now: number;
  phase: string;
  bubble: string | null;
  square: string | null;
  comb: string[];
  hunt: boolean;
  /** How far the wild bear is past the window's edges (px; 0: whole). */
  out: number;
  net: boolean;
  lump: string | null;
  banner: boolean;
  pieces: string[];
  /** The faintest row of the move list but the newest. */
  rows: number;
  /** He's thinking, and the move list's newest row is a move of his. */
  early: boolean;
};
const watch = (page: Page) =>
  recordFrames<Seen>(
    page,
    "__bramble",
    () => {
      const bubble = document.querySelector<HTMLElement>("[data-bubble]");
      const wild = document.querySelector<HTMLElement>(".bm-wild")?.getBoundingClientRect();
      return {
        now: performance.now(),
        phase: (window as any).match?.phase?.kind ?? "none",
        bubble: bubble && bubble.offsetWidth ? bubble.dataset.bubble! : null,
        square: bubble?.dataset.square ?? null,
        comb: (document.querySelector<HTMLElement>(".bm-comb")?.dataset.shown ?? "").split(" ").filter(Boolean).map((x) => x.split("=")[0]!),
        hunt: !!wild?.width,
        out: wild?.width ? Math.max(0, wild.bottom - innerHeight) : 0,
        net: !!document.querySelector(".bm-net"),
        lump: document.querySelector<HTMLElement>(".bm-lump")?.dataset.square ?? null,
        banner: [...document.querySelectorAll(".fight-banner")].some((e) => /HONEYCOMB!/.test(e.textContent ?? "")),
        pieces: [...document.querySelectorAll(".hb-board piece[data-square]:not(.fading)")].map((e) => e.getAttribute("data-square")!),
        rows: Math.min(1, ...[...document.querySelectorAll(".mv-row")].slice(0, -1).map((e) => Number(getComputedStyle(e).opacity))),
        early: !!(window as any).match?.phase?.thinking && !!document.querySelector(".mv-list > .mv-row:last-child.mv-boss"),
      };
    },
    { max: 9000 },
  );
const seen = (page: Page) => recorded<Seen>(page, "__bramble");

/** A battle of his with these test links, at your first move, the page's errors kept. */
async function battle(page: Page, links: string): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asAdmin(page);
  await page.goto(`${URL}${links}`);
  await bossAloneFromHome(page);
  await yourMove(page);
  expect(await page.evaluate(() => (window as any).match.boss.id)).toBe("bramble");
  return errors;
}
/** The board and his honey set before your move (as the rules' unit tests set them), shown at once. */
async function set(page: Page, fen: string, color: "light" | "dark") {
  await page.evaluate(
    ([f, c]) => {
      const m = (window as any).match;
      const r = m.runner;
      const id = r.state.boards[0];
      r.boards.set(id, { ...r.boards.get(id), fen: f, history: [], bases: [{ ply: 0, fen: f }] });
      const boss = r.state.boss;
      r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers, ults: 1, ultAt: boss.crowdMoves, bramble: { ...boss.powers.bramble, sealed: null, comb: { color: c, at: 0, left: 4, wiped: [] } } } } };
      m.phase = { ...m.phase, board: { ...m.phase.board, fen: f, history: [], bases: [{ ply: 0, fen: f }] } };
      m.show();
    },
    [fen, color] as const,
  );
  await expect.poll(async () => (await him(page)).comb?.left).toBe(4);
}
async function move(page: Page, uci: string) {
  await submitMove(page, uci, await page.evaluate(() => (window as any).match.runner.boards.get((window as any).match.runner.state.boards[0]).fen as string));
  await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
}
/** The looks at a run of phases in the order they were first drawn. */
const order = (rec: readonly Seen[], of: (s: Seen) => string | null) => rec.map(of).filter((v, i, a): v is string => !!v && v !== a[i - 1]);

test("Bramble is in the game for admins first: no tile for a player, his tile for an admin", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/?debug&mode=raid");
  await openBossRaid(page);
  const tiles = page.getByRole("radiogroup", { name: "Bosses" });
  await expect(tiles.getByRole("radio", { name: "Folio", exact: true })).toBeVisible();
  await expect(tiles.getByRole("radio", { name: "Bramble", exact: true })).toHaveCount(0);
  await asAdmin(page);
  await page.reload();
  await expect(tiles.getByRole("radio", { name: "Bramble", exact: true })).toBeVisible();
});

for (const [name, link, end, shape] of [["pops, a queen", "fakequeen", "pop", "q"], ["lands as his pawn", "pawn", "land", "p"]] as const)
  test(`Bramble: a bubble beside him flies over the board as your turn begins and ${name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await battle(page, `&stage=4&balloon=${link}`);
    // It waits beside him, off the board, through your turn.
    await expect(page.locator('[data-bubble="bob"]')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-bubble="bob"]')).toHaveAttribute("data-shape", shape);
    const board = (await page.locator(".hb-board").first().boundingBox())!;
    const box = (await page.locator('[data-bubble="bob"]').boundingBox())!;
    expect(box.y + box.height <= board.y + 2 || box.x + box.width <= board.x + 2, `beside him: ${JSON.stringify({ box, board })}`).toBe(true);
    expect(box.x).toBeGreaterThanOrEqual(0);
    // (Clear of his honey meter on a phone: the queen's crown begins 15 of the frame's 64 pixels down.)
    const meter = (await page.locator(".honey-meter").boundingBox())!;
    if (box.x < meter.x + meter.width && box.x + box.width > meter.x) expect(box.y + (box.height * 15) / 64, "under his honey meter").toBeGreaterThanOrEqual(meter.y + meter.height);
    await watch(page);
    const frames = await watchFrames(page);
    // (One lands only where the rules leave it a safe square, so a landing can take a few turns.)
    for (let i = 0; i < 5 && (i === 0 || (end === "land" && !(await him(page)).last?.square)); i++) {
      const fen = await fenNow(page);
      await submitMove(page, quiet(fen, null), fen);
      await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
      await yourMove(page);
      await expect.poll(async () => (await him(page)).sent, { timeout: 10_000 }).toBe(i + 1);
      await expect.poll(async () => (await seen(page)).at(-1)!.bubble, { timeout: 15_000 }).toBe("bob");
    }
    await expect.poll(async () => (await seen(page)).some((s) => s.bubble === end), { timeout: 15_000 }).toBe(true);
    const rec = await seen(page);
    const stalls = await frames.stalls(250);
    // (The flight that ended so: the last to begin before its end.)
    const over = rec.findIndex((s) => s.bubble === end);
    const from = rec.findLastIndex((s, i) => i < over && s.bubble === "fly" && rec[i - 1]?.bubble !== "fly");
    expect(from, `it flew (${JSON.stringify(stalls)})`).toBeGreaterThan(-1);
    expect(order(rec.slice(from), (s) => s.bubble).slice(0, 2)).toEqual(["fly", end]);
    // Your clock runs as it flies: it holds nothing up. (Both begin at once, but the screen can show the flight a frame before your turn: 36 to
    // 74 ms measured on Dec 28. So your turn is on within its first quarter.)
    const mine = rec.findIndex((s, i) => i >= from && s.phase === "play");
    expect(mine, "your turn begins with its flight").toBeGreaterThan(-1);
    expect(rec[mine]!.now - rec[from]!.now, `your turn begins with its flight (${JSON.stringify(stalls)})`).toBeLessThan(FLY_MS / 4);
    const last = (await him(page)).last!;
    const flying = rec.slice(from, over);
    expect(rec[over]!.now - rec[from]!.now, `its flight (${JSON.stringify(stalls)})`).toBeLessThan(FLY_MS + 500);
    if (end === "pop") {
      expect(last.square).toBeNull();
      const sq = rec[from]!.square!;
      expect(rec.at(-1)!.pieces, "nothing landed").not.toContain(sq);
    } else {
      expect(last.square).toMatch(/^[a-h][3-7]$/);
      expect(flying.every((s) => s.square === last.square && !s.pieces.includes(last.square!)), "no piece there while it flies").toBe(true);
      expect(rec.at(-1)!.pieces).toContain(last.square);
      expect(new Chess(await fenNow(page)).get(last.square as never)).toMatchObject({ type: "p" });
    }
    expect(errors).toEqual([]);
  });

test("Bramble's Honeycomb: the banner, the comb, your king's cell wiped, then dried up after your fourth move", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await battle(page, "&power=honeycomb");
  await watch(page);
  for (let i = 0; i < 5 && !(await him(page)).comb; i++) {
    const fen = await fenNow(page);
    await submitMove(page, quiet(fen, null), fen);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    await yourMove(page);
  }
  const laid = (await him(page)).comb!;
  expect(laid).toMatchObject({ left: 4 });
  expect(laid.cells).toHaveLength(18);
  await expect.poll(async () => (await seen(page)).at(-1)!.comb.length).toBe(18);
  const rec = await seen(page);
  expect(rec.some((s) => s.banner), "HONEYCOMB!").toBe(true);
  // (Both go by the same clock, each drawn when its own turn comes: on a slow machine the banner can leave a frame after the first cell, so
  // they may meet for as long as the slowest frame around there took.)
  const [first, off] = [rec.findIndex((s) => s.comb.length > 0), rec.findLastIndex((s) => s.banner)];
  const slowest = Math.max(...rec.slice(Math.max(1, first - 10), off + 2).map((s, i, all) => (i ? s.now - all[i - 1]!.now : 0)), 0);
  const under = off < first ? 0 : rec[off]!.now - rec[first]!.now;
  expect(under, `nothing of it under its banner (its slowest frame there ${Math.round(slowest)} ms)`).toBeLessThanOrEqual(slowest);
  // Under the pieces and the marks on the squares.
  expect(await page.evaluate(() => [".bm-comb", ".hb-board piece"].map((q) => Number(getComputedStyle(document.querySelector(q)!).zIndex)))).toEqual([1, 2]);
  await expect(page.locator(".boss-dock")).toContainText("Stay off the honey!");
  // Your king steps on a cell: wiped, the rest there. Then three more moves off it, and it's gone.
  const color = combCells({ color: "light", wiped: [] }).includes("e2") ? "light" : "dark";
  await set(page, "4k3/8/8/8/8/8/P7/4K3 w - - 0 1", color);
  await move(page, "e1e2");
  await yourMove(page);
  expect((await him(page)).comb).toMatchObject({ left: 3 });
  await expect.poll(async () => (await seen(page)).at(-1)!.comb.includes("e2")).toBe(false);
  expect((await seen(page)).at(-1)!.comb).toHaveLength(17);
  for (let i = 0; i < 3; i++) {
    const fen = await fenNow(page);
    const cells = (await him(page)).comb!.cells;
    const off = new Chess(fen).moves({ verbose: true }).find((m) => !cells.includes(m.to) && m.piece === "k")!;
    await move(page, off.from + off.to);
    await yourMove(page);
  }
  expect((await him(page)).comb).toBeNull();
  await expect.poll(async () => (await seen(page)).at(-1)!.comb).toEqual([]);
  expect(errors).toEqual([]);
});

test("Bramble's catch: the net, the lump, the wild bear eating your knight, himself again, then his move", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await battle(page, "");
  const color = combCells({ color: "light", wiped: [] }).includes("c3") ? "light" : "dark";
  await set(page, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", color);
  await watch(page);
  const frames = await watchFrames(page);
  await move(page, "b1c3");
  await yourMove(page);
  const rec = await seen(page);
  const stalls = await frames.stalls(250);
  const note = JSON.stringify(stalls);
  const net = rec.findIndex((s) => s.net);
  const hunt = rec.findIndex((s) => s.hunt);
  expect(net, `the net (${note})`).toBeGreaterThan(-1);
  expect(hunt, `the hunt (${note})`).toBeGreaterThan(net);
  expect(rec.slice(net, hunt).some((s) => s.lump === "c3"), "the knight in its honey").toBe(true);
  // The knight on its square until his jaws have it, then gone for good; his move after he's himself again.
  const gone = rec.findIndex((s, i) => i > hunt && !s.pieces.includes("c3"));
  expect(gone).toBeGreaterThan(hunt);
  expect(rec[gone]!.now - rec[hunt]!.now).toBeGreaterThan(BRAMBLE_BEATS.turn);
  expect(rec.slice(gone).some((s) => s.pieces.includes("c3")), "never back").toBe(false);
  const calm = rec.findLastIndex((s) => s.hunt);
  expect(rec.slice(hunt, calm).every((s) => s.phase === "boss"), "all on his turn").toBe(true);
  expect(rec[calm]!.now - rec[hunt]!.now).toBeLessThan(HUNT.total + 500);
  expect(Math.max(...rec.map((s) => s.out)), "never under the page's edge").toBeLessThanOrEqual(1);
  expect(rec.at(-1)!.comb, "the comb went into the net").toEqual([]);
  // (The list is mounted anew at every turn: only its new row may fade in, Dec 28.)
  expect(Math.min(...rec.map((s) => s.rows)), "the move list never blinks").toBe(1);
  // (His move's row comes in with his move, however soon he had it: 2026-12-28-held-move.md.)
  expect(rec.slice(net, calm).some((s) => s.early), "his move isn't in the list while he hunts").toBe(false);
  await expect(page.locator(".mv-list > .mv-row").last()).toHaveClass(/mv-boss/);
  // (With reduced motion a new row is just there, for every boss.)
  const fade = () => page.locator(".mv-list > .mv-new").last().evaluate((e) => getComputedStyle(e).animationName);
  expect(await fade()).toBe("mv-in");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await fade()).toBe("none");
  const history = await page.evaluate(() => (window as any).match.phase.board.history as string[]);
  expect(history, "your move, then his").toHaveLength(2);
  expect(errors).toEqual([]);
});

test("Bramble: a piece he can't eat yet waits in its honey, and moving it says why not", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await battle(page, "");
  // (His queen on e8 looks down the e-file: the rook that lands on e4 shields your king, so he can't eat it yet. It could still go up the file.)
  const color = combCells({ color: "light", wiped: [] }).includes("e4") ? "light" : "dark";
  await set(page, "3rq1k1/5ppp/8/8/2R5/3P1P2/PP6/4K3 w - - 0 1", color);
  await move(page, "c4e4");
  await yourMove(page);
  // (Whatever he plays: it can only be eaten as a move of yours lands.)
  expect((await him(page)).sealed).toBe("e4");
  await expect(page.locator('.bm-lump[data-square="e4"]')).toBeVisible();
  await expect(page.locator('.hb-board piece[data-square="e4"]:not(.fading)')).toBeVisible();
  const fen = await fenNow(page);
  await tap(page, "e4");
  await tap(page, "e5");
  await expect(page.locator(".boss-dock .refused-note")).toHaveText(REFUSED.sealed);
  expect(await fenNow(page), "nothing moved").toBe(fen);
  expect(errors).toEqual([]);
});
