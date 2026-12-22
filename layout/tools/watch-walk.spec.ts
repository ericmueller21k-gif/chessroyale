import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/** The welcome walkthrough, step by step: each lit spot against the button it points at, and what "Tap anywhere to continue" is drawn over. STILLS_OUT, STILLS_SIZES. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`walk on ${v.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await account(browser, v);
    await page.goto("/settings?nolanding");
    await page.getByRole("button", { name: /Show the walkthrough again/ }).click();
    const root = page.getByRole("dialog", { name: "Welcome walkthrough" });
    await root.waitFor();
    const rows: unknown[] = [];
    for (let i = 1; i <= 13; i++) {
      await page.waitForTimeout(1300);
      const r = await page.evaluate(() => {
        const b = (e: Element) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(Math.round); };
        const tap = document.querySelector(".wt-tap"), bubble = document.querySelector(".wt-bubble");
        let over: string[] = [];
        if (tap) {
          const g = document.createRange(); g.selectNodeContents(tap); const t = g.getBoundingClientRect();
          over = [...document.querySelectorAll("#app *")].filter((e) => !e.closest(".wt-root") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || (!e.closest(".wt-root") && e.tagName === "svg")).filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.left < t.right && q.right > t.left && q.top < t.bottom - 2 && q.bottom > t.top + 2; }).map((e) => (e.textContent || e.parentElement?.getAttribute("aria-label") || e.tagName).trim().slice(0, 24)).slice(0, 6);
        }
        return { title: document.querySelector(".wt-title")?.textContent, lit: [...document.querySelectorAll(".wt-lit")].map(b), spots: [...document.querySelectorAll(".wt-spot")].map(b), bubble: bubble && b(bubble), over, win: [innerWidth, innerHeight] };
      });
      rows.push(r);
      await page.screenshot({ path: `${OUT}/walk${String(i).padStart(2, "0")}--${v.id}.png`, scale: "css" });
      if (i < 13) await root.click({ position: { x: 5, y: Math.round(v.height * 0.5) } }).catch(() => undefined);
    }
    writeFileSync(`${OUT}/walk--${v.id}.json`, JSON.stringify(rows, null, 1));
    await page.context().close();
  });
