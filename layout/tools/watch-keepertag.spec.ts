import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, enterTown, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/**
 * A Shopkeeper's bubble and his name tag, every frame (KEEPERTAG lines): his Talk pressed, his line said, the tag back after it. Layout fixes 19 (107). KG_HOMES=tower,moo,zebra (zebra: an admin's town).
 * kg-<home>-<1 talks|2 after>. The walk to him is a tap on his own square's floor, so the town's chat isn't in the way. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const watch = (p: Page) => p.evaluate(() => { const w = window as any; w.__k = []; let was = ""; const f = () => { w.__kf = requestAnimationFrame(f); const say = w.__towerClerkSay?.() ?? w.__shopKeeperSay?.() ?? null, k = JSON.stringify([say, w.__shopKeeperTag?.() ?? "no hook"]); if (k !== was) { was = k; w.__k.push([Math.round(performance.now()), say, w.__shopKeeperTag?.() ?? "no hook"]); } }; f(); });
let who = 0;
for (const v of only(SIX)) for (const home of (process.env.KG_HOMES ?? "tower,moo").split(",")) test(`the keeper's tag of ${home} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(150_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }), shot = (n: string) => p.screenshot({ path: `${OUT}/kg-${home}-${n}--${v.id}--${THEME}.png`, scale: "css" });
  if (home === "zebra") { await asAdmin(p); await p.goto("/?nolanding"); await p.waitForTimeout(1500); }
  await enterTown(p, `/town?sky=day&debug&pace=quick&townroom=kg${home}${v.width}${Date.now()}${who++}`, 90_000); const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) }); await tapInTown(p, "home", home as any, door); await door.getByRole("button", { name: "Go in" }).click();
  const room = p.locator("canvas.town-shop-canvas"); await expect(room).toHaveAttribute("data-ready", "1", { timeout: 40_000 }); await watch(p);
  if (home !== "tower") {
    await p.waitForTimeout(3500); await p.addStyleTag({ content: ".town-chat, .town-chat *{pointer-events:none!important}" }); const card = p.getByRole("dialog", { name: "Shopkeeper", exact: true });
    await expect(async () => { if (await card.isVisible()) return; const xy = await p.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), cv = (await room.boundingBox())!; expect(xy).toBeTruthy(); await p.mouse.click(cv.x + xy.x, cv.y + xy.y); await expect(card).toBeVisible({ timeout: 9000 }); }).toPass({ timeout: 40_000 });
    await p.waitForTimeout(400); await shot("0-card"); await card.getByRole("button", { name: "Talk" }).click(); await p.waitForTimeout(500);
  } else { await expect.poll(() => p.evaluate(() => (window as any).__towerClerkSay?.() ?? null), { timeout: 20_000, intervals: [60] }).not.toBeNull(); await p.waitForTimeout(400); }
  await shot("1-talks"); await p.waitForTimeout(9000); await shot("2-after");
  console.log(`KEEPERTAG ${v.id} ${home}: ${JSON.stringify(await p.evaluate(() => (window as any).__k.map((r: any[], i: number, l: any[]) => `${i ? r[0] - l[i - 1][0] : 0} ms: ${r[1] ? `says "${String(r[1]).slice(0, 26)}"` : "quiet"}, tag ${r[2]}`)))}`); await p.context().close();
});
