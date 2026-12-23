import { writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, type Page } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME, type Viewport } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/**
 * Squads once your squad's match is over and others still play, in a real test lobby begun from a short endgame, bots in the other seats: "Through!" (a win), or "Knocked out" and then "Watch the bracket" (a loss).
 * Which one is up to the game, and a win with nobody to wait for shows neither, so run it with --repeat-each 6. One match shows several sizes (the touch ones, or the mouse ones), its window changed at the moment. TH_START=relay,pairs; TH_FEN.
 * through-<start>-<moment>--<n>.json: every part's box, what lies on what (px), and what's past the window; stay-<start>-<moment>--<n>.json: how long it stays so.
 */
test.describe.configure({ mode: "parallel" });
const FEN = process.env.TH_FEN ?? "4k3/8/8/8/8/8/8/Q3K2R w - - 0 1";
const look = (p: Page) => p.evaluate(() => {
  const s = (window as any).squads; if (!s?.lobby) return null; const me = s.mySquad, mine = me ? [...s.matches.values()].filter((x: any) => x.sides.some((d: any) => d.squadId === me.id)) : [], m: any = mine.find((x: any) => x.state !== "over"), d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null;
  return { phase: s.lobby.phase, live: m?.key ?? null, state: m?.state ?? null, over: mine.filter((x: any) => x.state === "over").map((x: any) => x.key), placed: s.placed?.placement ?? null, key: m?.key, seq: m?.current?.seq ?? null, fen: d ? m.boards[d.board].fen : null, done: m ? !!m.visible[s.myId] : false, score: m?.boards.map((b: any) => b.result ?? b.moves.length), card: document.querySelector(".sq-card-title")?.textContent ?? null };
});
/** Mate if there is one; else, up on material, the move that leaves their king the least room and loses nothing; else any. */
const pick = (fen: string) => {
  let best = "", low = 1e9;
  for (const m of new Chess(fen).moves({ verbose: true })) { const c = new Chess(fen); c.move(m); if (c.isCheckmate()) return m.from + m.to + (m.promotion ?? ""); const replies = c.moves({ verbose: true }), n = (c.isDraw() ? 500 : 0) + (replies.some((r) => r.captured) ? 200 : 0) + replies.length + Math.random(); if (n < low) { low = n; best = m.from + m.to + (m.promotion ?? ""); } }
  return best;
};
const measure = (p: Page) => p.evaluate(() => {
  const at = (e: Element) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }, up = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 1;
  const parts: Record<string, ReturnType<typeof at>> = {};
  for (const [k, q] of [["board", ".board-area .board-wrap"], ["arrows", ".board-area .history-nav, .board-area .hist-nav, .board-area [class*=history]"], ["clock", ".sq-clock"], ["turn order", ".sq-to"], ["panel", ".sq-panel"], ["card", ".sq-panel .sq-card"], ["bracket", ".sq-panel .sq-bracket"], ["tokens", ".sq-panel [class*=token]"], ["rules", ".sq-panel .sq-explain"], ["tiny boards", ".sq-boards"], ["sheet", ".sq-out"]] as const) [...document.querySelectorAll(q)].filter(up).slice(0, 3).forEach((e, i) => (parts[k + (i ? i + 1 : "")] = at(e)));
  const over: string[] = [], ks = Object.keys(parts);
  for (const a of ks.filter((k) => /card|bracket|tokens|rules/.test(k))) for (const b of ks.filter((k) => /board|arrows|clock|turn|tiny/.test(k))) { const x = Math.min(parts[a]!.r, parts[b]!.r) - Math.max(parts[a]!.l, parts[b]!.l), y = Math.min(parts[a]!.b, parts[b]!.b) - Math.max(parts[a]!.t, parts[b]!.t); if (x > 1 && y > 1) over.push(`${a} on ${b}: ${Math.round(x)} x ${Math.round(y)}`); }
  const scrolls = [...document.querySelectorAll<HTMLElement>("html, body, body *")].filter((e) => e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 60).filter((e) => e === document.documentElement || /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => `${e.tagName}.${String(e.className).slice(0, 30)} ${e.scrollHeight - e.clientHeight}`);
  const covered = [...document.querySelectorAll<HTMLElement>(".board-area button, .sq-panel button, .sq-bracket button")].filter(up).filter((e) => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; if (y > innerHeight || y < 0) return false; const h = document.elementFromPoint(x, y); return !!h && !e.contains(h) && !h.contains(e); }).map((e) => (e.getAttribute("aria-label") ?? e.innerText).slice(0, 30));
  return { window: [innerWidth, innerHeight], view: String(document.querySelector(".screen.game")?.className), parts: Object.fromEntries(Object.entries(parts).map(([k, r]) => [k, [r.l, r.t, r.r, r.b].map(Math.round).join()])), over, covered, scrolls, gone: Object.entries(parts).filter(([, r]) => r.b > innerHeight + 1).map(([k, r]) => `${k} ${Math.round(r.b - innerHeight)} past`) };
});
/** TH_ONLY=small-phone-360x640,...: only these sizes, the page opened at the first of them (the panel scrolls to your match once, at the size it opens at). */
const ONLY = process.env.TH_ONLY?.split(","), USE = ONLY ? ONLY.map((id) => SIX.find((s) => s.id === id)!) : SIX;
for (const [group, sizes] of [["touch", USE.filter((s) => s.phone)], ["mouse", USE.filter((s) => !s.phone)]] as const)
  for (const start of (process.env.TH_START ?? "relay,pairs").split(","))
    test(`squads over, ${start}, ${group} (${THEME})`, async ({ browser }, info) => {
      test.skip(!sizes.length); test.setTimeout(9 * 60_000); const first = sizes[ONLY ? 0 : Math.min(1, sizes.length - 1)] as Viewport, page = await account(browser, first), { step, errors } = shooter(page, first, `through-${start}`), n = info.repeatEachIndex, got: string[] = [];
      await asAdmin(page); await page.goto(`/squads/test/${start}?${new URLSearchParams({ nolanding: "", debug: "", clock: "120,0,3,0", mode: "classic", fen: FEN, seat: "white" })}`);
      // (How long it lasts: which match the screen shows, and what lies on what, each second for TH_STAY s, on the first size.)
      const stay = async (moment: string) => { const rows: string[] = [], t0 = Date.now(); while (Date.now() - t0 < Number(process.env.TH_STAY ?? 45) * 1000) { const m = await measure(page).catch(() => null), s = await look(page).catch(() => null), v = await page.evaluate(() => (window as any).squads?.focus ?? null).catch(() => null), row = JSON.stringify([v, m?.view?.slice(-9), s?.card, m?.over]); if (rows.at(-1)?.replace(/^\d+ /, "") !== row) rows.push(`${Math.round((Date.now() - t0) / 1000)} ${row}`); await page.waitForTimeout(500); } writeFileSync(`${OUT}/stay-${start}-${moment}-${group}--${n}.json`, JSON.stringify(rows, null, 1)); };
      const all = async (moment: string) => { got.push(moment); const out: Record<string, unknown> = {}; for (const v of sizes) { await page.setViewportSize({ width: v.width, height: v.height }); await page.waitForTimeout(450); out[v.id] = { ...(await measure(page)), at: await look(page) }; await page.screenshot({ path: `${OUT}/${start}-${moment}-${n}--${v.id}.png`, scale: "css" }); } writeFileSync(`${OUT}/through-${start}-${moment}-${group}--${n}.json`, JSON.stringify(out, null, 1)); await page.setViewportSize({ width: first.width, height: first.height }); };
      await step("begin", async () => { const b = page.getByRole("button", { name: "Skip votes" }); if (start !== "final") await b.click({ timeout: 40_000 }); await expect(page.locator(".sq-game")).toBeVisible({ timeout: 40_000 }); });
      let last = "", note = "";
      for (const end = Date.now() + 7 * 60_000; Date.now() < end; await page.waitForTimeout(200)) {
        const s = await look(page).catch(() => null); if (!s) continue; const now = JSON.stringify([s.phase, s.live, s.state, s.placed, s.card, s.score]); if (now !== note) { note = now; errors.push(`${Math.round((Date.now() - end) / 1000 + 420)}s ${now}`); }
        if (s.placed && s.placed !== 1) { await page.waitForTimeout(1500); await step("out", async () => { await all("out-card"); await page.getByRole("button", { name: "Watch the bracket" }).click({ timeout: 5000 }); await page.waitForTimeout(700); await all("out-watching"); await stay("out");
          // (TH_FINAL=1, after Pairs: the final's card over the board, and the final under way, watched by a squad that's out.)
          if (process.env.TH_FINAL && start === "pairs") for (const [state, name] of [["break", "final-card"], ["half", "final-watching"]] as const) { await expect.poll(() => page.evaluate(() => (window as any).squads.matches.get("r2m0")?.state ?? null), { timeout: 120_000 }).toBe(state); await page.waitForTimeout(800); await all(name); } }); break; }
        if (s.card?.startsWith("Through")) { await step("through", async () => { await all("through"); await stay("through"); }); break; }
        if (s.phase === "results" || (s.live && s.live[1] !== { relay: "0", pairs: "1", final: "2" }[start])) break; // (Won, and nobody left to wait for: the next match began at once.)
        if (s.fen && !s.done && `${s.key}/${s.seq}` !== last) { last = `${s.key}/${s.seq}`; await page.waitForTimeout(400); await page.evaluate(([k, m]) => (window as any).squads.choose(k, m), [s.key, pick(s.fen)] as const).catch(() => null); }
      }
      writeFileSync(`${OUT}/log-${start}-${group}--${n}.json`, JSON.stringify({ got, errors }, null, 1)); console.log("TH", start, group, n, got.join() || "nothing"); await page.context().close();
    });
