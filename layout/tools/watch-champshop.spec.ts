import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asSignedIn, setCoins, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/**
 * The shop's Champions tab (PR #1605), its rare moments: the buy window's line when the opening's files are missing, "Your new champion" when its
 * drawing fails, the Last Stand in the preview at its highest, the odds and the preview (also on two bigger tablets held across, and with the
 * maintenance banner), and the four top tabs from 1024 to 1239 px wide. A picture of each and shop--<size>.json. CHAMP_ROLL="ninja,reina".
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ROLL = process.env.CHAMP_ROLL ?? "ninja,reina";
const more = (width: number, height: number, phone: boolean, name: string): Viewport => ({ id: `${name}-${width}x${height}`, label: `${name} ${width}×${height}`, width, height, scale: 1, phone });
const BIG = [more(1180, 820, true, "tablet-across"), more(1366, 1024, true, "tablet-across")];
const POP = "[role=dialog], [role=dialog] h2, [role=dialog] button, [role=dialog] p, .ct-stage, .ct-stage canvas, .ct-odds-lists, .maint-banner";
/** Each part's box; `cut`: its words are wider or taller than it; `out`: past the window; `under`: something lies over its middle. */
const facts = (page: Page, sel: string) =>
  page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).map((e) => {
    const b = e.getBoundingClientRect(), top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return [`${String(e.className).split(" ").slice(0, 2).join(".") || e.tagName} ${(e.getAttribute("aria-label") || e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 34)}`, ...[b.left, b.top, b.right, b.bottom].map(Math.round),
      [e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 ? "cut" : "", b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5 ? "out" : "", top && !e.contains(top) && !top.contains(e) ? "under" : ""].filter(Boolean).join(",")];
  }), sel);
/** How far his painted pixels pass his stage's sides now (above 0: cut off). */
const reach = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>(".ct-stage canvas")!, s = document.querySelector(".ct-stage")!.getBoundingClientRect(), q = c.getBoundingClientRect(), k = q.width / c.width;
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let [l, t, r, b] = [c.width, c.height, -1, -1];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 40) (l = Math.min(l, x)), (r = Math.max(r, x)), (t = Math.min(t, y)), (b = Math.max(b, y));
    return [s.left - q.left - l * k, s.top - q.top - t * k, q.left + (r + 1) * k - s.right, q.top + (b + 1) * k - s.bottom, t].map(Math.round);
  });

for (const v of [...SIX, ...BIG])
  for (const banner of [false, true])
    test(`champshop on ${v.label}${banner ? ", banner" : ""} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const ctx = await viewportContext(browser, v), page = await ctx.newPage(), all: Record<string, unknown> = {}, tag = banner ? "banner-" : "";
      page.setDefaultTimeout(20_000);
      const shoot = async (n: string, sel = POP) => {
        await page.screenshot({ path: `${OUT}/${tag}${n}--${v.id}.png`, scale: "css" });
        all[n] = { facts: await facts(page, sel), watch: await watchMeasure(page), scroll: await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]) };
        writeFileSync(`${OUT}/${tag}shop--${v.id}.json`, JSON.stringify(all));
      };
      if (banner) await page.route("**/api/status", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), banner: "Online play is back at 3:00 PM. You can still play the bosses alone." } }); });
      await asSignedIn(page, `cs${THEME[0]}${v.width}${banner ? "b" : ""}`);
      await setCoins(page, 100_000);
      const tab = async () => {
        await page.goto(`/shop?championRoll=${ROLL}`);
        await page.getByRole("tab", { name: "Champions", exact: true }).click();
        await expect(page.locator(".ct-champion").first()).toBeVisible();
        await page.waitForTimeout(500);
      };
      const pop = page.getByRole("dialog", { name: "Random Champion" }), buy = pop.getByRole("button", { name: "Buy", exact: true });
      const files = /\/assets\/ChampionOpen[^/]*\.(js|css)/;
      await page.route(files, (r) => r.abort());
      await tab();
      await shoot("tab", ".area-tabs button, .ct-buy > *, .ct-champion, .ct-champion strong, .maint-banner");
      await page.locator(".ct-buy .shop-price").click();
      await buy.click();
      await expect(pop).toContainText("Check your connection, reload the page and try again. No coins were spent.");
      await page.waitForTimeout(300);
      await shoot("missing");
      await page.unroute(files);
      await tab();
      await page.locator(".ct-buy .shop-price").click();
      await page.evaluate(() => Object.defineProperty(document.fonts, "ready", { get: () => Promise.reject(new Error("no drawing")) }));
      await buy.click();
      const plain = page.getByRole("dialog", { name: "Your new champion" });
      await expect(plain).toBeVisible();
      // (The longest a champion and a color make, in the same line.)
      await plain.locator(".shop-pop-say").evaluate((p) => (p.textContent = "You got the Storm Wizard in Stained Glass."));
      await page.waitForTimeout(300);
      await shoot("plain");
      await plain.getByRole("button", { name: "Done" }).click();
      await tab();
      await page.getByRole("button", { name: "Show odds" }).click();
      await page.waitForTimeout(400);
      await shoot("odds");
      await page.getByRole("dialog", { name: "Champion odds" }).getByRole("button", { name: "OK" }).click();
      for (const c of await page.locator(".ct-champion").all()) {
        const id = (await c.getAttribute("data-id"))!;
        await c.click();
        await page.waitForTimeout(500);
        await shoot(`preview-${id}`);
        const dlg = page.locator(".ct-preview"), most = [-999, -999, -999, -999];
        let best = 999, saved = "";
        await dlg.getByRole("button", { name: "Last Stand" }).click();
        for (const end = Date.now() + 2800; Date.now() < end; await page.waitForTimeout(25)) {
          const now = await reach(page);
          for (let i = 0; i < 4; i++) most[i] = Math.max(most[i]!, now[i]!);
          // (Read again after the picture: he moves on while it's taken. The highest one is kept.)
          if (now[4]! < best) (best = now[4]!), (saved = (await dlg.locator(".ct-stage").screenshot({ path: `${OUT}/${tag}stand-${id}--${v.id}.png`, scale: "css" })) && "yes");
        }
        all[`stand-${id}`] = { past: { left: most[0], top: most[1], right: most[2], bottom: most[3] }, saved };
        await dlg.getByRole("button", { name: "Close" }).click();
      }
      writeFileSync(`${OUT}/${tag}shop--${v.id}.json`, JSON.stringify(all));
      await ctx.close();
    });
test(`champshop's top tabs, 1024 to 1240 (${THEME})`, async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await (await viewportContext(browser, more(1024, 768, false, "window"))).newPage(), out: Record<string, unknown> = {};
  await asSignedIn(page, `cst${THEME[0]}`);
  await page.goto(`/shop?championRoll=${ROLL}`);
  for (const w of [1024, 1050, 1080, 1100, 1130, 1160, 1190, 1220, 1239, 1240])
    for (const t of ["Shop", "Champions"]) {
      await page.setViewportSize({ width: w, height: 768 });
      await page.locator(".area-tabs").getByRole("tab", { name: t, exact: true }).click();
      await page.waitForTimeout(350);
      out[`${w} ${t}`] = await facts(page, ".area-tabs button, .shop-wallet");
      await page.screenshot({ path: `${OUT}/tabs-${t}-${w}.png`, scale: "css", clip: { x: 0, y: 0, width: w, height: 240 } });
    }
  writeFileSync(`${OUT}/tabs.json`, JSON.stringify(out, null, 1));
});
