import { expect } from "@playwright/test";
import { asSignedIn, giveItems, test, wearItem } from "./helpers.ts";

/**
 * Home's profile card (Eric, Nov 6; the taps split on Nov 7): a tap on your pawn opens your inventory (the shop's Locker tab); a
 * tap on your icon opens the icon picker (your profile's Edit sheet, on the icon); a tap on your name or rank line opens your
 * public profile (the page others see). Only those three are taps: the rest of the card does nothing. Each is a real button with
 * its own focus ring. The page never zooms: the viewport says user-scalable=no.
 */

test("the viewport forbids zoom", async ({ page }) => {
  await page.goto("/");
  const content = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(content).toContain("user-scalable=no");
  expect(content).toContain("maximum-scale=1");
});

test("a tap on your pawn opens your inventory; a tap on your icon opens the icon picker", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open your inventory" }).click();
  await expect(page.getByRole("tab", { name: "Inventory" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");

  await page.goto("/");
  await page.getByRole("button", { name: "Edit icon" }).click();
  // (Your icon's edit sheet: the address stays /profile, your own page.)
  await expect(page).toHaveURL(/\/profile$/);
  const sheet = page.getByRole("dialog", { name: "Edit name & icon" });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".icon-editor")).toBeVisible();
});

test("a tap on your name or rank opens your public profile; the rest of the card does nothing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "View your profile" })).toBeVisible();
  const hero = (await page.locator(".fd-hero").boundingBox())!;

  // Empty card space (the panel's bottom corner, under the tag and the pawn): nothing opens, nothing moves.
  await page.mouse.click(hero.x + 8, hero.y + hero.height - 8);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit name & icon" })).toHaveCount(0);

  // The name: your public profile, the address /profile/ID (the page others see).
  await page.getByRole("button", { name: "View your profile" }).click();
  // (Your id, as the account the page loaded: a guest's is made on the first visit, so it's read once the page is up.)
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
  await expect(page).toHaveURL(new RegExp(`/profile/${id}$`));
  await expect(page.getByRole("heading", { name: "Player Profile", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit name & icon" })).toHaveCount(0);
});

test("the icon and the name are keyboard buttons with a focus ring", async ({ page }) => {
  await page.goto("/");
  const icon = page.getByRole("button", { name: "Edit icon" });
  const name = page.getByRole("button", { name: "View your profile" });
  await icon.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await icon.evaluate((e) => [e.matches(":focus-visible"), getComputedStyle(e).outlineStyle])).toEqual([true, "solid"]);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/profile$/);

  await page.goto("/");
  await name.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await name.evaluate((e) => [e.matches(":focus-visible"), getComputedStyle(e).outlineStyle])).toEqual([true, "solid"]);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/profile\/[A-Za-z0-9_-]+$/);
});

test("phone: a hat at the top of its box stays clear of View profile's words, which don't move; with no hat the pawn is as it was (Dec 24)", async ({ page }) => {
  test.skip(test.info().project.name === "desktop", "a computer's card has the room");
  await page.goto("/?nolanding");
  await asSignedIn(page);
  const [skin, hood] = await giveItems(page, [{ def: "gingerbread", color: "yellow" }, { def: "easter-bunny-hood", color: "yellow" }]);
  const read = async () => {
    const out = [];
    await page.goto("/?nolanding");
    await expect(page.locator(".fd-hero .avatar")).toBeVisible();
    for (const [w, h] of [[360, 800], [390, 844], [430, 932]] as const) {
      await page.setViewportSize({ width: w, height: h });
      out.push(await page.evaluate(() => {
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect();
        const [pawn, avatar, words] = [box(".fd-hero .fd-pawn-hero"), box(".fd-hero .avatar"), box(".fd-hero-profile-text")];
        // (The highest an item may rise: 9 points above the pawn's square.)
        return { words: [words.x, words.y], whole: avatar.height / pawn.height, room: avatar.y - 0.09 * avatar.height - words.bottom };
      }));
    }
    return out;
  };
  const bare = await read();
  for (const b of bare) expect(b.whole, "no hat: the pawn's own size").toBeCloseTo(0.89, 2);
  await wearItem(page, "skin", skin!);
  await wearItem(page, "head", hood!);
  const worn = await read();
  expect(worn.map((x) => x.words), "the line stays put").toEqual(bare.map((x) => x.words));
  for (const x of worn) expect(x.room, "the tip under the words").toBeGreaterThanOrEqual(1);
});
