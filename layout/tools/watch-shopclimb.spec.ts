import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { TOWER_SHOP } from "@chessroyale/core";
import { localSql, pageAccountId, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/** The Battle Tower's shop during a climb: the first visit's line, buying, full hands, selling back, the refresh, too few tickets, the seal's lines, and every item there is, three at a time (put into the server's answer). STILLS_OUT. */
mkdirSync(process.env.STILLS_OUT!, { recursive: true }); test.describe.configure({ mode: "parallel" });
const IDS = Object.keys(TOWER_SHOP.items).filter((id) => (TOWER_SHOP.items as any)[id].ready);
for (const v of SIX) if (only([v]).length)
  test(`shop in a climb on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(300_000); const page = await account(browser, v), { shoot, step } = shooter(page, v, "shopclimb"), wait = (ms: number) => page.waitForTimeout(ms), uid = await pageAccountId(page);
    const tickets = (n: number) => localSql(page, "INSERT INTO wallets (user_id, tickets) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET tickets = excluded.tickets", uid, n);
    let swap: string[] | null = null;
    await page.route(/\/api\/tower\/shop(\/visit)?(\?|$)/, async (r) => { const res = await r.fetch(), b = (await res.json().catch(() => null)) as any; if (!swap || !b?.items) return r.fulfill({ response: res }); b.items = b.items.map((it: any, k: number) => { const id = swap![k]!, d = (TOWER_SHOP.items as any)[id]; return { ...it, id, price: d.price, tier: d.tier, name: d.name, line: d.line, state: "buy" }; }); await r.fulfill({ response: res, json: b }); });
    await tickets(12); expect((await page.request.post("/api/tower/run", { data: {} })).status()).toBe(200); await localSql(page, "UPDATE tower_runs SET peak = 1 WHERE user_id = ? AND status = 'open'", uid);
    await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await wait(500); await shoot("sc-door"); await card.getByRole("button", { name: "Go in" }).click();
    const room = page.locator("canvas.town-shop-canvas"), shop = page.getByTestId("tower-shop"); await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
    const open = async () => { await expect(async () => { if (await shop.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("aside") ?? null), cv = xy && (await room.boundingBox()); expect(cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(shop).toBeVisible({ timeout: 6000 }); }).toPass({ timeout: 40_000 }); await expect(shop).toHaveAttribute("data-ready", ""); };
    const back = async () => { await page.getByRole("dialog", { name: "Shop", exact: true }).getByRole("button", { name: "Back", exact: true }).click(); await expect(shop).toBeHidden(); await wait(400); };
    const slots = page.locator(".tws-slot"), buy = page.locator(".tws-buy"), own = page.locator(".tws-own:not([disabled])");
    await open(); await wait(400); await shoot("sc-first-soon"); await wait(3000); await shoot("sc-first");
    await step("buy", async () => { for (const n of [1, 2, 3]) { for (let k = 0; k < 3; k++) { await slots.nth(k).click(); if (await buy.isEnabled()) break; } await wait(250); await buy.click(); await wait(300); await shoot(`sc-bought-${n}-soon`); await wait(2200); await shoot(`sc-bought-${n}`); } });
    await step("own", async () => { await own.first().click(); await wait(400); await shoot("sc-sell"); await buy.or(page.getByRole("button", { name: /^Sell for/ })).first().click(); await wait(2200); await shoot("sc-sold"); });
    await step("refresh", async () => { await page.locator(".tws-refresh").click(); await wait(250); await shoot("sc-refresh-soon"); await wait(1800); await shoot("sc-refresh"); });
    await step("talk", async () => { for (const n of [1, 2, 3, 4]) { const at = await shop.page().getByRole("button", { name: "Talk to the seal" }).boundingBox(); await page.mouse.click(at!.x + at!.width / 2, at!.y + at!.height / 2); await wait(1800); await shoot(`sc-talk-${n}`); } });
    await step("broke", async () => { await back(); await tickets(3); await open(); await wait(1200); await slots.nth(1).click(); await wait(300); await shoot("sc-broke"); await tickets(98765); await back(); await open(); await wait(1200); await shoot("sc-rich"); });
    for (let i = 0; i < IDS.length; i += 3) await step(`items-${i}`, async () => { swap = [0, 1, 2].map((k) => IDS[(i + k) % IDS.length]!); await back(); await open(); await wait(900); for (const k of [0, 1, 2]) { await slots.nth(k).click(); await wait(250); await shoot(`sc-item-${swap[k]}`); } });
    await page.context().close();
  });
