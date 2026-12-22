import { mkdirSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { chromium } from "@playwright/test";
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test("blur", async ({ baseURL }) => {
  test.setTimeout(400_000);
  for (const [name, args] of [["soft", []], ["nogpu", ["--disable-gpu-compositing"]], ["raster", ["--use-gl=angle", "--use-angle=swiftshader", "--enable-gpu-rasterization"]]] as const) {
    const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: [...args] }).catch((e) => (console.log(name, String(e).slice(0, 200)), null));
    if (!b) continue;
    for (const [w, h, s, touch] of [[1024, 768, 2, true], [1024, 768, 1, true], [1024, 768, 2, false], [1366, 768, 2, false], [1920, 1080, 2, false], [1920, 1080, 1, false], [768, 1024, 2, true]] as const) {
      const c = await b.newContext({ baseURL, viewport: { width: w, height: h }, deviceScaleFactor: s, hasTouch: touch, isMobile: touch });
      const p = await c.newPage();
      await p.goto("/?scene=crowd-ranked&theme=light");
      const gear = p.getByRole("button", { name: /options|settings/i }).locator("visible=true").last();
      await gear.waitFor({ timeout: 30_000 });
      await p.waitForTimeout(2500);
      await gear.click();
      await p.waitForTimeout(900);
      await p.screenshot({ path: `${OUT}/blur-${name}-${w}x${h}@${s}${touch ? "t" : ""}.png`, scale: "css" });
      await c.close();
    }
    await b.close();
  }
});
