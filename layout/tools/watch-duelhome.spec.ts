import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asSignedIn, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/**
 * A 1 v 1 in play (both have moved) and a way out of it that resigns nothing, then the app opened again: DH_WAY=card (nothing answers, the wait page's Home) | front (the app closed, opened at its front page).
 * DUELHOME lines: the address and the page after each step, the game's phase for the other player. dh-<way>-<n>--<size>.png. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) for (const way of (process.env.DH_WAY ?? "card,front").split(",")) test(`a 1 v 1 left by ${way} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(4 * 60_000); const a = await account(browser, v, { name: "Maximilian Wolfe" }), b = await (await browser.newContext()).newPage(); await asSignedIn(b, `w${Math.random().toString(36).slice(2, 7)}`); let dead = false; const log: string[] = [];
  await a.context().route(/\/api\//, async (r) => { if (!dead) await r.continue().catch(() => undefined); }); await a.routeWebSocket(/\/ws(\?|$)/, (ws) => { if (!dead) ws.connectToServer(); });
  const q = `dh-${way}-${v.width}-${Date.now().toString(36).slice(-5)}`; for (const x of [a, b]) { await x.goto(`/1v1?nolanding&debug&pool=${q}`); await x.waitForTimeout(500); } await expect(a.locator(".dv-status")).toContainText(/first move/, { timeout: 90_000 });
  const mine = (x: Page) => x.evaluate(() => { const d = (window as any).duel?.snapshot?.(); return d ? { phase: d.phase, end: d.end?.result ?? null, gone: !!d.gone, you: d.you ?? d.color ?? null, moves: d.moves?.length ?? d.history?.length ?? null } : null; }).catch(() => null);
  for (const [sq, to] of [["e2", "e4"], ["e7", "e5"], ["g1", "f3"], ["b8", "c6"]] as const) for (const x of [a, b]) await x.evaluate((m) => { const d = (window as any).duel; try { (d.move ?? d.play ?? d.submit).call(d, m); } catch { /* the other side's turn */ } }, sq + to).then(() => x.waitForTimeout(500));
  const say = async (n: string) => { const s = `${n}: ${new URL(a.url()).pathname} ${await a.evaluate(() => (document.querySelector(".match-wait") ? "WAIT " : document.querySelector(".duel-screen .hb-container") ? "GAME " : document.querySelector(".fd-home") ? "HOME " : "? ") + document.body.innerText.replace(/\s+/g, " ").slice(0, 70))} | b ${JSON.stringify(await mine(b))}`; log.push(s); await a.screenshot({ path: `${OUT}/dh-${way}-${log.length}--${v.id}--${THEME}.png`, scale: "css" }); };
  await say("in play");
  if (way === "card") { dead = true; await a.reload({ waitUntil: "commit" }); await a.locator(".mw-out button").click({ timeout: 20_000 }); await a.waitForTimeout(1200); await say("Home tapped"); dead = false; await a.waitForTimeout(4000); await say("answers again, 4 s"); await a.reload(); }
  else { await a.goto("about:blank"); await b.waitForTimeout(2000); await a.goto("/?nolanding&debug"); }
  await a.waitForTimeout(6000); await say("opened again"); console.log(`DUELHOME ${v.id} ${way}\n  ${log.join("\n  ")}`); await a.context().close(); await b.context().close();
});
