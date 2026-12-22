import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asServerAdmin, asSignedIn, bossAloneFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";

/**
 * One of each kind of pop-up that shares `.locker-dialog-back`: the shop's buy window and gambling warning, an item's preview and a delete question, the
 * champions' windows, the welcome notice, the day streak's note, a scoresheet's window and the reward card. A picture of each and pops--<part>--<size>.json: its box, how far
 * its middle is from the middle of the space under the banner, words cut, buttons out of reach, and whether its last button closes it.
 * WATCH_BANNER=1 shows the maintenance banner (nine.ts). STILLS_SIZES picks sizes; POPS=shop,locker,champions,notices,reward.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const POPS = (process.env.POPS ?? "shop,locker,champions,notices,reward").split(",");
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const part of POPS)
    test(`pops on ${v.label}, ${part} (${THEME}${process.env.WATCH_BANNER ? ", banner" : ""})`, async ({ browser }) => {
      test.setTimeout(200_000);
      const out: Record<string, unknown> = {};
      const page: Page = part === "reward" ? await (await viewportContext(browser, v)).newPage() : await account(browser, v);
      page.setDefaultTimeout(12_000);
      const save = async (n: string, close: RegExp) => {
        const dlg = page.locator('[role="dialog"]:visible').last();
        await dlg.waitFor();
        await page.waitForTimeout(part === "reward" ? 2000 : 700);
        await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
        const at = await page.evaluate(() => {
          const d = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].filter((e) => e.getClientRects().length).at(-1)!, r = d.getBoundingClientRect(), back = d.closest<HTMLElement>(".locker-dialog-back");
          const b = document.querySelector(".maint-banner")?.getBoundingClientRect(), k = back?.getBoundingClientRect(), top = Math.max(b?.bottom ?? 0, k?.top ?? 0), foot = k?.bottom ?? innerHeight;
          return { back: !!back, banner: b ? [b.top, b.bottom].map(Math.round) : null, onBanner: b ? Math.round(b.bottom - r.top) : 0, offMiddle: Math.round((r.top + r.bottom) / 2 - (top + foot) / 2), room: [Math.round(r.top - top), Math.round(foot - r.bottom)] };
        });
        const many = await page.locator('[role="dialog"]:visible').count(), f = await windowFacts(page), ok = dlg.getByRole("button", { name: close }).last();
        const shut = await ok.click({ timeout: 4000 }).then(() => expect(page.locator('[role="dialog"]:visible')).toHaveCount(many - 1, { timeout: 4000 })).then(() => "closed", (e) => `didn't close: ${String(e).slice(0, 80)}`);
        out[n] = { ...at, ...f, shut };
        writeFileSync(`${OUT}/pops--${part}--${v.id}.json`, JSON.stringify(out, null, 1));
      };
      const step = (n: string, run: () => Promise<void>) => run().catch(async (e) => { out[n] = { failed: String(e).slice(0, 240) }; await page.screenshot({ path: `${OUT}/${n}-failed--${v.id}.png`, scale: "css" }); });
      const tab = async (name: string) => { await page.locator(".area-tabs").getByRole("tab", { name, exact: true }).click(); await page.waitForTimeout(700); };
      if (part === "shop") {
        await page.goto("/shop");
        await page.locator(".screen.shop").first().waitFor();
        await page.waitForTimeout(1500);
        await step("buy", async () => { await page.locator(".screen.shop .shop-price:visible:enabled").first().click(); await save("buy", /cancel|close|not now/i); });
        await step("gambling", async () => { await page.goto("/shop?crates"); await page.waitForTimeout(1200); await page.locator(".gamble-ring:visible").first().click(); await save("gambling", /ok|close|got it/i); });
      }
      if (part === "locker") {
        await page.goto("/shop");
        await tab("Locker");
        await page.locator(".locker-item").first().waitFor();
        await step("preview", async () => { await page.getByRole("button", { name: /^Preview .*Bunny Hood/ }).first().click(); await save("preview", /close/i); });
        await step("delete", async () => { await page.keyboard.press("Escape"); await page.locator(".locker-item").filter({ hasText: /Beanie/ }).first().click({ button: "right" }); await save("delete", /cancel/i); });
      }
      if (part === "champions") {
        await page.goto("/shop?championRoll=ninja,reina");
        await tab("Champions");
        await step("odds", async () => { await page.getByRole("button", { name: "Show odds" }).click(); await save("odds", /ok/i); });
        await step("champion", async () => { await page.locator(".ct-champion").first().click(); await save("champion", /close/i); });
        await step("random", async () => { await page.locator(".ct-buy .shop-price").click({ timeout: 3000 }); await save("random", /cancel/i); });
      }
      if (part === "notices") {
        await step("streak", async () => { await page.goto("/?nolanding"); await page.locator(".qo-open:visible, button[aria-label*=uests]:visible, button:visible:has-text(\"Daily Quests\")").first().click(); await page.getByRole("button", { name: "How your day streak works" }).click(); await save("streak", /ok|close/i); });
        await step("scoresheet", async () => { await page.goto("/?scene=scoresheet-end-open"); await save("scoresheet", /ok|close|done/i); });
        await page.route(/\/api\/me(\?.*)?$/, async (r) => { const res = await r.fetch(), b = await res.json(); await r.fulfill({ response: res, json: { ...b, locker: { ...b.locker, welcome: { games: 0, next: 5, unopened: 1, status: "ready", notice: true } } } }); });
        await step("welcome", async () => { await page.goto("/?nolanding"); await page.locator(".welcome-notice").waitFor(); await save("welcome", /ok|close/i); });
      }
      if (part === "reward")
        await step("reward", async () => {
          await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
          await page.goto("/?nolanding");
          await asSignedIn(page, `rw${v.width}${process.env.WATCH_BANNER ? "b" : ""}`);
          await asServerAdmin(page);
          // (The daily reward asks for 15 moves: the page says 20, as e2e/xp-rewards.spec.ts does.)
          await page.route("**/api/results", (r) => r.continue({ postData: JSON.stringify({ ...JSON.parse(r.request().postData() ?? "{}"), moves: 20 }) }));
          await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xp=0&xpgame=12&quests=squad-up,fifty-fifty,regular");
          await bossAloneFromHome(page);
          await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
          await submitMove(page, "h5f7");
          await page.getByTestId("reward-box").waitFor({ timeout: 60_000 });
          await save("reward", /ok/i);
        });
      writeFileSync(`${OUT}/pops--${part}--${v.id}.json`, JSON.stringify(out, null, 1));
      await page.context().close();
    });
