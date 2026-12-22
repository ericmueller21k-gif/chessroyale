import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, asSignedIn, keepMazeRun, pickMove, test } from "../../e2e/helpers.ts";
import { LITTLE_REINDEER_LINES, LITTLE_SNOWMAN_LINES } from "../../packages/app/src/dungeon/holiday/lines.ts";
import { KING_LINES } from "../../packages/app/src/godKing.ts";
import { TEACHING_LINES } from "../../packages/app/src/power-tips.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/**
 * The maze's pair, two boards at once, at each size: your move on both, each bubble's longest line, the gear's window and Resign, the God King's
 * menu and his two powers, a board won, and the end pages; and a normal minion's fight beside it. Pictures and two--<size>.json: where every part
 * is, words cut, parts past the window, and what a part's words are covered by. TB_PARTS=fight,normal,challenges,lost (left out: all).
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PARTS = (process.env.TB_PARTS ?? "fight,normal,challenges,lost").split(",");
const g = <T>(p: Page, f: (a: any) => T, a?: unknown) => p.evaluate(f as any, a) as Promise<T>;
const waiting = (p: Page, i: number) => g(p, (i) => !!(window as any).twoBoards?.waiting(i), i).catch(() => false);
const both = (p: Page) => expect.poll(async () => (await waiting(p, 0)) && (await waiting(p, 1)), { timeout: 60_000 }).toBe(true);
const longest = (o: object) => (Object.values(o) as string[][]).flat().reduce((a, b) => (b.length > a.length ? b : a));
const KING = [longest(KING_LINES), [...TEACHING_LINES].sort((a, b) => b.length - a.length)[0]!];
const LONGEST = [longest(LITTLE_SNOWMAN_LINES), longest(LITTLE_REINDEER_LINES)];
const SEL = ".tb-top, .tb-top button, .tb-clock, .tb-pane, .board-wrap, .boss-bar, .boss-name, .boss-next, .boss-char, .bc-bubble, .boss-dock-status, .nav-btn, .mv-side, .gk-unit, .gk-canvas, .you-pawn, .gk-bubble, .gk-menu, .fd-side, .fd-right, .gk-tool, .crowd-top, .es-screen button, .es-title, .mm-panel, .mm-panel button, .mc-tab, .mc-card";
/** Each part's box and what's wrong with it: `cut` (its words don't fit), `out` (past the window), `by …` (what lies over its words' middle or ends). */
const facts = (page: Page) =>
  page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== "hidden"; }).map((e) => {
    const b = e.getBoundingClientRect(), bad: string[] = [];
    const words = (e.innerText || "").replace(/\s+/g, " ").trim();
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible" && words) bad.push("cut");
    if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) bad.push("out");
    if (words && b.height < 60) for (const f of [0.15, 0.5, 0.85]) { const t = document.elementFromPoint(b.left + b.width * f, b.top + b.height / 2); if (t && !e.contains(t) && !t.contains(e)) bad.push(`by ${String(t.className || t.tagName).slice(0, 30)}`); }
    return [`${String(e.className).split(" ").slice(0, 2).join(".")} ${(e.getAttribute("aria-label") || words).slice(0, 40)}`, Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom), [...new Set(bad)].join(", ")];
  }), SEL);
const fight = async (page: Page, minion: "cocoa" | "tinsel") => {
  const q = "?debug&brain=stockfish&nolanding";
  await page.goto(`/dungeon-tokens${q}`);
  const beaten = minion === "cocoa" ? ["jingle", "tinsel", "sprout"] : ["jingle", "sprout"];
  await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion, from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.reload();
  if (minion === "cocoa") return both(page);
  await expect.poll(() => g(page, () => (window as any).match?.phase.kind === "play").catch(() => false), { timeout: 60_000 }).toBe(true);
};
const end = async (page: Page, i: number, result: "crowd" | "boss") => {
  await expect.poll(() => waiting(page, i), { timeout: 60_000 }).toBe(true);
  const t = await g(page, (i) => { const v = (window as any).twoBoards.boards[i].view; return { fen: v.phase.board.fen as string, allowed: (v.runner.crowdAllowed() ?? null) as string[] | null }; }, i);
  await g(page, ([i, r]) => (window as any).twoBoards.boards[i].view.forceEnd(r), [i, result]);
  await g(page, ([i, m]) => (window as any).twoBoards.boards[i].view.submit(m), [i, pickMove(t.fen, { allowed: t.allowed })]);
};

