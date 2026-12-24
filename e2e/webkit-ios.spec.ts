import { appendFileSync } from "node:fs";
import { chromium, test } from "@playwright/test";
import { SCENES } from "../packages/app/src/scenes.ts";
/** An iPhone's own button styles (blue words, 0 1em sides) put under ours: what moves or turns blue. */
test.describe.configure({ mode: "parallel" });
const css = ":where(button){padding:0 1em;color:rgb(0,122,255)}";
for (let k = 0; k < 6; k++)
  test(`ios ${k}`, async () => {
    const b = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
    const ctx = await b.newContext({ viewport: { width: 428, height: 746 }, isMobile: true, hasTouch: true, colorScheme: "dark", serviceWorkers: "block", baseURL: test.info().project.use.baseURL });
    await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
    const page = await ctx.newPage();
    for (const [i, s] of SCENES.entries()) {
      if (i % 6 !== k) continue;
      await page.goto(`/?scene=${s.id}&theme=dark`);
      await page.waitForTimeout(1500);
      const found = await page.evaluate((css) => {
        const els = [...document.querySelectorAll("button, button *")].filter((e) => !(e instanceof SVGElement) || e.tagName === "svg");
        for (const a of document.getAnimations()) try { a.pause(); } catch {}
        const read = () => els.map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { r: [r.x, r.y, r.width, r.height], c: c.color }; });
        const was = read();
        const st = document.createElement("style"); st.textContent = css; document.head.prepend(st);
        const now = read();
        st.remove();
        return els.flatMap((e, j) => {
          const w = was[j]!, n = now[j]!;
          if (!w.r[2]) return [];
          const d = Math.max(...w.r.map((v, q) => Math.abs(v - n.r[q]!)));
          const words = [...e.childNodes].some((x) => x.nodeType === 3 && x.nodeValue!.trim()) || e.tagName === "svg";
          const blue = words && n.c === "rgb(0, 122, 255)" && w.c !== n.c;
          return d > 0.6 || blue ? [`${blue ? "BLUE " : ""}${d > 0.6 ? `MOVED ${w.r.map(Math.round)} -> ${n.r.map(Math.round)}` : ""} ${e.tagName}.${typeof e.className === "string" ? e.className : ""} in ${e.closest("button")!.className} "${(e.textContent ?? "").trim().slice(0, 24)}"`] : [];
        });
      }, css);
      for (const f of new Set(found)) appendFileSync(process.env.SHOTS + "/ios.txt", `${f} | ${s.id}\n`);
    }
    await b.close();
  });
