import { expect, type Locator, type Page } from "@playwright/test";
import { asAdmin, test } from "./helpers.ts";

/**
 * "Change a page" (the Control Room, Eric, Dec 31: "I could pull up a page and actually draw on it or type on it"; docs/areas/ops.md):
 * /sizes?change. Draw, box, pin a note, type new words and move a thing on a live screen, on a phone and a computer, and what a helper
 * would get says each of them, with the elements they were made on.
 */
const draft = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hunchess.change.draft") ?? "{}"));
const tool = (page: Page, name: string) => page.locator(".ch-tools").getByRole("button", { name, exact: true }).click();

/** Drags on the page itself, from the middle of a part of the frame by so much, in steps. */
async function drag(page: Page, el: Locator, dx: number, dy: number) {
  const b = (await el.boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
}

test("?change is refused to anyone not an admin", async ({ page }) => {
  await page.goto("/sizes?change");
  await expect(page.getByText("This page is for admins only.")).toBeVisible();
  await expect(page.locator(".ch-page, iframe")).toHaveCount(0);
});

test("the service worker doesn't fetch it ahead, so no player's device downloads it", async ({ request }) => {
  const worker = await (await request.get("/sw.js")).text();
  expect(worker).toContain("/assets/index-");
  expect(worker).not.toContain("ChangePage-");
});

test("draw on a screen, pin a note, type new words, move a thing: all of it is in the request", async ({ page }) => {
  await asAdmin(page);
  await page.goto("/sizes?change&scene=duel-win&size=phone&theme=dark");
  const game = page.frameLocator(".ch-screen iframe");
  const again = game.getByRole("button", { name: "Play again" });
  await expect(again).toBeVisible({ timeout: 60_000 });

  await tool(page, "Box");
  await drag(page, again, 40, 20);
  await tool(page, "Note");
  const b = (await again.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.getByLabel("Your note").fill("Make this green");

  // New words show on the page at once, and the game still draws into its own text.
  await tool(page, "Words");
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.getByLabel("The new words").fill("One more");
  await expect(game.getByRole("button", { name: "One more" })).toBeVisible();

  await tool(page, "Move");
  const home = game.getByRole("button", { name: "Home", exact: true });
  const was = (await home.boundingBox())!;
  await drag(page, home, 0, -30);
  await page.getByRole("button", { name: "Bigger", exact: true }).click();
  await expect.poll(async () => (await home.boundingBox())!.y).toBeLessThan(was.y - 20);

  // (Kept on the device a moment after the tap.)
  await expect.poll(async () => (await draft(page)).changes?.edits?.[1]?.scale).toBe(1.1);
  const { changes } = await draft(page);
  expect(changes.marks.map((m: { kind: string }) => m.kind)).toEqual(["box", "note"]);
  expect(changes.marks[1].on.el.text).toBe("Play again");
  expect(changes.edits[0]).toMatchObject({ kind: "words", was: "Play again", now: "One more", el: { tag: "button", text: "Play again" } });
  expect(changes.edits[1]).toMatchObject({ kind: "thing", scale: 1.1, dx: 0, hidden: false, el: { text: "Home" } });
  expect(changes.edits[1].dy).toBeLessThan(-20);

  // Another size is another page: the same elements are found there again.
  await page.getByLabel("Screen size").selectOption("laptop");
  await expect(game.getByRole("button", { name: "One more" })).toBeVisible({ timeout: 60_000 });

  if (test.info().project.name === "phone") await page.getByRole("button", { name: /^Next/ }).click();
  await expect(page.locator(".ch-list li")).toHaveCount(4);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".ch-send")).toContainText("“Play again” becomes “One more”");
});
