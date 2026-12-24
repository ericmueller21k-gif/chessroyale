import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { phase, playQuiet } from "../../e2e/boss-battle.ts";
import { createLobbyFromHome, joinFromInvite, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
import { endPage } from "./watch-endpage.ts";
/** A boss battle's end page for two friends in a private lobby. EA_PART=gone (default): the guest resigns from Match options after turn 1, the host plays to the end alone; =stay: both to the end, then the guest goes home and the host's page is read again. EA_MOVES (3). ENDPAGE lines: every row of the page with its box, what's cut off, whether it scrolls; ea-<part>-<what>--<size>.png. STILLS_OUT. */
const OUT = process.env.STILLS_OUT!, PART = process.env.EA_PART ?? "gone"; mkdirSync(OUT, { recursive: true });
for (const v of SIX) if (only([v]).length) test(`end page, friend ${PART}, on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(420_000); const h = await account(browser, v, { name: "Maximilian Wolfe" }), g = await account(browser, v, { name: "Bartholomew King" }), wait = (ms: number) => h.waitForTimeout(ms), say = async (w: string, p: Page) => { console.log(`ENDPAGE ${v.id} ${PART} ${w} ${JSON.stringify(await endPage(p))}`); await p.screenshot({ path: `${OUT}/ea-${PART}-${w}--${v.id}.png` }); };
  for (const p of [h, g]) await p.addLocatorHandler(p.getByRole("button", { name: "▶ OK" }), async (b) => { await b.click(); });
  await h.goto(`/?debug&nolanding&mode=raid&boss=${process.env.EA_BOSS ?? "grex"}&bossMoves=${process.env.EA_MOVES ?? 3}&clock=60`); await createLobbyFromHome(h); const code = (await h.locator(".invite-code").first().textContent())!.trim(); await g.goto(`/lobby/${code}?debug`); await joinFromInvite(g); await wait(1200); await h.getByRole("button", { name: /^Start with 2 players/ }).click();
  let turn = 0, last = "", gone = false; for (const t0 = Date.now(); Date.now() - t0 < 330_000; await wait(150)) { const k = await phase(h); if (k === "results") break; if (k !== last) { last = k; if (k === "play") { turn++; await playQuiet(h, { timeout: false }).catch(() => undefined); if (!gone) await playQuiet(g, { timeout: false }).catch(() => undefined); } else if (PART === "gone" && turn === 1 && !gone && (await phase(g)) !== "results") { gone = true; await g.getByRole("button", { name: "Match options" }).click(); await g.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click(); await g.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click(); await wait(500); await g.goto("/?nolanding&debug").catch(() => undefined); } } }
  await expect.poll(() => phase(h), { timeout: 30_000 }).toBe("results"); console.log(`ENDPAGE ${v.id} ${PART} turns ${turn}, ${JSON.stringify(await h.evaluate(() => { const m = (window as any).match, p = m.phase; return { players: m.totalPlayers, lastOne: p.lastOne, boss: p.bossResult }; }))}`); await wait(700); await say("0", h); await wait(9000); await say("1", h);
  if (PART === "stay") { await say("guest", g); await g.goto("/?nolanding&debug"); await wait(4000); await say("2-guest-gone", h); } await h.context().close(); await g.context().close();
});
