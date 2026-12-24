import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** The Squads end page's place in its longest words beside the gear, at each window: SP_TEXT ("3rd–4th of 8"; "" leaves the page's own). The letters' distance to the gear, their size, and the line under them. SPLACE lines, sp--<size>. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of SIX) test(`the Squads place on ${v.label} (${THEME})`, async ({ browser }) => {
  const p = await (await viewportContext(browser, v)).newPage(); await p.goto("/?scene=squads"); const h = p.getByTestId("es-title"); await expect(h).toHaveText(/ of 8$/, { timeout: 30_000 }); await p.waitForTimeout(1500);
  for (const text of ["", process.env.SP_TEXT ?? "3rd–4th of 8"]) { const r = await p.evaluate((t) => { const e = document.querySelector<HTMLElement>('[data-testid="es-title"]')!; if (t) { e.textContent = t; e.style.setProperty("--es-n", String([...t].length)); } const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(), k = document.querySelector(".mm-more")?.getBoundingClientRect(), n = (e.closest(".es-head") as HTMLElement).nextElementSibling?.getBoundingClientRect(); return { text: e.textContent, letters: [b.left, b.top, b.right, b.bottom].map(Math.round), gear: k ? [k.left, k.top, k.right, k.bottom].map(Math.round) : null, gap: k ? Math.round(k.left - b.right) : null, font: getComputedStyle(e).fontSize, next: n ? Math.round(n.top) : null }; }, text); console.log(`SPLACE ${v.id} ${JSON.stringify(r)}`); }
  await p.screenshot({ path: `${OUT}/sp--${v.id}--${THEME}.png`, scale: "css" }); await p.context().close();
});
