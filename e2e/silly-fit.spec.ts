import { expect, type Page } from "@playwright/test";
import { asAdmin, localSql, named, openBossRaid, openSoloBoss, pickMove, submitMove, tapInTown, test } from "./helpers.ts";
import { phase } from "./boss-battle.ts";
import { KING_LINES } from "../packages/app/src/godKing.ts";
import { CHAMPION_VOICES } from "../packages/app/src/characters/champion-voices.ts";
import { LONGEST_LINE } from "../packages/app/src/power-tips.ts";
import { SILLY, sillyFits, sillyStays } from "./silly-fit.ts";

/**
 * A silly champion's subtitles fit (Eric, Dec 21: "is something getting cut off? Is it forcing something weird in a different place?
 * That's the problem I'm most afraid of."): every line that teaches, under each silly champion's longest noise, at every size, in every
 * battle he stands in. The words are whole, on screen, on top and at least 11 px as drawn; the bubble is no bigger than the God King's with
 * his longest line and covers nothing that one doesn't; nothing else on the page moves; the bubble stays put while a line is up; and where
 * the noise doesn't fit, it's the God King's own with that line (e2e/silly-fit.ts). A tower party's floor and the Hidden Boss's room are
 * measured in their own specs. docs/decisions/2026-12-21-silly-subtitles.md.
 */
test.describe.configure({ mode: "parallel" });

const inPlay = (page: Page) => expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
const START = (page: Page) => page.getByRole("main").getByRole("button", { name: "START" }).click();
const room = (page: Page) => page.locator("canvas.town-shop-canvas");

