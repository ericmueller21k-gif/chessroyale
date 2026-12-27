import { keyPrice } from "@chessroyale/core";
import { expect, type Page } from "@playwright/test";
import { asServerAdmin, bossAloneFromHome, giveCrates, hadDailyBefore, localSql, oneXpDay, submitMove, test } from "./helpers.ts";

// ("Show unowned" ticked (Dec 2): these tests check the Crates tab's unowned rows (the Beta Crate's padlock, the boss crate choice with
// none to choose), which show only with the box ticked.)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1"));
});

/**
 * XP phase 2 (Eric, Nov 9: "go with phase two"; docs/decisions/2026-11-09-xp-phase2-*.md), phone and computer: the daily reward in
 * the result's XP box ("Daily reward +200") and its card ("+1 Winter Crate"); a level-up's card with its crates and key and the
 * Crates tab after it (its Go to inventory: the layer over the end screen, Nov 22) (the counts, a crate opened with the key, then refused without one, a padlock on the crate it can't open);
 * every 20th level's boss crate (levels of 500 since Nov 20, rewards every other level), chosen in the Crates tab; an admin's +100 crate keys. Each game is a won Boss alone game counted as
 * 12 minutes (?xpgame=12) against Ginger (?win needs a boss whose powers don't get in its way); its moves are the device's word, so
 * the daily reward's 15 are said by the test (`moves`). REWARD_SHOTS=<dir> saves the stills (the level-up card, the boss crate
 * choice, the Crates tab with keys and a locked crate).
 */
const SHOTS = process.env.REWARD_SHOTS;

/** Your account's XP, once it's loaded and the ?xp= switch has set it. */
async function xpIs(page: Page, xp: number) {
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { xp?: number }).xp, { timeout: 20_000 }).toBe(xp);
}

/** A won Boss alone game counted as 12 minutes, from `xp` XP; `moves`: the moves the device says it played (null: as it played). */
async function wonGame(page: Page, xp: number, moves: number | null = null) {
  if (moves !== null) {
    await page.route("**/api/results", async (route) => {
      const body = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
      await route.continue({ postData: JSON.stringify({ ...body, moves }) });
    });
  }
  // (Quests no solo boss game can finish: since Nov 10 a solo Boss Battle counts for the boss quests, and a dealt "Win a Boss Battle"
  // added its own XP and crate to these counts.)
  await page.goto(`/?debug&pace=quick&win=1&boss=gingerbread&xp=${xp}&xpgame=12&quests=squad-up,fifty-fifty,regular`);
  await xpIs(page, xp);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  // (The end screen's sequence to its end, Nov 20: the card comes after it.)
  await expect(page.getByTestId("es-rewards")).toHaveAttribute("data-es", "done", { timeout: 30_000 });
}

/** The locker as the server has it. */
const locker = async (page: Page) =>
  ((await (await page.request.get("/api/locker")).json()) as { seriesCrates: Record<string, number>; keys: number; bossPicks: number; bossCrates: Record<string, number> });

test("the daily reward: the day's first counted game of 15 moves says \"Daily reward +200\" in the XP box, and its card \"+1 Winter Crate\" (a new account's first with its key; Open it now goes to that crate); the next game doesn't", async ({ page }) => {
  test.setTimeout(9 * 60_000);
  await oneXpDay(5);
  await wonGame(page, 0, 20);
  await expect(page.locator(".es-earned-xp .es-parts")).toHaveText("Win +50 · Daily reward +200");
  await expect(page.getByTestId("es-track-xp").locator(".es-gain")).toHaveText("+370 XP");
  const toast = page.getByTestId("reward-box");
  await expect(toast).toContainText("Daily reward");
  // (A new account's first daily crate comes with its key, Dec 3: XP.firstDailyKeys.)
  await expect(toast).toContainText("Daily reward: +1 Winter Crate · +1 crate key");
  await expect(toast.locator('[data-thing="crates"]')).toHaveText("×1");
  await expect(toast.locator('[data-thing="keys"]')).toHaveText("×1");
  expect(await locker(page)).toMatchObject({ seriesCrates: { "winter-1": 1 }, keys: 1 });
  // (The reward card, Nov 22: it waits for you, centered over the end screen, and doesn't come back for this game. A key for its crate,
  // Dec 23: Open it now goes to that crate's page, ready to open; Back is the end screen you came from.)
  await toast.getByRole("button", { name: "▶ Open it now" }).click();
  await expect(toast).toHaveCount(0);
  const layer = page.getByTestId("inventory-layer");
  await expect(layer.getByRole("button", { name: /Open · 1 key/ })).toBeEnabled();
  await expect(layer).toContainText("Winter Crate");
  await layer.getByRole("button", { name: "Back", exact: true }).click();
  await expect(layer).toHaveCount(0);
  await expect(page.locator(".results h1")).toHaveText("Victory!");
  await expect(toast).toHaveCount(0);
  // The next game today: its own XP, no daily reward (from 100 XP: no level-up either, at 500 a level since Nov 20).
  await wonGame(page, 100, 20);
  await expect(page.locator(".es-earned-xp .es-parts")).toHaveText("Win +50");
  await expect(page.getByTestId("reward-box")).toHaveCount(0);
  expect(await locker(page)).toMatchObject({ seriesCrates: { "winter-1": 1 }, keys: 1 });
});

