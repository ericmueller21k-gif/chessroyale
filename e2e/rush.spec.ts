import { expect, type Page } from "@playwright/test";
import { RUSH } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asAdmin, test } from "./helpers.ts";

/**
 * Rush (docs/areas/rush.md), the battle: the way in from /rush, the tap that sends a piece, the
 * end, Play again and Back; the pause when the tab is hidden; and every drawing whole in its box, in all the real sizes' shapes.
 */

type Battle = {
  tick: number;
  over: unknown;
  sides: { aim: number; bar: number; points: number; hand: string[]; waiting: { piece: string; file: number }[] }[];
  units: { id: number; kind: string; side: number; x: number; y: number }[];
};
type Rush = { __rush?: { run: { battle: Battle } } };

const phase = (page: Page) => page.locator(".rb");
const inBattle = (page: Page) => expect(phase(page)).toHaveAttribute("data-phase", "on", { timeout: 60_000 });
const battle = <T>(page: Page, read: (b: Battle) => T): Promise<T> => page.evaluate(`(${read})(window.__rush.run.battle)`) as Promise<T>;
const mine = (page: Page) => battle(page, (b) => b.units.filter((u) => u.side === 0).map((u) => ({ kind: u.kind, x: u.x })));

/** A thumb on a phone, the mouse on a computer: down on a spot, moved, and let go. */
async function hand(page: Page) {
  if (!test.info().project.use.hasTouch) return { down: async (x: number, y: number) => (await page.mouse.move(x, y), await page.mouse.down()), move: (x: number, y: number) => page.mouse.move(x, y), up: () => page.mouse.up() };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] }).then(() => undefined);
  return { down: (x: number, y: number) => touch("touchStart", { x, y }), move: (x: number, y: number) => touch("touchMove", { x, y }), up: () => touch("touchEnd") };
}
const middle = async (page: Page, selector: string) => {
  const b = (await page.locator(selector).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test("a battle from Rush's page: tap a piece to send it, aim, win, play again, and Back", async ({ page }) => {
  await page.goto("/rush?debug");
  const start = page.locator(".rk-start");
  await start.getByRole("button", { name: "PLAY", exact: true }).click();
  await inBattle(page);
  const h = await hand(page);

  // Pressed, not yet let go, the pawn is on its way, on the arrow's file, and the bar has paid for it.
  const pawn = await middle(page, '[data-piece="pawn"]');
  await page.evaluate(() => ((window as Rush).__rush!.run.battle.sides[0]!.bar = 6_000));
  await h.down(pawn.x, pawn.y);
  await expect.poll(() => mine(page)).toEqual([{ kind: "pawn", x: (await battle(page, (b) => b.sides[0]!.aim)) * 1000 + 500 }]);
  expect(await battle(page, (b) => b.sides[0]!.bar)).toBeLessThan(6_000);
  await h.up();
  // (Letting go sends nothing more.)
  const at = await battle(page, (b) => b.tick);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(at + 3);
  expect(await battle(page, (b) => b.units.filter((u) => u.side === 0).length + b.sides[0]!.waiting.length)).toBe(1);

  // The arrow goes where a thumb drags it in its strip, or where the mouse is.
  const lane = (await page.locator(".rb-lane").boundingBox())!;
  const mouse = !test.info().project.use.hasTouch;
  if (!mouse) await h.down(lane.x + lane.width * 0.5, lane.y + lane.height / 2);
  await h.move(lane.x + lane.width * (6.5 / 8), lane.y + lane.height / 2);
  await expect.poll(() => battle(page, (b) => b.sides[0]!.aim)).toBe(6);
  if (!mouse) await h.up();

  // Tapped too early, a piece isn't sent and nothing is taken.
  await page.evaluate(() => ((window as Rush).__rush!.run.battle.sides[0]!.bar = 500));
  const queen = await middle(page, '[data-piece="queen"]');
  await h.down(queen.x, queen.y);
  await h.up();
  const early = await battle(page, (b) => b.tick);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(early + 3);
  expect((await mine(page)).map((u) => u.kind)).not.toContain("queen");
  expect(await battle(page, (b) => b.sides[0]!.bar)).toBeGreaterThanOrEqual(500);

  // The last point ends it, and says so.
  await page.evaluate((points) => {
    const you = (window as Rush).__rush!.run.battle.sides[0]!;
    [you.points, you.bar] = [points, 5_000];
  }, RUSH.target - 1);
  await h.down(pawn.x, pawn.y);
  await h.up();
  await page.waitForFunction(() => {
    const b = (window as Rush).__rush!.run.battle;
    const u = b.units.find((v) => v.side === 0 && v.kind === "pawn");
    if (u) u.y = Math.max(u.y, 7_700);
    return !!b.over;
  });
  await expect(phase(page)).toHaveAttribute("data-phase", "end");
  await expect(page.getByRole("heading", { name: new RegExp(`^You win ${String(RUSH.target).slice(0, -1)}\\d to \\d+$`) })).toBeVisible();

  await page.getByRole("button", { name: "Play again" }).click();
  await inBattle(page);
  expect(await battle(page, (b) => b.sides[0]!.points)).toBe(0);
  await page.goBack();
  await expect(start).toBeVisible();
  await expect(phase(page)).toHaveCount(0);
});

test("a battle stands still while its tab is hidden, and goes on from there", async ({ page }) => {
  await page.goto("/?scene=rush-live");
  await inBattle(page);
  const hidden = (on: boolean) =>
    page.evaluate((is) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => is });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (is ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    }, on);
  await hidden(true);
  await hidden(false);
  await expect(phase(page)).toHaveAttribute("data-phase", "paused");
  const at = await battle(page, (b) => b.tick);
  await page.waitForTimeout(600);
  expect(await battle(page, (b) => b.tick), "the battle went on while paused").toBe(at);
  await page.getByRole("button", { name: "Resume" }).click();
  await inBattle(page);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(at);
});

