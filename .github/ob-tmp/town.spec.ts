import { test } from "../../e2e/helpers.ts";
const [w, h] = (process.env.SIZE ?? "2560x1300").split("x").map(Number) as [number, number];
for (let i = 0; i < Number(process.env.N ?? 3); i++) test(`town ${i}`, async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: process.env.OB_NOVIEW ? null : { width: w, height: h }, colorScheme: "light" });
  const page = await ctx.newPage(); const log: string[] = [];
  page.on("console", (m) => /warn|error/.test(m.type()) && log.push(m.text().slice(0, 300))); page.on("pageerror", (e) => log.push("ERR " + e.message));
  const t0 = Date.now(); await page.goto(process.env.AT ?? "/town?nolanding&debug");
  await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 }).catch((e) => log.push(String(e).slice(0, 200)));
  const ready = Date.now() - t0;
  const gl = await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g?.getExtension("WEBGL_debug_renderer_info"); return g ? `${g.getParameter(g.RENDERER)} | ${e && g.getParameter(e.UNMASKED_RENDERER_WEBGL)} tex ${g.getParameter(g.MAX_TEXTURE_SIZE)}` : "no webgl2"; });
  for (const at of [0, 1500, 3000]) { if (at) await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.OUT ?? "shots"}/${info.project.name}/town-${w}x${h}-${i}-${at}.png` }); }
  console.log(`TOWN ${info.project.name} ${i} ready ${ready} ${gl} ${JSON.stringify(log)}`); await ctx.close();
});
