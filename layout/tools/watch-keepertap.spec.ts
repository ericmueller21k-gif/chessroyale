import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { enterTown, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/** A tap on the Shopkeeper as you walk into a shop: what lies over him, how much of his box, and what the tap does (KEEPERTAP lines). KT_HOMES, KT_FRESH=1 (a player who never touched a setting). kt-<home>-<0 before|1 after>. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) for (const home of (process.env.KT_HOMES ?? "tiger,gardener,alfil,bigboy,hollow,pig,gingerbread,folio,smudgy,clown,grex,sawyer,hopper,moo").split(",")) test(`a tap on the keeper of ${home} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(150_000); const p = process.env.KT_FRESH ? await (await viewportContext(browser, v)).newPage() : await account(browser, v, { name: "Maximilian Wolfe" });
  await enterTown(p, `/town?sky=day&debug&townroom=kt${home}${v.width}${Date.now()}`, 90_000); const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) }); await tapInTown(p, "home", home as any, door); await door.getByRole("button", { name: "Go in" }).click();
  const room = p.locator("canvas.town-shop-canvas"); await expect(room).toHaveAttribute("data-ready", "1", { timeout: 40_000 }); await p.waitForTimeout(4000);
  // (Where he is, read with everything over the room let through for one moment; then what a finger there would really touch.)
  const at = await p.evaluate(() => { const st = document.createElement("style"); st.textContent = "body *:not(canvas.town-shop-canvas){pointer-events:none!important} canvas.town-shop-canvas{pointer-events:auto!important}"; document.head.append(st); const xy = (window as any).__shopAt?.("keeper"); st.remove(); if (!xy) return null; const c = document.querySelector("canvas.town-shop-canvas")!.getBoundingClientRect(), x = c.left + xy.x, y = c.top + xy.y, e = document.elementFromPoint(x, y) as HTMLElement; let over = 0, all = 0; for (let dx = -14; dx <= 14; dx += 7) for (let dy = -28; dy <= 14; dy += 7) { all++; if (document.elementFromPoint(x + dx, y + dy)?.tagName !== "CANVAS") over++; } const t = document.querySelector(".town-chat")?.getBoundingClientRect(); return { x: Math.round(x), y: Math.round(y), hit: `${e.tagName}.${e.className}`, over: `${over} of ${all}`, chat: t && [t.left, t.top, t.right, t.bottom].map(Math.round) }; });
  await p.screenshot({ path: `${OUT}/kt-${home}-0--${v.id}.png`, scale: "css" }); if (!at) { console.log(`KEEPERTAP ${v.id} ${home}: he isn't on the screen`); return p.context().close(); }
  const you = () => room.getAttribute("data-you"), was = await you(); await (v.phone ? p.touchscreen.tap(at.x, at.y) : p.mouse.click(at.x, at.y)); await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/kt-${home}-1--${v.id}.png`, scale: "css" });
  const card = await p.getByRole("dialog", { name: "Shopkeeper", exact: true }).waitFor({ timeout: 9000 }).then(() => true, () => false);
  console.log(`KEEPERTAP ${v.id} ${home}: ${JSON.stringify(at)} -> ${card ? "his card" : "NO CARD"}, you ${was} -> ${await you()}, typing in ${await p.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`)}`); await p.context().close();
});
