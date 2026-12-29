import { expect, type Page } from "@playwright/test";
import { bossAloneFromHome, expectSameBoxes, submitMove, test } from "./helpers.ts";

/**
 * Your champion's finisher on a Boss Battle's end page (Eric, Dec 28; docs/decisions/2026-12-28-champion-finisher.md): a win, he drops in and
 * lands three hits, the boss falling on the third; a loss, he helps your pawn up and hits nothing. Nothing on the page moves for it.
 */
interface Shot {
  does: string | null;
  jolt: string | null;
  /** The boss's figure, and whether your pawn is knocked over. */
  boss: string | null;
  down: boolean;
  /** How far down the screen the champion's drawing starts (px). */
  top: number | null;
  /** How much wider than the screen the page is (px). */
  wider: number;
  boxes: Record<string, number[]>;
}
/** Every frame of the end page from its first: the finisher's state and the box of each of the page's parts. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    const w = window as unknown as { __fin: unknown[] };
    w.__fin = [];
    const frame = () => {
      const duo = document.querySelector<HTMLElement>(".results-duo");
      if (duo) {
        const him = document.querySelector<HTMLElement>(".fin-him");
        const boxes: Record<string, number[]> = {};
        for (const s of [".results h1", ".es-earned", ".rd-room", ".results-duo", ".rd-boss", ".rd-you", ".results .actions", ".results .actions .btn-primary"]) {
          const r = document.querySelector(s)?.getBoundingClientRect();
          if (r) boxes[s] = [r.x + scrollX, r.y + scrollY, r.width, r.height];
        }
        w.__fin.push({
          does: him?.dataset.does ?? null,
          jolt: duo.dataset.jolt ?? null,
          boss: duo.querySelector(".boss-char")?.getAttribute("data-anim") ?? null,
          down: !!duo.querySelector(".fin-down"),
          top: him?.dataset.does ? him.getBoundingClientRect().top : null,
          wider: document.documentElement.scrollWidth - innerWidth,
          boxes,
        });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
const shots = (page: Page) => page.evaluate(() => (window as unknown as { __fin: Shot[] }).__fin);
const layer = (page: Page) => page.getByTestId("finisher");
/** Each value once, in the order it came. */
const order = <T>(list: T[]) => list.filter((v, i) => v !== list[i - 1]);
/** Waits for the finisher to come and go; every frame of the page. */
async function played(page: Page): Promise<Shot[]> {
  await expect(layer(page)).toBeAttached({ timeout: 30_000 });
  await expect(layer(page)).toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(100);
  return shots(page);
}
const still = (all: Shot[]) => {
  expect(Object.keys(all[0]!.boxes).length, "the page's parts were found").toBe(8);
  expect(Math.max(...all.map((s) => s.wider)), "never a sideways scroll").toBeLessThanOrEqual(0);
  for (const s of all) expectSameBoxes(s.boxes, all[0]!.boxes, `every part of the page where it first showed (${s.does}, ${s.jolt})`);
};

test("a win: he drops in, the boss falls on his third hit, and nothing on the page moves", async ({ page }) => {
  await watch(page);
  await page.goto("/?scene=boss-win&finisher");
  const all = await played(page);
  still(all);
  expect(order(all.map((s) => s.does).filter(Boolean))).toEqual(["drop", "strike", "stand", "leave", "gone"]);
  expect(order(all.map((s) => s.jolt).filter(Boolean))).toEqual(["land", "hit0", "hit1", "hit2"]);
  // The boss stands until the third hit, then falls.
  const stood = all.find((s) => s.does === "strike")!.boss;
  const third = all.findIndex((s) => s.jolt === "hit2");
  expect(order(all.slice(0, third).map((s) => s.boss)), "one stance until the third hit").toEqual([stood]);
  expect(all.at(-1)!.boss).not.toBe(stood);
});

