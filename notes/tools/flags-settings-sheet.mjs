import { sizesSheet, KEY_SIZES } from "/home/user/chessroyale/scripts/key-sizes.mjs";
const BASE = "http://localhost:8788";
const [out, mode = "on"] = process.argv.slice(2);
await sizesSheet(out, async (page, s) => {
  if (mode === "dark-off") await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`${BASE}/settings?nolanding`);
  const head = page.getByRole("heading", { name: "1 V 1", exact: true });
  await head.waitFor();
  const show = page.getByRole("switch", { name: /^Show my flag/ });
  await page.waitForFunction(() => !document.querySelector(".fd-country select")?.hasAttribute("disabled") || document.querySelector(".fd-country.disabled"));
  await page.locator(".fd-country select").evaluate((e) => e.value).then(() => undefined);
  if (mode === "dark-off") { await show.click(); await page.locator(".fd-country.disabled").waitFor(); }
  await head.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  const fits = await page.evaluate(() => {
    const row = document.querySelector(".fd-country"), sel = row.querySelector("select");
    const r = row.getBoundingClientRect(), q = sel.getBoundingClientRect();
    return { row: Math.round(r.width), select: Math.round(q.width), inside: q.right <= r.right + 0.5, selected: sel.selectedOptions[0]?.textContent, sideways: document.documentElement.scrollWidth > innerWidth };
  });
  console.log(s.name, JSON.stringify(fits));
}, KEY_SIZES);
