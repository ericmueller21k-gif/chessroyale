import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { phase, playQuiet } from "../../e2e/boss-battle.ts";
import { createLobbyFromHome, joinFromInvite, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, shooter } from "./shots.ts";
/**
 * A boss battle with real players: three signed-in pages of the same size in one private lobby, from "Play with friends" to the result and the lobby after it, seen by the host (h) and a guest (g). The third guest misses a move and leaves.
 * RP_BOSS (grex), RP_MOVES (4: the crowd's moves), RP_LAST=h (the host is the worst, so he's struck down first and watches). Players can't reach this lobby (only `?mode=raid` shows it); a climb with friends is watch-towerpeople, STILLS_OUT. Each screen when it changes and 900 ms on: rp-<turn><phase>-h|g; raidpeople.json has the phases with their times and what the champion's bubble covers of each row, every frame.
 */
const REAL = !!process.env.RP_REAL, LAST = process.env.RP_LAST === "h"; const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const watch = () => { const w = window as any; w.__r = []; const f = () => { requestAnimationFrame(f); const b = [...document.querySelectorAll<HTMLElement>(".gk-bubble, .say, .boss-bubble, [class*=bubble]")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.innerText.trim() && e.getBoundingClientRect().width > 20);
  if (!w.match) return; const q = b.map((e) => { const a = e.getBoundingClientRect(); return [String(e.className).slice(0, 30), e.innerText.slice(0, 60), ...[a.left, a.top, a.right, a.bottom].map(Math.round)]; }); const k = JSON.stringify([w.match.phase?.kind, q]); if (k !== w.__k) { w.__k = k; w.__r.push([Date.now(), w.match.phase?.kind, q]); } }; f(); };
for (const v of SIX) if (only([v]).length)
  test(`boss battle with people on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(900_000); const [h, g, x] = [await account(browser, v), await account(browser, v), await account(browser, v)], H = shooter(h, v, "rp-h"), G = shooter(g, v, "rp-g"); const log: string[] = [];
    for (const p of [h, g, x]) await p.addLocatorHandler(p.getByRole("button", { name: "▶ OK" }), async (b) => { await b.click(); }); for (const p of [h, g]) await p.addInitScript(watch); const both = async (n: string) => { await Promise.all([H.shoot(`rp-${n}-h`), G.shoot(`rp-${n}-g`)]); }, wait = (ms: number) => h.waitForTimeout(ms);
    const q = `bossMoves=${process.env.RP_MOVES ?? 4}&clock=60`; if (REAL) { await h.goto("/?nolanding&debug"); await h.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).filter({ visible: true }).first().click(); await h.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio").nth(1).click(); } else await h.goto(`/?debug&nolanding&mode=raid&boss=${process.env.RP_BOSS ?? "grex"}&${q}`); await createLobbyFromHome(h); await h.locator(".invite-code").first().waitFor(); await wait(900); await H.shoot("rp-00-lobby-1-h");
    const code = (await h.locator(".invite-code").first().textContent())!.trim(); await g.goto(`/lobby/${code}?debug`); await g.getByRole("dialog", { name: /Join lobby/ }).waitFor(); await wait(500); await G.shoot("rp-01-join-g"); await joinFromInvite(g); await wait(1200); await both("02-lobby-2");
    await x.goto(`/lobby/${code}?debug`); await joinFromInvite(x); await wait(1200);
    const say = async (p: Page, t: string) => { const i = p.getByPlaceholder(/^(Send a message|Message )/).filter({ visible: true }).first(); if (await i.count()) { await i.fill(t); await i.press("Enter"); } else log.push("no chat field"); };
    await H.step("say", () => say(g, "Hello everyone, is anybody bringing a champion with a shield this time?")); await H.step("say2", () => say(h, "I am")); await wait(1500); await both("03-lobby-3");
    await h.getByRole("button", { name: /^Start with 3 players/ }).click(); await wait(250); await both("04-start"); let last = "", turn = 0, n = 5, sent = 0; const t0 = Date.now();
    const move = (p: Page) => p.evaluate(async () => { const m = (window as any).match; if (m.phase.kind !== "play" || Date.now() < m.phase.startsAt) return; const fen = m.phase.board.fen, [e] = await m.engines(), [t] = await e.topMoves(fen, 1); if (m.phase.kind === "play" && m.phase.board.fen === fen) m.submit(t.move); }).catch(() => undefined);
    for (; Date.now() - t0 < 600_000; await wait(120)) {
      const k = await phase(h); if (k === "results" || turn > Number(process.env.RP_TURNS ?? 99)) break; if (k !== last) { last = k; if (k === "play") turn++; log.push(`${Date.now() - t0} ${turn} ${k}`); if (turn <= 3) { const id = String(n++).padStart(2, "0"); await both(`${id}-t${turn}-${k}-0`); await wait(700); if ((await phase(h)) === k) await both(`${id}-t${turn}-${k}-1`); } }
      if (k === "play" && sent < turn) { sent = turn; await h.waitForFunction(() => { const m = (window as any).match; return m.phase.kind !== "play" || Date.now() > m.phase.startsAt + 400; }, null, { timeout: 60_000 }).catch(() => undefined); if (turn === 1) { await wait(3500); await both("t1-line"); } await H.step(`play ${turn}`, async () => { await playQuiet(h, { timeout: false }); }); await wait(500); await both(`t${turn}-picked`);
        if (turn === 1) { await H.step("chat", () => say(g, "Good luck, have fun, and please somebody watch the back rank this time")); await wait(1200); await both("t1-chat"); } await move(g); if (LAST || turn !== 2) await move(x); if (turn === 3 && !LAST) { await x.goto("/").catch(() => undefined); } }
    }
    log.push(`${Date.now() - t0} results ${turn}`); for (const [i, ms] of [200, 900, 2500, 4000].entries()) { await wait(ms); await both(`90-result-${i}`); }
    for (const [p, s, t] of [[h, H, "h"], [g, G, "g"]] as const) { const b = await p.locator(".results button, .results a").filter({ visible: true }).allInnerTexts(); log.push(`${t} buttons: ${b.join(" | ").replace(/\n/g, " ")}`); await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>(".results, .screen, main, html")) e.scrollTop = 99999; }); await wait(300); await s.shoot(`rp-91-result-end-${t}`); }
    await H.step("again", async () => { await h.getByRole("button", { name: /Play again|Rematch/ }).filter({ visible: true }).first().scrollIntoViewIfNeeded(); const y = () => h.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight]); const y0 = await y(); await h.getByRole("button", { name: /Play again|Rematch/ }).filter({ visible: true }).first().click(); await wait(1500); log.push(`scroll before ${y0} after ${await y()}`); await both("92-again"); });
    writeFileSync(`${OUT}/raidpeople--${v.id}--${THEME}.json`, JSON.stringify({ log, eh: H.errors, eg: G.errors, h: await h.evaluate(() => (window as any).__r ?? null), g: await g.evaluate(() => (window as any).__r ?? null) }));
    for (const p of [h, g, x]) await p.context().close();
  });
