// Traces the match chunk's evaluation: home showing (the 1.5 s preload), and a reload while in a party queue (the chunk at once).
import { type Page, type Browser } from "@playwright/test";
import { test } from "/home/user/chessroyale/e2e/helpers.ts";
import { writeFileSync } from "node:fs";
const OUT = process.env.TRACE_OUT ?? "/tmp/claude-0/s/752003554248/scratchpad/trace/out";
const RATE = Number(process.env.CPU ?? 4);
const CATS = ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8", "v8.execute", "disabled-by-default-v8.cpu_profiler", "blink.user_timing", "toplevel", "loading"];

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  return cdp;
}
async function traced(browser: Browser, page: Page, name: string, run: () => Promise<void>) {
  await browser.startTracing(page, { categories: CATS });
  await run();
  const buf = await browser.stopTracing();
  writeFileSync(`${OUT}-${name}-${RATE}x.json`, buf);
}

test("home showing", async ({ page, browser }) => {
  test.setTimeout(180_000);
  // (A first visit warms the server and the HTTP cache, as a returning player's has it; then the traced load.)
  const { named } = await import("/home/user/chessroyale/e2e/helpers.ts");
  await named(page, "Trace Home");
  await page.goto("/?nolanding");
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
  await throttle(page);
  await traced(browser, page, "home", async () => {
    await page.goto("/?nolanding");
    await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
    await page.waitForTimeout(1500);
  });
});

test("reload in the party queue", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const { named } = await import("/home/user/chessroyale/e2e/helpers.ts");
  await named(page, "Trace Party");
  await page.goto("/?nolanding&debug");
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
  // (50 v 50, Party: the party's screen, where friends' reloads land.)
  await page.locator(".fd-mode, [aria-label*='mode' i]").first().waitFor({ timeout: 30_000 }).catch(() => {});
  const { pickMode } = await import("/home/user/chessroyale/e2e/helpers.ts");
  await pickMode(page, "50 v 50");
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Party/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await page.getByRole("button", { name: "Find match" }).waitFor();
  await throttle(page);
  await traced(browser, page, "partyreload", async () => {
    await page.reload();
    await page.getByRole("button", { name: "Find match" }).waitFor({ timeout: 60_000 });
    await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
    await page.waitForTimeout(1500);
  });
});

test("solo bot match start", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const { named, pickMode } = await import("/home/user/chessroyale/e2e/helpers.ts");
  await named(page, "Trace Solo");
  // (Warm-up load: the server and HTTP cache, as a returning player's.)
  await page.goto("/?nolanding");
  await page.locator("html[data-match-chunk]").waitFor({ state: "attached", timeout: 60_000 });
  await page.goto("/?nolanding");
  await pickMode(page);
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await throttle(page);
  await traced(browser, page, "solo", async () => {
    // (The tap on PLAY opens the Bot level box: the match's code loads at once; its OK starts the match with solo's code.)
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    const box = page.getByRole("dialog", { name: "Bot level" });
    await box.waitFor();
    const ok = box.getByRole("button", { name: "OK", exact: true });
    if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
    await ok.click();
    await page.locator(".board, [data-board], .own-board").first().waitFor({ timeout: 90_000 });
    await page.waitForTimeout(2000);
  });
});
