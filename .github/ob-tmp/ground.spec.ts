import { test } from "../../e2e/helpers.ts";
import { mkdirSync } from "node:fs";
// The ground's shader changed one thing at a time: where is the missing square lost?
const V = (process.env.OB_VARIANTS ?? "asis,red,nostencil,nodiscard,walk").split(",");
for (const v of V) test(`ground ${v}`, async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1300 }, colorScheme: "light" });
  if (process.env.OB_NOCSP) await ctx.route((u) => u.port === new URL(info.project.use.baseURL!).port, async (r) => { if (r.request().resourceType() !== "document") return r.fallback(); const res = await r.fetch(); const h = res.headers(); delete h["content-security-policy"]; delete h["content-encoding"]; delete h["content-length"]; await r.fulfill({ status: res.status(), body: await res.body(), headers: h }); });
  await ctx.addInitScript((v) => {
    const P = WebGL2RenderingContext.prototype as any; const g = window as any; g.__hits = 0; const isG = (t: string) => t.includes("uniform sampler2D uSquares"); const own = new WeakMap(), prog = new WeakSet(); let on = false;
    const ss = P.shaderSource; P.shaderSource = function (s: any, t: string) { if (isG(t)) { g.__hits++; own.set(s, 1); const end = t.lastIndexOf("}"); if (v === "red") t = t.slice(0, end) + "gl_FragColor = vec4(1.0,0.0,0.0,1.0);\n}"; if (v === "nodiscard") t = t.replace("if (vDist > uFogSet.y) discard;", ""); } return ss.call(this, s, t); };
    const at = P.attachShader; P.attachShader = function (p: any, s: any) { if (own.has(s)) prog.add(p); return at.call(this, p, s); };
    const up = P.useProgram; P.useProgram = function (p: any) { on = !!p && prog.has(p); return up.call(this, p); };
    const de = P.drawElements; P.drawElements = function (...a: any[]) { if (on && v === "nostencil") { this.disable(this.STENCIL_TEST); const r = de.apply(this, a); this.enable(this.STENCIL_TEST); return r; } if (on && v === "halves") { de.call(this, a[0], a[1] / 2, a[2], a[3]); return de.call(this, a[0], a[1] / 2, a[2], a[3] + a[1]); } return de.apply(this, a); };
  }, v);
  const page = await ctx.newPage(); await page.goto("/town?nolanding&debug"); await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 }); await page.waitForTimeout(1200);
  const dir = `${process.env.OUT ?? "shots"}/${info.project.name}${process.env.OB_TAG ?? ""}`; mkdirSync(dir, { recursive: true });
  const shot = (n: string) => page.screenshot({ path: `${dir}/ground-${n}.png`, clip: { x: 232, y: 900, width: 2008, height: 400 } });
  await shot(v); if (v === "walk") for (const k of ["ArrowRight", "ArrowUp"]) { await page.keyboard.press(k); await page.waitForTimeout(1500); await shot(`${v}-${k}`); }
  const r = await page.evaluate(() => { const c = document.createElement("canvas").getContext("webgl2")!; return { hits: (window as any).__hits, ua: navigator.userAgent.split(" ").pop(), gl: c.getParameter(c.RENDERER), you: document.querySelector("canvas.town-canvas")?.getAttribute("data-you") }; });
  console.log(`GROUND ${info.project.name}${process.env.OB_TAG ?? ""} ${v} ${JSON.stringify(r)}`); await ctx.close();
});
