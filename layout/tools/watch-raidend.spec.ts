import { mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import { phase, playQuiet } from "../../e2e/boss-battle.ts";
import { openBossRaid, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
import { endPage } from "./watch-endpage.ts";
/** A public raid (Join a Boss Battle, 49 bots) to its end, short (RE_MOVES, 2): its end page. ENDPAGE lines, re--<size>.png. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
for (const v of SIX) if (only([v]).length) test(`a public raid's end page on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(1_500_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); await p.addLocatorHandler(p.getByRole("button", { name: "▶ OK" }), async (b) => { await b.click(); });
  await p.goto(`/?nolanding&debug&mode=raid&bossMoves=${process.env.RE_MOVES ?? 2}&clock=60&boss=grex&pool=re-${Date.now().toString(36).slice(-6)}`); await openBossRaid(p); await p.getByRole("button", { name: /^Join a Boss Battle/ }).click(); let last = "";
  for (const t0 = Date.now(); Date.now() - t0 < 1_400_000; await p.waitForTimeout(200)) { const k = await phase(p); if (k === "results") break; if (k !== last) { last = k; if (k === "play") await playQuiet(p, { timeout: false }).catch(() => undefined); } }
  await expect.poll(() => phase(p), { timeout: 20_000 }).toBe("results"); await p.waitForTimeout(7000); console.log(`ENDPAGE ${v.id} raid of ${await p.evaluate(() => { const m = (window as any).match; return `${m.totalPlayers} lastOne ${m.phase.lastOne}`; })} ${JSON.stringify(await endPage(p))}`); await p.screenshot({ path: `${OUT}/re--${v.id}.png` }); await p.context().close();
});