for (const v of SIX)
  for (const part of PARTS)
    test(`two boards on ${v.label}, ${part} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const ctx = await viewportContext(browser, v), page = await ctx.newPage(), all: Record<string, unknown> = {}, errors: string[] = [];
      page.setDefaultTimeout(12_000);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      await asSignedIn(page, `tb${THEME[0]}${v.width}${part[0]}`);
      await asAdmin(page);
      const shoot = async (n: string) => {
        await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
        all[n] = { facts: await facts(page), scroll: await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]), watch: await watchMeasure(page) };
        writeFileSync(`${OUT}/two--${part}--${v.id}.json`, JSON.stringify({ errors, ...all }));
      };
      const step = async (n: string, run: () => Promise<void>) => { await run().catch(async (e) => { errors.push(`${n}: ${String(e).slice(0, 200)}`); await shoot(`${n}-failed`); }); };
      const quiet = () => page.waitForTimeout(600);
      if (part === "normal") {
        await fight(page, "tinsel");
        await page.waitForTimeout(1500);
        await shoot("normal");
      }
      if (part === "challenges") {
        await page.goto("/?nolanding&debug&twoboards=1&brain=stockfish&challenges=castle,quick-win,promote");
        await expect(page.locator(".mc-intro .mc-card")).toHaveCount(3, { timeout: 60_000 });
        await quiet();
        await shoot("intro");
        await expect(page.locator(".mc-intro")).toHaveCount(0, { timeout: 15_000 });
        await page.locator(".tb-top .mc-tab").click();
        await quiet();
        await shoot("challenges");
      }
      if (part === "lost") {
        await fight(page, "cocoa");
        await end(page, 1, "boss");
        await expect(page.locator(".es-screen")).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(3500);
        await shoot("lost");
      }
      if (part === "fight") {
        await fight(page, "cocoa");
        await page.waitForTimeout(1500);
        await shoot("start");
        for (const [i, line] of KING.entries())
          await step(`king-says-${i}`, async () => { await g(page, (l) => (window as any).sayKing(l), line); await expect(page.locator(".gk-bubble")).toBeVisible(); await page.waitForTimeout(500); await shoot(`king-says-${i}`); });
        // (Each minion's longest line in a bubble of its own kind, as e2e/two-boards.spec.ts `bubbleOver` makes it.)
        await step("minions-say", async () => {
          await g(page, (lines: string[]) => document.querySelectorAll(".tb-pane").forEach((pane, i) => {
            const side = pane.querySelector(".boss-char.place-side"), b = document.createElement("div");
            b.className = `bc-bubble tb-watch${side ? "" : " bc-bar-bubble"}`;
            b.innerHTML = '<span class="speech-clip"></span>';
            b.firstElementChild!.textContent = lines[i]!;
            (side ?? pane.querySelector(".boss-bar")!).append(b);
          }), LONGEST);
          await shoot("minions-say");
          await g(page, () => document.querySelectorAll(".tb-watch").forEach((e) => e.remove()));
        });
        await step("options", async () => {
          await page.locator(".tb-top .mm-more").click();
          await quiet();
          await shoot("options");
          await page.getByRole("button", { name: /^(Resign|Leave)/ }).first().click();
          await quiet();
          await shoot("resign");
          await page.keyboard.press("Escape");
          await quiet();
          if (await page.locator(".mm-panel").isVisible()) await page.keyboard.press("Escape");
          await quiet();
        });
        const king = page.locator(".tb-screen > .boss-dock .gk-unit-btn"), menu = page.getByRole("menu", { name: "God King commands" });
        await step("king-menu", async () => {
          await both(page);
          await king.click();
          await expect(menu).toBeVisible();
          await quiet();
          await shoot("king-menu");
          await menu.getByText("Play move", { exact: true }).click();
          await expect(page.locator(".tb-pane.tb-glow")).toHaveCount(2);
          await quiet();
          await shoot("pick-a-board");
          await page.locator(".tb-pane").nth(1).locator(".tb-pick").click();
          for (const n of [1, 2, 3]) await page.waitForTimeout(450), await shoot(`king-plays-${n}`);
        });
        await step("strike", async () => {
          await both(page);
          await page.waitForTimeout(1500);
          await king.click();
          await menu.getByText("Strike", { exact: true }).click({ timeout: 4000 });
          await quiet();
          await shoot("strike");
          await page.locator(".tb-top .tb-clock").click({ force: true });
          await quiet();
        });
        await step("one-won", async () => {
          await end(page, 0, "crowd");
          await expect(page.locator(".tb-pane").nth(0)).toHaveClass(/tb-won/, { timeout: 60_000 });
          await expect.poll(() => waiting(page, 1), { timeout: 60_000 }).toBe(true);
          await page.waitForTimeout(1500);
          await shoot("one-won");
        });
        await step("won", async () => {
          await end(page, 1, "crowd");
          await expect(page.locator(".es-screen")).toBeVisible({ timeout: 60_000 });
          await page.waitForTimeout(3500);
          await shoot("won");
        });
      }
      writeFileSync(`${OUT}/two--${part}--${v.id}.json`, JSON.stringify({ errors, ...all }));
      await ctx.close();
      expect(errors).toEqual([]);
    });
