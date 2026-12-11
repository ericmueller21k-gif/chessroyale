// Traces the Crowd vote screen: the first vote's mount (the Bot level OK) and the turnover into vote 2, at 4x CPU.
import { type Page, type Browser, expect } from "@playwright/test";
import { test, pickMode, matchScreens } from "/home/user/chessroyale/e2e/helpers.ts";
import { writeFileSync } from "node:fs";
const OUT = process.env.TRACE_OUT!;
const RATE = Number(process.env.CPU ?? 4);
const CATS = ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8", "v8.execute", "disabled-by-default-v8.cpu_profiler", "blink.user_timing", "toplevel", "loading", "disabled-by-default-devtools.timeline.stack"];
async function traced(browser: Browser, page: Page, name: string, run: () => Promise<void>) {
  await browser.startTracing(page, { categories: CATS });
  await run();
  writeFileSync(`${OUT}-${name}-${RATE}x.json`, await browser.stopTracing());
}
test("crowd votes", async ({ page, browser }) => {
  test.setTimeout(300_000);
  await page.goto("/?debug&mode=crowd&augments=1");
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = page.getByRole("dialog", { name: "Bot level" });
  await box.waitFor();
  const ok = box.getByRole("button", { name: "OK", exact: true });
  if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
  await matchScreens(page);
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  await traced(browser, page, "first", async () => {
    await page.evaluate(() => performance.mark("tap"));
    await ok.click();
    await page.locator(".vote-screen").waitFor({ timeout: 90_000 });
    await page.waitForTimeout(3000);
  });
  await expect(page.locator(".vote-pawn")).toHaveCount(100);
  await page.locator(".vote-banner").waitFor({ timeout: 60_000 });
  await traced(browser, page, "turn", async () => {
    await page.waitForFunction(() => (window as any).match?.phase?.vote?.index === 1, null, { timeout: 60_000, polling: 100 });
    await page.waitForTimeout(3000);
  });
  await expect(page.locator(".vote-pawn")).toHaveCount(100);
});
