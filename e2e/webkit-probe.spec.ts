import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, devices, expect, test, webkit, type Browser, type Page } from "@playwright/test";
import { SCENES } from "../packages/app/src/scenes.ts";

/** WebKit beside Chromium on the same machine: every scene's boxes and words compared, and the traps read straight. By hand only. */
const OUT = process.env.SHOTS || "webkit-shots";
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const SIZES = [
  { name: "phone", width: 428, height: 746 },
  { name: "mini", width: 375, height: 629 },
  { name: "ipad", width: 820, height: 1106 },
  { name: "ipad-across", width: 1106, height: 746 },
];
const ctxOf = (s: (typeof SIZES)[number]) => ({
  viewport: { width: s.width, height: s.height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: "block" as const,
  userAgent: s.name.startsWith("ipad") ? devices["iPad Pro 11"].userAgent : devices["iPhone 13"].userAgent, colorScheme: "dark" as const,
});
let cr: Browser, wk: Browser;
test.beforeAll(async () => {
  cr = await chromium.launch(process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : {});
  wk = process.env.E2E_CHROMIUM ? await chromium.launch({ executablePath: process.env.E2E_CHROMIUM }) : await webkit.launch();
});
test.afterAll(async () => { await cr?.close(); await wk?.close(); });

const open = async (b: Browser, s: (typeof SIZES)[number], url: string) => {
  const ctx = await b.newContext({ ...ctxOf(s), baseURL: test.info().project.use.baseURL });
  await ctx.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); } catch {} });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push("PAGE " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  await page.goto(url);
  await page.waitForTimeout(3200);
  return { ctx, page, errors };
};
type Box = { k: string; t: string; x: number; y: number; w: number; h: number; cut: boolean; lines: number; fs: string; color: string };
const read = (page: Page) => page.evaluate(() => {
  const out: Box[] = [];
  const key = (el: Element): string => {
    const p: string[] = [];
    for (let e: Element | null = el; e && e !== document.body && p.length < 7; e = e.parentElement) {
      const same = e.parentElement ? [...e.parentElement.children].filter((c) => c.tagName === e!.tagName) : [];
      p.unshift(e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/)[0] : "") + (same.length > 1 ? `[${same.indexOf(e)}]` : ""));
    }
    return p.join(">");
  };
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("script,style,noscript,svg *")) continue;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue!.trim()).join(" ").trim();
    if (!text && !el.matches("button,img,canvas,input,svg,select,textarea,.board")) continue;
    const r = el.getBoundingClientRect(), c = getComputedStyle(el);
    if (!r.width || !r.height || c.visibility === "hidden" || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    let lines = 0;
    if (text) { const g = document.createRange(); g.selectNodeContents(el); lines = new Set([...g.getClientRects()].map((q) => Math.round(q.top / 4))).size; }
    out.push({ k: key(el), t: text.slice(0, 50), x: r.x, y: r.y, w: r.width, h: r.height, cut: c.overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1, lines, fs: c.fontSize, color: c.color });
  }
  return { out, wide: document.documentElement.scrollWidth - innerWidth, tall: document.documentElement.scrollHeight - innerHeight };
});

for (const [i, scene] of SCENES.entries()) for (const lang of ["", "de", "ru"]) for (const s of lang ? [SIZES[1]!] : SIZES)
  test(`scene ${scene.id} ${s.name} ${lang ? `${lang} @lang` : "@s"}${i % 4}`, async () => {
    test.setTimeout(60_000);
    const url = `/?scene=${scene.id}&theme=dark${lang && `&lang=${lang}`}`;
    const [a, b] = await Promise.all([open(cr, s, url), open(wk, s, url)]);
    const [ra, rb] = await Promise.all([read(a.page), read(b.page)]);
    const by = new Map(ra.out.map((o) => [o.k, o]));
    const seen = new Set(rb.out.map((o) => o.k));
    const diffs: string[] = [];
    for (const o of rb.out) {
      const c = by.get(o.k);
      if (!c) { diffs.push(`ONLY-WK ${o.k} "${o.t}"`); continue; }
      const d = Math.max(Math.abs(c.x - o.x), Math.abs(c.y - o.y), Math.abs(c.w - o.w), Math.abs(c.h - o.h));
      if (d > 5 || c.lines !== o.lines || c.cut !== o.cut || c.color !== o.color)
        diffs.push(`${d.toFixed(0).padStart(4)} ${o.k} "${o.t}" cr ${[c.x, c.y, c.w, c.h].map(Math.round)} wk ${[o.x, o.y, o.w, o.h].map(Math.round)}${c.lines !== o.lines ? ` LINES ${c.lines}->${o.lines}` : ""}${c.cut !== o.cut ? ` CUT ${c.cut}->${o.cut}` : ""}${c.color !== o.color ? ` COLOR ${c.color}->${o.color}` : ""}`);
    }
    for (const o of ra.out) if (!seen.has(o.k)) diffs.push(`ONLY-CR ${o.k} "${o.t}"`);
    const [pa, pb] = await Promise.all([a.page.screenshot(), b.page.screenshot()]);
    const pair = await cr.newPage({ viewport: { width: s.width * 2 + 10, height: s.height } });
    await pair.setContent(`<body style="margin:0;display:flex;gap:10px;background:#f0f"><img src="data:image/png;base64,${pa.toString("base64")}"><img src="data:image/png;base64,${pb.toString("base64")}">`);
    await pair.waitForTimeout(150);
    await pair.screenshot({ path: `${OUT}/${scene.id}--${s.name}${lang}.jpg`, type: "jpeg", quality: 72 });
    await pair.close();
    writeFileSync(`${OUT}/${scene.id}--${s.name}${lang}.txt`, [`wide ${ra.wide}->${rb.wide} tall ${ra.tall}->${rb.tall}`, ...b.errors.filter((e) => !a.errors.includes(e)).map((e) => `ERR ${e}`), ...diffs].join("\n"));
    await a.ctx.close(); await b.ctx.close();
    expect(b.errors.filter((e) => e.startsWith("PAGE")), "page errors in WebKit").toEqual([]);
  });

