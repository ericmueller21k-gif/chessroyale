import { test } from "../../e2e/helpers.ts";
// Which driver draws, by its own name, and how fast the town goes on it.
test("gl", async ({ page }, info) => {
  await page.goto("/town?nolanding&debug"); await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 }); await page.waitForTimeout(1500);
  console.log(`GL ${info.project.name}${process.env.OB_TAG ?? ""} ` + JSON.stringify(await page.evaluate(async () => { const c = document.createElement("canvas").getContext("webgl2")!; const e = c.getExtension("WEBGL_debug_renderer_info"); let n = 0; const t = performance.now(); while (performance.now() - t < 4000) { await new Promise(requestAnimationFrame); n++; } return { vendor: c.getParameter(e ? e.UNMASKED_VENDOR_WEBGL : c.VENDOR), gl: c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER), fps: Math.round(n / 4), size: [innerWidth, innerHeight] }; })));
  const s = await page.context().newPage(); await s.goto("about:support").catch(() => {}); await s.waitForTimeout(3000); console.log("SUPPORT " + (await s.evaluate(() => (document.querySelector("#graphics-tbody, .graphics, body") as HTMLElement).innerText.split("\n").filter((l) => /webgl|opengl|gpu|vendor|device|driver|composit/i.test(l)).slice(0, 25).join(" | ")).catch(String)).slice(0, 2500));
});