/** The tower's clerk, from the town. */
async function clerk(page: Page) {
  const card = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv, "the clerk on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}
async function intoTower(page: Page, query: string) {
  await page.goto(`/town?debug&pace=quick&sky=day${query}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
}

/**
 * With Chat open, a champion's longest tip never covers its newest line (Dec 24), on phones whose feed has room for just that one or two.
 * docs/decisions/2026-12-24-words-off-your-row.md.
 */
async function offTheNewestLine(page: Page) {
  await page.locator(".dk-panel .bp-tab", { hasText: "Chat" }).click({ timeout: 10_000 });
  const newest = page.locator(".dk-panel .qfeed > .qline").last();
  for (const [width, height] of [[390, 710], [390, 720], [360, 690], [320, 660]] as const) {
    await page.setViewportSize({ width, height });
    await expect(newest).toBeVisible({ timeout: 30_000 });
    await expect(async () => {
      // (At its end, as a phone of this size has it.)
      const seen = await page.evaluate(async (line) => {
        const feed = document.querySelector(".dk-panel .qfeed")!;
        feed.scrollTop = feed.scrollHeight;
        (window as any).sayKing(line);
        await new Promise((r) => setTimeout(r, 500));
        const [w, n] = [document.querySelector(".gk-unit .gk-bubble")!, [...feed.querySelectorAll(".qline")].at(-1)!].map((e) => e.getBoundingClientRect());
        return { shown: getComputedStyle(document.querySelector(".gk-unit .gk-bubble")!).visibility, over: w!.bottom > n!.top + 3 && w!.top < n!.bottom && w!.right > n!.left && w!.left < n!.right, words: [w!.top, w!.bottom], newest: [n!.top, n!.bottom] };
      }, LONGEST_LINE);
      expect(seen, `chat, ${width}x${height}: ${JSON.stringify(seen)}`).toMatchObject({ shown: "visible", over: false });
    }).toPass({ timeout: 8000 });
  }
}

for (const silly of SILLY) {
  const { id } = silly;
  const on = `champion=${id}`;
  test(`${id}'s subtitles fit: Boss alone, then with two bots`, async ({ page }) => {
    await named(page, "Player");
    await page.goto(`/?debug&boss=clown&clock=1500&laststand=0&${on}`);
    await openSoloBoss(page);
    await START(page);
    await inPlay(page);
    await sillyFits(page, silly, "alone");
    await sillyStays(page, silly, "alone");
    await page.goto(`/?debug&boss=clown&clock=1500&laststand=0&${on}`);
    await openSoloBoss(page);
    for (const n of [1, 2]) {
      await page.getByRole("button", { name: "Add a bot", exact: true }).first().click();
      await expect(page.locator(".bs-mate")).toHaveCount(n);
    }
    await START(page);
    await expect(page.locator(".boss-dock.dk-team")).toBeVisible({ timeout: 60_000 });
    await inPlay(page);
    await sillyFits(page, silly, "with two bots");
  });

  test(`${id}'s subtitles fit: a Boss Battle online`, async ({ page }) => {
    await named(page, "Player");
    await page.goto(`/?debug&pool=silly-${id}-${Date.now().toString(36)}&${on}`);
    await openBossRaid(page);
    await page.getByRole("button", { name: /^Join a Boss Battle/ }).click();
    await inPlay(page);
    await sillyFits(page, silly, "online");
    if (silly === SILLY[0] && test.info().project.name === "phone") await offTheNewestLine(page);
  });

  // (Fallen, he says one cue that teaches: Dash's Scramble Rush.)
  test(`${id}'s subtitles fit: once he has fallen`, async ({ page }) => {
    await named(page, "Player");
    await page.goto(`/?debug&pace=quick&clock=60&boss=1600&laststand=1&${on}`);
    await openSoloBoss(page);
    await START(page);
    await inPlay(page);
    const at = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.boss?.powers?.allowed ?? null) as string[] | null }));
    await submitMove(page, pickMove(at.fen, { allowed: at.allowed }), at.fen);
    await expect(page.locator(".gk-unit.fallen")).toBeVisible({ timeout: 90_000 });
    await inPlay(page);
    await sillyFits(page, silly, "fallen", KING_LINES.rushAsk);
  });

  test(`${id}'s subtitles fit: the Battle Tower, one boss and three`, async ({ page }) => {
    await intoTower(page, `&${on}`);
    await (await clerk(page)).getByRole("button", { name: "Start", exact: true }).click();
    await inPlay(page);
    await sillyFits(page, silly, "tower, one boss");
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("button", { name: "Leave the match" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
    await expect(room(page)).toHaveAttribute("data-room", "tower", { timeout: 60_000 });
    const user = await page.evaluate(async () => (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string);
    await localSql(page, "UPDATE tower_runs SET floor = 4, met = ? WHERE user_id = ? AND status = 'open'", JSON.stringify({ floors: [["moo"], ["grex", "hollow"], ["tiger", "pig"], ["timber", "dash", "zebra"]], deck: [], decks: 1 }), user);
    await (await clerk(page)).getByRole("button", { name: "Continue: floor 4" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind === "play" && (window as any).match.boss?.side?.bosses.length), { timeout: 90_000 }).toBe(3);
    await sillyFits(page, silly, "tower, three bosses");
  });

  test(`${id}'s subtitles fit: the Hidden Boss, and two boards`, async ({ page }) => {
    await asAdmin(page);
    await page.goto(`/?nolanding&debug&twoboards=1&brain=stockfish&${on}`);
    await expect.poll(() => page.evaluate(() => !!(window as any).twoBoards?.waiting(0) && !!(window as any).twoBoards.waiting(1)), { timeout: 90_000 }).toBe(true);
    await sillyFits(page, silly, "two boards");
    const me = page.waitForResponse((r) => r.url().includes("/api/me") && ["GET", "POST"].includes(r.request().method()));
    await page.goto(`/bosses?debug&laststand=0&clock=1500&form=adult&${on}`);
    await me;
    await page.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: /^Hidden Boss, 2650/ }).click();
    await inPlay(page);
    await sillyFits(page, silly, "the Hidden Boss");
  });
}

// (A champion who talks: placed by all his head reaches, as a silly one's are. The Ninja's words hopped 40 px as he spun. Dec 22.)
for (const id of ["ninja", "bunny"] as const)
  test(`${id}'s words stay put through his idle`, async ({ page }) => {
    await named(page, "Player");
    await page.goto(`/?debug&boss=clown&clock=1500&laststand=0&champion=${id}`);
    await openSoloBoss(page);
    await START(page);
    await inPlay(page);
    await sillyStays(page, { id, noise: Object.values(CHAMPION_VOICES[id].lines!).flat().reduce((a, b) => (b.length > a.length ? b : a)), short: "" }, "alone", "");
  });
