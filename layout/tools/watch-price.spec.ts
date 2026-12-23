import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { championPrice, priceMoved } from "@chessroyale/core";
import { setCoins, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * "The price is 800 coins now. You weren't charged." in each buy window of the shop (the Champions tab's and every card with a price to pay), with a price that went up, down and up to five digits, with coins enough and short.
 * The window's size before and after, its words cut, outside it, on top of each other or under something, its buttons' middles, the card's new price. price--<size>.json, a picture of each.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`a price that changed, on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), out: any = { errors: [], seen: {} }; page.on("pageerror", (e) => out.errors.push(e.message));
    let now = 0; await page.route("**/api/shop/**", async (r) => (r.request().method() === "POST" && now ? r.fulfill({ status: 409, json: { message: priceMoved(now), price: now } }) : r.continue()));
    const facts = () => page.evaluate(() => {
      const d = [...document.querySelectorAll<HTMLElement>("[role=dialog]")].filter((e) => e.getClientRects().length).at(-1)!, b = d.getBoundingClientRect(), bad: string[] = [], ts: { t: string; q: DOMRect; e: HTMLElement }[] = [];
      const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement!; if (!n.textContent!.trim() || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.width > 1) ts.push({ t: n.textContent!.trim().slice(0, 30), q, e }); }
      for (const { t, q } of ts) if (q.left < b.left + 4 || q.right > b.right - 4 || q.top < b.top || q.bottom > b.bottom) bad.push(`outside: ${t}`);
      for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { if (ts[i]!.e === ts[j]!.e) continue; const [p, q] = [ts[i]!.q, ts[j]!.q], W = Math.min(p.right, q.right) - Math.max(p.left, q.left), H = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (W > 2 && H > 4) bad.push(`on each other: ${ts[i]!.t} + ${ts[j]!.t} ${Math.round(W)}x${Math.round(H)}`); }
      for (const e of d.querySelectorAll<HTMLElement>("*")) if (e.clientWidth && getComputedStyle(e).overflowX !== "visible" && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) bad.push(`cut: ${e.innerText.slice(0, 30)} ${e.scrollWidth - e.clientWidth},${e.scrollHeight - e.clientHeight}`);
      const btn = [...d.querySelectorAll("button")].filter((x) => x.getClientRects().length).map((x) => { const q = x.getBoundingClientRect(), h = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return `${x.innerText || x.getAttribute("aria-label")}${x.disabled ? " (grey)" : ""}${x.contains(h) ? "" : " UNDER"}`; });
      const say = d.querySelector<HTMLElement>(".shop-pop-say"), rows = say ? new Set([...(() => { const g = document.createRange(); g.selectNodeContents(say); return g.getClientRects(); })()].map((r) => Math.round(r.top))).size : 0;
      return { box: [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 10) / 10), win: b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight, say: say?.innerText, rows, size: say && getComputedStyle(say).fontSize, dd: [...d.querySelectorAll<HTMLElement>(".shop-pop-rows dd")].map((e) => e.innerText), btn, bad };
    });
    const one = async (name: string, tab: string, open: () => ReturnType<typeof page.locator>, price: number, shot: boolean) => {
      for (const [how, to, coins] of [["up", price + 60, 123456], ["down", Math.max(1, price - 15), 123456], ["big", 12500, 123456], ["up-short", price + 60, price + 5], ["down-short", Math.max(1, price - 15), price]] as const) {
        now = 0; await setCoins(page, coins); await page.goto("/shop?championRoll=ninja"); await page.getByRole("tab", { name: tab, exact: true }).click(); const b = open(); await b.scrollIntoViewIfNeeded(); await b.click();
        const d = page.getByRole("dialog").last(), buy = d.getByRole("button", { name: "Buy", exact: true }); if (!(await buy.waitFor({ timeout: 5000 }).then(() => true, () => false))) { out.seen[`${name}`] = { none: (await d.innerText()).slice(0, 120) }; return; } await page.waitForTimeout(500); const before = await facts(); now = to; await buy.click(); await expect(d.locator(".shop-pop-say")).toContainText("You weren't charged", { timeout: 8000 }); await page.waitForTimeout(400);
        const after = await facts(); out.seen[`${name} ${how}`] = { before: before.box, ...after, same: `${before.box}` === `${after.box}`, card: await b.innerText() }; if (shot || how === "up-short") await page.screenshot({ path: `${OUT}/${name}-${how}--${v.id}.png`, scale: "css" });
        writeFileSync(`${OUT}/price--${v.id}.json`, JSON.stringify(out, null, 1));
      }
    };
    await one("champion", "Champions", () => page.locator(".ct-buy .shop-price"), championPrice(), true);
    await page.getByRole("dialog").last().getByRole("button", { name: "Cancel" }).click().catch(() => undefined); now = 0; await page.goto("/shop"); await page.locator("[data-offer] .shop-price").first().waitFor();
    const offers = await page.locator("[data-offer]:has(.shop-price)").evaluateAll((es) => es.map((e) => [(e as HTMLElement).dataset.offer!, Number((e.querySelector(".shop-price")!.getAttribute("aria-label") ?? "").match(/[\d,]+/)?.[0].replace(/,/g, ""))] as const)); out.offers = offers;
    for (const [id, price] of offers) await one(id, "Shop", () => page.locator(`[data-offer="${id}"] .shop-price`), price, id === "key" || id === "bundle");
    await page.context().close();
  });
