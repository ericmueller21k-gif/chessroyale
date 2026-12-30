import { test } from "../../e2e/helpers.ts";
import { mkdirSync } from "node:fs";
// The ground's shader changed one thing at a time: where is the missing square lost?
const V = (process.env.OB_VARIANTS ?? "asis,trace,nocull,rows,offset,twice,near,nosky,noflats").split(",");
for (const v of V) test(`ground ${v}`, async ({ browser }, info) => {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1300 }, colorScheme: "light" });
  if (process.env.OB_NOCSP) await ctx.route((u) => u.port === new URL(info.project.use.baseURL!).port, async (r) => { if (r.request().resourceType() !== "document") return r.fallback(); const res = await r.fetch(); const h = res.headers(); delete h["content-security-policy"]; delete h["content-encoding"]; delete h["content-length"]; await r.fulfill({ status: res.status(), body: await res.body(), headers: h }); });
  await ctx.addInitScript((v) => {
    const P = WebGL2RenderingContext.prototype as any; const g = window as any; g.__hits = 0; const isG = (t: string) => t.includes("uniform sampler2D uSquares"); const own = new WeakMap(), prog = new WeakSet(); let on = false;
    const ss = P.shaderSource; P.shaderSource = function (s: any, t: string) { if (isG(t)) { g.__hits++; own.set(s, 1); const end = t.lastIndexOf("}"); if (v === "red") t = t.slice(0, end) + "gl_FragColor = vec4(1.0,0.0,0.0,1.0);\n}"; if (v === "nodiscard") t = t.replace("if (vDist > uFogSet.y) discard;", ""); } return ss.call(this, s, t); };
    const at = P.attachShader; P.attachShader = function (p: any, s: any) { if (own.has(s)) prog.add(p); return at.call(this, p, s); };
    const up = P.useProgram; P.useProgram = function (p: any) { on = !!p && prog.has(p); return up.call(this, p); };
    // What each program is called (three.js: SHADER_NAME), every draw traced over one frame at one point of the missing square.
    const names = new WeakMap(); const at2 = P.attachShader; P.attachShader = function (p: any, s: any) { const m = /#define SHADER_NAME (.*)/.exec(this.getShaderSource(s) ?? ""); if (m) names.set(p, m[1]); return at2.call(this, p, s); };
    let cur: any = null; const up2 = P.useProgram; P.useProgram = function (p: any) { cur = p; return up2.call(this, p); };
    const px = new Uint8Array(4); const peek = (gl: any, tag: string) => { if (!g.__trace) return; const [, , w, h] = gl.getParameter(gl.VIEWPORT); if (w < 900) return; gl.readPixels(Math.round(w * 0.605), Math.round(h * 0.0154), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const c = `${px[0]},${px[1]},${px[2]}`; if (c !== g.__last || /ground|sky/.test(tag)) g.__trace.push(`${tag} ${w}x${h}${gl.getParameter(gl.FRAMEBUFFER_BINDING) ? " fb" : ""} ${c}`); g.__last = c; };
    for (const n of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const o = P[n]; P[n] = function (...a: any[]) {
        const name = names.get(cur) ?? "?"; const gnd = on && n === "drawElements"; const T = this.UNSIGNED_SHORT;
        if (v === "nosky" && name === "sky") return;
        if (v === "noflats" && name === "shadows") return;
        if (gnd && v === "nocull") { this.disable(this.CULL_FACE); o.apply(this, a); this.enable(this.CULL_FACE); }
        else if (gnd && v === "nostencil") { this.disable(this.STENCIL_TEST); o.apply(this, a); this.enable(this.STENCIL_TEST); }
        else if (gnd && v === "twice") { o.apply(this, a); o.apply(this, a); }
        else if (gnd && v === "offset") { o.call(this, a[0], a[1] - 6, T, 12); o.call(this, a[0], 6, T, 0); }
        else if (gnd && v === "rows") for (let j = 0; j < 61; j++) o.call(this, a[0], 366, T, j * 732);
        else if (gnd && v === "near") o.call(this, a[0], 366 * 8, T, 26 * 732);
        else o.apply(this, a);
        peek(this, name);
      };
    }
  }, v);
  const page = await ctx.newPage(); await page.goto("/town?nolanding&debug"); await page.waitForFunction(() => document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") === "1", null, { timeout: 90_000 }); await page.waitForTimeout(1200);
  const dir = `${process.env.OUT ?? "shots"}/${info.project.name}${process.env.OB_TAG ?? ""}`; mkdirSync(dir, { recursive: true });
  const shot = (n: string) => page.screenshot({ path: `${dir}/ground-${n}.png`, clip: { x: 232, y: 900, width: 2008, height: 400 } });
  await shot(v); if (v === "walk") for (const k of ["ArrowRight", "ArrowUp"]) { await page.keyboard.press(k); await page.waitForTimeout(1500); await shot(`${v}-${k}`); }
  if (v === "trace") console.log(`TRACE ${info.project.name}${process.env.OB_TAG ?? ""} ` + await page.evaluate(async () => { const g = window as any; const f = () => new Promise(requestAnimationFrame); await f(); g.__trace = []; await f(); await f(); const t = g.__trace; g.__trace = null; return "\n  " + t.slice(0, 80).join("\n  "); }));
  const r = await page.evaluate(() => { const c = document.createElement("canvas").getContext("webgl2")!; return { hits: (window as any).__hits, ua: navigator.userAgent.split(" ").pop(), gl: c.getParameter(c.RENDERER), you: document.querySelector("canvas.town-canvas")?.getAttribute("data-you") }; });
  console.log(`GROUND ${info.project.name}${process.env.OB_TAG ?? ""} ${v} ${JSON.stringify(r)}`); await ctx.close();
});