test("a phone turned sideways, with the page covered, pauses the battle; a tablet's own sideways layout doesn't", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  const [w, h] = !phone ? [1024, 768] : [390, 844];
  await page.setViewportSize({ width: w, height: h });
  await page.goto("/?scene=rush-live");
  await inBattle(page);
  const cover = page.getByRole("dialog", { name: "Turn your phone upright" });
  // (A tablet's size and a computer's: no cover, and the battle goes on.)
  await page.setViewportSize({ width: 1180, height: 820 });
  await expect(cover).toBeHidden();
  const from = await battle(page, (b) => b.tick);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(from + 5);
  await expect(phase(page)).toHaveAttribute("data-phase", "on");
  if (!phone) return;
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(cover).toBeVisible();
  await expect(phase(page)).toHaveAttribute("data-phase", "paused");
  const at = await battle(page, (b) => b.tick);
  await page.setViewportSize({ width: w, height: h });
  await expect(cover).toBeHidden();
  await page.waitForTimeout(600);
  expect(await battle(page, (b) => b.tick), "the battle went on under the cover").toBe(at);
  await page.getByRole("button", { name: "Resume" }).click();
  await inBattle(page);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(at);
});

/** Where a tile isn't whole: its drawing's own pixels touching its canvas's edge, or its words past its box or over each other. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const c of document.querySelectorAll<HTMLCanvasElement>(".rb-tray .rb-fig")) {
      const { width: w, height: h } = c;
      const d = c.getContext("2d")!.getImageData(0, 0, w, h).data;
      let drawn = 0;
      let edge = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (d[(y * w + x) * 4 + 3]! > 40) {
            drawn++;
            if (!x || !y || x === w - 1 || y === h - 1) edge++;
          }
      if (!drawn || edge) out.push(`${c.parentElement!.dataset.piece}: ${drawn} drawn, ${edge} on the edge`);
    }
    for (const t of document.querySelectorAll<HTMLElement>(".rb-piece")) {
      const box = t.getBoundingClientRect();
      const [cost, worth, name] = [".rb-cost", ".rb-worth", ".rb-name"].map((q) => t.querySelector(q)!.getBoundingClientRect());
      for (const r of [cost!, worth!, name!]) if (r.width < 4 || r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1) out.push(`${t.dataset.piece}: its words are cut`);
      if (cost!.right > worth!.left && cost!.bottom > worth!.top && cost!.top < worth!.bottom) out.push(`${t.dataset.piece}: its cost is over its points`);
    }
    return out;
  });

test("every piece in the tray is drawn whole, with its cost and its name", async ({ page }) => {
  const phone = test.info().project.name === "phone";
  for (const [width, height] of phone ? ([[360, 640], [390, 844], [430, 932], [768, 1024]] as const) : ([[900, 700], [1366, 768], [1920, 1080]] as const)) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=rush-battle");
    await expect(page.locator(".rb-piece .rb-cost")).toHaveCount(12, { timeout: 60_000 });
    await expect.poll(() => cut(page), `${width} x ${height}`).toEqual([]);
  }
});

test("the keys: a number sends its piece, Space the lit one, and held down each sends once", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "a keyboard's");
  await page.goto("/?scene=rush-live");
  await inBattle(page);
  await page.evaluate(() => ((window as Rush).__rush!.run.battle.sides[0]!.bar = 10_000));
  const second = await page.locator(".rb-piece").nth(1).getAttribute("data-piece");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.down("2");
  await page.keyboard.down("2");
  await page.keyboard.up("2");
  await expect.poll(() => mine(page)).toEqual([{ kind: second, x: 4500 }]);
  // (The one just sent is the lit one.)
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect.poll(() => mine(page)).toEqual([{ kind: second, x: 4500 }, { kind: second, x: 5500 }]);
});

test("the Pieces page, from the start page: all twelve, each whole in its box, and Back", async ({ page }) => {
  await page.goto("/rush");
  await page.getByRole("button", { name: /^Pieces/ }).click();
  const rows = page.locator(".rk-piece");
  await expect(rows).toHaveCount(12);
  const wrong = await rows.evaluateAll((all) =>
    all.flatMap((row) => {
      const box = row.getBoundingClientRect();
      return [...row.querySelectorAll<HTMLElement>("h2 > *, p, .rk-foe, .rk-pic")].filter((el) => el.getBoundingClientRect().right > box.right || el.getBoundingClientRect().bottom > box.bottom).map((el) => `${(row as HTMLElement).dataset.piece}: ${el.className || el.textContent}`);
    }),
  );
  expect(wrong).toEqual([]);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
});

test("Rush is the fourth card on an admin's home (Eric, Jan 1), at every key size: one row, the same size, Events last, every word whole", async ({ page }) => {
  await asAdmin(page);
  for (const { width, height } of KEY_SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto("/?nolanding&noevents");
    const cards = page.locator(".rd-trio .rd-card");
    await expect(cards, `${width}`).toHaveCount(4);
    await expect(cards).toHaveText([/Boss Battle/, /Auto chess/, /Rush/, /Events/]);
    const row = await cards.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        const inside = [...el.querySelectorAll("strong, .ev-chip")].every((x) => {
          const range = document.createRange();
          range.selectNodeContents(x);
          const b = range.getBoundingClientRect();
          return b.left >= r.left + 4 && b.right <= r.right - 4;
        });
        return { y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), inside };
      }),
    );
    for (const c of row) expect(c, `${width} x ${height}`).toEqual({ ...row[0]!, w: c.w, inside: true });
    expect(Math.max(...row.map((c) => c.w)) - Math.min(...row.map((c) => c.w)), `${width}: the same width`).toBeLessThanOrEqual(1);
  }
  await page.getByRole("button", { name: "Rush", exact: true }).click();
  await expect(page.locator(".rk-start .fd-play")).toBeVisible();
});

test("a player's home has three cards, and no Rush", async ({ page }) => {
  await page.goto("/?nolanding&noevents");
  await expect(page.locator(".rd-trio .rd-card")).toHaveCount(3);
  await page.evaluate(() => fetch("/api/me"));
  await expect(page.getByRole("button", { name: "Rush", exact: true })).toHaveCount(0);
});
