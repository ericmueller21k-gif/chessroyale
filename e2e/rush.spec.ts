import { expect, type Page } from "@playwright/test";
import { test } from "./helpers.ts";

/**
 * Rush (docs/areas/rush.md), the battle: the way in from /rush, the hold that winds a piece and the letting go that sends it, a card, the
 * end, Play again and Back; the pause when the tab is hidden; and every drawing whole in its box, in all the real sizes' shapes.
 */

type Battle = {
  tick: number;
  over: unknown;
  sides: { aim: number; bar: number; points: number; hand: string[]; winding: { piece: string; notches: number } | null }[];
  walls: { side: number }[];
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

test("a battle from Rush's page: hold a piece to wind it, let go to send it, play a card, win, play again, and Back", async ({ page }) => {
  await page.goto("/rush?debug");
  const start = page.locator(".rk-start");
  await start.getByRole("button", { name: "PLAY", exact: true }).click();
  await inBattle(page);
  const h = await hand(page);

  // Held, the pawn takes notch after notch, and let go it's on the board, on the arrow's file.
  const pawn = await middle(page, '[data-piece="pawn"]');
  await h.down(pawn.x, pawn.y);
  await expect.poll(() => battle(page, (b) => b.sides[0]!.winding?.notches ?? 0)).toBeGreaterThanOrEqual(3);
  expect(await mine(page), "nothing is sent while it's held").toEqual([]);
  await h.up();
  await expect.poll(() => mine(page)).toEqual([{ kind: "pawn", x: (await battle(page, (b) => b.sides[0]!.aim)) * 1000 + 500 }]);

  // The arrow goes where a thumb drags it in its strip, or where the mouse is.
  const lane = (await page.locator(".rb-lane").boundingBox())!;
  const mouse = !test.info().project.use.hasTouch;
  if (!mouse) await h.down(lane.x + lane.width * 0.5, lane.y + lane.height / 2);
  await h.move(lane.x + lane.width * (6.5 / 8), lane.y + lane.height / 2);
  await expect.poll(() => battle(page, (b) => b.sides[0]!.aim)).toBe(6);
  if (!mouse) await h.up();

  // Slid well off before it's let go, a piece isn't sent.
  const passer = await middle(page, '[data-piece="passer"]');
  await h.down(passer.x, passer.y);
  await expect.poll(() => battle(page, (b) => b.sides[0]!.winding?.notches ?? 0)).toBeGreaterThanOrEqual(1);
  await h.move(passer.x, passer.y - 120);
  await expect.poll(() => battle(page, (b) => b.sides[0]!.winding)).toBeNull();
  await h.up();
  const at = await battle(page, (b) => b.tick);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(at + 4);
  expect((await mine(page)).map((u) => u.kind), "a piece slid off its place is sent").not.toContain("passer");

  // A card tapped is played, and the others keep their places. (These two, as a random hand may hold one that draws into the empty place.)
  await page.evaluate(() => {
    const you = (window as Rush).__rush!.run.battle.sides[0]!;
    [you.bar, you.hand] = [10_000, ["toy-wall", "funhouse"]];
  });
  const slots = page.locator(".rb-hand > .rb-slot");
  await expect(slots).toHaveCount(5);
  await expect(page.locator('.rb-hand [data-card="toy-wall"]')).toBeVisible();
  const kept = (await page.locator('.rb-hand [data-card="funhouse"]').boundingBox())!;
  const card = await middle(page, '.rb-hand [data-card="toy-wall"]');
  await h.down(card.x, card.y);
  await h.up();
  await expect.poll(() => battle(page, (b) => b.walls.filter((w) => w.side === 0).length)).toBe(1);
  await expect(page.locator('.rb-hand [data-card="toy-wall"]')).toHaveCount(0);
  expect(await page.locator('.rb-hand [data-card="funhouse"]').boundingBox(), "the other card moved").toEqual(kept);

  // The 21st point ends it, and says so.
  await page.evaluate(() => ((window as Rush).__rush!.run.battle.sides[0]!.points = 20));
  await h.down(pawn.x, pawn.y);
  await expect.poll(() => battle(page, (b) => b.sides[0]!.winding?.notches ?? 0)).toBeGreaterThanOrEqual(2);
  await h.up();
  await page.waitForFunction(() => {
    const b = (window as Rush).__rush!.run.battle;
    const u = b.units.find((v) => v.side === 0 && v.kind === "pawn");
    if (u) u.y = Math.max(u.y, 7_700);
    return !!b.over;
  });
  await expect(phase(page)).toHaveAttribute("data-phase", "end");
  await expect(page.getByRole("heading", { name: /^You win 2\d to \d+$/ })).toBeVisible();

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

/** Where a drawing isn't whole: its own pixels touching its canvas's edge, or its canvas past its box. */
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
    for (const c of document.querySelectorAll<HTMLElement>(".rb-hand .rc-pic > *")) {
      const [a, b] = [c.getBoundingClientRect(), c.parentElement!.getBoundingClientRect()];
      if (a.width < 8 || a.left < b.left - 1 || a.top < b.top - 1 || a.right > b.right + 1 || a.bottom > b.bottom + 1 || getComputedStyle(c).objectFit !== "contain") out.push(`a card's picture: ${Math.round(a.width)}x${Math.round(a.height)} in ${Math.round(b.width)}x${Math.round(b.height)}`);
    }
    return out;
  });

test("every piece in the tray and every card's picture is drawn whole", async ({ page }) => {
  const phone = test.info().project.name === "phone";
  for (const [width, height] of phone ? ([[360, 640], [390, 844], [430, 932], [768, 1024]] as const) : ([[900, 700], [1366, 768], [1920, 1080]] as const)) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=rush-battle");
    await expect(page.locator(".rb-hand .rc-pic > *")).toHaveCount(3, { timeout: 60_000 });
    await expect.poll(() => cut(page), `${width} x ${height}`).toEqual([]);
  }
});

