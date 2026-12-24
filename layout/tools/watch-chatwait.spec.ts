import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { localSql, pageAccountId, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/**
 * The chats while your account loads (/api/me held CW_HOLD ms, 4000), every frame: a signed-in player with chat on, one with it off, a guest. CW_PAGES="home=/?nolanding,town=/town,settings=/settings".
 * CHATWAIT lines: the chat panel's words and box, in order, with ms. cw-<who>-<page>-<1 held|2 known>. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!, HOLD = Number(process.env.CW_HOLD ?? 4000); mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const PAGES = Object.fromEntries((process.env.CW_PAGES ?? "home=/?nolanding&debug,autochess=/autochess?debug,settings=/settings?nolanding").split(",").map((s) => [s.slice(0, s.indexOf("=")), s.slice(s.indexOf("=") + 1)]));
const watch = () => { const w = window as any; w.__c = []; let was = ""; const ch = new MessageChannel(), f = () => { requestAnimationFrame(f); ch.port2.postMessage(0); };
  ch.port1.onmessage = () => { const g = document.querySelector<HTMLElement>(".gchat"), i = document.querySelector<HTMLInputElement>(".gchat-field"), t = [...document.querySelectorAll<HTMLElement>("[class*=toggle], .set-row, label")].find((e) => /chat/i.test(e.innerText) && e.querySelector("input, [role=switch]")), sw = t?.querySelector<HTMLInputElement>("input, [role=switch]"); const b = g?.getBoundingClientRect();
    const k = JSON.stringify([g ? `panel "${g.innerText.replace(/\s+/g, " ").slice(0, 90)}" field ${i ? `${i.disabled ? "greyed" : "open"} "${i.placeholder ?? i.innerText}"` : "none"} [${[b!.left, b!.top, b!.width, b!.height].map(Math.round)}]` : "no panel", sw ? `switch ${(sw as any).disabled ? "greyed" : "open"} ${sw.getAttribute("aria-checked") ?? sw.checked}` : ""]); if (k !== was) { was = k; w.__c.push([Math.round(performance.now()), ...JSON.parse(k)]); } }; f(); };
for (const v of only(SIX)) for (const who of ["on", "off", "guest"]) test(`the chat of a player (${who}) as the account loads on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(120_000); let p: Page; if (who === "guest") { p = await (await viewportContext(browser, v)).newPage(); await p.goto("/?nolanding"); await p.waitForTimeout(2500); } else { p = await account(browser, v, { name: "Maximilian Wolfe" }); if (who === "off") await localSql(p, "UPDATE users SET chat_on = 0 WHERE id = ?", await pageAccountId(p)); }
  await p.addInitScript(watch); await p.route(/\/api\/me(\?|$)/, async (r) => { await new Promise((x) => setTimeout(x, HOLD)); await r.continue().catch(() => undefined); });
  for (const [n, to] of Object.entries(PAGES)) { await p.goto(to); await p.waitForTimeout(HOLD - 900); await p.screenshot({ path: `${OUT}/cw-${who}-${n}-1--${v.id}--${THEME}.png`, scale: "css" }); await p.waitForTimeout(3600); await p.screenshot({ path: `${OUT}/cw-${who}-${n}-2--${v.id}--${THEME}.png`, scale: "css" });
    console.log(`CHATWAIT ${v.id} ${who} ${n}\n${(await p.evaluate(() => (window as any).__c as [number, string, string][])).map((r) => `  ${r.join(" | ")}`).join("\n")}`); }
  await p.context().close();
});