const PROBE = `<style>@property --l { syntax: "<length>"; inherits: false; initial-value: 0px; }</style>
<div id=o style="position:absolute;left:0;top:0;width:200px;zoom:2"><div id=z style="width:100px;height:50px;font-size:10px;margin-left:10px">word</div>
<svg id=v width=40 height=40 viewBox="0 0 40 40" style="display:block"><rect id=vr x=10 y=10 width=20 height=20 /></svg><div id=t style="transform:translateX(20px);width:30px;height:10px"></div>
<div id=f style="position:fixed;left:30px;top:200px;width:50px;height:20px"></div></div>
<div style="container-type:inline-size;width:300px"><div id=a1 style="width:calc(100px * tan(atan2(50vw, 100px)))"></div><div id=a2 style="--l:50vw;width:calc(100px * tan(atan2(var(--l), 100px)))"></div>
<div id=a3 style="width:calc(100px * tan(atan2(100cqw, 100px)))"></div><div id=a4 style="--l:100cqw;width:calc(100px * tan(atan2(var(--l), 100px)))"></div>
<div id=a5 style="width:calc(100px * tan(atan2(50dvh, 100px)))"></div><div id=a6 style="--l:50dvh;width:calc(100px * tan(atan2(var(--l), 100px)))"></div><div id=a7 style="--l:calc(100cqw - 24px);width:calc(100px * tan(atan2(var(--l), 100px)))"></div></div>
<button id=b style="appearance:auto">x</button><button id=b2 style="border:0;background:none">x</button>`;
test("facts: what this WebKit does @facts", async () => {
  const s = SIZES[0]!;
  const facts = async (page: Page) => {
    await page.evaluate((h) => {
      document.body.innerHTML = h; document.body.style.cssText = "margin:0";
      addEventListener("pointerdown", (e) => ((window as any).hit = [e.clientX, e.clientY, e.offsetX, e.offsetY, (e.target as Element).id]), true);
    }, PROBE);
    await page.mouse.move(100, 40); await page.mouse.down(); await page.mouse.up();
    return page.evaluate(() => {
      const box = (id: string) => { const r = document.getElementById(id)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
      const css = (id: string) => { const c = getComputedStyle(document.getElementById(id)!); return [c.padding, c.color, c.fontSize]; };
      return { hit: (window as any).hit, boxes: Object.fromEntries(["o", "z", "v", "vr", "t", "f"].map((i) => [i, box(i)])), atan: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [i, box("a" + i)[2]])), button: css("b"), bare: css("b2"), std: "currentCSSZoom" in Element.prototype };
    });
  };
  // The raw browser (a page without the app), then the app's page with its own answer for a zoomed box.
  const raw = async (b: Browser) => { const c = await b.newContext(ctxOf(s)); const p = await c.newPage(); const f = await facts(p); await c.close(); return f; };
  const [a, b] = await Promise.all([open(cr, s, "/?scene=handbook"), open(wk, s, "/?scene=handbook")]);
  const txt = JSON.stringify({ chromium: await raw(cr), webkit: await raw(wk), chromiumApp: await facts(a.page), webkitApp: await facts(b.page) });
  writeFileSync(`${OUT}/facts.json`, txt);
  console.log(txt);
});
