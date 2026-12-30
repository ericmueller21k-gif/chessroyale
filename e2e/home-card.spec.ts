import { expect } from "@playwright/test";
import { modeRankSettings, rankView } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asSignedIn, giveItems, test, wearItem } from "./helpers.ts";
import { rankAt } from "./public-profile-data.ts";

/**
 * Home's profile card (Eric, Nov 6; the taps split on Nov 7): a tap on your pawn opens your inventory (the shop's Locker tab); a
 * tap on your icon opens the icon picker (your profile's Edit sheet, on the icon); a tap on your name opens your public profile (the
 * page others see); a tap on your rank opens the ranks (Dec 30). The rest of the card does nothing. Each is a real button with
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

test("a tap on your name opens your public profile; the rest of the card does nothing", async ({ page }) => {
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

test("a tap on your rank opens the ranks with yours marked, for the mode shown; Back and Escape close them first (Eric, Dec 30)", async ({ page }) => {
  // (The server's answer, faked: Gold II in 50 v 50, one of three placements in Squads, no 1 v 1 game yet.)
  const gold = rankAt("gold", 2, 45);
  const placing = rankView({ games: 1, ladder: null }, modeRankSettings("squads"));
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, crowdRank: { rank: gold, games: 12, wins: 1, peak: gold }, squadsRank: { rank: placing, games: 1, wins: 0, peak: null } } });
  });
  const rank = page.locator(".fd-hero-rankbtn");
  const ranks = page.getByRole("dialog", { name: /^Ranks/ });
  const marked = ranks.locator('[aria-current="true"]');
  for (const [mode, line, title, row, first] of [
    ["1v1", "Unranked", "Ranks", "Placement", "First 5 games"],
    ["crowd", "50 v 50 · Gold II – 45", "Ranks · 50 v 50", "Gold II", "First 3 games"],
    ["squads", "Squads · Placement 1/3", "Ranks · Squads", "Placement", "First 3 games"],
  ] as const) {
    await page.goto(`/?nolanding&mode=${mode}`);
    await expect(rank).toHaveText(line);
    await rank.click();
    await expect(ranks.getByRole("heading")).toHaveText(title);
    await expect(marked).toHaveCount(1);
    await expect(marked).toBeInViewport();
    await expect(marked.locator(".rk-name")).toHaveText(row);
    await expect(marked.locator(".rk-who")).toHaveText("You");
    await expect(ranks.locator(".rk-placing .rk-from")).toHaveText(first);
    if (mode === "crowd") await page.goBack();
    else await page.keyboard.press("Escape");
    await expect(ranks).toHaveCount(0);
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  }
  // Your rank and "View profile" at every key size: each its own room, neither box over the other's or its words, a finger's tap on the
  // middle of each word its own.
  for (const s of KEY_SIZES) {
    await page.setViewportSize({ width: s.width, height: s.height });
    for (const at of ["/?nolanding", "/?nolanding&mode=crowd"]) {
      await page.goto(at);
      await expect(rank).toHaveText(/Unranked|Gold II/);
      const r = await page.evaluate(() => {
        const mid = (q: string) => { const g = document.createRange(); g.selectNodeContents(document.querySelector(q)!); const b = g.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest("button")?.className ?? ""; };
        const [a, b] = [".fd-hero-rankbtn", ".fd-hero-profile"].map((q) => document.querySelector(q)!.getBoundingClientRect()) as [DOMRect, DOMRect];
        return { overlap: Math.max(0, Math.round(a.bottom - b.top)), rank: a.height >= 24, link: b.height >= 44, taps: [mid(".fd-hero-name"), mid(".fd-hero-sub"), mid(".fd-hero-profile-text")] };
      });
      expect(r, `${s.name} ${s.width}×${s.height} ${at}`).toEqual({ overlap: 0, rank: true, link: true, taps: ["fd-hero-namebtn", "fd-hero-rankbtn", "fd-hero-profile"] });
    }
  }
});

test("your rank on your two profile pages opens the ranks too; Back closes them, then the page (Eric, Dec 30)", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/?nolanding&rank=paragon-4");
  const ranks = page.getByRole("dialog", { name: "Ranks" });
  await page.getByRole("button", { name: "View profile", exact: true }).click();
  const yours = page.getByRole("button", { name: /^You: Paragon IV/ });
  await expect(yours).toHaveCount(2);
  for (const b of await yours.all()) {
    await b.click();
    await expect(ranks.locator('[aria-current="true"] .rk-name')).toHaveText("Paragon IV");
    await page.goBack();
    await expect(ranks).toHaveCount(0);
  }
  await page.getByRole("button", { name: "View public profile" }).click();
  await yours.click();
  await expect(ranks.locator('[aria-current="true"] .rk-name')).toHaveText("Paragon IV");
  await page.keyboard.press("Escape");
  await expect(ranks).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Player Profile", level: 1 })).toBeVisible();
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
