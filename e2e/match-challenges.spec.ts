import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { challengeById, MATCH_CHALLENGES, type ChallengeId } from "@chessroyale/core";
import { BOARD_SEL, asAdmin, bossAloneFromHome, endBattle, test } from "./helpers.ts";
import { phase, submit, yourMove } from "./boss-battle.ts";

/**
 * Match challenges (Eric, Dec 18; docs/areas/match-challenges.md): a solo boss battle started with three (the test switch
 * `?challenges=`) shows them one at a time over the board, then as a tab above the board's corner; a challenge done opens the list by
 * itself with its check and closes it again; a tap opens and closes it; the result screen lists what they earned.
 */
const IDS: ChallengeId[] = ["same-piece-2", "capture-pawns", "promote"];

const tracker = (page: Page) => page.evaluate(() => (window as any).match?.challenges ?? null);

/** Your move, then the same piece again from where it landed (any move the game takes from there). */
async function samePieceTwice(page: Page) {
  await yourMove(page, { timeout: 120_000, settleTimeout: 15_000 });
  const side: "w" | "b" = await page.evaluate(() => (window as any).match.boss.crowdSide);
  await submit(page, side === "w" ? "g1f3" : "g8f6");
  await yourMove(page, { timeout: 90_000, settle: false });
  const s = await page.evaluate(() => {
    const m = (window as any).match;
    return { fen: m.phase.board.fen as string, allowed: (m.runner.crowdAllowed() ?? null) as string[] | null };
  });
  const from = side === "w" ? "f3" : "f6";
  const again = new Chess(s.fen)
    .moves({ verbose: true, square: from as never })
    .map((m) => m.from + m.to + (m.promotion ?? ""))
    .find((m) => !s.allowed || s.allowed.includes(m));
  expect(again, "the knight has a move from its square").toBeTruthy();
  await submit(page, again);
}

test("match challenges: the intro shows three, a done one opens the list and closes it, the result lists the rewards", async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto(`/?debug&laststand=0&boss=gingerbread&clock=60&challenges=${IDS.join(",")}`);
  await bossAloneFromHome(page);

  // The intro: the three, one card each, in order, over the board (the mandatory one first).
  const cards = page.locator(".mc-intro .mc-card");
  await expect(cards).toHaveCount(3, { timeout: 120_000 });
  for (const [i, id] of IDS.entries()) await expect(cards.nth(i)).toContainText(challengeById(id).words);
  await expect(cards.first()).toContainText("Required");
  // Then the tab alone, above the board's top-right corner (never over a square), the list closed.
  await expect(page.locator(".mc-intro")).toHaveCount(0, { timeout: 3 * MATCH_CHALLENGES.introCardMs + 5000 });
  const tab = page.getByRole("button", { name: "Challenges: 0 of 3 done" });
  await expect(tab).toBeVisible();
  await expect(page.locator(".mc-box.open")).toHaveCount(0);
  const board = (await page.locator(BOARD_SEL.squares).first().boundingBox())!;
  const t = (await tab.boundingBox())!;
  expect(t.y + t.height).toBeLessThanOrEqual(board.y + 0.5);
  expect(t.x + t.width).toBeLessThanOrEqual(board.x + board.width + 0.5);

  // A tap opens the list (progress shown), another closes it.
  await tab.click();
  await expect(page.locator(".mc-row")).toHaveCount(3);
  await expect(page.locator('.mc-row[data-id="capture-pawns"] .mc-progress')).toHaveText("0/6");
  await tab.click();
  await expect(page.locator(".mc-box.open")).toHaveCount(0);

  // The knight out and again: done. The list opens by itself with its check, and closes by itself.
  await samePieceTwice(page);
  await expect(page.locator('.mc-box.open.auto .mc-row.done.fresh[data-id="same-piece-2"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Challenges: 1 of 3 done" })).toBeVisible();
  await expect(page.locator(".mc-box.open")).toHaveCount(0, { timeout: MATCH_CHALLENGES.doneOpenMs + 5000 });
  expect((await tracker(page)).progress.find((p: { id: string }) => p.id === "same-piece-2").done).toBe(true);

  // A win with the required one done: the result screen lists each challenge and the pieces earned.
  await endBattle(page, "win");
  expect(await phase(page)).toBe("results");
  const card = page.getByRole("group", { name: "Challenges" });
  await expect(card).toBeVisible();
  await expect(card.locator(".mc-row.done")).toHaveCount(1);
  const reward = MATCH_CHALLENGES.mandatory["same-piece-2"].reward;
  await expect(card.locator(".mc-earned")).toContainText("You earned");
  await expect(card.locator(".mc-earned").getByRole("img", { name: `${reward.count} pawn${reward.count === 1 ? "" : "s"}` })).toBeVisible();
  expect((await tracker(page)).result).toMatchObject({ cleared: true, rewards: [reward] });
});
