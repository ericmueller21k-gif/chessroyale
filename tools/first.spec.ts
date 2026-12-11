// Traces a solo match's way in: the tap that starts it to its first frames (vs bots; Boss alone).
import { type Page, type Browser } from "@playwright/test";
import { test, named, pickMode, openSoloBoss } from "/home/user/chessroyale/e2e/helpers.ts";
import { writeFileSync } from "node:fs";
const OUT = process.env.TRACE_OUT ?? "/tmp/claude-0/s/240555138388/scratchpad/trace/out";
const RATE = Number(process.env.CPU ?? 4);
const CATS = ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8", "v8.execute", "disabled-by-default-v8.cpu_profiler", "blink.user_timing", "toplevel", "loading", "disabled-by-default-devtools.timeline.stack", "disabled-by-default-devtools.screenshot"];
async function throttle(page: Page) { const cdp = await page.context().newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE }); }
async function traced(browser: Browser, page: Page, name: string, run: () => Promise<void>) {
  await browser.startTracing(page, { categories: CATS });
  await run();
  writeFileSync(`${OUT}-${name}-${RATE}x.json`, await browser.stopTracing());
}
async function warm(page: Page, who: string) {
  await named(page, who);
  await page.goto("/?nolanding");
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
  await page.goto("/?nolanding");
}
test("solo bots", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await warm(page, "Trace Solo");
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
  await page.waitForTimeout(1500);
  await throttle(page);
  await traced(browser, page, "solo", async () => {
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    const box = page.getByRole("dialog", { name: "Bot level" });
    await box.waitFor();
    const ok = box.getByRole("button", { name: "OK", exact: true });
    if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
    await page.evaluate(() => performance.mark("tap"));
    await ok.click();
    await page.locator(".board-wrap").first().waitFor({ timeout: 90_000 });
    await page.waitForTimeout(3000);
  });
  const counts = await page.evaluate(() => { const m: Record<string, number> = {}; for (const el of document.querySelectorAll("*")) { const k = el.tagName.toLowerCase() + "." + (el.getAttribute("class") ?? "").split(" ")[0]; m[k] = (m[k] ?? 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 25); });
  console.log("ELEMENTS", JSON.stringify(counts));
});
test("boss alone", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await warm(page, "Trace Boss");
  await openSoloBoss(page);
  await page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: process.env.BOSS ?? "Ginger", exact: true }).click({ timeout: 10_000 });
  await page.waitForTimeout(1500);
  await throttle(page);
  await traced(browser, page, "boss", async () => {
    await page.evaluate(() => performance.mark("tap"));
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    await page.locator(".board-wrap").first().waitFor({ timeout: 90_000 });
    await page.waitForTimeout(3000);
  });
});
