import { writeFileSync } from "node:fs";
import { test, giveCrates, named, asSignedIn } from "../../e2e/helpers.ts";
import { SIX, viewportContext } from "./nine.ts";
/** Windows opened while the page under them is scrolled: each must stand where it does at the page's top. STILLS_OUT, STILLS_SIZES. */
const OUT = process.env.STILLS_OUT!;
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`scrolled on ${v.label}`, async ({ browser }) => {
    const out: Record<string, unknown> = {};
    const box = (p: import("@playwright/test").Page, sel: string) => p.locator(sel).first().evaluate((e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), body: Math.round(document.body.scrollTop), page: Math.round(scrollY), fixedIn: (() => { for (let a = e.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a); if (s.transform !== "none" || s.contain.includes("paint") || s.contain.includes("layout") || s.willChange.includes("transform")) return `${a.tagName}.${a.className} ${s.transform} ${s.contain}`; } return "window"; })() }; });
    for (const down of [0, 150, 500]) {
      const page = await (await viewportContext(browser, v)).newPage();
      await named(page, "Scrolled");
      await giveCrates(page, "beta-001", 1, 2);
      await page.goto("/shop");
      await page.locator(".shop-coins-buy").waitFor({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      const scroll = () => page.evaluate((y) => { for (const e of [document.scrollingElement!, document.body, ...document.querySelectorAll("*")]) if (/(auto|scroll)/.test(getComputedStyle(e).overflowY) || e === document.scrollingElement) e.scrollTop = y; }, down);
      await scroll();
      await page.waitForTimeout(300);
      await page.locator(".shop-price:visible").last().evaluate((b) => (b as HTMLElement).click());
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${OUT}/sc-buy-${down}--${v.id}.png`, scale: "css" });
      out[`buy ${down}`] = await box(page, ".locker-dialog-back").catch(() => "none");
      await page.goto("/shop?crates");
      await page.locator(`.crate-row[data-crate="beta-001"]`).click();
      const go = page.getByRole("button", { name: /Open · 1 key/ });
      await go.waitFor();
      await page.waitForTimeout(600);
      await scroll();
      await page.waitForTimeout(300);
      await go.evaluate((b) => (b as HTMLElement).click());
      await page.locator(".crate-opening .spin-tile").first().waitFor({ timeout: 20_000, state: "attached" });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/sc-crate-${down}--${v.id}.png`, scale: "css" });
      out[`crate ${down}`] = await box(page, ".crate-opening");
      await page.context().close();
    }
    writeFileSync(`${OUT}/scrolled--${v.id}.json`, JSON.stringify(out, null, 1));
    console.log(v.id, JSON.stringify(out));
  });
