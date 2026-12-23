import { asSignedIn, setCoins, test } from "./helpers.ts";
const OUT = process.env.MOCK_OUT!;
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
test("mock", async ({ page, browser }, info) => {
  test.setTimeout(8 * 60_000);
  await asSignedIn(page, "mockodds");
  await setCoins(page, 1250);
  const state = await page.context().storageState();
  await Promise.all([["phone", 390, 844], ["computer", 1886, 959], ["small", 360, 640]].map(async ([n, width, height]) => {
    for (const theme of ["light", "dark"]) {
      if (n === "small" && theme === "dark") continue;
      const ctx = await browser.newContext({ storageState: state, baseURL: info.project.use.baseURL, viewport: { width: width as number, height: height as number }, deviceScaleFactor: n === "computer" ? 1 : 2, isMobile: n !== "computer", hasTouch: n !== "computer", colorScheme: theme as "light" });
      await ctx.addInitScript((t) => { localStorage.setItem("brc.theme", t); localStorage.setItem("hunchess.tutorial.dismissed", "1"); }, theme);
      const p = await ctx.newPage();
      for (const v of ["a", "b"]) for (const what of ["gift", "boss", "champion", ...(n === "small" ? ["bundle"] : [])]) {
        await p.goto(`/shop?mock=${v}`);
        if (what === "champion") { await p.getByRole("tab", { name: "Champions", exact: true }).click(); await p.locator(".ct-buy .shop-price").click(); }
        else await p.locator(`[data-offer="${what}"] .shop-price`).click();
        const d = p.getByRole("dialog"); await d.waitFor(); await p.waitForTimeout(700);
        const b = (await d.boundingBox())!; console.log(n, theme, v, what, Math.round(b.y), Math.round(b.height), "of", height);
        await p.screenshot({ path: `${OUT}/${n}-${theme}-${v}-${what}.png` });
      }
      await ctx.close();
    }
  }));
});
