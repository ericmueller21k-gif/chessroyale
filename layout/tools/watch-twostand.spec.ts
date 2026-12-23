import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { CHAMPION_VOICES } from "../../packages/app/src/characters/champion-voices.ts";
import { KING_LINES, sillyNoises, shortestNoise, TEACHES } from "../../packages/app/src/godKing.ts";
import { TEACHING_LINES } from "../../packages/app/src/power-tips.ts";
import { asAdmin, asSignedIn, keepMazeRun, pickMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";

/**
 * Two boards at once with a champion: his longest noise over his longest tip, whole; a strike and a Last Stand on each board, a picture every 0.7 s; and the fight resized while
 * open (TS_PARTS=stand0,stand1,resize; play0,play1: her Play move on each board, frame after frame; TS_WHO=god-queen for one champion throughout). Each board's visit has another champion (Goose, Baboon; Bunny in the resize). ts--<part>--<size>.json holds what a bubble or a figure covers or passes, by picture.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PARTS = (process.env.TS_PARTS ?? "stand0,stand1,resize").split(",");
const WHO = { stand0: "goose", stand1: "baboon", resize: "bunny", play0: "god-queen", play1: "god-queen" } as Record<string, keyof typeof CHAMPION_VOICES>;
if (process.env.TS_WHO) for (const k of Object.keys(WHO)) WHO[k] = process.env.TS_WHO as keyof typeof CHAMPION_VOICES;
const g = <T>(p: Page, f: (a: any) => T, a?: unknown) => p.evaluate(f as any, a) as Promise<T>;
const waiting = (p: Page, i: number) => g(p, (i) => !!(window as any).twoBoards?.waiting(i), i).catch(() => false);
const both = (p: Page) => expect.poll(async () => (await waiting(p, 0)) && (await waiting(p, 1)), { timeout: 60_000 }).toBe(true);
const over = () => {
  const vis = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e).opacity > 0.1);
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const W = document.documentElement.clientWidth, H = innerHeight, bad: string[] = [];
  for (const b of vis(".gk-bubble, .bc-bubble")) {
    const r = b.getBoundingClientRect(), n = b.matches(".gk-bubble") ? "king's bubble" : "minion's bubble";
    if (r.left < 0 || r.top < 0 || r.right > W || r.bottom > H) bad.push(`${n} past the window`);
    for (const e of vis(`.tb-top button, .tb-clock, .boss-name, .boss-next, .boss-dock-status, .nav-btn, .mv-side, .you-pawn${b.matches(".gk-bubble") ? ", .board-wrap" : ""}`)) { const o = e.getBoundingClientRect(); if (r.left < o.right - 1 && o.left < r.right - 1 && r.top < o.bottom - 1 && o.top < r.bottom - 1) bad.push(`${n} over ${e.className}`); }
  }
  for (const e of vis(".you-pawn, .tb-pane, .tb-top")) { const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1) bad.push(`${String(e.className).slice(0, 24)} past the window ${box(e)}`); }
  for (const e of vis(".boss-dock-status")) if ([...e.querySelectorAll<HTMLElement>("*"), e].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== "visible")) bad.push(`turn line cut: ${e.innerText.replace(/\s+/g, " ").slice(0, 60)}`);
  const figures = [...document.querySelectorAll(".tb-pane")].map((p) => vis(".boss-char-sprite").some((e) => p.contains(e))), attack = !!document.querySelector(".king-attack.on");
  return { bad: [...new Set(bad)], figures: { attack, shown: figures }, boxes: Object.fromEntries([".you-pawn", ".tb-screen > .boss-dock .gk-canvas", ".tb-screen > .boss-dock .gk-unit"].map((s) => [s, vis(s).map(box)[0] ?? null]).concat([["panes", vis(".tb-pane .board-wrap").map(box)]] as any)) };
};
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  for (const part of PARTS) {
    if (part === "resize" && !["laptop-1366x768", "tablet-768x1024"].includes(v.id)) continue;
    test(`two boards, ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(200_000);
      const ctx = await viewportContext(browser, v), page = await ctx.newPage(), out: Record<string, unknown> = {}, errors: string[] = [], who = WHO[part]!;
      page.setDefaultTimeout(12_000);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      await page.goto("/?nolanding");
      await asSignedIn(page, `ts${THEME[0]}${v.width}${part.slice(-1)}`);
      await asAdmin(page);
      // The real pair in the token maze (as e2e/two-boards.spec.ts opens it).
      const maze = async () => {
        await page.goto(`/dungeon-tokens?debug&brain=stockfish&nolanding&champion=${who}&laststand=1`);
        await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten: ["jingle", "tinsel", "sprout"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion: "cocoa", from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
        await page.reload();
        await both(page);
      };
      const url = (stand: boolean) => `/?nolanding&debug&twoboards=1&brain=stockfish&champion=${who}${stand ? "&laststand=1" : ""}`;
      const shoot = async (n: string) => { out[n] = await page.evaluate(over); await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); };
      const say = async () => {
        const lines = (CHAMPION_VOICES[who].lines ?? KING_LINES), noise = [...TEACHES].flatMap((c) => sillyNoises(lines, c)).reduce((a, b) => (b.length > a.length ? b : a)), tip = [...TEACHING_LINES].sort((a, b) => b.length - a.length)[0]!;
        await g(page, ([n, w, s]) => (window as any).sayKing(n, undefined, w, s), [noise, tip, shortestNoise(lines)]);
        await page.waitForTimeout(3500);
      };
      const step = (n: string, run: () => Promise<void>) => run().catch(async (e) => { errors.push(`${n}: ${String(e).slice(0, 220)}`); await shoot(`${n}-failed`); });
      if (part === "resize") {
        const live: unknown[] = [], sizes = v.phone ? [[768, 1024], [1024, 768], [768, 1024]] : [[1366, 768], [1100, 700], [900, 700], [390, 844], [1536, 730], [1920, 1080], [1366, 768]];
        const at = async (i: number, how: string) => { const o = await page.evaluate(over); await page.screenshot({ path: `${OUT}/${how}-${i}-${sizes[i]!.join("x")}--${v.id}.png`, scale: "css" }); return o; };
        await page.goto(url(false)); await both(page);
        for (const [i, [w, h]] of sizes.entries()) { await page.setViewportSize({ width: w!, height: h! }); await say(); live.push(await at(i, "live")); }
        for (const [i, [w, h]] of sizes.entries()) { await page.setViewportSize({ width: w!, height: h! }); await page.goto(url(false)); await both(page); await say(); const f = await at(i, "fresh"); out[`${i} ${w}x${h}`] = { same: JSON.stringify(f) === JSON.stringify(live[i]), live: live[i], fresh: f }; }
      } else if (part.startsWith("play")) {
        const i = +part.slice(-1);
        await page.goto(url(false)); await both(page);
        await step("play", async () => {
          await page.locator(".tb-screen > .boss-dock .gk-unit-btn").click();
          await page.locator(".gk-command").getByText("Play move", { exact: true }).click();
          await page.waitForTimeout(400); await shoot(`${part}-pick`);
          await page.locator(".tb-pane").nth(i).locator(".tb-pick").click();
          const t0 = Date.now(); let k = 0;
          for (; Date.now() - t0 < 6500; k++) { await shoot(`${part}-${String(k).padStart(2, "0")}`); (out[`${part}-${String(k).padStart(2, "0")}`] as any).ms = Date.now() - t0; }
        });
      } else {
        const i = +part.slice(-1);
        await page.goto(url(false)); await both(page);
        await step("says", async () => { await say(); await shoot(`${who}-says`); });
        await step("strike", async () => {
          await page.locator(".tb-screen > .boss-dock .gk-unit-btn").click();
          await page.locator(".gk-command").getByText("Strike", { exact: true }).click();
          await page.locator(".tb-pane").nth(i).locator(".tb-pick").click();
          for (let k = 0; k < 6; k++) { await page.waitForTimeout(450); await shoot(`${part}-strike-${k}`); }
        });
        await maze();
        await step("stand", async () => {
          // (The address's ?laststand=1 doesn't reach the maze's pair: set on the board itself.)
          await g(page, (i) => { const w = (window as any).twoBoards.boards[i].view; w.forceLastStand = w.runner.forceLastStand = true; }, i);
          const t = await g(page, (i) => { const w = (window as any).twoBoards.boards[i].view; return { fen: w.phase.board.fen as string, allowed: (w.runner.crowdAllowed() ?? null) as string[] | null }; }, i);
          await g(page, ([i, m]) => (window as any).twoBoards.boards[i].view.submit(m), [i, pickMove(t.fen, { allowed: t.allowed })]);
          for (let k = 0; k < 20; k++) { await page.waitForTimeout(550); await shoot(`${part}-stand-${String(k).padStart(2, "0")}`); }
        });
      }
      writeFileSync(`${OUT}/ts--${part}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
      await ctx.close();
      expect(errors).toEqual([]);
    });
  }
