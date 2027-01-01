/** The independent review's look at the form (branch review/contact-form, never merged): 6 languages by 8 key sizes, every line it can show. */
import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { SERVER_LINES } from "@chessroyale/core";
import SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
const OUT = "/tmp/claude-0/s/935966565484/scratchpad/stills";
const LINES = [SERVER_LINES.contactMany, SERVER_LINES.notEmail, SERVER_LINES.problemsOff, "Too many requests. Wait a few seconds and try again."];
for (const lang of ["en", "es", "pt-BR", "fr", "de", "ru"])
  test(`review form ${lang} @phone-only`, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    const out: string[] = [];
    for (const s of SIZES) {
      const ctx = await browser.newContext({ baseURL, viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
      await ctx.addInitScript((l) => localStorage.setItem("brc.lang", l), lang);
      const page = await ctx.newPage();
      let answer: { status: number; body: string } | null = null;
      await page.route("**/api/contact", (r) => (answer ? r.fulfill({ status: answer.status, contentType: "application/json", body: answer.body }) : r.abort()));
      await page.goto("/contact");
      const form = page.locator(".contact-form");
      await expect(form.getByRole("radio")).toHaveCount(6);
      await page.evaluate(() => document.fonts.ready);
      const h = async () => Math.round((await form.boundingBox())!.height * 10) / 10;
      const line = form.getByRole("status");
      const empty = await h();
      const seen: [string, number][] = [];
      await form.locator("input").fill("pat@example.com");
      await form.locator("textarea").fill("Hello");
      await expect(line).not.toBeEmpty();
      seen.push(["topic", await h()]);
      await form.getByRole("radio").first().click();
      for (const [name, a] of [["offline", null], ...LINES.map((m, i) => [`line${i}`, { status: 503, body: JSON.stringify({ message: m }) }]), ["notsent", { status: 500, body: "{}" }], ["sent", { status: 200, body: "{}" }]] as [string, typeof answer][]) {
        answer = a;
        await form.locator("textarea").fill("Hello");
        await expect(line).toBeEmpty();
        await form.locator(".fd-btn").click();
        await expect(line).not.toBeEmpty();
        await page.waitForTimeout(150);
        seen.push([name, await h()]);
        if (name === "line0" && (lang === "en" || s.name === "small phone")) await page.screenshot({ path: `${OUT}/${lang}-${s.name.replace(" ", "-")}.png` });
      }
      const clipped = await form.evaluate((f) => [...f.querySelectorAll("button, button *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.textContent));
      const side = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      out.push(`${lang} ${s.name}: empty ${empty}; moved: ${seen.filter(([, x]) => x !== empty).map(([n, x]) => `${n} +${Math.round((x - empty) * 10) / 10}`).join(", ") || "none"}; clipped ${JSON.stringify(clipped)}; side ${side}`);
      await ctx.close();
    }
    writeFileSync(`${OUT}/${lang}.txt`, out.join("\n") + "\n");
  });
test("review a slow account load @phone-only", async ({ page }) => {
  await page.route("**/api/me", async (r) => { await new Promise((f) => setTimeout(f, 5000)); await r.continue(); });
  const log: string[] = [];
  await page.goto("/contact");
  for (let i = 0; i < 16; i++) {
    log.push(await page.evaluate(() => { const f = document.querySelector(".contact-form"); return f ? `${Math.round(f.getBoundingClientRect().height)}/${f.querySelectorAll("input").length}/${f.checkVisibility()}` : "none"; }));
    await page.waitForTimeout(500);
  }
  writeFileSync(`${OUT}/slow.txt`, `slow account: ${log.join(" ")}\n`);
});
