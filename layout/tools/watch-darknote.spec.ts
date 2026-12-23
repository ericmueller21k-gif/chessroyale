import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { Chess } from "chess.js";
import { asAdmin, bossAloneFromHome, openBossRaid, test } from "../../e2e/helpers.ts";
import { play, powers, tap, yourMove } from "../../e2e/boss-battle.ts";
import { account } from "./watch-account.ts";
import { only } from "./shots.ts";
import { SIX, THEME } from "./nine.ts";
/** The line beside "Your move." after a wrong move out of Hollow's dark ("Bulb out · 9 left" alone, "−5 · 1 try left" in a raid): how much of it is cut at each size, on a clock with four figures. DN_PARTS=solo,raid; STILLS_OUT, STILLS_SIZES, STILLS_THEME. darknote-<part>--<size>.json. */
const OUT = process.env.STILLS_OUT!;
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX)) for (const part of (process.env.DN_PARTS ?? "solo,raid").split(","))
  test(`the dark's note ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000); const page = await account(browser, v); await asAdmin(page);
    await page.goto(`/?debug&pace=quick&clock=${part === "solo" ? 630 : 60}&boss=hollow&laststand=0&nolanding`);
    if (part === "raid") { await openBossRaid(page); await page.getByRole("button", { name: /^Play with bots/ }).click(); } else await bossAloneFromHome(page);
    await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(1500); await play(page, "e2e4", { timeout: 60_000 });
    await expect.poll(async () => (await powers(page)).dark?.length ?? 0, { timeout: 60_000 }).toBeGreaterThan(0); await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(1200);
    const sq = (await powers(page)).dark[0].square as string, fen = await page.evaluate(() => (window as any).match.phase.board.fen as string), out: unknown[] = [];
    for (const to of ["a3", "h3", "a4", "h4"].filter((s) => !new Chess(fen).get(s as never)).slice(0, 2)) {
      await tap(page, sq); await tap(page, to); const note = page.locator(".dark-note"); if (!(await note.waitFor({ timeout: 8000 }).then(() => 1, () => 0))) break; await page.waitForTimeout(700);
      out.push(await note.first().evaluate((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); let cut = 0, box = ""; for (let p: HTMLElement | null = e as HTMLElement; p && !p.matches(".screen, body"); p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX === "visible") continue; const b = p.getBoundingClientRect(); if (r.right - b.right > cut) cut = Math.round((r.right - b.right) * 10) / 10, box = p.className; } const line = (e as HTMLElement).parentElement!; return { words: line.innerText, cut, box, font: getComputedStyle(e).fontSize, at: [r.left, r.top, r.right, r.bottom].map(Math.round) }; }));
      await page.screenshot({ path: `${OUT}/dn-${part}-${out.length}--${v.id}.png` });
    }
    writeFileSync(`${OUT}/darknote-${part}--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