test("a level-up in a game on your device (Dec 3, SOLO_PAY: its rewards wait): its card (\"Level 2!\", the daily's crate, the line that the crate and key come with your next game that earns full coins); Go to inventory opens the Crates tab over the end screen, the daily's crate there and locked with no key, refused by the server too; Back returns to the end screen", async ({ page }, testInfo) => {
  test.setTimeout(4 * 60_000);
  // 490 XP, then +170 and the daily's +200: Level 2 (levels of 500 since Nov 20). (20 moves, so the daily reward's crate comes too.) A
  // game on your device: the level's crate and key wait for the next game that earns coins (until Dec 3 they came here). An account
  // whose daily rewards began before Dec 3, so this daily crate comes without the first daily's key (XP.firstDailyKeys).
  await hadDailyBefore(page);
  await wonGame(page, 490, 20);
  const toast = page.getByTestId("reward-box");
  await expect(toast).toContainText("Level 2!");
  await expect(toast).toContainText("Daily reward: +1 Winter Crate");
  await expect(toast.getByTestId("reward-wait")).toHaveText("The crate and key from leveling up come with your next game that earns full coins.");
  await expect(toast).toContainText("Already in your inventory.");
  await expect(toast.locator('[data-thing="crates"]')).toHaveText("×1");
  await expect(toast.locator('[data-thing="keys"]')).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/levelup-toast-${testInfo.project.name}.png` });
  expect(await locker(page)).toMatchObject({ seriesCrates: { "winter-1": 1 }, keys: 0, bossPicks: 0 });
  // Go to inventory (Nov 22): the Crates tab as a layer over the end screen, the page not navigated. No key, the daily's Winter Crate
  // with a padlock; the Beta Crate (none held) has one too.
  const at = page.url();
  await toast.getByRole("button", { name: "▶ Go to inventory" }).click();
  const layer = page.getByTestId("inventory-layer");
  await expect(layer.getByRole("tab", { name: "Crates" })).toHaveAttribute("aria-selected", "true");
  expect(page.url()).toBe(at);
  const crates = layer.locator(".crates");
  await expect(crates).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/levelup-inventory-layer-${testInfo.project.name}.png` });
  await expect(crates.getByTestId("keys-stat").locator("b")).toHaveText("0");
  const winter = crates.locator('.series-crate-row[data-crate="winter-1"]');
  const beta = crates.locator('.series-crate-row[data-crate="beta-001"]');
  await expect(winter).toContainText("You have 1");
  await expect(winter.locator(".crate-lock")).toBeVisible();
  await expect(beta).toContainText("You have none");
  await expect(beta.locator(".crate-lock")).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/crates-keys-${testInfo.project.name}.png`, fullPage: true });
  // Its page: Open greyed, with why.
  await winter.click();
  await expect(page.locator(".crate-open-why")).toHaveText(`You need a crate key to open one. Every other level gives you one, and the Shop sells them for ${keyPrice()} coins.`);
  await expect(page.getByRole("button", { name: /Open · 1 key/ })).toBeDisabled();
  await page.getByRole("button", { name: "‹ Crates" }).click();
  // Refused without a key by the server too (an older app, or a tap that got through), nothing spent.
  const refused = await page.request.post("/api/locker/open", { data: { crate: "winter-1" } });
  expect([refused.status(), ((await refused.json()) as { message: string }).message]).toEqual([400, "You need a Winter Crate and a crate key to open it."]);
  expect(await locker(page)).toMatchObject({ seriesCrates: { "winter-1": 1 }, keys: 0 });
  // Its Back: the end screen as it was, the card not again.
  await layer.getByRole("button", { name: "Back" }).click();
  await expect(layer).toHaveCount(0);
  await expect(page.locator(".results h1")).toHaveText("Victory!");
  await expect(toast).toHaveCount(0);
});

test("every 20th level: reached in a game on your device, its card says its crate, key and boss crate come within your next 5 games that earn full coins (Dec 3: 10 levels wait, 2 paid a game); a boss crate to choose is picked in the Crates tab (Babur's), which is then yours to open", async ({ page }, testInfo) => {
  test.setTimeout(4 * 60_000);
  // 9,400 XP (a test switch's jump), then +170: Level 20. A game on your device: its rewards wait (until Dec 3, every other level from 2
  // was paid here at once), and with levels 2 to 18 waiting too, a game that earns coins pays 2 of the 10 (the review of #1204, S2 and N1).
  await wonGame(page, 9_400);
  const toast = page.getByTestId("reward-box");
  await expect(toast).toContainText("Level 20!");
  await expect(toast.getByTestId("reward-wait")).toHaveText("The crate, key and boss crate from leveling up come within your next 5 games that earn full coins.");
  await expect(toast).not.toContainText("Already in your inventory.");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/level20-wait-${testInfo.project.name}.png` });
  expect(await locker(page)).toMatchObject({ bossPicks: 0, keys: 0 });
  // The pick, as a game that earns coins pays it (the local database: unit tests have that game, rewards.test.ts).
  const user = ((await (await page.request.get("/api/me")).json()) as { user: { id: string } }).user.id;
  await localSql(page, `INSERT INTO wallets (user_id, boss_picks) VALUES ('${user}', 1) ON CONFLICT (user_id) DO UPDATE SET boss_picks = boss_picks + 1`);
  await page.goto("/shop?crates");
  const row = page.locator(".boss-pick-row");
  await expect(row).toHaveAttribute("data-picks", "1");
  await expect(row).toContainText("Choose your boss crate");
  await row.click();
  await expect(page.locator(".boss-pick-said")).toHaveText("1 to choose.");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/boss-pick-${testInfo.project.name}.png`, fullPage: true });
  await page.locator('.boss-pick[data-crate="boss-tiger"]').click();
  await expect(page.locator(".boss-pick-said")).toHaveText("Babur's Boss Crate is in your inventory.");
  await expect(page.locator('.boss-pick[data-crate="boss-tiger"]')).toBeDisabled();
  await page.getByRole("button", { name: "‹ Crates" }).click();
  await expect(row).toHaveAttribute("data-picks", "0");
  await expect(row).toHaveClass(/none/);
  await expect(page.locator('.boss-crate-row[data-crate="boss-tiger"]')).toContainText("You have 1");
  expect(await locker(page)).toMatchObject({ bossPicks: 0, bossCrates: { "boss-tiger": 1 } });
});

test("an admin grants themselves 100 crate keys at once in the Crates tab", { tag: "@phone-only" }, async ({ page }) => {
  await asServerAdmin(page);
  await giveCrates(page, "winter-1", 1, 0);
  await page.goto("/shop?crates");
  const crates = page.locator(".crates");
  await expect(crates.getByTestId("keys-stat").locator("b")).toHaveText("0");
  await expect(crates.locator('.series-crate-row[data-crate="winter-1"] .crate-lock')).toBeVisible();
  await page.getByRole("region", { name: "Admin test grants" }).getByRole("button", { name: "+100 crate keys" }).click();
  await expect(crates.getByTestId("keys-stat").locator("b")).toHaveText("100");
  await expect(crates.locator('.series-crate-row[data-crate="winter-1"] .crate-lock')).toHaveCount(0);
});

test("an admin gives themselves the Abominable Snowman as a champion in the Crates tab: he comes out as a win brings him, and a second tap gives the same one (Dec 27)", { tag: "@phone-only" }, async ({ page }) => {
  await asServerAdmin(page);
  await page.goto("/shop?crates");
  const button = page.getByRole("region", { name: "Admin test grants" }).getByRole("button", { name: "Snowman champion" });
  const opening = page.getByTestId("champion-open");
  const colors: (string | null)[] = [];
  for (let i = 0; i < 2; i++) {
    await button.click();
    await expect(opening).toHaveAttribute("data-champion", "abominable-snowman", { timeout: 20_000 });
    colors.push(await opening.getAttribute("data-chroma"));
    await page.getByTestId("champion-open-done").click({ timeout: 20_000 });
    await expect(opening).toHaveCount(0);
  }
  expect(colors[0]).toBe(colors[1]);
});
