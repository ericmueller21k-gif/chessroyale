import { mkdirSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/** Pages of small findings seen again: Settings (its rows with an arrow), your profile's buttons, the Shop's Crates tab (boss tokens by row), "Go to inventory" in the Welcome window. AGAIN lines; ag-<page>--<size>.png. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
/** Each element's words, box and rows of words. */
const rows = (p: Page, q: string) => p.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getBoundingClientRect().width > 2).map((e) => { const b = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); return `${e.innerText.replace(/\s+/g, " ").slice(0, 44)} @${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)} rows ${new Set([...g.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 6))).size}`; }), q);
for (const v of only(SIX)) test(`again on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(150_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); const shot = (n: string) => p.screenshot({ path: `${OUT}/ag-${n}--${v.id}--${THEME}.png`, scale: "css", fullPage: true }); const say = (n: string, r: unknown) => console.log(`AGAIN ${v.id} ${n}: ${JSON.stringify(r)}`);
  await p.goto("/settings?nolanding"); await p.waitForTimeout(1500); await shot("settings"); say("settings", (await rows(p, "main button, main a, .fd-center button, .fd-center a")).filter((x) => /›|Sign out|Download/.test(x)));
  await p.goto("/profile?nolanding"); await p.waitForTimeout(1500); await shot("profile"); say("profile", (await rows(p, "button")).filter((x) => /Edit name|Open locker|Friends|inventory/i.test(x)));
  await p.goto("/shop?nolanding"); await p.waitForTimeout(1500); await p.getByRole("tab", { name: /Crates/ }).or(p.getByRole("button", { name: /^Crates/ })).first().click({ timeout: 6000 }).catch((e) => say("crates", String(e).slice(0, 90))); await p.waitForTimeout(900); await shot("crates");
  await p.goto("/shop?nolanding&welcome"); await p.waitForTimeout(1200); await shot("welcome"); await p.context().close();
});
