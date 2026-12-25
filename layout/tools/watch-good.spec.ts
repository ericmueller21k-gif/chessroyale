import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * The pictures that can become known good: each main page signed in with friends and chat, one window's height at a time down the page (home, home~2,
 * ...), with the boxes of its main parts. good.py keeps the ones that passed, and compares. WATCH_PAGES picks pages; WATCH_FROM=1920x1080 opens each
 * page in that window first and then makes it this size, to compare with opening it fresh; queue-game-squads: a real match from the queue, on your turn, its test buttons hidden; queue-game-tower: a party's floor 1 (one worker: its helper's account is shared); STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const PAGES: Record<string, string> = { home: "/?nolanding", shop: "/shop", locker: "/shop", boss: "/boss", profile: "/profile", friends: "/friends", settings: "/settings", ladder: "/ladder", town: "/town", tower: "/tower", "queue-fifty": "50 v 50", "queue-duel": "1 v 1", "queue-squads": "Squads", "queue-game-squads": "Squads", "queue-game-tower": "" };
const FROM = process.env.WATCH_FROM?.split("x").map(Number);
const WANT = (process.env.WATCH_PAGES ?? Object.keys(PAGES).join(",")).split(",");
test.describe.configure({ mode: "parallel" });
/** Scrolls whatever holds the page down by most of a window; false when it was already at its end. */
const down = (page: Page) =>
  page.evaluate(() => {
    const all = [document.scrollingElement as HTMLElement, document.body, ...document.querySelectorAll<HTMLElement>("body *")];
    const s = all.filter((e) => e.scrollHeight > e.clientHeight + 4 && e.clientHeight > innerHeight * 0.6 && e.clientWidth > innerWidth * 0.5 && (e === document.scrollingElement || /(auto|scroll)/.test(getComputedStyle(e).overflowY)));
    for (const e of s) { const was = e.scrollTop; e.scrollBy({ top: innerHeight * 0.8, behavior: "instant" }); if (Math.abs(e.scrollTop - was) > 3) return true; }
    return false;
  });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`good on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(420_000);
    let page = await account(browser, v);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let queued = false;
    for (const id of WANT) {
      try {
        if (FROM) await page.setViewportSize({ width: FROM[0]!, height: FROM[1]! });
        // (A queue holds its player: the next page gets a new account.)
        if (queued) { await page.context().close(); page = await account(browser, v); page.on("pageerror", (e) => errors.push(e.message)); }
        queued = id.startsWith("queue");
        if (id === "queue-game-tower") { await party(page); await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? "").catch(() => ""), { timeout: 90_000 }).toBe("play"); await page.waitForTimeout(6000); await page.getByRole("button", { name: /^(▶ )?OK$/ }).first().click({ timeout: 500 }).catch(() => undefined); await page.waitForTimeout(4000); }
        else if (queued) {
          await page.goto(`/?nolanding&debug&pool=wg${Math.random().toString(36).slice(2, 8)}`);
          await pickMode(page, PAGES[id]!);
          await page.getByRole("button", { name: "PLAY", exact: true }).click();
          await page.waitForTimeout(2500);
          if (id === "queue-game-squads") { await page.addStyleTag({ content: ".sq-next, .sq-cheat { display: none !important; }" }); await expect(page.locator(".sq-status").filter({ hasText: /Your move/ }).first()).toBeVisible({ timeout: 200_000 }); await page.waitForTimeout(700); }
        } else {
          await page.goto(PAGES[id]!);
          if (id === "locker") await page.getByRole("tab", { name: "Locker" }).or(page.getByRole("button", { name: "Locker", exact: true })).locator("visible=true").first().click();
          if (id === "home") await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
          await page.waitForTimeout(id === "town" || id === "tower" ? 6000 : 3000);
        }
        if (FROM) await page.setViewportSize({ width: v.width, height: v.height }), await page.waitForTimeout(1200);
        for (let n = 1; n <= (process.env.WATCH_TOP ? 1 : 5); n++) {
          const f = `${OUT}/${id}${n > 1 ? `~${n}` : ""}--${v.id}`;
          await page.screenshot({ path: `${f}.png`, scale: "css" });
          writeFileSync(`${f}.json`, JSON.stringify({ screen: id, part: n, size: v.id, theme: THEME, url: new URL(page.url()).pathname, watch: await watchMeasure(page) }, null, 1));
          if (id.startsWith("queue") || !(await down(page))) break;
          await page.waitForTimeout(500);
        }
      } catch (e) { errors.push(`${id}: ${String(e).slice(0, 200)}`); }
    }
    writeFileSync(`${OUT}/errors--${v.id}.txt`, errors.join("\n"));
    await page.context().close();
  });
