import { mkdirSync, writeFileSync } from "node:fs";
import { type Page } from "@playwright/test";
import { localSql, named, pageAccountId, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * Three screens watch-pages can't fill: a full ladder (240 players, your place under them), signed in with friends and chat; the 50 v 50's end page
 * with a long name in the best player's line and in the chart (WATCH_NAMES, "|" between them: put in the place of the test page's "Rookie99"); and
 * the ban screen. WATCH_CASES="ladder,best,ban".
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const WANT = (process.env.WATCH_CASES ?? "ladder,best,ban").split(",");
const NAMES = (process.env.WATCH_NAMES ?? "King's Indian Kip|WWWWWWWWWWWWWWWW").split("|");
test.describe.configure({ mode: "parallel" });
/** The words of each: whole, its font, its box; and how far it runs out of the box. */
const words = (page: Page, sel: string) =>
  page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).slice(0, 6).map((e) => {
    const r = document.createRange(); r.selectNodeContents(e); const w = r.getBoundingClientRect(), b = e.getBoundingClientRect();
    return `${s} "${e.innerText.replace(/\s+/g, " ").slice(0, 60)}" ${getComputedStyle(e).fontSize} box ${[b.left, b.top, b.right, b.bottom].map(Math.round)} words ${[w.left, w.right].map(Math.round)}${w.right > b.right + 1 || e.scrollWidth > e.clientWidth + 1 ? " CUT" : ""}`;
  }), sel);
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`ends on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const log: string[] = [];
    if (WANT.includes("best"))
      for (const [i, name] of NAMES.entries()) {
        const page = await (await viewportContext(browser, v)).newPage();
        await named(page, "Playthrough");
        await page.route("**/assets/*.js", async (r) => { const a = await r.fetch(); const t = await a.text(); await r.fulfill({ response: a, body: t.includes("Rookie99") ? t.replaceAll('"Rookie99"', JSON.stringify(name)).replaceAll("`Rookie99`", JSON.stringify(name)) : t }); });
        await page.goto(`/?scene=crowd-ranked&theme=${THEME}`);
        await page.locator(".pod-best").waitFor({ timeout: 30_000 });
        await page.waitForTimeout(2500);
        log.push(...(await words(page, ".pod-name")), ...(await words(page, ".pod-best")));
        await page.screenshot({ path: `${OUT}/best${i}--${v.id}.png`, scale: "css" });
        await page.locator(".pod-player").nth(2).scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        log.push(...(await words(page, ".pod-player")));
        await page.screenshot({ path: `${OUT}/chart${i}--${v.id}.png`, scale: "css" });
        await page.context().close();
      }
    if (WANT.includes("ban")) {
      const page = await (await viewportContext(browser, v)).newPage();
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      await page.route("**/api/**", (r) => r.fulfill({ status: 403, headers: { "x-hc-banned": "1" }, json: {} }));
      await page.goto("/?nolanding");
      await page.locator(".ban-screen").waitFor({ timeout: 30_000 });
      await page.waitForTimeout(600);
      log.push(...(await words(page, ".ban-line")), ...(await words(page, ".ban-screen")));
      await page.screenshot({ path: `${OUT}/ban--${v.id}.png`, scale: "css" });
      await page.context().close();
    }
    if (WANT.includes("ladder")) {
      const page = await account(browser, v);
      const me = await pageAccountId(page);
      const ids = Array.from({ length: 240 }, (_, i) => `wl${i}`);
      await localSql(page, `INSERT OR IGNORE INTO users (id, name, created_at, last_seen) VALUES ${ids.map((id, i) => `('${id}', '${i === 1 ? "WWMWWMWWMWWMWWMW" : i % 3 ? `Player ${i}` : `Maximilian Wolf${i}`}', 1, 1)`).join(",")}; INSERT OR IGNORE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, streak) VALUES ${ids.map((id, i) => `('${id}', 1900, 60, ${1240 - i}, ${700 - i}, 480, 60, ${6000 - i * 10}, 1, ${i % 4})`).join(",")}`);
      await localSql(page, `INSERT OR REPLACE INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, streak) VALUES ('${me}', 1500, 80, 1200, 700, 500, 0, 1000, 1, 0)`);
      await page.goto("/ladder");
      await page.waitForTimeout(3000);
      log.push(...(await words(page, ".ld-mine")), ...(await words(page, ".fd-page.ld")));
      await page.screenshot({ path: `${OUT}/ladder--${v.id}.png`, scale: "css" });
      await page.context().close();
    }
    writeFileSync(`${OUT}/ends--${v.id}.txt`, log.join("\n"));
  });
