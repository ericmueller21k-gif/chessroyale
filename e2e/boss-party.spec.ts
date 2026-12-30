import { expect, type Browser, type Page } from "@playwright/test";
import { SOLO_PARTY, botSkillForRating } from "@chessroyale/core";
import { BOARD_SEL, asAdmin, named, openSoloBoss, test } from "./helpers.ts";
import { partyPawnsClear } from "./party-pawns.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

/**
 * Solo's party (Eric, Dec 17: "solo mode always a local thing. You could invite 2 bots to play with you still, and you could choose how
 * difficult you want them ... little sliders for their skill level"; docs/decisions/2026-12-17-solo-bot-party.md): the Boss Battle
 * stage's two circles bring bots onto the platforms behind you, each with a slider for its rating (greyed until a bot sits there),
 * remembered on the device; START plays their party's battle on this device (Boss alone's screen, its teammates behind your pawn:
 * docs/decisions/2026-12-17-solo-boss-size.md). Friends play together in the Battle Tower: the line under START says so.
 */

const TOWER_LINE = "To play with friends, use the Battle Tower in Chess Town.";

/** Boxes on the page that must never move as bots come and go or their sliders move. */
const frame = (page: Page) =>
  page.evaluate(() => [".bs-stage", ".bs-start", ".bs-diff", ".bs-dots", ".bs-back.bs-l", ".bs-back.bs-r", ".bs-bots", ".bs-line"].map((q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height]; }));

/** The Boss Battle screen with Folio picked and `bots` bots brought from the circles, each slider set to its rating in `ratings`. */
async function withBots(page: Page, bots: number, ratings: number[] = []) {
  await named(page, "Eric");
  await page.goto("/?debug");
  await openSoloBoss(page);
  await page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: "Folio", exact: false }).first().click();
  for (let i = 0; i < bots; i++) {
    await page.getByRole("button", { name: "Add a bot", exact: true }).first().click();
    await expect(page.locator(".bs-mate")).toHaveCount(i + 1);
  }
  for (const [i, r] of ratings.entries()) await page.locator(".bs-bot-skill input").nth(i).fill(String(r));
}

async function intoBattle(page: Page) {
  await page.locator(".bs-start").click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? "none"), { timeout: 120_000 }).toBe("play");
}

