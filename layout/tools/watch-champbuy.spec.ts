import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { asSignedIn, localSql, pageAccountId, setCoins, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/** The layout watch's check of buying a champion (PR #1605): "Loading champions", the tab, the buy window in each of its states, each champion's
 *  opening with Use and Done in the longest color, and the locker's Champions tab with nothing and with everything. WATCH_WHO="goose,reina": only those. */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/champbuy");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const SIZES = SIX.filter((v) => !ONLY || ONLY.includes(v.id));
const WHO = (process.env.WATCH_WHO ?? "storm-wizard,ninja,goose,reina").split(",");
const COLOR = process.env.WATCH_COLOR ?? "stained-glass";
const facts = (page: Page, sel: string) =>
  page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].map((e) => {
    const b = e.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { el: `${e.className.toString().split(" ").slice(0, 2).join(".") || e.tagName} ${(e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 30)}`, box: [b.left, b.top, b.width, b.height].map(Math.round),
      cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, out: b.width > 0 && (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight), under: !!top && !e.contains(top) && !top.contains(e) };
  }), sel);
for (const v of SIZES)
  test(`champbuy on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(400_000);
    const all: Record<string, unknown> = {};
    const page = await (await viewportContext(browser, v)).newPage();
    page.setDefaultTimeout(20_000);
    const shoot = async (n: string, sel: string) => {
      await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
      all[n] = await facts(page, sel);
      writeFileSync(`${OUT}/${n}--${v.id}.json`, JSON.stringify({ watch: await watchMeasure(page) }));
    };
    const POP = "[role=dialog], [role=dialog] h2, [role=dialog] button, [role=dialog] p, [role=dialog] dd, .shop-pop-note";
    await asSignedIn(page, `cb${THEME[0]}${v.width}`);
    await setCoins(page, 40);
    const tab = async (roll = WHO.join(",")) => {
      await page.goto(`/shop?championRoll=${roll}`);
      await page.getByRole("tab", { name: "Champions", exact: true }).click();
      await expect(page.locator(".ct-champion").first()).toBeVisible();
      await page.waitForTimeout(500);
    };
    // "Loading champions", its code held back.
    let slow = true;
    await page.route(/assets\/Champion.*\.js/, async (r) => (slow && (await new Promise((q) => setTimeout(q, 2500))), r.continue()));
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
    await page.waitForTimeout(1200);
    await shoot("cb-loading", ".area-tabs button, .page-loading, .page-loading *");
    await expect(page.locator(".ct-champion").first()).toBeVisible();
    slow = false;
    await page.waitForTimeout(300);
    await shoot("cb-tab-off", ".ct-buy > *, .ct-champion, .area-tabs button");
    await tab();
    const price = page.locator(".ct-buy .shop-price");
    const pop = page.getByRole("dialog", { name: "Random Champion" });
    await price.click();
    await page.waitForTimeout(400);
    await shoot("cb-short", POP);
    await pop.getByRole("button", { name: "Cancel" }).click();
    await setCoins(page, 100_000);
    await tab();
    await shoot("cb-tab", ".ct-buy > *, .ct-champion, .area-tabs button");
    await price.click();
    await page.waitForTimeout(400);
    await shoot("cb-buy", POP);
    // No answer, then a champion this page can't draw.
    await page.route("**/api/shop/champion", (r) => r.abort());
    await pop.getByRole("button", { name: "Buy", exact: true }).click();
    await page.waitForTimeout(400);
    await shoot("cb-busy", POP);
    await expect(pop).toContainText("try again", { timeout: 25_000 });
    await shoot("cb-lost", POP);
    await page.unroute("**/api/shop/champion");
    const answer = (champion: string, chroma: string) =>
      page.route("**/api/shop/champion", async (r) => {
        const res = await r.fetch();
        const body = await res.json();
        await r.fulfill({ response: res, json: { ...body, bought: { ...body.bought, champion, chroma } } });
      });
    await answer("someone-new", COLOR);
    await pop.getByRole("button", { name: "Buy", exact: true }).click();
    await expect(pop.getByRole("button", { name: "Cancel" })).toBeEnabled();
    await page.waitForTimeout(400);
    await shoot("cb-reload", POP);
    await page.unroute("**/api/shop/champion");
    for (const who of WHO) {
      await tab();
      await answer(who, COLOR);
      await price.click();
      await pop.getByRole("button", { name: "Buy", exact: true }).click();
      await page.locator(".cho.ready").waitFor();
      const t0 = Date.now();
      for (const [at, n] of [[2150, "lift"], [2800, "lit"], [3300, "strike"]] as const) {
        await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
        await page.screenshot({ path: `${OUT}/cb-${who}-${n}--${v.id}.png`, scale: "css" });
      }
      await expect(page.locator(".cho")).toHaveAttribute("data-ended", "", { timeout: 15_000 });
      await page.waitForTimeout(900);
      await shoot(`cb-${who}-end`, ".cho-name, .cho-color, .cho-chance, .cho button, .cho-champ canvas");
      await page.getByTestId("champion-open-done").click();
      await expect(page.locator(".cho")).toHaveCount(0);
      await page.unroute("**/api/shop/champion");
    }
    // Every color of every champion: the greyed button, his preview worn, the odds at 0, the locker.
    const me = await pageAccountId(page);
    const colors = await page.evaluate(async () => (await (await fetch("/api/me")).json()).shop);
    all.shop = colors.champions;
    await localSql(page, `DELETE FROM champions WHERE user_id = '${me}'`);
    await page.goto("/shop");
    const locker = async () => {
      await page.getByRole("tab", { name: "Locker", exact: true }).click();
      await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
      await expect(page.locator(".locker-champion canvas")).toBeVisible();
      await page.waitForTimeout(600);
    };
    const LOCK = ".locker-preview, .locker-champion canvas, .locker-champions button, .locker-champions strong, .locker-champions > p, .champ-colors-head > *";
    await locker();
    await shoot("cb-locker-none", LOCK);
    const CH = (process.env.WATCH_CHROMAS ?? "").split(",").filter(Boolean);
    const ids: string[] = CH.length ? CH : await page.evaluate(() => [...document.querySelectorAll("[data-chroma]")].map((e) => e.getAttribute("data-chroma")!).filter(Boolean));
    await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at) VALUES ${WHO.flatMap((w) => ids.map((c, i) => `('${me}', '${w}', '${c}', ${i + 1})`)).join(",")}`);
    await page.request.post("/api/shop/champion-on", { data: { champion: "storm-wizard", chroma: COLOR, colors: "primary" } });
    await page.goto("/shop");
    await locker();
    await shoot("cb-locker-all", LOCK);
    await tab();
    await shoot("cb-tab-all", ".ct-buy > *, .ct-champion");
    await page.getByRole("button", { name: "Preview the Storm Wizard" }).click();
    await page.waitForTimeout(700);
    await shoot("cb-preview-worn", POP + ", .ct-stage canvas, [data-chroma]");
    await page.getByRole("dialog", { name: "Storm Wizard" }).getByRole("button", { name: "Close" }).click();
    writeFileSync(`${OUT}/facts--${v.id}.json`, JSON.stringify(all, null, 1));
    await page.context().close();
  });
