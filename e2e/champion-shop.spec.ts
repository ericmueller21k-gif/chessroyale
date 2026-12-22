import { expect, type Page } from "@playwright/test";
import { CHAMPION_LINES, CHROMAS, SHOP } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asSignedIn, bossAloneFromHome, localSql, pageAccountId, setCoins, test } from "./helpers.ts";

/**
 * Buying and wearing a champion (Eric, Dec 21; docs/areas/shop.md, "Champions"), on a phone and a computer. Nothing is on sale while
 * `SHOP.champions.roll` is empty, so the buys here send their own roll, which only a test server takes.
 * CHAMPION_SHOTS=<dir>: the stills for the PR.
 */
test.use({ actionTimeout: 15_000 });
const SHOTS = process.env.CHAMPION_SHOTS;
const shot = async (page: Page, name: string) => void (SHOTS && (await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}.png` })));

const buy = async (page: Page, n: number, roll: readonly string[]) => {
  const res = await page.request.post("/api/shop/champion", { data: { request: `e2e-champion-${n}-${Date.now()}`, roll } });
  expect(res.status(), await res.text()).toBe(200);
  return ((await res.json()) as { bought: { champion: string; chroma: string } }).bought;
};
const champions = async (page: Page) => ((await (await page.request.get("/api/me")).json()) as { shop: { coins: number; champions: { on: unknown; owned: unknown[] } } }).shop;

test("a champion you bought is worn from the locker's Champions tab: his colors, Swap colors, saved on the account (a reload keeps it), the God King again, and in a boss battle", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asSignedIn(page, "champion");
  await setCoins(page, SHOP.champions.price * 3 + 5);
  const got = [await buy(page, 1, ["storm-wizard"]), await buy(page, 2, ["ninja"]), await buy(page, 3, ["ninja"])];
  expect((await champions(page)).coins).toBe(5);
  const ninja = got.filter((g) => g.champion === "ninja").map((g) => g.chroma);
  expect(new Set(ninja).size).toBe(2);

  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker", exact: true }).click();
  await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  const tiles = page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio");
  await expect(tiles.locator("strong")).toHaveText(["God King", "Storm Wizard", "Ninja"]);
  const swap = page.getByRole("button", { name: "Swap colors", exact: true });
  const colors = page.getByRole("radiogroup", { name: "Colors" }).getByRole("radio");
  await expect(colors).toHaveCount(CHROMAS.length + 1);
  // The God King is on: he has only his own colors, so they and the swap are greyed.
  await expect(tiles.nth(0)).toHaveAttribute("aria-checked", "true");
  await expect(swap).toBeDisabled();
  for (const c of await colors.all()) await expect(c).toBeDisabled();
  const him = page.locator(".locker-champion .god-king");
  await expect(him).not.toHaveAttribute("data-champion");
  /** His window's box on the page, however far it's scrolled. */
  const windowBox = () => page.locator(".locker-preview").evaluate((e) => ((r) => [r.x, r.y + scrollY, r.width, r.height].map(Math.round))(e.getBoundingClientRect()));
  const box = await windowBox();
  // (His whole frame, every swing of his, inside it.)
  const frame = await him.locator("canvas").evaluate((e) => ((r) => [r.x, r.y + scrollY, r.width, r.height])(e.getBoundingClientRect()));
  expect(frame[0]).toBeGreaterThanOrEqual(box[0]!);
  expect(frame[1]).toBeGreaterThanOrEqual(box[1]!);
  expect(frame[0]! + frame[2]!).toBeLessThanOrEqual(box[0]! + box[2]!);
  expect(frame[1]! + frame[3]!).toBeLessThanOrEqual(box[1]! + box[3]!);

  // The Ninja, in his original colors; then one he was bought in; one he wasn't stays greyed.
  await tiles.nth(2).click();
  await expect(him).toHaveAttribute("data-champion", "ninja");
  await expect(him).toHaveAttribute("data-look", "");
  for (const c of CHROMAS) await expect(page.locator(`[data-chroma="${c.id}"]`)).toBeEnabled({ enabled: ninja.includes(c.id) });
  await page.locator(`[data-chroma="${ninja[0]}"]`).click();
  const first = await him.getAttribute("data-look");
  expect(first).not.toBe("");
  await swap.click();
  await expect(him).not.toHaveAttribute("data-look", first!);
  await expect.poll(async () => (await champions(page)).champions.on).toEqual({ champion: "ninja", chroma: ninja[0], colors: "secondary" });
  expect(await windowBox()).toEqual(box);
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, "locker");

  // The account keeps it: a reload, then a boss battle (no champion in the address).
  const look = await him.getAttribute("data-look");
  await page.goto("/?debug&laststand=0&boss=gingerbread&clock=60");
  await bossAloneFromHome(page);
  const fighter = page.locator(".boss-dock .god-king[data-champion]");
  await expect(fighter).toHaveAttribute("data-champion", "ninja", { timeout: 40_000 });
  await expect(fighter).toHaveAttribute("data-look", look!);

  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker", exact: true }).click();
  await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(tiles.nth(2)).toHaveAttribute("aria-checked", "true");
  await tiles.nth(0).click();
  await expect(him).not.toHaveAttribute("data-champion");
  await expect.poll(async () => (await champions(page)).champions.on).toBeNull();
  expect(errors).toEqual([]);
});

test("the locker's Champions tab at every key size, with the God King alone and with champions: the way to the Shop and the first champions in view, the figure whole in his window, nothing wider than the shop's column", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "it sets every size itself");
  test.setTimeout(3 * 60_000);
  await asSignedIn(page, "champsizes");
  const openTab = async () => {
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Locker", exact: true }).click();
    await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
    await expect(page.locator(".locker-champion canvas")).toBeVisible();
  };
  const look = async (state: string) => {
    await openTab();
    for (const size of KEY_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      // (The names: one line each, all one size. The cards' widths differ by up to 1/64 px, so the letters do by a hair.)
      const at = () =>
        page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const [win, him, link, tile] = [".locker-preview", ".locker-champion canvas", ".locker-champions .link-button", "[data-champion-pick]"].map(box) as [DOMRect, DOMRect, DOMRect, DOMRect];
          const line = document.querySelector<HTMLElement>(".locker-champions > p")!;
          return { line: line.scrollWidth <= line.clientWidth && (line.clientWidth < 500 || (line.offsetHeight < 20 && parseFloat(getComputedStyle(line).fontSize) >= 12)), whole: him.top >= win.top && him.bottom <= win.bottom && him.left >= win.left && him.right <= win.right, link: link.bottom <= innerHeight, tile: innerHeight - tile.top >= 40, inColumn: win.right <= box(".area-tabs").right + 3 && box(".locker-tabs").right <= box(".area-tabs").right + 3, names: [...document.querySelectorAll<HTMLElement>(".champ-list strong")].every((n) => n.getClientRects().length === 1 && n.offsetHeight === 18 && n.offsetWidth <= n.parentElement!.clientWidth - 8 && Math.abs(parseFloat(getComputedStyle(n).fontSize) - parseFloat(getComputedStyle(document.querySelector(".champ-list strong")!).fontSize)) < 0.05) };
        });
      await expect.poll(at, { message: `${state}, ${size.name}` }).toEqual({ line: true, whole: true, link: true, tile: true, inColumn: true, names: true });
      await shot(page, `${state}-${size.width}x${size.height}`);
    }
  };
  await look("alone");
  await setCoins(page, SHOP.champions.price * 3);
  for (const n of [1, 2, 3]) await buy(page, n, ["ninja"]);
  await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES ('${await pageAccountId(page)}', 'storm-wizard', 'stained-glass', 1, 1)`);
  await page.request.post("/api/shop/champion-on", { data: { champion: "storm-wizard", chroma: "stained-glass", colors: "primary" } });
  await look("owned");
  // (Nothing on sale here: the way to the Shop's champions is greyed, and says so.)
  await expect(page.locator(".locker-champions").getByRole("button", { name: "Get champions" })).toBeEnabled({ enabled: SHOP.champions.roll.length > 0 });
  if (!SHOP.champions.roll.length) await expect(page.locator(".locker-champions")).toContainText(CHAMPION_LINES.soon);
  // (The longest color name fits beside "Swap colors", in the narrowest columns.)
  for (const [width, height] of [[360, 640], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".champ-colors-name")).toHaveText("ColorsStained Glass");
    expect(await page.locator(".champ-colors-head").evaluate((e) => e.firstElementChild!.getBoundingClientRect().right <= e.lastElementChild!.getBoundingClientRect().left - 8 && e.scrollWidth <= e.clientWidth), `${width}`).toBe(true);
  }
  // ("Not tradeable" on each champion but the God King: none trades for now.)
  await expect(page.locator(".locker-champions .not-tradeable")).toHaveCount(2);
});
