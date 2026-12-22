import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, viewportContext } from "./nine.ts";
/** Battle Tower's lobby at the small window: every point round the clerk clicked (his name, him, his desk), and what each click reaches. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test("clerk tap on small window", async ({ browser }) => {
  test.setTimeout(150_000);
  const v = SIX.find((s) => s.id.startsWith("small-window"))!;
  const page = await (await viewportContext(browser, v)).newPage();
  await page.goto("/town?debug&pace=quick&sky=day");
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
  await page.waitForTimeout(5000);
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  console.log("chat box:", JSON.stringify(await page.evaluate(() => { const r = document.querySelector(".town-chat")!.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })));
  for (const [what, x, y] of [["name", 334, 287], ["head", 340, 325], ["chest", 336, 350], ["bell", 359, 358], ["desk sign", 299, 391], ["desk right", 372, 400], ["floor before desk", 330, 425]] as const) {
    const el = await page.evaluate(([a, b]) => { const e = document.elementFromPoint(a!, b!) as HTMLElement | null; return e ? `${e.tagName}.${e.className}` : null; }, [x, y]);
    await page.mouse.click(x, y);
    const opened = await clerk.waitFor({ timeout: 3500 }).then(() => true, () => false);
    console.log(what, x, y, "->", el, opened ? "OPENS" : "nothing", await room.getAttribute("data-you"));
    if (opened) { await page.screenshot({ path: `${OUT}/clerktap-${what}.png` }); await page.keyboard.press("Escape"); await clerk.waitFor({ state: "hidden", timeout: 4000 }).catch(() => {}); }
  }
  await page.screenshot({ path: `${OUT}/clerktap-end.png` });
});
