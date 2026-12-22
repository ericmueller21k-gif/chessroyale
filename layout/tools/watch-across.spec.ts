import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
/** Windows opened from a page scrolled down (tablet across by default): is the window on the screen, and what can still be tapped. STILLS_OUT, STILLS_SIZES. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = (process.env.STILLS_SIZES ?? "tablet-across-1024x768").split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => ONLY.includes(s.id)))
  test(`scrolled windows on ${v.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await account(browser, v);
    const out: Record<string, unknown> = {};
    const look = async (n: string) => { await page.waitForTimeout(700); out[n] = { ...(await windowFacts(page)), scrolled: await page.evaluate(() => Math.round(scrollY + document.body.scrollTop)) }; await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); };
    await page.goto("/settings?nolanding");
    await page.getByRole("button", { name: /^Purchases/ }).click();
    await look("sc-purchases");
    await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    out.afterEscape = await page.locator('[role="dialog"]:visible').count();
    await page.goto("/profile?nolanding");
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: /^Choose lines/ }).click().catch(() => undefined);
    await look("sc-lines");
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Locker", exact: true }).click();
    await page.locator(".locker-item").last().scrollIntoViewIfNeeded();
    await page.locator(".locker-peek").last().click();
    await look("sc-peek");
    await page.keyboard.press("Escape");
    await page.locator(".locker-item").last().click({ button: "right" });
    await look("sc-delete");
    writeFileSync(`${OUT}/sc--${v.id}.json`, JSON.stringify(out, null, 1));
    console.log(v.id, JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, w]: any) => [k, w?.box ? [w.name, w.box, w.scrolled, w.out, w.covered] : w]))));
    await page.context().close();
  });