test("solo's party (Eric, Dec 17): the circles bring bots, each slider greyed until its bot sits there and remembered on the device, a bot's menu removes it, the Battle Tower line under START; nothing on the stage moves", async ({ page }) => {
  await named(page, "Eric");
  await page.goto("/?debug");
  await openSoloBoss(page);
  const still = await frame(page);
  const sliders = page.locator(".bs-bot-skill input");
  await expect(sliders).toHaveCount(2);
  for (const i of [0, 1]) await expect(sliders.nth(i)).toBeDisabled();
  await expect(page.locator(".bs-line")).toHaveText(TOWER_LINE);
  await expect(page.getByRole("button", { name: "Invite a friend" })).toHaveCount(0);
  // A bot on the left platform: its slider live, the other still greyed; a new bot starts at SOLO_PARTY.start.
  await page.getByRole("button", { name: "Add a bot", exact: true }).first().click();
  await expect(page.locator(".bs-back.bs-l .bs-mate")).toHaveCount(1);
  await expect(sliders.nth(0)).toBeEnabled();
  await expect(sliders.nth(1)).toBeDisabled();
  await expect(page.locator(".bs-bot-rating").nth(0)).toHaveText(String(SOLO_PARTY.start));
  await sliders.nth(0).fill("1800");
  await expect(page.locator(".bs-bot-rating").nth(0)).toHaveText("1800");
  await page.getByRole("button", { name: "Add a bot", exact: true }).click();
  await expect(page.locator(".bs-mate")).toHaveCount(2);
  await expect(sliders.nth(1)).toBeEnabled();
  expect(await frame(page), "two bots: nothing moved").toEqual(still);
  // Every key size: each slider wide enough to set, the two ratings apart (Dec 30: 57 px on a small phone, 23 with the admins' fourth row).
  const own = page.viewportSize()!;
  const mobile = test.info().project.name === "phone";
  for (const { name, width, height } of KEY_SIZES.filter((k) => k.mobile === mobile)) {
    await page.setViewportSize({ width, height });
    // (The stage takes its size from the window a frame after: measured before that, the last size's sliders pass.)
    await page.evaluate(() => new Promise<void>((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => r())), 300)));
    await expect(async () => {
      const [a, b] = await sliders.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
      const gap = await page.locator(".bs-bot-rating").evaluateAll((els) => {
        const [l, r] = els.map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); });
        return r!.left - l!.right;
      });
      expect(Math.min(a!, b!), `${name}: the sliders' width`).toBeGreaterThanOrEqual(60);
      expect(gap, `${name}: between the ratings`).toBeGreaterThanOrEqual(10);
    }).toPass({ timeout: 5_000 });
  }
  await page.setViewportSize(own);
  // Remembered on this device: both bots and the left one's 1800 after a reload.
  await page.reload();
  await expect(page.locator(".bs-mate")).toHaveCount(2);
  await expect(page.locator(".bs-bot-rating").nth(0)).toHaveText("1800");
  // The Hidden Boss picked: no party with him (his fight is Boss alone's), so the seats, their bots and sliders show grayed, kept for later.
  await page.locator('.bs-tile[data-boss="hidden"]').click();
  await expect(page.locator(".bs-back.off")).toHaveCount(2);
  for (const i of [0, 1]) await expect(page.locator(".bs-mate").nth(i)).toBeDisabled();
  for (const i of [0, 1]) await expect(sliders.nth(i)).toBeDisabled();
  expect(await frame(page), "the Hidden Boss: nothing moved").toEqual(still);
  await page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: "Random boss", exact: true }).click();
  await expect(page.locator(".bs-back.off")).toHaveCount(0);
  await expect(sliders.nth(0)).toBeEnabled();
  // Its menu removes it: the circle is back, its slider greyed with its rating kept for the next bot.
  await page.locator(".bs-back.bs-l .bs-mate").click();
  await page.getByRole("menuitem", { name: "Remove from party" }).click();
  await expect(page.locator(".bs-back.bs-l").getByRole("button", { name: "Add a bot" })).toHaveCount(1);
  await expect(sliders.nth(0)).toBeDisabled();
  await expect(page.locator(".bs-bot-rating").nth(0)).toHaveText("1800");
  expect(await frame(page), "one removed: nothing moved").toEqual(still);
});