test("what flies off his hits is never drawn over your name under it (Dec 29: the Baboon's, Reina's and Turtle's crossed it)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    const w = window as unknown as { __under: { drawn: number; seen: number }[] };
    w.__under = [];
    const frame = () => {
      const hits = document.querySelector<SVGElement>(".finisher > svg:last-child");
      const name = document.querySelector(".es-level")?.parentElement?.getBoundingClientRect();
      const parts = hits && name ? [...hits.querySelectorAll("rect, path")].map((e) => e.getBoundingClientRect()).filter((r) => r.height) : [];
      if (parts.length) {
        const layer = document.querySelector<HTMLElement>(".finisher")!;
        const box = layer.getBoundingClientRect();
        const cut = /100% - ([\d.]+)px/.exec(hits!.style.clipPath);
        const end = cut ? box.top + (Number(cut[1]) * box.width) / layer.offsetWidth : Infinity;
        const low = Math.max(...parts.map((r) => r.bottom));
        w.__under.push({ drawn: low - name!.top, seen: Math.min(low, end) - name!.top });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await page.goto("/?scene=boss-win&finisher&champion=baboon");
  await expect(layer(page)).toBeAttached({ timeout: 30_000 });
  await expect(layer(page)).toHaveCount(0, { timeout: 20_000 });
  const under = await page.evaluate(() => (window as unknown as { __under: { drawn: number; seen: number }[] }).__under);
  expect(Math.max(...under.map((u) => u.drawn)), "his hits do reach that far down, so the check means something").toBeGreaterThan(5);
  expect(Math.max(...under.map((u) => u.seen)), "and end above the name").toBeLessThanOrEqual(0);
});

test("a loss: he helps your pawn up, hits nothing, and nothing on the page moves", async ({ page }) => {
  await watch(page);
  await page.goto("/?scene=boss-loss&finisher");
  const all = await played(page);
  still(all);
  expect(order(all.map((s) => s.does).filter(Boolean))).toEqual(["drop", "stand", "help", "stand", "leave", "gone"]);
  expect(all.filter((s) => s.jolt?.startsWith("hit"))).toEqual([]);
  expect(order(all.map((s) => s.down)), "knocked over once, and up again").toEqual([false, true, false]);
  expect(all.find((s) => s.does === "drop")!.down, "it lies there as he comes").toBe(true);
});

test("reduced motion: he fades in where he stands, one hit on a win, your pawn never knocked over on a loss", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await watch(page);
  for (const scene of ["boss-win", "boss-loss"]) {
    await page.goto(`/?scene=${scene}&finisher`);
    const all = await played(page);
    still(all);
    expect(order(all.map((s) => s.jolt).filter(Boolean)), scene).toEqual(scene === "boss-win" ? ["hit0"] : []);
    expect(all.some((s) => s.down), scene).toBe(false);
    const tops = all.filter((s) => s.top !== null).map((s) => s.top!);
    expect(Math.max(...tops) - Math.min(...tops), `${scene}: he never leaves the ground`).toBeLessThan(1);
  }
});

test("an end page whose battle wasn't fought on it (a reload, one opened later): no finisher, the boss falls at once", async ({ page }) => {
  await watch(page);
  await page.goto("/?scene=boss-win");
  await expect(page.locator(".results-duo")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2500);
  const all = await shots(page);
  expect(all.every((s) => s.does === null && s.jolt === null)).toBe(true);
  await expect(layer(page)).toHaveCount(0);
});

test("a real battle lost and one won: he comes; Play again takes a tap while he's there and ends it at once", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await watch(page);
  await page.goto("/?debug&pace=quick&mate=1&boss=hollow");
  await bossAloneFromHome(page);
  // (Looked for on every frame: he's down beside your pawn for half a second, and an `expect` looks once a second.)
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".fin-him")?.dataset.does === "help", null, { polling: "raf", timeout: 120_000 });
  // (A real tap at the button's middle: his layer takes none.)
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(layer(page)).toHaveCount(0);
  await expect(page.locator(".results")).toHaveCount(0);
  expect((await shots(page)).at(-1)!.does, "he was still there as the page went").not.toBe("gone");

  await page.goto("/?debug&pace=quick&win=1&boss=smudgy");
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  const all = await played(page);
  still(all);
  expect(order(all.map((s) => s.jolt).filter(Boolean))).toEqual(["land", "hit0", "hit1", "hit2"]);
});
