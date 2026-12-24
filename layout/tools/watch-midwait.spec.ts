import { mkdirSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, type Page } from "@playwright/test";
import { asAdmin, openBossRaid, pickMode, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
/**
 * The page for coming back into a game (.match-wait) must never show in the middle of a running one. Every frame, after its paint, of a whole Squads lobby from its vote (the player's own moves made: short endgames, so rounds
 * end soon), and of a 50 v 50 and a raid for a few moves; the page is loaded again once early on, so it has a kept game. MW_MODE=squads,crowd,raid; MW_START=relay; MW_LONG (s, 240); MW_SEAT=black: the losing side, so you are knocked out; MW_OUT=1 with it: once you're out, loaded again and opened at the front page (MIDOUT lines); MW_RELOAD=0: never loaded again; MW_LATE (ms): the server's messages come that late.
 * MIDWAIT lines: how often it showed outside the load, for how long, and what the bracket said then. midwait--<mode>--<size>.json has every change of page. mw-<mode>-<n>: a picture each time. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const watch = () => {
  const w = window as any; w.__m = []; let last = ""; const ch = new MessageChannel(); const f = () => { requestAnimationFrame(f); ch.port2.postMessage(0); };
  ch.port1.onmessage = () => {
    const s = w.squads, up = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].some((e) => e.getBoundingClientRect().width > 4 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const kind = up(".mw-board") ? "WAIT" : up(".fd-splash") ? "SPLASH" : up(".screen.game .board-row > .board-wrap .hb-container") ? "board" : up(".screen") ? "screen" : "other";
    const row = [kind, w.match?.phase?.kind ?? s?.lobby?.phase ?? "", s?.lobby?.bracket?.map((b: any) => `${b.key}:${b.state}${s.matches.has(b.key) ? "" : "(no board)"}`).join(" ") ?? ""], k = JSON.stringify(row); if (k !== last) { last = k; w.__m.push([Math.round(performance.timeOrigin + performance.now()), ...row]); }
  }; f();
};
const pick = (fen: string) => { let best = "", low = 1e9; for (const m of new Chess(fen).moves({ verbose: true })) { const c = new Chess(fen); c.move(m); if (c.isCheckmate()) return m.from + m.to + (m.promotion ?? ""); const r = c.moves({ verbose: true }), n = (c.isDraw() ? 500 : 0) + (r.some((x) => x.captured) ? 200 : 0) + r.length; if (n < low) { low = n; best = m.from + m.to + (m.promotion ?? ""); } } return best; };
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");
for (const v of only(SIX)) for (const mode of (process.env.MW_MODE ?? "squads,crowd,raid").split(",")) test(`no waiting page in ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
  const long = Number(process.env.MW_LONG ?? 240) * 1000; test.setTimeout(long + 4 * 60_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }), late = Number(process.env.MW_LATE ?? 0), q = `mw-${mode}-${v.width}-${Date.now().toString(36).slice(-5)}`; await p.addInitScript(watch);
  await p.addLocatorHandler(p.getByRole("button", { name: /^(▶ )?OK$/ }), async (b) => { await b.click(); });
  if (late) await p.routeWebSocket(/\/ws(\?|$)/, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => void setTimeout(() => ws.send(m), late)); });
  if (mode === "squads") { await asAdmin(p); await p.goto(`/squads/test/${process.env.MW_START ?? "relay"}?${new URLSearchParams({ nolanding: "", debug: "", clock: "120,0,3,0", mode: "classic", fen: "4k3/8/8/8/8/8/8/Q3K2R w - - 0 1", seat: process.env.MW_SEAT ?? "white" })}`); }
  else if (mode === "crowd") { await p.goto(`/?nolanding&debug&pool=${q}`); await pickMode(p, "50 v 50"); await p.getByRole("button", { name: "PLAY", exact: true }).click(); }
  else { await p.goto(`/?nolanding&debug&mode=raid&clock=60&pool=${q}`); await openBossRaid(p); await p.getByRole("button", { name: /^Join a Boss Battle/ }).click(); }
  await expect(p.locator(".screen.game .board-row > .board-wrap .hb-container")).toBeVisible({ timeout: 200_000 }); await p.waitForTimeout(3000);
  const before = await p.evaluate(() => (window as any).__m); let loaded = 0;
  if (process.env.MW_RELOAD !== "0") { await p.reload(); await expect(p.locator(".screen.game .board-row > .board-wrap .hb-container")).toBeVisible({ timeout: 60_000 }); await p.waitForTimeout(500); loaded = Date.now(); }
  let last = "", shots = 0, moves = 0, out = false; const again = new Set<string>();
  for (const end = Date.now() + long; Date.now() < end; await p.waitForTimeout(120)) {
    if (shots < 6 && (await p.locator(".match-wait").count().catch(() => 0))) { shots++; await p.screenshot({ path: `${OUT}/mw-${mode}-${shots}--${v.id}--${THEME}.png`, scale: "css" }).catch(() => undefined); }
    if (mode === "squads") {
      const s = await p.evaluate(() => { const s = (window as any).squads, me = s?.mySquad; if (!s?.lobby) return null; const m: any = me ? [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((d: any) => d.squadId === me.id)) : null, d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null; return { phase: s.lobby.phase, key: m?.key, seq: m?.current?.seq, fen: d && !m.visible[s.myId] ? m.boards[d.board].fen : null }; }).catch(() => null);
      // (MW_ROUNDS=1: loaded again once a later round is under way, as a player who was away would: does the game come back?)
      const round = process.env.MW_ROUNDS ? await p.evaluate(() => (window as any).squads?.lobby?.bracket?.filter((b: any) => b.state === "playing" && b.key[1] !== "0").map((b: any) => b.key.slice(0, 2)).at(-1) ?? "").catch(() => "") : "";
      if (round && !again.has(round)) { again.add(round); await p.waitForTimeout(2500); await p.reload(); const t0 = Date.now(), ok = await p.locator(".screen.game .board-row > .board-wrap .hb-container").waitFor({ timeout: 30_000 }).then(() => true, () => false); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/mw-again-${round}--${v.id}--${THEME}.png`, scale: "css" });
        console.log(`MIDAGAIN ${v.id} ${round}: ${ok ? `back after ${Date.now() - t0} ms` : "NOT BACK in 30 s"} | ${await p.evaluate(() => { const s = (window as any).squads; return s?.lobby?.bracket?.map((b: any) => `${b.key}:${b.state}${s.matches.has(b.key) ? "" : "(no board)"}`).join(" "); })}`); if (!ok) break; loaded = Date.now(); }
      // (MW_OUT=1: your squad is out: a picture, then the page loaded again, and the app opened at its front page; every page shown each time.)
      if (process.env.MW_OUT && !out) { const lost = await p.evaluate(() => { const s = (window as any).squads, at = s?.placed ?? null; return at && at.placement !== 1 ? `out: ${JSON.stringify(at)}` : ""; }).catch(() => "");
        if (lost) { out = true; await p.waitForTimeout(6000); const shot = (n: string) => p.screenshot({ path: `${OUT}/mw-out-${n}--${v.id}--${THEME}.png`, scale: "css" }), seen = () => p.evaluate(() => (window as any).__m.map((r: any[], i: number, l: any[]) => `${r[1]} ${i + 1 < l.length ? l[i + 1][0] - r[0] : "stays"}`).join(" > ")); await shot("1-out"); const at = p.url(); await p.reload(); await p.waitForTimeout(5000); await shot("2-reloaded"); console.log(`MIDOUT ${v.id} ${lost} | loaded again at ${new URL(at).pathname}: ${await seen()} | now ${new URL(p.url()).pathname}`); await p.goto("about:blank"); await p.goto("/?nolanding&debug"); await p.waitForTimeout(5000); await shot("3-front"); console.log(`MIDOUT ${v.id} front page: ${await seen()} | now ${new URL(p.url()).pathname}`); break; } }
      if (s?.phase === "results") break; if (s?.fen && last !== `${s.key}/${s.seq}`) { last = `${s.key}/${s.seq}`; moves++; await p.waitForTimeout(300); await p.evaluate(([k, m]) => (window as any).squads.choose(k, m), [s.key, pick(s.fen)] as const).catch(() => null); }
      const w = p.getByRole("button", { name: "Watch the bracket" }); if (await w.isVisible().catch(() => false)) await w.click({ timeout: 2000 }).catch(() => undefined);
    } else { const k = await phase(p); if (k === "results" || k === "none") break; if (k === "play") { const fen = await p.evaluate(() => (window as any).match.phase.board.fen as string).catch(() => ""); if (fen && fen !== last) { last = fen; moves++; await submitMove(p, pick(fen)).catch(() => undefined); } } }
  }
  const rows = [...before, ...(loaded ? await p.evaluate(() => (window as any).__m) : (await p.evaluate(() => (window as any).__m)).slice(before.length))] as [number, string, string, string][];
  const bad = rows.flatMap((r, i) => ((r[1] === "WAIT" || r[1] === "SPLASH") && (loaded ? r[0] > loaded || r[0] < before.at(-1)[0] : true) && rows[i - 1] && /board|screen/.test(rows[i - 1]![1]) ? [`${r[1]} ${(rows[i + 1]?.[0] ?? r[0]) - r[0]} ms, ${r[2]} ${r[3]}`] : []));
  writeFileSync(`${OUT}/midwait--${mode}--${v.id}--${THEME}.json`, JSON.stringify({ loaded, moves, bad, rows }, null, 0)); console.log(`MIDWAIT ${mode} ${v.id}: ${moves} moves, last ${rows.at(-1)!.slice(1).join(" ")} | shown ${bad.length} times\n  ${bad.slice(0, 8).join("\n  ")}`); await p.context().close();
});
