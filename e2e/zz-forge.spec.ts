import { test } from "@playwright/test";
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
test("forge", async ({ browser }, info) => {
  for (const [n, width, height] of [["phone", 390, 844], ["computer", 1886, 959], ["small", 360, 640]] as const) for (const theme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width, height }, deviceScaleFactor: n === "computer" ? 1 : 2, colorScheme: theme });
    await ctx.addInitScript((t) => { localStorage.setItem("brc.theme", t); localStorage.setItem("hunchess.tutorial.dismissed", "1"); }, theme);
    const p = await ctx.newPage(); await p.goto("/?scene=forge-window"); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${process.env.MOCK_OUT}/forge-now-${n}-${theme}.png` }); await ctx.close();
  }
});
