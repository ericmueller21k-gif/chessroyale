import { appendFileSync } from "node:fs";
import { chromium, test } from "@playwright/test";
import { SCENES } from "../packages/app/src/scenes.ts";
/** Controls that leave a color, padding or font size to the browser: an iPhone's own are blue, 0 1em and 11 px. */
test.describe.configure({ mode: "parallel" });
for (let k = 0; k < 6; k++)
  test(`ua ${k}`, async () => {
    const b = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
    const ctx = await b.newContext({ viewport: { width: 428, height: 746 }, isMobile: true, hasTouch: true, colorScheme: "dark", serviceWorkers: "block", baseURL: test.info().project.use.baseURL });
    await ctx.addInitScript(() => {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      const add = () => { const s = document.createElement("style"); s.textContent = ":where(button,input,select,textarea){color:rgb(1,122,255);padding:0 17.25px;font-size:11.25px;border:3.25px solid red}"; document.head.prepend(s); };
      document.head ? add() : new MutationObserver((_, o) => document.head && (o.disconnect(), add())).observe(document, { childList: true, subtree: true });
    });
    for (const [i, s] of SCENES.entries()) {
      if (i % 6 !== k) continue;
      const page = await ctx.newPage();
      try {
        await page.goto(`/?scene=${s.id}&theme=dark`);
        await page.waitForTimeout(1800);
        const found = await page.evaluate(() => [...document.querySelectorAll("button,input,select,textarea")].flatMap((el) => {
          const c = getComputedStyle(el), r = el.getBoundingClientRect();
          if (!r.width) return [];
          const bad = [c.color === "rgb(1, 122, 255)" && "color", c.paddingLeft === "17.25px" && "padding", c.fontSize === "11.25px" && "font", c.borderLeftWidth.startsWith("3.") && c.borderLeftColor === "rgb(255, 0, 0)" && "border"].filter(Boolean);
          return bad.length ? [`${bad.join("+")} ${el.tagName}.${el.className} "${(el.textContent ?? "").trim().slice(0, 30)}"`] : [];
        }));
        for (const f of new Set(found)) appendFileSync(process.env.SHOTS + "/ua.txt", `${f} | ${s.id}\n`);
      } catch (e) { appendFileSync(process.env.SHOTS + "/ua.txt", `ERR ${s.id} ${String(e).slice(0, 80)}\n`); }
      await page.close();
    }
    await b.close();
  });