test("solo's party's battle (Eric, Dec 17): on this device, the bots at their sliders' ratings, behind your pawn with their state, no Kick, and the turn goes on to the boss's", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await withBots(page, 2, [700, 2000]);
  await intoBattle(page);
  // A solo game, its bots the party's: their names from the stage, each picking at its slider's rating.
  const bots = await page.evaluate(() => {
    const m = (window as any).match;
    return { solo: !!m.isSolo, party: m.settings.soloParty, skills: m.runner.state.players.filter((p: { isBot: boolean }) => p.isBot).map((p: { name: string; skill: number }) => [p.name, p.skill]) };
  });
  expect(bots.solo).toBe(true);
  expect(bots.party.map((b: { rating: number }) => b.rating)).toEqual([700, 2000]);
  expect(bots.skills).toEqual(bots.party.map((b: { name: string; rating: number }) => [b.name, botSkillForRating(b.rating)]));
  // Behind your pawn, each with its state; no Kick (bots always pick).
  await expect(page.locator(".boss-dock.dk-team .you-pawn .dk-mate")).toHaveCount(2);
  // (With teammates, each pawn on its color's disc; alone, none: dungeon-tokens.spec.ts, the Snowman's clock.)
  await expect(page.locator(".you-pawn .pt-disc")).toHaveCount(3);
  await expect(page.locator(".dk-kick")).toHaveCount(0);
  // Before you've picked, each bot's pick shows as it's made: its check, and its arrow on the board (Eric, Oct 30; for these bots since Dec 30).
  await expect(page.locator(".dk-mate-state.done")).toHaveCount(2, { timeout: 20_000 });
  await expect(page.locator(`.board-row ${BOARD_SEL.arrowLine}`)).toHaveCount(2);
  // A pick made with a power-up (the engine's best move): its check, no arrow until you've picked, and its move nowhere on the page.
  const secret = await page.evaluate(() => {
    const { runner } = (window as any).match;
    const [id, move] = runner.plannedPicks().picks[0];
    runner.state = { ...runner.state, players: runner.state.players.map((p: { id: string }) => (p.id === id ? { ...p, powerUps: 1 } : p)) };
    runner.setBotPowerUp(id);
    return move as string;
  });
  await expect(page.locator(`.board-row ${BOARD_SEL.arrowLine}`)).toHaveCount(1);
  await expect(page.locator(".dk-mate-state.done")).toHaveCount(2);
  const { Chess } = await import("chess.js");
  const san = new Chess(await page.evaluate(() => (window as any).match.phase.board.fen as string)).move(secret).san;
  const read = await page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll("[aria-label], [title]")].map((e) => `${e.getAttribute("aria-label")} ${e.getAttribute("title")}`)].join("\n").split(/[^\w+#=-]+/));
  expect(read.filter((w) => w === secret || w === san)).toEqual([]);
  expect(await page.evaluate(() => (window as any).match.phase.kind)).toBe("play");
  // Your move: the turn is played and goes on.
  const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  const allowed = (await page.evaluate(() => ((window as any).match.boss?.powers?.allowed ?? null) as string[] | null)) ?? new Chess(fen).moves({ verbose: true }).map((x) => x.lan);
  await page.evaluate((mv) => (window as any).match.submit(mv), allowed[0]!);
  await expect.poll(() => page.evaluate(() => (window as any).match.moves.length), { timeout: 60_000 }).toBeGreaterThan(0);
  await expect(page.locator(".dk-kick")).toHaveCount(0);
});

test("the Hidden Boss (an admin's test link) never meets solo's party: the seats grayed with their bots kept, and START goes alone", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await withBots(page, 2);
  await asAdmin(page);
  // (His menu lists him once your profile says you're an admin: the load's /api/me first.)
  const me = page.waitForResponse((r) => r.url().includes("/api/me") && ["GET", "POST"].includes(r.request().method()));
  await page.goto("/?debug&boss=recluse&form=adult&laststand=0");
  await me;
  await openSoloBoss(page);
  await expect(page.locator(".bs-back.off")).toHaveCount(2);
  await expect(page.locator(".bs-mate")).toHaveCount(2);
  for (const i of [0, 1]) await expect(page.locator(".bs-mate").nth(i)).toBeDisabled();
  await page.locator(".bs-start").click();
  await expect.poll(() => page.evaluate(() => { const m = (window as any).match; return m ? { players: m.totalPlayers, party: m.settings.soloParty ?? null, boss: m.settings.bossId } : null; }), { timeout: 60_000 }).toEqual({ players: 1, party: null, boss: "recluse" });
});

