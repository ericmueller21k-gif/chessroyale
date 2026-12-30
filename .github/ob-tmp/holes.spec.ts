import { test } from "../../e2e/helpers.ts";
// Holes in the town's ground, counted: the sky painted pure magenta, and its pixels in the picture's lower third counted along one walk, for each change to the ground's drawing.
const V = (process.env.OB_VARIANTS ?? "asis,z0,w4,flat,depth,diag,scissor,invariant,big").split(",");
for (const v of V) test(`holes ${v}`, async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1300 }, colorScheme: "light" });
  if (process.env.OB_NOCSP) await ctx.route((u) => u.port === new URL(info.project.use.baseURL!).port, async (r) => { if (r.request().resourceType() !== "document") return r.fallback(); const res = await r.fetch(); const h = res.headers(); delete h["content-security-policy"]; delete h["content-encoding"]; delete h["content-length"]; await r.fulfill({ status: res.status(), body: await res.body(), headers: h }); });
  await ctx.addInitScript((v) => {
    const P = WebGL2RenderingContext.prototype as any; const g = window as any; const H = (g.__h = { vs: 0, sky: 0, idx: 0, n: 0, holes: 0, max: 0, sum: 0, at: "" }); const names = new WeakMap(); let cur: any = null, k = 0; let buf: Uint8Array | null = null;
    const ss = P.shaderSource; P.shaderSource = function (s: any, t: string) {
      if (t.includes("uniform vec2 uGrid;") && t.includes("void main()")) { H.vs++; const end = t.lastIndexOf("}"); const add = ({ z0: "gl_Position.z = 0.0;", w4: "gl_Position *= 0.25;", big: "gl_Position *= 4.0;" } as any)[v]; if (add) t = t.slice(0, end) + add + "\n}"; if (v === "invariant") t = t.replace("uniform vec2 uGrid;", "invariant gl_Position;\nuniform vec2 uGrid;"); if (v === "flat") t = t.replace("vec4(p.xy, -drop, 1.0)", "vec4(p.xy, 0.0, 1.0)"); }
      else if (/#define SHADER_NAME sky/.test(t) && t.includes("uTint.rgb, uTint.a), 1.0)")) { H.sky++; const end = t.lastIndexOf("}"); t = t.slice(0, end) + "gl_FragColor = vec4(1.0,0.0,1.0,1.0);\n}"; }
      return ss.call(this, s, t); };
    const bd = P.bufferData; P.bufferData = function (target: number, d: any, ...r: any[]) { if (target === this.ELEMENT_ARRAY_BUFFER && d?.length === 22326) { H.idx++; if (v === "diag") { d = d.slice(); for (let i = 0; i < d.length; i += 6) { const [a, b, c, , , e] = d.slice(i, i + 6); d.set([a, b, e, b, c, e], i); } } } return bd.call(this, target, d, ...r); };
    const at = P.attachShader; P.attachShader = function (p: any, s: any) { const m = /#define SHADER_NAME (.*)/.exec(this.getShaderSource(s) ?? ""); if (m) names.set(p, m[1]); return at.call(this, p, s); };
    const up = P.useProgram; P.useProgram = function (p: any) { cur = p; return up.call(this, p); };
    for (const n of ["drawElements", "drawArrays"]) { const o = P[n]; P[n] = function (...a: any[]) {
      const name = names.get(cur) ?? "?"; const gnd = name === "ground";
      if (gnd && v === "depth") { this.enable(this.DEPTH_TEST); this.depthFunc(this.ALWAYS); o.apply(this, a); this.disable(this.DEPTH_TEST); this.depthFunc(this.LEQUAL); }
      else if (gnd && v === "scissor") { const [x, y, w, h] = this.getParameter(this.VIEWPORT); this.enable(this.SCISSOR_TEST); this.scissor(x, y, w, h); o.apply(this, a); this.disable(this.SCISSOR_TEST); }
      else o.apply(this, a);
      if (name === "sky" && g.__on && k++ % 6 === 0) { const [, , w, h] = this.getParameter(this.VIEWPORT); const hh = Math.floor(h * 0.33); buf ??= new Uint8Array(w * hh * 4); this.readPixels(0, 0, w, hh, this.RGBA, this.UNSIGNED_BYTE, buf); let c = 0, f = -1; for (let i = 0; i < w * hh; i++) if (buf[i * 4] === 255 && buf[i * 4 + 1] === 0 && buf[i * 4 + 2] === 255) { c++; if (f < 0) f = i; } H.n++; if (c > 40) { H.holes++; H.sum += c; if (c > H.max) { H.max = c; H.at = `${f % w},${Math.floor(f / w)}`; } } }
    }; }
  }, v);
  const page = await ctx.newPage(); await page.goto("/town?nolanding&debug"); await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 }); await page.waitForTimeout(800);
  await page.evaluate(() => void ((window as any).__on = true)); await page.waitForTimeout(800);
  for (const k of ["ArrowUp", "ArrowRight", "ArrowUp", "ArrowLeft", "ArrowUp"]) { await page.keyboard.down(k); await page.waitForTimeout(1400); await page.keyboard.up(k); await page.waitForTimeout(500); }
  const r = await page.evaluate(() => { const c = document.createElement("canvas").getContext("webgl2")!; return { ...(window as any).__h, ua: navigator.userAgent.split(" ").pop(), gl: c.getParameter(c.RENDERER), you: document.querySelector("canvas.town-canvas")?.getAttribute("data-you") }; });
  console.log(`HOLES ${info.project.name}${process.env.OB_TAG ?? ""} ${v} ${JSON.stringify(r)}`); await ctx.close();
});
