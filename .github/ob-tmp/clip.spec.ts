import { test } from "../../e2e/helpers.ts";
// The ground's cells at the screen's bottom edge: every corner's clip coordinates, as the shader works them out.
test("clip", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1300 }, colorScheme: "light" });
  await ctx.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype as any; const g = window as any; const own = new WeakMap(), prog = new WeakSet(); let cur: any = null;
    const ss = P.shaderSource; P.shaderSource = function (s: any, t: string) { if (t.includes("uniform sampler2D uSquares")) own.set(s, 1); return ss.call(this, s, t); };
    const at = P.attachShader; P.attachShader = function (p: any, s: any) { if (own.has(s)) prog.add(p); return at.call(this, p, s); };
    const up = P.useProgram; P.useProgram = function (p: any) { cur = p; return up.call(this, p); };
    const de = P.drawElements; P.drawElements = function (...a: any[]) { if (cur && prog.has(cur) && !g.__stop) { const u = (n: string) => Array.from([this.getUniform(cur, this.getUniformLocation(cur, n))].flat() as any).flatMap((x: any) => typeof x === "number" ? [x] : Array.from(x as any)); g.__u = Object.fromEntries(["projectionMatrix", "viewMatrix", "uFocus", "uRight", "uAhead", "uBend", "uGrid", "uFogSet"].map((n) => [n, u(n)])); g.__u.vp = Array.from(this.getParameter(this.VIEWPORT)); g.__u.count = a[1]; g.__u.cull = this.getParameter(this.CULL_FACE); g.__u.scissor = this.getParameter(this.SCISSOR_TEST) ? Array.from(this.getParameter(this.SCISSOR_BOX)) : null; } return de.apply(this, a); };
  });
  const page = await ctx.newPage(); await page.goto("/town?nolanding&debug"); await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 }); await page.waitForTimeout(1200);
  console.log("CLIP " + JSON.stringify(await page.evaluate(() => { const r = document.querySelector("canvas.town-canvas")!.getBoundingClientRect(); return { ...(window as any).__u, box: [r.x, r.y, r.width, r.height] }; }))); await ctx.close();
});
