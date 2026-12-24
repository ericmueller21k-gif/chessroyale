import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { phase } from "../../e2e/boss-battle.ts";
import { asSignedIn, createLobbyFromHome, openBossRaid, pickMode, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
import { only } from "./shots.ts";
/**
 * Coming back into an online game (match-wait.tsx, Dec 24), read after each frame's paint: which page is up and where its board, lists, boss bar, chat and row stand, from the reload to 4 s after the game is in.
 * WW_MODE=crowd,raid,squads,duel,ac,tower; WW_WAYS=0,2500 (the server's answers that many ms late), home (the app opened at its front page), size (come back in another window), code (the game's code 1.5 s late too),
 * turn (the window changes while it waits), end (resigned, then reloaded on the end page), gone (left to a blank page for 6 s, the other player resigning meanwhile: duel only),
* WW_MODE=cut (a private 50 v 50 with WW_ON=stageBreak) and power (a private raid, left WW_INTO ms into the boss's turn, WW_BOSS). WW_TURNED=1: dead's window changes at 10 s. WW_ON="reveal|boss" (a RegExp on the match's phase: the page is left during it). A number over 4500 also takes 2card, the way home up; dead taps its Home (WW_MENU=1: the side menu's Main menu), then opens the game again (3again).
 * WW_VOTE=1: a 1 v 1 left in its vote.
 * dead (nothing answers for 25 s: what can be tapped). wait--<mode>--<way>--<size>.json; pictures <mode>-<way>-1before|2wait|3after. WW_ZERO=1: only the first way at move 0.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const watch = () => {
  const w = window as any; w.__w = []; let last = ""; const ch = new MessageChannel(), t0 = performance.now();
  const box = (s: string) => { for (const e of document.querySelectorAll<HTMLElement>(s)) { const b = e.getBoundingClientRect(); if (b.width > 4 && b.height > 4 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return [b.left, b.top, b.right, b.bottom].map(Math.round).join(); } return ""; };
  ch.port1.onmessage = () => {
    const has = (s: string) => !!box(s), kind = has("#shell") ? "shell" : has(".match-wait") || has(".mw-board") ? "wait" : has(".screen.game .board-row > .board-wrap .hb-container, .ac-board .hb-container") ? "game" : has(".fd-seats, .sq-queue") ? "queue" : has(".fd-splash") ? "splash" : has(".fd-home") ? "home" : has(".end-screen, .results, .es-screen") ? "end" : has(".ac-start, .dv-wait-row") ? "start" : has(".screen") ? "screen" : "none";
    const row = { kind, board: box(".mw-board") || box(".screen.game .board-row > .board-wrap .hb-container, .ac-board .hb-container"), list: box(".tower-side > *, .sq-side"), bar: box(".boss-bar"), chat: box("[class*=qchat], .ac-chat, .chat-section, .quick-chat"), foot: box(".play-footer, .play-slot, .dv-status, .sq-status-row"), menu: box(".fd-side, .fd-menu"), card: box(".mw-out"), said: (document.querySelector(".mw-status, .play-slot, .dv-status, .sq-status")?.textContent ?? "").slice(0, 60) };
    const k = JSON.stringify(row); if (k !== last) { last = k; w.__w.push([Math.round(performance.now() - t0), row]); }
  };
  const f = () => { requestAnimationFrame(f); ch.port2.postMessage(0); }; f();
};
const enter: Record<string, (p: Page, b: () => Promise<Page>, q: string) => Promise<unknown>> = {
  crowd: async (p, _b, q) => { await p.goto(`/?nolanding&debug&pool=${q}`); await pickMode(p, "50 v 50"); await p.getByRole("button", { name: "PLAY", exact: true }).click(); await expect.poll(() => p.evaluate(() => { const m = (window as any).match; return m?.phase?.kind === "play" && (m.moves?.length ?? 0) >= 1; }).catch(() => false), { timeout: 200_000 }).toBe(true); },
  raid: async (p, _b, q) => { await p.goto(`/?nolanding&debug&mode=raid&clock=60&pool=${q}`); await openBossRaid(p); await p.getByRole("button", { name: /^Join a Boss Battle/ }).click(); await expect.poll(() => p.evaluate(() => (window as any).match?.phase?.kind === "play").catch(() => false), { timeout: 200_000 }).toBe(true); },
  squads: async (p) => { await p.goto("/squads/test/relay?debug"); await expect(p.locator(".screen.game .board-row > .board-wrap .hb-container")).toBeVisible({ timeout: 60_000 }); await expect(p.locator(".sq-status").first()).toContainText(/move/i, { timeout: 90_000 }); },
  duel: async (p, b, q) => { const o = await b(); for (const x of [p, o]) { await x.goto(`/1v1?nolanding&debug&pool=${q}`); await x.waitForTimeout(500); } if (process.env.WW_VOTE) await expect(p.getByRole("button", { name: /^Pick Rapid/ })).toBeVisible({ timeout: 60_000 }); else await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 90_000 }); },
  ac: async (p, b, q) => { const o = await b(); for (const x of [p, o]) await x.goto(`/autochess?start&quick=1&pool=${q}`); for (const x of [p, o]) await x.locator(".dv-wait-row").getByRole("button", { name: "Find a player" }).click(); await expect(p.locator(".ac-root")).toBeVisible({ timeout: 60_000 }); await expect(p.locator(".ac-board .hb-container").first()).toBeVisible({ timeout: 60_000 }); },
  cut: async (p) => { await p.goto("/?debug&nolanding&pace=quick&mode=crowd&format=team&rounds=1&clock=6&afk=0"); await createLobbyFromHome(p); await p.getByRole("button", { name: /Start with 1 player/ }).click(); await expect.poll(() => phase(p), { timeout: 90_000 }).toBe("play"); },
  power: async (p) => { await p.goto(`/?debug&nolanding&mode=raid&clock=60&boss=${process.env.WW_BOSS ?? "alfil&power=slam"}`); await createLobbyFromHome(p); await p.getByRole("button", { name: /^Start/ }).click(); for (const m of ["e2e4", "d2d4"]) { await expect.poll(() => phase(p), { timeout: 90_000 }).toBe("play"); await submitMove(p, m); await expect.poll(() => phase(p), { timeout: 60_000 }).toBe("boss"); if (m === "e2e4") await expect.poll(() => phase(p), { timeout: 60_000 }).toBe("play"); } await p.waitForTimeout(Number(process.env.WW_INTO ?? 900)); },
  tower: async (p) => { await party(p); await expect.poll(() => phase(p), { timeout: 120_000 }).toBe("play"); },
};
const ways = (process.env.WW_WAYS ?? "0,2500").split(",");
for (const v of only(SIX)) for (const mode of (process.env.WW_MODE ?? "squads,duel").split(","))
  test(`back into ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(420_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }), errors: string[] = []; p.on("pageerror", (e) => errors.push(e.message.slice(0, 200))); let late = 0, code = 0, dead = false, foe: Page | null = null;
    await p.addLocatorHandler(p.getByRole("button", { name: /^(▶ )?OK$/ }), async (b) => { await b.click(); });
    await p.context().route(/\/assets\/(game-screens|AutoChess|Squads|Duel)[^/]*\.js/, async (r) => { if (code) await new Promise((ok) => setTimeout(ok, code)); await r.continue(); });
    await p.context().route(/\/api\//, async (r) => { if (dead) return; if (late) await new Promise((ok) => setTimeout(ok, late)); await r.continue().catch(() => undefined); });
    await p.routeWebSocket(/\/ws(\?|$)/, (ws) => { if (dead) return; const s = ws.connectToServer(), open = Date.now() + late; s.onMessage((m) => void setTimeout(() => ws.send(m), Math.max(0, open - Date.now()))); });
    const other = async () => { const o = await (await browser.newContext()).newPage(); await asSignedIn(o, `w${Math.random().toString(36).slice(2, 7)}`); await o.goto("/?nolanding"); return (foe = o); };
    await enter[mode]!(p, other, `ww-${mode}-${v.width}-${Date.now().toString(36).slice(-5)}`); if (mode !== "power") await p.waitForTimeout(1600); await p.addInitScript(watch);
    for (const way of ways) {
      const shot = (n: string) => p.screenshot({ path: `${OUT}/${mode}-${way}-${n}--${v.id}--${THEME}.png`, scale: "css" }); await shot("1before"); const t0 = Date.now();
      if (way === "end") { await p.getByRole("button", { name: "Match options" }).first().click(); await p.getByRole("button", { name: "Resign" }).first().click(); await p.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click(); await p.waitForTimeout(Number(process.env.WW_ENDWAIT ?? 6000)); await shot("1end"); }
      if (way === "gone") { await p.goto("about:blank"); await foe!.evaluate(() => (window as any).duel.resign()); await foe!.waitForTimeout(6000); }
      late = way === "turn" ? 4000 : /^\d+$/.test(way) ? Number(way) : way === "dead" ? 0 : 1500; code = way === "0" ? 0 : 700; dead = way === "dead";
      if (process.env.WW_ON && way !== "end") { await expect.poll(() => p.evaluate((on) => new RegExp(on).test((window as any).match?.phase?.kind ?? ""), process.env.WW_ON!).catch(() => false), { timeout: 150_000, intervals: [60] }).toBe(true); await p.waitForTimeout(250); await shot("1on"); } const was = await p.evaluate(() => { const b = [...document.querySelectorAll(".screen.game .board-row > .board-wrap .hb-container, .ac-board .hb-container")].map((e) => e.getBoundingClientRect()).find((r) => r.width); return b ? [b.left, b.top, b.right, b.bottom].map(Math.round).join() : ""; });
      if (way === "size") await p.setViewportSize(v.phone ? { width: v.width, height: v.height - 90 } : { width: v.width - 200, height: v.height - 60 });
      if (way === "home" || way === "gone") await p.goto("/?nolanding&debug", { waitUntil: "commit" }); else await p.reload({ waitUntil: "commit" });
      await p.waitForTimeout(way === "0" ? 500 : 1500); await shot("2wait"); if (way === "turn") { await p.setViewportSize(v.phone ? { width: v.width, height: v.height - 110 } : { width: v.width - 300, height: v.height - 100 }); await p.waitForTimeout(700); await shot("2turned"); } let taps: unknown = null; if (/^\d+$/.test(way) && Number(way) > 4500) { await p.waitForSelector(".mw-out", { timeout: 9000 }).catch(() => errors.push(`${way}: no card`)); await p.waitForTimeout(250); await shot("2card"); }
      if (way === "dead") { for (const k of [4, 10, 24]) { if (process.env.WW_TURNED && k === 10) await p.setViewportSize({ width: v.width - (v.phone ? 0 : 300), height: v.height - 110 }); await p.waitForTimeout(Math.max(0, t0 + k * 1000 - Date.now())); await shot(`2wait-${k}s`); taps = { ...(taps as object), [k]: await p.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160), buttons: [...document.querySelectorAll<HTMLElement>("button, a[href]")].filter((b) => { const r = b.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width && b.checkVisibility() && !!h && b.contains(h); }).map((b) => (b.getAttribute("aria-label") || b.innerText).trim().slice(0, 24)) })) }; } { await p.locator(process.env.WW_MENU ? "button:has-text('Main menu')" : ".mw-out button").first().click({ timeout: 4000 }).catch((e) => errors.push(String(e).slice(0, 90))); await p.waitForTimeout(1200); await shot("2wait-menu"); taps = { ...(taps as object), menu: { buttons: [], text: await p.evaluate(() => (document.querySelector("[role=alertdialog]")?.textContent ?? document.body.innerText).replace(/\s+/g, " ").slice(0, 200)) } }; } }
      else { await p.waitForFunction(() => (window as any).__w?.some((x: any) => /^(game|end|home)$/.test(x[1].kind)), null, { timeout: 45_000 }).catch(() => errors.push(`${way}: no game in 45 s`)); await p.waitForTimeout(250); await shot("3after"); await p.waitForTimeout(3700); await shot("4later"); }
      writeFileSync(`${OUT}/wait--${mode}--${way}--${v.id}--${THEME}.json`, JSON.stringify({ was, taps, errors, frames: await p.evaluate(() => (window as any).__w) }));
      dead = false; if (way === "size" || way === "turn") { await p.setViewportSize({ width: v.width, height: v.height }); await p.waitForTimeout(1500); } if (way === "dead") { await p.reload(); const t1 = Date.now(), seen: string[] = []; for (; Date.now() - t1 < 30_000; await p.waitForTimeout(150)) { const k = await p.evaluate(() => { const r = (window as any).__w?.at(-1)?.[1]; return r ? `${r.kind}${r.card ? "+card" : ""} ${r.said.slice(0, 20)}` : "none"; }).catch(() => "none"); if (seen.at(-1)?.split(" @")[0] !== k) seen.push(`${k} @${Date.now() - t1}`); if (/^(game|end|home)/.test(k) && Date.now() - t1 > 6000) break; } await shot("3again"); console.log(`AGAIN ${mode} ${v.id} ${seen.join(" > ")}`); }
    }
    await p.context().close();
  });
