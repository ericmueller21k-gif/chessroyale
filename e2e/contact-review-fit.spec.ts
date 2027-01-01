/** The independent review (never merged): how far each topic's words pass their button, unpicked and picked (bold), on the phones. */
import { test } from "@playwright/test";
test("topics fit @phone-only", async ({ browser, baseURL }) => {
  test.setTimeout(100_000);
  for (const lang of ["en", "es", "pt-BR", "fr", "de", "ru"]) for (const width of [360, 390]) {
    const ctx = await browser.newContext({ baseURL, viewport: { width, height: 640 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((l) => localStorage.setItem("brc.lang", l), lang);
    const page = await ctx.newPage(); await page.goto("/contact");
    const radios = page.locator(".contact-form").getByRole("radio"); await radios.first().waitFor(); await page.waitForTimeout(800);
    const over = (i: number) => radios.nth(i).evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), o = b.getBoundingClientRect(); return Math.round(Math.max(o.left - t.left, t.right - o.right) * 10) / 10; });
    for (let i = 0; i < 6; i++) { const a = await over(i); await radios.nth(i).click(); await page.waitForTimeout(250); const b = await over(i); if (b > -3) console.log("FIT", lang, width, await radios.nth(i).textContent(), "unpicked", a, "picked", b); }
    await ctx.close();
  }
});
