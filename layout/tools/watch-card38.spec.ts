import { writeFileSync } from "node:fs";
import { named, test } from "../../e2e/helpers.ts";
test("cards", async ({ browser }) => {
  test.setTimeout(120_000);
  const out: string[] = [];
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await named(page, "Playthrough");
  for (const [w, h] of [[1024, 700], [1100, 700], [1200, 768], [1240, 768], [1280, 768], [1366, 768], [1440, 800], [1536, 730], [1920, 1080]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/shop");
    await page.waitForTimeout(2500);
    out.push(`${w} ` + JSON.stringify(await page.evaluate(() => {
      const b = [...document.querySelectorAll<HTMLElement>("button")].filter((e) => /^\s*(200|100|50|75)\s*$/.test(e.innerText));
      return b.map((e) => { let c: HTMLElement = e; while (c.parentElement && c.parentElement.getBoundingClientRect().height < 330 && c.parentElement.getBoundingClientRect().width < 320) c = c.parentElement; const a = e.getBoundingClientRect(), k = c.getBoundingClientRect(); return [e.innerText.trim(), String(c.className).slice(0, 24), +(a.left - k.left).toFixed(1), +(k.right - a.right).toFixed(1), +k.width.toFixed(1), getComputedStyle(c).padding, e.scrollWidth - e.clientWidth]; });
    })));
  }
  writeFileSync(process.env.STILLS_OUT! + "/cards.txt", out.join("\n"));
});
