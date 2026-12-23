import { expect } from "@playwright/test";
import { asAdmin, enterTown, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/** Inside a boss's house in the town: a picture, and where the room's drawing ends against the canvas (HO_ADMIN=1 for the houses only admins have; HO_IDS="tiger=Babur's Circus,clown=Boingo's Funhouse"). shots-house--<size>.json. */
test.describe.configure({ mode: "parallel" });
const IDS = (process.env.HO_IDS ?? "tiger=Babur's Circus").split(",").map((x) => x.split("=") as [string, string]);
for (const v of only(SIX))
  test(`houses on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(9 * 60_000); const page = await account(browser, v), { shoot, step, save, errors } = shooter(page, v, "house"); if (process.env.HO_ADMIN) await asAdmin(page);
    for (const [id, name] of IDS) await step(id, async () => {
      await enterTown(page, `/town?sky=day&debug&townroom=ho${id}${v.width}${Date.now()}`, 90_000); const card = await tapInTown(page, "home", id, page.getByRole("dialog", { name, exact: true }));
      await card.getByRole("button", { name: "Go in" }).click(); await expect(page.locator("canvas.town-shop-canvas")).toHaveAttribute("data-ready", "1", { timeout: 25_000 }); await page.waitForTimeout(1200); await shoot(`house-${id}`); await page.waitForTimeout(4000); await shoot(`house-${id}-later`);
    });
    save(); console.log("HO", v.id, OUT, JSON.stringify(errors).slice(0, 400)); await page.context().close();
  });