test("the longest card's words are whole as it's read in a battle, under the mouse or held", async ({ page }) => {
  const phone = test.info().project.name === "phone";
  await page.addInitScript(() => localStorage.setItem("hunchess.rush.hints", "wind aim card"));
  for (const [width, height] of phone ? ([[360, 640], [768, 1024]] as const) : ([[900, 700], [1366, 768]] as const)) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=rush-live");
    await expect(page.locator(".rb[data-phase=on]")).toBeVisible({ timeout: 60_000 });
    // (The longest words of any card.)
    await page.evaluate(() => {
      const { run } = (window as unknown as { __rush: { run: { battle: { sides: { hand: string[] }[] } } } }).__rush;
      run.battle.sides[0]!.hand = ["hero-turtle"];
    });
    const card = page.locator('.rb-slot [data-card="hero-turtle"]');
    await expect(card).toBeVisible();
    await card.hover();
    if (phone) await page.mouse.down();
    const read = page.locator(phone ? '.rb-read [data-card="hero-turtle"]' : '.rb-about [data-card="hero-turtle"]');
    await expect(read).toBeVisible();
    const cutOff = () =>
      read.evaluate((c) => {
        const box = c.getBoundingClientRect();
        const parts = [...c.querySelectorAll(".rc-name, .rc-text, .rc-kind")].map((p) => p.getBoundingClientRect());
        return parts.length !== 3 || parts.some((p, i) => p.top < box.top + 2 || p.bottom > box.bottom - 2 || (i > 0 && p.top < parts[i - 1]!.bottom - 1));
      });
    await expect.poll(cutOff, `${width} x ${height}`).toBe(false);
    if (phone) await page.mouse.up();
  }
});

test("only the key that holds a piece lets it go", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "a keyboard's");
  await page.addInitScript(() => localStorage.setItem("hunchess.rush.hints", "wind aim card"));
  await page.goto("/?scene=rush-live");
  await inBattle(page);
  const winding = () => battle(page, (b) => b.sides[0]!.winding?.piece ?? null);
  await page.keyboard.down("Space");
  await expect.poll(winding).toBe("pawn");
  await page.keyboard.press("w");
  // (Two steps on: anything it said has been heard.)
  const from = await battle(page, (b) => b.tick);
  await expect.poll(() => battle(page, (b) => b.tick)).toBeGreaterThan(from + 2);
  expect(await winding()).toBe("pawn");
  await page.keyboard.up("Space");
  await expect.poll(() => mine(page)).toHaveLength(1);
});
