import { writeFileSync } from "node:fs";
import { asSignedIn, giveItems, test } from "../../e2e/helpers.ts";
const OUT = process.env.STILLS_OUT!;
test("outfit tab widths", async ({ browser }) => {
  test.setTimeout(100_000);
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await asSignedIn(page, "outfit");
  await giveItems(page, [{ def: "banana-suit", color: "yellow" }, { def: "riding-chirp", color: "cobalt", blemish: 0 }]);
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker", exact: true }).click({ timeout: 30_000 });
  await page.locator(".locker-tabs").getByRole("tab", { name: "Outfit" }).click({ timeout: 15_000 });
  const out: Record<string, unknown> = {};
  for (const [w, h] of [[360, 640], [374, 700], [375, 667], [390, 844], [430, 932], [599, 800], [600, 800], [768, 1024], [900, 700], [1023, 768], [1024, 768], [1100, 768], [1239, 768], [1240, 768], [1366, 768], [1536, 730], [1920, 1080]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(350);
    out[`${w}x${h}`] = await page.evaluate(() => {
      const c = document.querySelector(".locker-preview")!.getBoundingClientRect();
      const t = [...document.querySelectorAll<HTMLElement>(".locker-tabs button")];
      const b = t.map((e) => e.getBoundingClientRect());
      // Each label's own words against its button.
      const tight = t.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); const p = e.getBoundingClientRect(); return [e.textContent, Math.round(Math.min(q.left - p.left, p.right - q.right) * 10) / 10] as const; }).filter((x) => x[1] < 4);
      return { rows: new Set(b.map((r) => Math.round(r.top))).size, pastColumn: Math.round(Math.max(...b.map((r) => r.right)) - c.right), tight, scroll: document.documentElement.scrollWidth - innerWidth, n: t.length };
    });
    if ([360, 1024, 1240].includes(w)) await page.screenshot({ path: `${OUT}/outfit-${w}.png` });
  }
  for (const [k, v] of Object.entries(out)) console.log(k, JSON.stringify(v));
  writeFileSync(`${OUT}/outfit.json`, JSON.stringify(out, null, 1));
});
