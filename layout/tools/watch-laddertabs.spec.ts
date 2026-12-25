import { mkdirSync } from "node:fs";
import { SIX, THEME } from "./nine.ts";
import { test } from "../../e2e/helpers.ts";
import { account } from "./watch-account.ts";
/** The ladder with each of its tabs open: the tabs' boxes and letters, what's cut, whether the page scrolls sideways or moves with the tab. LADDERTABS lines; lt-<tab>--<size>.png. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
for (const v of SIX) test(`the ladder's tabs on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(90_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); await p.goto("/ladder"); await p.locator(".ld-tabs [role=tab]").first().waitFor(); await p.waitForTimeout(1500);
  const tabs = p.locator(".ld-tabs [role=tab]");
  for (let i = 0; i < (await tabs.count()); i++) { await tabs.nth(i).click(); await p.waitForTimeout(900); const id = await tabs.nth(i).getAttribute("data-mode");
    console.log(`LADDERTABS ${v.id} ${THEME} ${id} ${JSON.stringify(await p.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, tabs: [...document.querySelectorAll<HTMLElement>(".ld-tabs [role=tab]")].map((b) => { const r = b.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} ${getComputedStyle(b).fontSize}${b.scrollWidth > b.clientWidth + 1 ? " CUT" : ""}`; }), cols: [...document.querySelectorAll<HTMLElement>(".ld-cols > span")].filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) })))}`);
    await p.screenshot({ path: `${OUT}/lt-${id}--${v.id}.png` }); }
  await p.context().close();
});
