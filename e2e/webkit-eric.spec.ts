import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname } from "node:path";
import { chromium, devices, test, webkit, type Browser } from "@playwright/test";
/** Main (built in DIST_MAIN) beside this branch, in WebKit, one screen at one size. By hand only. */
const OUT = process.env.SHOTS || "webkit-shots"; mkdirSync(OUT, { recursive: true });
const MAIN = process.env.DIST_MAIN || "dist-main";
const TYPE: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".wasm": "application/wasm", ".webp": "image/webp" };
const path = process.env.E2E_CHROMIUM;
const go = () => (path ? chromium.launch({ executablePath: path }) : webkit.launch());
for (const [scene, w, h] of [["boss-win", 440, 786], ["boss-loss", 440, 786], ["boss-win", 820, 1106], ["boss-win", 1106, 746], ["home", 820, 1106]] as const)
  test(`before and after ${scene} ${w}x${h} @eric`, async ({ baseURL }) => {
    test.setTimeout(90_000);
    const shot = async (b: Browser, main: boolean) => {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: devices["iPhone 13"].userAgent, serviceWorkers: "block", baseURL, colorScheme: "dark" });
      await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
      const p = await ctx.newPage();
      if (main) await p.route(/^http:\/\/localhost:\d+\/(?!api\/)/, (r) => {
        const f = new URL(r.request().url()).pathname;
        const file = f !== "/" && existsSync(MAIN + f) && statSync(MAIN + f).isFile() ? MAIN + f : `${MAIN}/index.html`;
        return r.fulfill({ body: readFileSync(file), contentType: TYPE[extname(file)] ?? "application/octet-stream" });
      });
      await p.goto(`/?scene=${scene}&theme=dark`); await p.waitForTimeout(11_000);
      const png = await p.screenshot(); await ctx.close(); return png.toString("base64");
    };
    const b = await go(); const [a, c] = [await shot(b, true), await shot(b, false)]; await b.close();
    const k = await chromium.launch(path ? { executablePath: path } : {});
    const p = await k.newPage({ viewport: { width: w * 2 + 30, height: h + 44 }, deviceScaleFactor: 2 });
    const one = (t: string, s: string) => `<div><p style="margin:0;height:44px;font:600 18px/44px sans-serif;text-align:center">${t}</p><img width=${w} height=${h} src="data:image/png;base64,${s}"></div>`;
    await p.setContent(`<body style="margin:0;display:flex;gap:30px;background:#fff;color:#111">${one("Before", a)}${one("After", c)}`); await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/eric-${scene}-${w}.png` }); await k.close();
  });
