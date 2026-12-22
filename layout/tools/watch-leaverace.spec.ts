import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, keepMazeRun, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
/**
 * "Leave the match?" held open in a maze fight, a normal minion's and the pair's, opened at once and once it's your move: what the question says second by second, whether the fight has begun meanwhile, and what
 * its button does. leaverace--<size>.json. LR_WHO=tinsel,cocoa, LR_HOLD=0,8000 (ms), STILLS_OUT, STILLS_SIZES.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => (process.env.STILLS_SIZES ?? "phone-390x844").split(",").includes(s.id)))
  for (const who of (process.env.LR_WHO ?? "tinsel,cocoa").split(","))
    for (const hold of (process.env.LR_HOLD ?? "0,8000").split(",").map(Number))
      for (const at of ["early", "turn"])
        test(`leave ${who} ${at}, held ${hold} ms, on ${v.label} (${THEME})`, async ({ browser }) => {
          test.setTimeout(180_000);
          const page = await account(browser, v), sent: string[] = [], seen: unknown[] = [];
          await asAdmin(page); await page.goto("/?debug&nolanding");
          await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten: who === "cocoa" ? ["jingle", "tinsel", "sprout"] : ["jingle", "sprout"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion: who, from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false } as any);
          page.on("request", (r) => void (/\/api\/(results|xp\/solo\/real)$/.test(r.url()) && sent.push(r.url().split("/api/")[1]!)));
          const now = () => page.evaluate(() => { const w = window as any, tb = w.twoBoards, d = document.querySelector<HTMLElement>("[role=alertdialog]"); return { ask: d?.innerText.replace(/\s+/g, " ") ?? null, begun: tb ? tb.begun : w.match ? !w.match.exitHome : null, phase: tb ? tb.boards.map((b: any) => b.phase.kind) : w.match?.phase.kind }; });
          await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
          await page.waitForFunction((late) => { const w = window as any, tb = w.twoBoards; return tb ? (late ? tb.waiting(0) && tb.waiting(1) : tb.boards.every((b: any) => b.view?.exit)) : late ? w.match?.phase.kind === "play" : w.match?.exit === "leave"; }, at === "turn", { timeout: 90_000 });
          seen.push(await now());
          await page.getByRole("button", { name: "Match options" }).filter({ visible: true }).first().click(); await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Leave the match|Resign)$/ }).click(); await page.getByRole("alertdialog").waitFor();
          const t0 = Date.now(); do { seen.push({ t: Date.now() - t0, ...(await now()) }); await page.waitForTimeout(500); } while (Date.now() - t0 < hold);
          await page.screenshot({ path: `${OUT}/ask-${who}-${at}-${hold}--${v.id}.png`, scale: "css" }); const facts = await windowFacts(page);
          await page.getByRole("alertdialog").getByRole("button", { name: /^(Leave|Resign)$/ }).click(); await page.waitForTimeout(4000);
          const end = await page.evaluate(() => ({ head: document.querySelector<HTMLElement>(".es-screen")?.innerText.replace(/\s+/g, " ").slice(0, 60) ?? null, line: document.querySelector<HTMLElement>("[data-testid=dt-line]")?.innerText ?? null, lives: (window as any).__dungeonTokens?.()?.lives }));
          writeFileSync(`${OUT}/leaverace--${who}-${at}-${hold}--${v.id}.json`, JSON.stringify({ seen, facts, end, sent }, null, 1)); await page.screenshot({ path: `${OUT}/${who}-${at}-${hold}--${v.id}.png`, scale: "css" });
          expect(true).toBe(true); await page.context().close();
        });