test("on a computer the party's pawns and the God King are whole, clear of the move list, inside the window, at 1280×800, 1440×900 and 1920×1080 (nothing hidden)", async ({ page }, info) => {
  test.setTimeout(3 * 60_000);
  test.skip(info.project.name === "phone", "a computer's layout");
  await withBots(page, 2);
  await intoBattle(page);
  for (const size of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(500);
    // (The God King's drawn pixels over a few of his frames, not his canvas's empty margins.)
    let drawn = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (let i = 0; i < 6; i++) {
      const d = await page.evaluate(() => {
        const cv = document.querySelector(".boss-dock .gk-canvas") as HTMLCanvasElement;
        const px = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
        let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (px[(y * cv.width + x) * 4 + 3]! > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const b = cv.getBoundingClientRect();
        return { left: b.left + (x0 / cv.width) * b.width, right: b.left + ((x1 + 1) / cv.width) * b.width, top: b.top + (y0 / cv.height) * b.height, bottom: b.top + ((y1 + 1) / cv.height) * b.height };
      });
      drawn = { left: Math.min(drawn.left, d.left), right: Math.max(drawn.right, d.right), top: Math.min(drawn.top, d.top), bottom: Math.max(drawn.bottom, d.bottom) };
      await page.waitForTimeout(250);
    }
    const r = await page.evaluate(() => {
      const box = (el: Element) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
      const pawns = [...document.querySelectorAll(".you-pawn .avatar, .dk-mate .avatar")].map(box);
      return { pawns, moves: box(document.querySelector(".mv-side")!), w: innerWidth, h: innerHeight };
    });
    const apart = (a: { left: number; right: number; top: number; bottom: number }, b: typeof a) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    expect(r.pawns, `${size.width}: you and two bots`).toHaveLength(3);
    for (const [name, x] of [["the God King", drawn], ...r.pawns.map((p, i) => [`pawn ${i}`, p] as const)] as const) {
      expect(apart(x, r.moves), `${size.width}: ${name} clear of the move list`).toBe(true);
      expect(x.left >= 0 && x.top >= 0 && x.right <= r.w && x.bottom <= r.h, `${size.width}: ${name} inside the window`).toBe(true);
    }
  }
});

/** Dec 30: the marks lay on the teammates' hats, and a small phone's two Kicks on each other and the list. */
test("a Boss Battle party's marks and Kicks at every key size (Dec 30): over the hats, clear of each other and the list, on the screen", async ({ page }, info) => {
  test.setTimeout(3 * 60_000);
  test.skip(info.project.name === "phone", "one page, put at each key size");
  await withBots(page, 2);
  await intoBattle(page);
  await partyPawnsClear(page, 2);
});

/** The figures' and the board's drawn sizes (px, to the half): the boss, your pawn, the God King, the board; and the teammates shown. */
function figureSizes(page: Page) {
  return page.evaluate(() => {
    const size = (q: string) => {
      const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().width > 0);
      const b = e?.getBoundingClientRect();
      return b ? `${Math.round(b.width * 2) / 2}x${Math.round(b.height * 2) / 2}` : "none";
    };
    return { boss: size(".boss-char .boss-char-sprite"), pawn: size(".you-pawn .you-pawn-bob"), king: size(".boss-dock .gk-canvas"), board: size(".board-row .board-wrap"), mates: document.querySelectorAll(".dk-mate").length };
  });
}

test("Eric's rule (Dec 17): a solo boss battle's boss, your pawn and the God King are the same size with 0, 1 and 2 bot teammates, on a phone and a computer", async ({ browser }, info) => {
  test.setTimeout(6 * 60_000);
  test.skip(info.project.name === "phone", "one run makes both sizes");
  const { devices } = await import("@playwright/test");
  for (const [where, opts] of [["phone", { ...devices["iPhone 13"] }], ["computer", { viewport: { width: 1366, height: 768 } }]] as const) {
    let alone: Awaited<ReturnType<typeof figureSizes>> | null = null;
    for (const bots of [0, 1, 2]) {
      const ctx = await (browser as Browser).newContext(opts);
      const page = await ctx.newPage();
      await withBots(page, bots);
      await intoBattle(page);
      // (Settled: the same sizes twice, half a second apart.)
      let now = await figureSizes(page);
      await expect.poll(async () => { const was = now; now = await figureSizes(page); return JSON.stringify(now) === JSON.stringify(was) && now.boss !== "none"; }, { intervals: [500], timeout: 20_000 }).toBe(true);
      expect(now.mates, `${where}, ${bots} bots: the teammates shown`).toBe(bots);
      if (!alone) alone = now;
      else expect({ ...now, mates: 0 }, `${where}, ${bots} bots: every figure and the board as big as alone`).toEqual({ ...alone, mates: 0 });
      await ctx.close();
    }
  }
});
