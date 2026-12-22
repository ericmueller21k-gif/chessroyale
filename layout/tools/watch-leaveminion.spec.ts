import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { BOSS_ROSTER } from "@chessroyale/core";
import { asAdmin, keepMazeRun, pickMove, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
/**
 * A minion's fight in the Holiday Dungeon, left before move 1: the options, "Leave the match?" with this minion's name and with every boss's name in turn (the longest shot), then Leave and the maze's
 * line; and the same question after move 1 ("Resign?"). Signed in, friends and chat showing. leaveminion--<size>.json. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const RUN = { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, roll: "queen", lives: 1, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, fight: { minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" } };
const NAMES = [...new Set(BOSS_ROSTER.map((b) => b.name))];
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  test(`leaving a minion on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await account(browser, v), out: Record<string, unknown> = {};
    const save = () => writeFileSync(`${OUT}/leaveminion--${v.id}.json`, JSON.stringify(out, null, 1));
    const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
    /** The question's words: each line, cut or past its card, and a last line of one word. */
    const words = () => page.evaluate(() => {
      const d = document.querySelector<HTMLElement>("[role=alertdialog]")!, box = d.getBoundingClientRect(), bad: string[] = [];
      for (const e of d.querySelectorAll<HTMLElement>("p, h2, strong, button, span")) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue; const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") bad.push(`cut: ${e.innerText}`); if (q.left < box.left + 4 || q.right > box.right - 4 || q.bottom > box.bottom - 2) bad.push(`past its card: ${e.innerText}`); }
      return { says: d.innerText.replace(/\s+/g, " ").trim(), box: [box.left, box.top, box.right, box.bottom].map(Math.round), out: box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight, scrolls: d.scrollHeight > d.clientHeight + 1, bad };
    });
    await asAdmin(page); await page.goto("/?debug&nolanding");
    await keepMazeRun(page, RUN as any, { onServer: true });
    const fight = async () => { await page.goto("/dungeon-tokens?debug"); await page.waitForFunction(() => ["leave", "resign"].includes((window as any).match?.exit), null, { timeout: 60_000 }); };
    const ask = async (name: RegExp) => { await page.getByRole("button", { name: "Match options" }).filter({ visible: true }).first().click(); const o = page.getByRole("dialog", { name: "Match options" }); await o.waitFor(); await page.waitForTimeout(400); await o.getByRole("button", { name }).click(); await page.getByRole("alertdialog").waitFor(); await page.waitForTimeout(400); };
    await fight(); await ask(/^Leave the match$/);
    out.own = { ...(await words()), facts: await windowFacts(page) }; await shot("leave-own"); save();
    // (Every boss's name in the same sentence, put in as text: the sentence is match-exit.ts's.)
    const own = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[role=alertdialog] *")].find((e) => !e.children.length && /wins this fight/.test(e.textContent!))?.textContent ?? null);
    out.sentence = own;
    if (own) {
      const put = (s: string) => page.evaluate((t) => { [...document.querySelectorAll<HTMLElement>("[role=alertdialog] *")].find((e) => !e.children.length && /wins this fight/.test(e.textContent!))!.textContent = t; }, s);
      const bad: Record<string, unknown> = {}, tall: Record<string, number> = {};
      for (const n of NAMES) { await put(own.replace("the Gingerbread Man", n.startsWith("The ") ? `the ${n.slice(4)}` : `the ${n}`)); const w = await words(); tall[n] = w.box[3]! - w.box[1]!; if (w.bad.length || w.out || w.scrolls) bad[n] = w; }
      out.names = { bad, heights: [...new Set(Object.values(tall))], n: NAMES.length };
      const long = NAMES.reduce((a, b) => (b.length > a.length ? b : a)); await put(own.replace("the Gingerbread Man", `the ${long.replace(/^The /, "")}`)); out.long = await words(); await shot("leave-longest"); await put(own);
    }
    save();
    await page.getByRole("alertdialog").getByRole("button", { name: "Leave", exact: true }).click();
    const root = page.locator(".dt-root"); await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 40_000 }); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 20_000 }); await page.waitForTimeout(900);
    out.after = await page.evaluate(() => { const e = document.querySelector<HTMLElement>("[data-testid=dt-line]")!, r = e.getBoundingClientRect(); return { says: e.innerText, box: [r.left, r.top, r.right, r.bottom].map(Math.round), cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, at: location.pathname }; });
    await shot("maze-after"); save();
    // (After move 1.)
    await page.goto("/?debug&nolanding"); await keepMazeRun(page, RUN as any, { onServer: true }); await page.goto("/dungeon-tokens?debug");
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 60_000 }).toBe("play");
    const t = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.runner.crowdAllowed() ?? null) as string[] | null }));
    await submitMove(page, pickMove(t.fen, { allowed: t.allowed }), t.fen);
    await page.waitForFunction(() => (window as any).match?.exit === "resign", null, { timeout: 40_000 });
    await ask(/^Resign$/); out.resign = { ...(await words()), facts: await windowFacts(page) }; await shot("resign"); save();
    await page.context().close();
  });
