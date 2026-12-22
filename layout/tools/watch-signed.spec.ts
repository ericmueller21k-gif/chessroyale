import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { bossAloneFromHome, giveCrates, soloFromHome, test } from "../../e2e/helpers.ts";
import { SIX, THEME, type Viewport } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * Signed in, friends and chat showing: a crate from its page to its prize, a friend's profile and your public one, and the options over a live
 * boss battle and a 50 v 50 with bots. WATCH_CASES="crate,people,boss,fifty"; STILLS_OUT, STILLS_SIZES, STILLS_THEME, STILLS_AT.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const WANT = (process.env.WATCH_CASES ?? "crate,people,boss,fifty").split(",");
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");
async function save(page: Page, n: string, v: Viewport, win = false) {
  await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
  writeFileSync(`${OUT}/${n}--${v.id}.json`, JSON.stringify({ screen: n, size: v.id, url: page.url(), win: win ? await windowFacts(page) : undefined, watch: await watchMeasure(page) }, null, 1));
}
const options = async (page: Page, n: string, v: Viewport) => {
  await page.getByRole("button", { name: "Match options" }).locator("visible=true").first().click();
  const d = page.getByRole("dialog", { name: "Match options" });
  await d.waitFor();
  await page.waitForTimeout(500);
  await save(page, `${n}-options`, v, true);
  await d.getByRole("button", { name: /close|done|back to/i }).first().click();
  await expect(d).toBeHidden({ timeout: 4000 });
};
const CASES: Record<string, (page: Page, v: Viewport) => Promise<void>> = {
  crate: async (page, v) => {
    await giveCrates(page, "beta-001", 2);
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Crates" }).click();
    const ready = page.getByRole("region", { name: "Ready to open" });
    await ready.getByRole("button", { name: /welcome crate/i }).first().click();
    await page.waitForTimeout(1500);
    await save(page, "crate-welcome", v);
    await page.getByRole("button", { name: "‹ Crates" }).click();
    await ready.getByRole("button").filter({ hasNotText: /welcome/i }).first().click();
    await page.locator(".crate-open-btn").waitFor();
    await page.waitForTimeout(1500);
    await save(page, "crate-page", v);
    await page.locator(".crate-hero-art").click();
    await page.getByRole("dialog").or(page.getByRole("alertdialog")).last().waitFor();
    await page.waitForTimeout(400);
    await save(page, "crate-ask", v, true);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    if (await page.getByRole("dialog").or(page.getByRole("alertdialog")).count()) await page.getByRole("button", { name: /cancel|not now|close/i }).last().click();
    await page.locator(".crate-open-btn").click();
    for (const ms of [700, 1500, 3000]) { await page.waitForTimeout(ms); await save(page, `crate-opening-${ms}`, v); }
    await page.waitForTimeout(9000);
    await save(page, "crate-prize", v, true);
  },
  people: async (page, v) => {
    await page.goto("/profile");
    await page.getByText("View public profile").click();
    await page.waitForTimeout(1500);
    await save(page, "public-you", v);
    await page.goto("/friends");
    await page.locator(".fr-row button.player-name").first().click();
    await page.waitForTimeout(1500);
    await save(page, "friend", v, true);
    await page.getByRole("button", { name: "Remove Friend" }).click();
    await page.waitForTimeout(300);
    await save(page, "friend-remove", v);
  },
  boss: async (page, v) => {
    await page.goto("/?nolanding&debug&clock=60&laststand=0&boss=tiger");
    await bossAloneFromHome(page);
    await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
    await page.waitForTimeout(1000);
    await save(page, "boss-play", v);
    await options(page, "boss", v);
  },
  fifty: async (page, v) => {
    await page.goto("/?nolanding&debug&clock=60");
    await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
    await page.waitForTimeout(1000);
    await save(page, "fifty-play", v);
    await options(page, "fifty", v);
  },
};
test.describe.configure({ mode: "parallel" });
for (const c of WANT)
  for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
    test(`${c} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(180_000);
      const page = await account(browser, v);
      await CASES[c]!(page, v);
      await page.context().close();
    });
