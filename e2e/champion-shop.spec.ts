import { expect, type Page } from "@playwright/test";
import { CHAMPION_LINES, CHROMAS, PAGE_TOO_OLD, SHOP, SNOWMAN_PRIZE, WELCOME_OPEN_XP, championOdds, championPrice, keyPrice, priceMoved, type ChampionCopy } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../packages/app/src/characters/champion-voices.ts";
import { CHAMPIONS } from "../packages/app/src/characters/champions-all.ts";
import { renderFrame } from "../packages/app/src/characters/sprite.ts";
import { beatAt, clipOf, MOVES } from "../packages/app/src/champion-tab/moves.ts";
import { chance } from "../packages/app/src/components/buy-odds.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asSignedIn, bossAloneFromHome, localSql, pageAccountId, setCoins, test } from "./helpers.ts";

/**
 * Buying and wearing a champion (Eric, Dec 21; docs/areas/shop.md, "Champions"), on a phone and a computer. Most buys here send their own
 * roll (`?championRoll=`), which only a test server takes, so they know who comes out; the first buy test draws from the Shop's own.
 * CHAMPION_SHOTS=<dir>: the stills for the PR.
 */
test.use({ actionTimeout: 15_000 });
const SHOTS = process.env.CHAMPION_SHOTS;
const shot = async (page: Page, name: string) => void (SHOTS && (await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${name}.png` })));

const buy = async (page: Page, n: number, roll: readonly string[]) => {
  const res = await page.request.post("/api/shop/champion", { data: { request: `e2e-champion-${n}-${Date.now()}`, roll, champions: roll, price: championPrice() } });
  expect(res.status(), await res.text()).toBe(200);
  return ((await res.json()) as { bought: { champion: string; chroma: string } }).bought;
};
const champions = async (page: Page) => ((await (await page.request.get("/api/me")).json()) as { shop: { coins: number; champions: { on: unknown; owned: unknown[] } } }).shop;

test("a champion you bought is worn from the locker's Champions tab: his colors, Swap colors, saved on the account (a reload keeps it), the God King again, and in a boss battle", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asSignedIn(page, "champion");
  await setCoins(page, SHOP.champions.price * 3 + 5);
  const got = [await buy(page, 1, ["storm-wizard"]), await buy(page, 2, ["ninja"]), await buy(page, 3, ["ninja"])];
  expect((await champions(page)).coins).toBe(5);
  const ninja = got.filter((g) => g.champion === "ninja").map((g) => g.chroma);
  expect(new Set(ninja).size).toBe(2);

  await page.goto("/shop");
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  const tiles = page.getByRole("radiogroup", { name: "Champions" }).getByRole("radio");
  await expect(tiles.locator("strong")).toHaveText(["God King", "Storm Wizard", "Ninja"]);
  const swap = page.getByRole("button", { name: "Swap colors", exact: true });
  const colors = page.getByRole("radiogroup", { name: "Colors" }).getByRole("radio");
  await expect(colors).toHaveCount(CHROMAS.length + 1);
  // The God King is on: he has only his own colors, so they and the swap are greyed.
  await expect(tiles.nth(0)).toHaveAttribute("aria-checked", "true");
  await expect(swap).toBeDisabled();
  for (const c of await colors.all()) await expect(c).toBeDisabled();
  const him = page.locator(".locker-champion .god-king");
  await expect(him).not.toHaveAttribute("data-champion");
  /** His window's box on the page, however far it's scrolled. */
  const windowBox = () => page.locator(".locker-preview").evaluate((e) => ((r) => [r.x, r.y + scrollY, r.width, r.height].map(Math.round))(e.getBoundingClientRect()));
  const box = await windowBox();
  // (His whole frame, every swing of his, inside it.)
  const frame = await him.locator("canvas").evaluate((e) => ((r) => [r.x, r.y + scrollY, r.width, r.height])(e.getBoundingClientRect()));
  expect(frame[0]).toBeGreaterThanOrEqual(box[0]!);
  expect(frame[1]).toBeGreaterThanOrEqual(box[1]!);
  expect(frame[0]! + frame[2]!).toBeLessThanOrEqual(box[0]! + box[2]!);
  expect(frame[1]! + frame[3]!).toBeLessThanOrEqual(box[1]! + box[3]!);

  // The Ninja, in his original colors; then one he was bought in; one he wasn't stays greyed.
  await tiles.nth(2).click();
  await expect(him).toHaveAttribute("data-champion", "ninja");
  await expect(him).toHaveAttribute("data-look", "");
  for (const c of CHROMAS) await expect(page.locator(`[data-chroma="${c.id}"]`)).toBeEnabled({ enabled: ninja.includes(c.id) });
  await page.locator(`[data-chroma="${ninja[0]}"]`).click();
  const first = await him.getAttribute("data-look");
  expect(first).not.toBe("");
  await swap.click();
  await expect(him).not.toHaveAttribute("data-look", first!);
  await expect.poll(async () => (await champions(page)).champions.on).toEqual({ champion: "ninja", chroma: ninja[0], colors: "secondary" });
  expect(await windowBox()).toEqual(box);
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, "locker");

  // The account keeps it: a reload, then a boss battle (no champion in the address).
  const look = await him.getAttribute("data-look");
  await page.goto("/?debug&laststand=0&boss=gingerbread&clock=60");
  await bossAloneFromHome(page);
  const fighter = page.locator(".boss-dock .god-king[data-champion]");
  await expect(fighter).toHaveAttribute("data-champion", "ninja", { timeout: 40_000 });
  await expect(fighter).toHaveAttribute("data-look", look!);

  await page.goto("/shop");
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(tiles.nth(2)).toHaveAttribute("aria-checked", "true");
  await tiles.nth(0).click();
  await expect(him).not.toHaveAttribute("data-champion");
  await expect.poll(async () => (await champions(page)).champions.on).toBeNull();
  expect(errors).toEqual([]);
});

test("the champions on sale, as a player buys them: the odds, a connection lost before and after the buy (one charge, the champion kept), him in the locker, the last one, then all yours", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asSignedIn(page, "champsale");
  const { price, roll } = SHOP.champions;
  await setCoins(page, price * 3);
  // The free capsule used already: its champion is out of the odds and never comes again.
  expect((await page.request.post("/api/xp/test", { data: { xp: WELCOME_OPEN_XP } })).ok()).toBe(true);
  const free = ((await (await page.request.post("/api/shop/capsule", { data: {} })).json()) as { got: { champion: string; chroma: string } }).got;
  await page.request.post("/api/shop/capsule/shown", { data: {} });
  const openTab = async () => {
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
  };
  await openTab();
  const button = page.getByRole("button", { name: `${price} coins`, exact: true });
  await expect(button).toBeEnabled();
  await expect(page.locator(".capsule-card")).toHaveCount(0);
  await expect(page.getByText("Buying opens soon")).toHaveCount(0);

  // The odds before you buy: every champion and color, as the roll has them for you.
  await page.getByRole("button", { name: "Show odds" }).click();
  const shown = () => page.getByRole("dialog", { name: "Champion odds" }).locator("dl > div").evaluateAll((all) => all.map((e) => [e.querySelector("dt")!.textContent, e.querySelector("dd")!.textContent]));
  const odds = championOdds([free as ChampionCopy], roll);
  expect(await shown()).toEqual([...odds.champions.map((c) => [CHAMPION_VOICES[c.id as keyof typeof CHAMPION_VOICES].title, c.chance]), ...odds.chromas.map((c) => [c.name, c.chance])].map(([n, c]) => [n, chance(c as number)]));
  await page.getByRole("dialog", { name: "Champion odds" }).getByRole("button", { name: "OK" }).click();

  // The connection gone before the buy goes out: nothing is bought. Back, but its answers are lost: bought, and the next tap shows that one.
  const pop = page.getByRole("dialog", { name: "Random Champion" });
  const buyIt = pop.getByRole("button", { name: "Buy", exact: true });
  await button.click();
  await expect(pop).toContainText("Random champions can't be returned or traded.");
  await page.route("**/api/shop/champion", (r) => r.abort());
  await buyIt.click();
  await expect(pop).toContainText("Tap Buy to try again.", { timeout: 15_000 });
  await expect(buyIt).toBeEnabled();
  await page.unroute("**/api/shop/champion");
  expect(await champions(page)).toMatchObject({ coins: price * 3, champions: { owned: [free] } });
  const sent: Record<string, unknown>[] = [];
  await page.route("**/api/shop/champion", async (r) => (sent.push(r.request().postDataJSON()), await r.fetch(), r.abort()));
  await buyIt.click();
  await expect(pop).toContainText("Tap Buy to try again.", { timeout: 15_000 });
  await expect(buyIt).toBeEnabled();
  await page.unroute("**/api/shop/champion");
  const bought = (await champions(page)).champions.owned as { champion: string; chroma: string }[];
  expect(bought).toHaveLength(2);
  await buyIt.click();
  const opening = page.getByTestId("champion-open");
  await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
  await expect(opening).toHaveAttribute("data-champion", bought[1]!.champion);
  await expect(opening).toHaveAttribute("data-chroma", bought[1]!.chroma);
  await page.keyboard.press("Escape");
  await expect(opening).toHaveAttribute("data-ended", "", { timeout: 5000 });
  await page.getByTestId("champion-open-use").click();
  await expect(opening).toHaveCount(0);
  // (The app sends no `roll` of its own: the server's list is what sells. It says the champions its odds are for.)
  expect(sent.length).toBeGreaterThan(0);
  for (const body of sent) expect(body).toEqual({ request: expect.any(String), price, champions: SHOP.champions.roll });
  await expect.poll(() => champions(page)).toMatchObject({ coins: price * 2, champions: { owned: bought, on: { ...bought[1], colors: "primary" } } });

  // In the locker, worn, and the way back to the Shop's champions is open.
  await page.getByRole("tab", { name: "Inventory", exact: true }).click();
  await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
  await expect(page.locator(`[data-champion-pick="${bought[1]!.champion}"]`)).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".locker-champions")).not.toContainText(CHAMPION_LINES.soon);
  await page.locator(".locker-champions").getByRole("button", { name: "Get champions" }).click();
  await expect(button).toBeEnabled();

  // One left of them all: it's the one you get, and then there's nothing to buy.
  const id = await pageAccountId(page);
  const left = roll.flatMap((champion) => CHROMAS.map((c) => ({ champion, chroma: c.id }))).filter((c) => !bought.some((o) => o.champion === c.champion && o.chroma === c.chroma));
  const last = left.pop()!;
  await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at) VALUES ${left.map((c) => `('${id}', '${c.champion}', '${c.chroma}', 1)`).join(", ")}`);
  await openTab();
  await button.click();
  await buyIt.click();
  await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
  await expect(opening).toHaveAttribute("data-champion", last.champion);
  await expect(opening).toHaveAttribute("data-chroma", last.chroma);
  await page.keyboard.press("Escape");
  await expect(opening).toHaveAttribute("data-ended", "", { timeout: 5000 });
  await page.getByTestId("champion-open-done").click();
  await expect(page.getByRole("button", { name: `${price} coins. ${CHAMPION_LINES.all}` })).toBeDisabled();
  await shot(page, "sale-all");
  expect(await champions(page)).toMatchObject({ coins: price, champions: { owned: { length: roll.length * CHROMAS.length } } });
  expect(errors).toEqual([]);
});

test("buying a champion: the window's price and coins, one charge, his opening with Use and Done, the odds and his preview knowing he's yours, and the button greyed once you have them all", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asSignedIn(page, "champbuy");
  const { price } = SHOP.champions;
  await setCoins(page, price - 40);
  const openTab = async () => {
    await page.goto("/shop?championRoll=ninja");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
  };
  await openTab();
  const button = page.getByRole("button", { name: `${price} coins`, exact: true });
  const pop = page.getByRole("dialog", { name: "Random Champion" });
  const buyIt = pop.getByRole("button", { name: "Buy", exact: true });
  // Short of coins: the window says how many more, and Buy is greyed. Back closes it alone.
  await button.click();
  await expect(pop).toContainText("You need 40 more coins.");
  await expect(buyIt).toBeDisabled();
  await page.goBack();
  await expect(pop).toHaveCount(0);

  await setCoins(page, price * 2 + 5);
  await openTab();
  const place = await button.boundingBox();
  await button.click();
  await expect(pop).toContainText(`Buy a random champion in a random color for ${price} coins?`);
  await expect(pop.locator(".shop-pop-after dd")).toHaveText(String(price + 5));
  await shot(page, "buy");
  // (Tapped twice at once: one buy.)
  const sent: string[] = [];
  page.on("request", (r) => r.method() === "POST" && r.url().endsWith("/api/shop/champion") && sent.push(r.postData() ?? ""));
  await buyIt.dblclick({ delay: 5 }).catch(() => undefined);
  const opening = page.getByTestId("champion-open");
  await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
  await expect(pop).toHaveCount(0);
  await opening.click({ position: { x: 20, y: 200 } });
  await expect(opening).toHaveAttribute("data-ended", "", { timeout: 5000 });
  await expect(opening.locator(".cho-name")).toHaveText("Ninja");
  const color = (await opening.locator(".cho-color").textContent())!;
  const chroma = CHROMAS.find((c) => c.name === color)!.id;
  // (Its chance is the odds window's from before the buy: Eric, Dec 28.)
  await expect(opening.locator(".cho-chance")).toHaveText(`${chance(championOdds([], ["ninja"]).chromas.find((c) => c.id === chroma)!.chance)} chance`);
  const [use, done] = [page.getByTestId("champion-open-use"), page.getByTestId("champion-open-done")];
  for (const b of [use, done]) await expect(b).toBeInViewport({ ratio: 0.99 });
  await expect(opening.locator(".cho-words")).toHaveCSS("opacity", "1");
  await shot(page, "opened");
  await use.click();
  await expect(opening).toHaveCount(0);
  expect(sent.length).toBe(1);
  await expect.poll(() => champions(page)).toMatchObject({ coins: price + 5, champions: { owned: [{ champion: "ninja", chroma }], on: { champion: "ninja", chroma, colors: "primary" } } });
  await expect(page.locator(".shop-coins")).toContainText((price + 5).toLocaleString("en-US"));
  expect(await button.boundingBox()).toEqual(place);

  // The odds are yours: that color is at 0% now, the only champion on sale at 100%.
  await page.getByRole("button", { name: "Show odds" }).click();
  const row = (name: string) => page.getByRole("dialog", { name: "Champion odds" }).locator("dl > div", { has: page.locator(`dt:text-is("${name}")`) }).locator("dd");
  await expect(row(color)).toHaveText("0%");
  await expect(row("Ninja")).toHaveText("100%");
  await page.goBack();

  // His preview opens in what you wear, "In use"; the other coloring can be put on; a color you don't have can only be looked at (Eric, Dec 28).
  await page.getByRole("button", { name: "Preview the Ninja" }).click();
  const preview = page.getByRole("dialog", { name: "Ninja" });
  await expect(preview.getByRole("button", { name: "In use" })).toBeDisabled();
  await expect(preview.locator(`[data-chroma="${chroma}"]`)).toHaveAttribute("aria-checked", "true");
  const drawn = preview.locator("canvas");
  const wornLook = (await drawn.getAttribute("data-look"))!;
  const foot = await preview.locator(".ct-foot").boundingBox();
  for (const c of CHROMAS.filter((c) => c.id !== chroma)) {
    await preview.locator(`[data-chroma="${c.id}"]`).click();
    await expect(preview.locator(".champ-colors-name")).toContainText(c.name);
    await expect(drawn).not.toHaveAttribute("data-look", wornLook);
    await expect(preview.getByRole("button", { name: "Unowned", exact: true })).toBeDisabled();
  }
  expect(await preview.locator(".ct-foot").boundingBox()).toEqual(foot);
  await shot(page, "preview-unowned");
  expect((await champions(page)).champions.on).toEqual({ champion: "ninja", chroma, colors: "primary" });
  await preview.locator(`[data-chroma="${chroma}"]`).click();
  await expect(drawn).toHaveAttribute("data-look", wornLook);
  await preview.getByRole("button", { name: "Swap colors" }).click();
  await shot(page, "preview");
  await preview.getByRole("button", { name: "Use", exact: true }).click();
  await expect(preview.getByRole("button", { name: "In use" })).toBeDisabled();
  await expect.poll(async () => (await champions(page)).champions.on).toEqual({ champion: "ninja", chroma, colors: "secondary" });
  await preview.getByRole("button", { name: "Close" }).click();

  // One you don't have can be looked at, and not put on.
  await page.getByRole("button", { name: "Preview the Storm Wizard" }).click();
  const other = page.getByRole("dialog", { name: "Storm Wizard" });
  await expect(other.getByRole("button", { name: "Unowned", exact: true })).toBeDisabled();
  await other.locator('[data-chroma="opal"]').click();
  await expect(other.getByRole("button", { name: "Unowned", exact: true })).toBeDisabled();
  await other.getByRole("button", { name: "Close" }).click();

  // The last color left, then none: the button is greyed and says so.
  const last = CHROMAS.find((c) => c.id !== chroma)!;
  for (const c of CHROMAS) if (c.id !== chroma && c.id !== last.id) await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at) VALUES ('${await pageAccountId(page)}', 'ninja', '${c.id}', 1)`);
  await openTab();
  await button.click();
  await buyIt.click();
  await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
  await page.keyboard.press("Escape");
  await expect(opening).toHaveAttribute("data-ended", "", { timeout: 5000 });
  await expect(opening.locator(".cho-color")).toHaveText(last.name);
  await done.click();
  await expect(page.getByRole("button", { name: `${price} coins. ${CHAMPION_LINES.all}` })).toBeDisabled();
  await expect(page.getByText(CHAMPION_LINES.all)).toBeVisible();
  await shot(page, "all");
  expect((await champions(page)).champions.owned).toHaveLength(CHROMAS.length);
  expect(errors).toEqual([]);
});

test("each champion, bought: the opening plays to its end and shows that one, in the color bought, and Use wears that one", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asSignedIn(page, "champeach");
  // (Those on sale: the Abominable Snowman is won, never bought, dungeon-run.spec.ts.)
  const all = SHOP.champions.roll.map((id) => [id, CHAMPION_VOICES[id as keyof typeof CHAMPION_VOICES]] as const);
  await setCoins(page, SHOP.champions.price * all.length);
  for (const [id, { title }] of all) {
    await page.goto(`/shop?championRoll=${id}`);
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
    await page.getByRole("button", { name: `${SHOP.champions.price} coins`, exact: true }).click();
    await page.getByRole("dialog", { name: "Random Champion" }).getByRole("button", { name: "Buy", exact: true }).click();
    const opening = page.getByTestId("champion-open");
    // (Not skipped: every beat plays.)
    await expect(opening, id).toHaveClass(/ready/, { timeout: 20_000 });
    await expect(opening, id).toHaveAttribute("data-ended", "", { timeout: 20_000 });
    await expect(opening.locator(".cho-name")).toHaveText(title);
    const color = await opening.locator(".cho-color").textContent();
    const chroma = CHROMAS.find((c) => c.name === color)!.id;
    // (The picture on the stage is drawn, not blank.)
    expect(await page.getByTestId("champion-open-figure").evaluate((c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0)), id).toBe(true);
    await shot(page, `opened-${id}`);
    await page.getByTestId("champion-open-use").click();
    await expect(opening).toHaveCount(0);
    await expect.poll(async () => (await champions(page)).champions.on, { message: id }).toEqual({ champion: id, chroma, colors: "primary" });
  }
  expect((await champions(page)).coins).toBe(0);
  expect(errors).toEqual([]);
});

test("a buy whose answer also brings the Abominable Snowman you just won: the champion you paid for still opens, and both are yours in the tab (Dec 27)", { tag: "@phone-only" }, async ({ page }) => {
  const user = await asSignedIn(page, "champwon");
  await setCoins(page, SHOP.champions.price);
  await page.goto("/shop?championRoll=ninja");
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  const cells = page.locator(".ct-champion");
  await expect(cells.first()).toBeVisible({ timeout: 20_000 });
  const before = await cells.count();
  await page.getByRole("button", { name: `${SHOP.champions.price} coins`, exact: true }).click();
  // (Won since the page last asked: the row grows as the buy answers.)
  await localSql(page, "INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES (?, ?, 'opal', 1, 1)", user, SNOWMAN_PRIZE.champion);
  await page.getByRole("dialog", { name: "Random Champion" }).getByRole("button", { name: "Buy", exact: true }).click();
  const opening = page.getByTestId("champion-open");
  await expect(opening).toHaveAttribute("data-champion", "ninja", { timeout: 20_000 });
  await page.getByTestId("champion-open-done").click({ timeout: 20_000 });
  await expect(opening).toHaveCount(0);
  await expect(cells).toHaveCount(before + 1);
  // (His figure in the row is drawn too.)
  await expect.poll(() => cells.last().locator("canvas").evaluate((c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0))).toBe(true);
});

test("a champion newer than the open page: the window says to reload, and no tap buys another until then; an answer that never came is asked about again, one charge", async ({ page }) => {
  await asSignedIn(page, "champreload");
  const { price } = SHOP.champions;
  await setCoins(page, price * 3);
  const openTab = async () => {
    await page.goto("/shop?championRoll=ninja");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
  };
  await openTab();
  const button = page.getByRole("button", { name: `${price} coins`, exact: true });
  const pop = page.getByRole("dialog", { name: "Random Champion" });
  const buyIt = pop.getByRole("button", { name: "Buy", exact: true });
  // The server buys, and its answers are lost on the way: Buy again asks about the same buy.
  let lost = 0;
  await page.route("**/api/shop/champion", async (r) => (await r.fetch(), lost++, r.abort()));
  await button.click();
  await buyIt.click();
  await expect(pop).toContainText("Tap Buy to try again.", { timeout: 15_000 });
  await expect(buyIt).toBeEnabled();
  expect(await pop.locator(".shop-pop-say").evaluate((p) => p.scrollHeight <= p.clientHeight)).toBe(true);
  expect(lost).toBeGreaterThan(0);
  // This time it arrives, as a champion this page doesn't know.
  await page.unroute("**/api/shop/champion");
  let answered = 0;
  await page.route("**/api/shop/champion", async (r) => {
    const res = await r.fetch();
    const body = await res.json();
    answered++;
    await r.fulfill({ response: res, json: { ...body, bought: { ...body.bought, champion: "someone-new" } } });
  });
  await buyIt.click();
  // (Reload is in Buy's place.)
  const again = pop.getByRole("button", { name: "Reload", exact: true });
  await expect(pop).toContainText(CHAMPION_LINES.reload);
  await expect(buyIt).toHaveCount(0);
  await pop.getByRole("button", { name: "Cancel" }).click();
  await button.click();
  await expect(pop).toContainText(CHAMPION_LINES.reload);
  await expect(buyIt).toHaveCount(0);
  expect(answered).toBe(1);
  expect((await champions(page)).coins).toBe(price * 2);
  // Loaded again, he's yours and Buy is back.
  await page.unroute("**/api/shop/champion");
  await again.click();
  await expect(pop).toHaveCount(0);
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  await button.click();
  await expect(buyIt).toBeEnabled();
});

test("a page opened before a champion went on sale (Dec 27): the server refuses its buy, nothing is charged, and the window says to reload, with Reload in Buy's place", async ({ page }) => {
  await asSignedIn(page, "champold");
  const { price } = SHOP.champions;
  await setCoins(page, price);
  await page.goto("/shop?championRoll=ninja,turtle");
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  const button = page.getByRole("button", { name: `${price} coins`, exact: true });
  const pop = page.getByRole("dialog", { name: "Random Champion" });
  const buyIt = pop.getByRole("button", { name: "Buy", exact: true });
  // The page sends the champions its odds window lists; the server sells one more by now.
  await page.getByRole("button", { name: "Show odds" }).click();
  const odds = page.getByRole("dialog", { name: "Champion odds" });
  await expect(odds.locator("section").first().locator("dt")).toHaveText(["Ninja", "Turtle"]);
  await odds.getByRole("button", { name: "OK" }).click();
  const sent: string[][] = [];
  await page.route("**/api/shop/champion", (r) => {
    const body = r.request().postDataJSON() as { champions: string[] };
    sent.push(body.champions);
    return r.continue({ postData: JSON.stringify({ ...body, roll: ["ninja", "turtle", "goose"] }) });
  });
  await button.click();
  await expect(buyIt).toBeEnabled();
  const box = await pop.boundingBox();
  await buyIt.click();
  const say = pop.locator(".shop-pop-say");
  await expect(say).toHaveText(PAGE_TOO_OLD);
  expect(sent).toEqual([["ninja", "turtle"]]);
  await expect(buyIt).toHaveCount(0);
  expect(await pop.boundingBox()).toEqual(box);
  expect(await say.evaluate((p) => p.scrollHeight <= p.clientHeight)).toBe(true);
  await shot(page, "page-too-old");
  if (test.info().project.name === "desktop") {
    const was = page.viewportSize()!;
    for (const { width, height } of KEY_SIZES) {
      await page.setViewportSize({ width, height });
      const at = `${width}x${height}`;
      await expect(pop.getByRole("button", { name: "Reload", exact: true }), at).toBeInViewport({ ratio: 0.99 });
      expect(await say.evaluate((p) => p.scrollHeight <= p.clientHeight), at).toBe(true);
      await shot(page, `page-too-old-${at}`);
    }
    await page.setViewportSize(was);
  }
  expect(await champions(page)).toMatchObject({ coins: price, champions: { owned: [] } });
  await page.unroute("**/api/shop/champion");
  await pop.getByRole("button", { name: "Reload", exact: true }).click();
  await expect(pop).toHaveCount(0);
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  await button.click();
  await expect(buyIt).toBeEnabled();
});

test("a price that changed while the page was open (Dec 22): nothing is charged, the window says so and shows the price now, as does the button behind it, and Buy buys at that one; a Crate Key too", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await asSignedIn(page, "champprice");
  /**
   * Answers the next buy as a server whose price is `now`; the ones after go to the real one, which has its own. One route for each path,
   * kept to the test's end: taking the only one off and on again switches the browser's request holding, and done right after a tab's tap
   * it's the likely reason the tab's code never came once on CI (Dec 22: "Loading champions" for 15 s; not reproduced elsewhere).
   */
  const answers = new Map<string, { now: number | null; sent: number[] }>();
  const changed = async (path: string, now: number) => {
    const routed = answers.has(path);
    const sent: number[] = [];
    answers.set(path, { now, sent });
    if (!routed)
      await page.route(path, async (r) => {
        const a = answers.get(path)!;
        a.sent.push((r.request().postDataJSON() as { price: number }).price);
        const other = a.now;
        a.now = null;
        return other === null ? r.continue() : r.fulfill({ status: 409, json: { message: priceMoved(other), price: other } });
      });
    return sent;
  };
  const price = championPrice();
  const now = price + 1300;
  await setCoins(page, now + 5);
  await page.goto("/shop?championRoll=ninja");
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  const button = page.locator(".ct-buy .shop-price");
  const pop = page.getByRole("dialog", { name: "Random Champion" });
  const buyIt = pop.getByRole("button", { name: "Buy", exact: true });
  const [say, rows] = [pop.locator(".shop-pop-say"), pop.locator(".shop-pop-rows dd")];
  const n = (x: number) => x.toLocaleString("en-US");
  await expect(button).toHaveAttribute("aria-label", `${price} coins`);
  const sent = await changed("**/api/shop/champion", now);
  await button.click();
  await expect(rows).toHaveText([n(now + 5), n(price), n(now + 5 - price)]);
  const box = await pop.boundingBox();
  await buyIt.click();
  await expect(say).toHaveText(`The price is ${n(now)} coins now. You weren't charged.`);
  await expect(rows).toHaveText([n(now + 5), n(now), "5"]);
  await expect(button).toHaveText(String(now));
  await expect(buyIt).toBeEnabled();
  expect(await pop.boundingBox()).toEqual(box);
  await shot(page, "price-changed");
  // The new price is sent. (The real server's is still the first one, so it refuses that too, takes nothing, and the window follows it.)
  await buyIt.click();
  await expect(say).toHaveText(priceMoved(price));
  await expect(rows).toHaveText([n(now + 5), n(price), n(now + 5 - price)]);
  expect(await champions(page)).toMatchObject({ coins: now + 5, champions: { owned: [] } });
  await buyIt.click();
  await expect(page.getByTestId("champion-open")).toHaveClass(/ready/, { timeout: 20_000 });
  expect(sent).toEqual([price, now, price]);
  expect(await champions(page)).toMatchObject({ coins: now + 5 - price, champions: { owned: [{ champion: "ninja" }] } });

  // Short of the new price: the line still says it changed, and Buy is greyed.
  await setCoins(page, price + 40);
  await page.reload();
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  await changed("**/api/shop/champion", now);
  await button.click();
  await buyIt.click();
  await expect(say).toHaveText(priceMoved(now));
  await expect(rows).toHaveText([n(price + 40), n(now), "–"]);
  await expect(buyIt).toBeDisabled();
  expect(await pop.boundingBox()).toEqual(box);
  await pop.getByRole("button", { name: "Cancel" }).click();
  await button.click();
  await expect(say).toHaveText(`You need ${n(now - price - 40)} more coins.`);
  await pop.getByRole("button", { name: "Cancel" }).click();

  // The Crate Key's window, as the crates' and the bundle's.
  const key = keyPrice();
  await setCoins(page, key + 45);
  await page.reload();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  const card = page.locator('.shop-card[data-offer="key"] .shop-price');
  const keyPop = page.getByRole("dialog", { name: "Crate Key" });
  const keyBuy = keyPop.getByRole("button", { name: "Buy", exact: true });
  const keySent = await changed("**/api/shop/key", key + 20);
  await card.click();
  const keyBox = await keyPop.boundingBox();
  await keyBuy.click();
  await expect(keyPop.locator(".shop-pop-say")).toHaveText(priceMoved(key + 20));
  await expect(keyPop.locator(".shop-pop-rows dd")).toHaveText([`${key + 45}`, `${key + 20}`, "25"]);
  await expect(card).toHaveAttribute("aria-label", `${key + 20} coins`);
  expect(await keyPop.boundingBox()).toEqual(keyBox);
  await shot(page, "key-price-changed");
  await keyBuy.click();
  await expect(keyPop.locator(".shop-pop-say")).toHaveText(priceMoved(key));
  await keyBuy.click();
  await expect(keyPop).toContainText("Added to your keys.You have 1 crate key now.");
  expect(keySent).toEqual([key, key + 20, key]);
  await expect(page.locator(".shop-coins-buy")).toHaveAttribute("aria-label", "45 coins. Get coins");
  // (Short of a higher price: greyed, and the line stays the one that says why.)
  await setCoins(page, key + 5);
  await localSql(page, `INSERT INTO series_crates (user_id, crate, n) VALUES ('${await pageAccountId(page)}', 'winter-1', 1)`);
  // (No key, so the crate's page says what one costs.)
  await localSql(page, `UPDATE wallets SET crate_keys = 0 WHERE user_id = '${await pageAccountId(page)}'`);
  await page.reload();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await changed("**/api/shop/key", key + 20);
  await card.click();
  await keyBuy.click();
  await expect(keyPop.locator(".shop-pop-say")).toHaveText(priceMoved(key + 20));
  await expect(keyBuy).toBeDisabled();
  // (The Crates tab's line has the new price too.)
  await keyPop.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("tab", { name: "Crates", exact: true }).click();
  await page.locator('.series-crate-row[data-crate="winter-1"]').click();
  await expect(page.locator(".crate-open-why")).toContainText(`the Shop sells them for ${key + 20} coins.`);
  // A price that went down is no discount: nothing is struck through.
  await page.reload();
  await page.getByRole("tab", { name: "Shop", exact: true }).click();
  await changed("**/api/shop/key", key - 20);
  await card.click();
  await keyBuy.click();
  await expect(keyPop.locator(".shop-pop-say")).toHaveText(priceMoved(key - 20));
  await expect(card).toHaveAttribute("aria-label", `${key - 20} coins`);
  await expect(card.locator("s")).toHaveCount(0);
  await expect(card).toHaveText(String(key - 20));
});

test("the opening's files: missing, Buy says so and nothing is paid; late, Buy waits greyed and one buy goes out once they're here; one that fails as it draws still says which champion you got", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await asSignedIn(page, "champfiles");
  const { price } = SHOP.champions;
  await setCoins(page, price * 3);
  const sent: string[] = [];
  page.on("request", (r) => r.method() === "POST" && r.url().endsWith("/api/shop/champion") && sent.push(r.url()));
  const button = page.getByRole("button", { name: `${price} coins`, exact: true });
  const pop = page.getByRole("dialog", { name: "Random Champion" });
  const buyIt = pop.getByRole("button", { name: "Buy", exact: true });
  const cancel = pop.getByRole("button", { name: "Cancel" });
  const opening = page.getByTestId("champion-open");
  const openTab = async () => {
    await page.goto("/shop?championRoll=ninja");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
    await button.click();
  };
  // Its code and its styles gone, then its styles alone: the line, Buy ready again, nothing sent.
  for (const files of [/\/assets\/ChampionOpen[^/]*\.(js|css)/, /\/assets\/ChampionOpen[^/]*\.css/]) {
    let stopped = 0;
    await page.route(files, (r) => (stopped++, r.abort()));
    await openTab();
    for (let tap = 0; tap < 2; tap++) {
      await buyIt.click();
      await expect(pop).toContainText(CHAMPION_LINES.noOpening);
      await expect(buyIt).toBeEnabled();
    }
    expect(await pop.locator(".shop-pop-say").evaluate((p) => p.scrollHeight <= p.clientHeight)).toBe(true);
    await shot(page, "missing");
    expect(stopped).toBeGreaterThan(0);
    expect(sent).toEqual([]);
    await page.unroute(files);
  }
  // Back again, the page loaded again: Buy buys, and the opening has its styles.
  await openTab();
  await buyIt.click();
  await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
  await expect(opening.locator(".cho-champ")).toHaveCSS("position", "absolute");
  expect(sent).toHaveLength(1);

  // Late: Buy waits, greyed. Canceled meanwhile, it never buys; waited for, it buys once.
  let letGo = () => {};
  const held = new Promise<void>((r) => (letGo = r));
  await page.route(/\/assets\/ChampionOpen[^/]*\.js/, async (r) => (await held, r.continue()));
  await openTab();
  await buyIt.click();
  await expect(buyIt).toBeDisabled();
  await cancel.click();
  await expect(pop).toHaveCount(0);
  await button.click();
  await buyIt.click();
  await expect(buyIt).toBeDisabled();
  expect(sent).toHaveLength(1);
  letGo();
  await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
  expect(sent).toHaveLength(2);
  await page.keyboard.press("Escape");
  await expect(opening).toHaveAttribute("data-ended", "", { timeout: 5000 });
  await page.getByTestId("champion-open-done").click();

  // Its drawing fails: a plain window says which, and the page goes on.
  await button.click();
  await page.evaluate(() => Object.defineProperty(document.fonts, "ready", { get: () => Promise.reject(new Error("no drawing")) }));
  await buyIt.click();
  const plain = page.getByRole("dialog", { name: "Your new champion" });
  await expect(plain).toContainText(/You got the Ninja in [A-Z][A-Za-z ]+\./);
  await shot(page, "plain");
  await plain.getByRole("button", { name: "Use" }).click();
  await expect(plain).toHaveCount(0);
  await expect.poll(async () => (await champions(page)).champions.on).toMatchObject({ champion: "ninja", colors: "primary" });
  expect((await champions(page)).coins).toBe(0);
});

test("the locker's Champions tab at every key size, with the God King alone and with champions: the way to the Shop and the first champions in view, the figure whole in his window, nothing wider than the shop's column", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "it sets every size itself");
  test.setTimeout(3 * 60_000);
  await asSignedIn(page, "champsizes");
  const openTab = async () => {
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Inventory", exact: true }).click();
    await page.locator(".locker-tabs").getByRole("tab", { name: "Champions", exact: true }).click();
    await expect(page.locator(".locker-champion canvas")).toBeVisible();
  };
  const look = async (state: string) => {
    await openTab();
    for (const size of KEY_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      // (The names: one line each, all one size. The cards' widths differ by up to 1/64 px, so the letters do by a hair.)
      const at = () =>
        page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const [win, him, link, tile] = [".locker-preview", ".locker-champion canvas", ".locker-champions .link-button", "[data-champion-pick]"].map(box) as [DOMRect, DOMRect, DOMRect, DOMRect];
          const line = document.querySelector<HTMLElement>(".locker-champions > p")!;
          return { line: line.scrollWidth <= line.clientWidth && (line.clientWidth < 500 || (line.offsetHeight < 20 && parseFloat(getComputedStyle(line).fontSize) >= 12)), whole: him.top >= win.top && him.bottom <= win.bottom && him.left >= win.left && him.right <= win.right, link: link.bottom <= innerHeight, tile: innerHeight - tile.top >= 40, inColumn: win.right <= box(".area-tabs").right + 3 && box(".locker-tabs").right <= box(".area-tabs").right + 3, names: [...document.querySelectorAll<HTMLElement>(".champ-list strong")].every((n) => n.getClientRects().length === 1 && n.offsetHeight === 18 && n.offsetWidth <= n.parentElement!.clientWidth - 8 && Math.abs(parseFloat(getComputedStyle(n).fontSize) - parseFloat(getComputedStyle(document.querySelector(".champ-list strong")!).fontSize)) < 0.05) };
        });
      await expect.poll(at, { message: `${state}, ${size.name}` }).toEqual({ line: true, whole: true, link: true, tile: true, inColumn: true, names: true });
      await shot(page, `${state}-${size.width}x${size.height}`);
    }
  };
  await look("alone");
  await setCoins(page, SHOP.champions.price * 3);
  for (const n of [1, 2, 3]) await buy(page, n, ["ninja"]);
  await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at, no_trade) VALUES ('${await pageAccountId(page)}', 'storm-wizard', 'stained-glass', 1, 1)`);
  await page.request.post("/api/shop/champion-on", { data: { champion: "storm-wizard", chroma: "stained-glass", colors: "primary" } });
  await look("owned");
  // (The way to the Shop's champions, on sale.)
  await expect(page.locator(".locker-champions").getByRole("button", { name: "Get champions" })).toBeEnabled();
  await expect(page.locator(".locker-champions")).not.toContainText(CHAMPION_LINES.soon);
  // (The longest color name fits beside "Swap colors", in the narrowest columns.)
  for (const [width, height] of [[360, 640], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".champ-colors-name")).toHaveText("ColorsStained Glass");
    expect(await page.locator(".champ-colors-head").evaluate((e) => e.firstElementChild!.getBoundingClientRect().right <= e.lastElementChild!.getBoundingClientRect().left - 8 && e.scrollWidth <= e.clientWidth), `${width}`).toBe(true);
  }
  // ("Not tradeable" on each champion but the God King: none trades for now.)
  await expect(page.locator(".locker-champions .not-tradeable")).toHaveCount(2);
});

test("the buy, his opening's two buttons and his preview at every key size: each window whole on the screen, his whole frame in its stage, every button in reach", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "it sets every size itself");
  test.setTimeout(4 * 60_000);
  await asSignedIn(page, "champwindows");
  // (A small laptop too: between the widths where the preview is one column and two.)
  const sizes = [...KEY_SIZES, { name: "small laptop", width: 1280, height: 720 }];
  await setCoins(page, SHOP.champions.price * (sizes.length + 1));
  await localSql(page, `INSERT INTO champions (user_id, champion, chroma, got_at) VALUES ('${await pageAccountId(page)}', 'storm-wizard', 'stained-glass', 1)`);
  await page.request.post("/api/shop/champion-on", { data: { champion: "storm-wizard", chroma: "stained-glass", colors: "primary" } });
  await page.goto("/shop?championRoll=ninja,storm-wizard");
  await page.getByRole("tab", { name: "Champions", exact: true }).click();
  const button = page.getByRole("button", { name: `${SHOP.champions.price} coins`, exact: true });
  /** Whether a window and every button of it is inside the screen, with nothing cut off or wrapped out of it. */
  const fits = (dialog: string) =>
    page.getByRole("dialog", { name: dialog }).evaluate((d) => {
      const inside = (e: Element, of: { left: number; top: number; right: number; bottom: number }) => ((r) => r.left >= of.left - 1 && r.top >= of.top - 1 && r.right <= of.right + 1 && r.bottom <= of.bottom + 1)(e.getBoundingClientRect());
      const stage = d.querySelector(".ct-stage");
      return {
        window: inside(d, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }) && d.scrollHeight <= d.clientHeight + 1,
        buttons: [...d.querySelectorAll("button")].filter((b) => !inside(b, d.getBoundingClientRect()) || b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
        // (Nothing over it: at 1024 px the friends and chat panel was, and Close couldn't be tapped.)
        covered: [...d.querySelectorAll("button")].filter((b) => ((r) => [r.left + 6, r.right - 6].some((x) => !b.contains(document.elementFromPoint(x, r.top + r.height / 2))))(b.getBoundingClientRect())).map((b) => b.textContent),
        him: !stage || inside(stage.querySelector("canvas")!, stage.getBoundingClientRect()),
      };
    });
  const whole = { window: true, buttons: [], covered: [], him: true };
  // How far each champion goes over the top of his own frame, in his pixels, at the highest moment of any move (what he holds too).
  const over = Object.entries(CHAMPIONS).filter(([id]) => id !== DEFAULT_CHAMPION).map(([id, { ch }]) => {
    const tops = new Map<object, number>();
    const topOf = (frame: Parameters<typeof renderFrame>[1]) => {
      if (!tops.has(frame)) {
        const { data, w } = renderFrame(ch, frame, {});
        tops.set(frame, Math.floor(data.findIndex((v, i) => i % 4 === 3 && v > 0) / 4 / w));
      }
      return tops.get(frame)!;
    };
    const highest = MOVES.map((m) => {
      const { beats, leap, ms } = clipOf(ch, m.id);
      return Math.max(...Array.from({ length: Math.ceil(ms / 8) }, (_, i) => (leap && i * 8 < leap.until ? leap.up(i * 8) : 0) - topOf(beatAt(beats, i * 8).beat.frame)));
    });
    return { id, by: Math.max(...highest) };
  });
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height });
    // (Where the friends and chat panel shows, it's there, with the chat on.)
    if (size.width >= 1024) {
      await expect(page.locator(".fd-right")).toBeInViewport();
      const on = page.getByRole("button", { name: "Turn on chat" });
      if (await on.isVisible()) {
        await on.click();
        await page.getByRole("dialog", { name: "Turn on chat?" }).getByRole("button", { name: "Turn on chat" }).click();
      }
      await expect(on).toHaveCount(0);
    }
    // (No champion's name wraps or runs into the next one's.)
    expect(await page.locator(".ct-champion strong").evaluateAll((all) => all.every((n) => n.getClientRects().length === 1 && (n as HTMLElement).offsetHeight < 24 && (n as HTMLElement).offsetWidth <= n.parentElement!.clientWidth)), size.name).toBe(true);
    // (The Shop's four tabs stay in its column: on a tablet across they ran 14 px out of it.)
    expect(await page.locator(".area-tabs").evaluate((e) => e.scrollWidth <= e.clientWidth && [...e.children].every((b) => b.scrollWidth <= b.clientWidth)), size.name).toBe(true);
    await expect(button).toBeEnabled();
    await shot(page, `tab-${size.width}x${size.height}`);
    await page.getByRole("button", { name: "Preview the Storm Wizard" }).click();
    await expect.poll(() => fits("Storm Wizard"), { message: `the preview, ${size.name}` }).toEqual(whole);
    await shot(page, `preview-${size.width}x${size.height}`);
    await page.getByRole("dialog", { name: "Storm Wizard" }).getByRole("button", { name: "Close" }).click();
    // (No champion is cut by the top of his stage in any move, whatever the screen's pixels: his size is a whole number of them.)
    for (const dpr of [2, 3, 1]) {
      await page.evaluate((v) => Object.defineProperty(window, "devicePixelRatio", { value: v, configurable: true }), dpr);
      await page.getByRole("button", { name: "Preview the Storm Wizard" }).click();
      const room = await page.locator(".ct-stage").evaluate((e) => ((c) => (c.top - e.getBoundingClientRect().top - e.clientTop) / (c.height / 104))(e.querySelector("canvas")!.getBoundingClientRect()));
      expect(over.filter((o) => o.by > room).map((o) => `${o.id} by ${(o.by - room).toFixed(1)}`), `${size.name}, ${dpr}x`).toEqual([]);
      await page.getByRole("dialog", { name: "Storm Wizard" }).getByRole("button", { name: "Close" }).click();
    }
    // (With the maintenance banner up, the preview is whole under it.)
    await page.evaluate(() => document.documentElement.style.setProperty("--maint-h", "48px"));
    await page.getByRole("button", { name: "Preview the Storm Wizard" }).click();
    expect(await page.getByRole("dialog", { name: "Storm Wizard" }).evaluate((d) => ((r) => r.top >= 48 && r.bottom <= innerHeight)(d.getBoundingClientRect())), `under the banner, ${size.name}`).toBe(true);
    await page.getByRole("dialog", { name: "Storm Wizard" }).getByRole("button", { name: "Close" }).click();
    await page.evaluate(() => document.documentElement.style.removeProperty("--maint-h"));
    await button.click();
    await expect.poll(() => fits("Random Champion"), { message: `the buy, ${size.name}` }).toEqual(whole);
    await shot(page, `buy-${size.width}x${size.height}`);
    await page.getByRole("dialog", { name: "Random Champion" }).getByRole("button", { name: "Buy", exact: true }).click();
    const opening = page.getByTestId("champion-open");
    await expect(opening).toHaveClass(/ready/, { timeout: 20_000 });
    await page.keyboard.press("Escape");
    await expect(opening).toHaveAttribute("data-ended", "", { timeout: 5000 });
    await expect(opening.locator(".cho-words")).toHaveCSS("opacity", "1");
    for (const b of ["use", "done"]) await expect(page.getByTestId(`champion-open-${b}`), `${b}, ${size.name}`).toBeInViewport({ ratio: 0.99 });
    await shot(page, `opening-${size.width}x${size.height}`);
    await page.getByTestId("champion-open-done").click();
    await expect(opening).toHaveCount(0);
  }
});

test("the champion you wear on a slow connection (Dec 24): the first figure a battle shows is him; his file won't come, and the God King stands in for that whole battle, and he's back for the next", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await asSignedIn(page, "champslow");
  await setCoins(page, SHOP.champions.price);
  await buy(page, 1, ["ninja"]);
  expect((await page.request.post("/api/shop/champion-on", { data: { champion: "ninja", chroma: null, colors: "primary" } })).ok()).toBe(true);
  // Every figure of yours that a battle draws, frame by frame, as it first shows and as it changes.
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { __seen: string[] }).__seen = []);
    const look = () => {
      for (const k of document.querySelectorAll(".god-king")) {
        const who = k.getAttribute("data-champion") ?? "god-king";
        if (seen[seen.length - 1] !== who) seen.push(who);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  const seen = () => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
  let started = () => {};
  const tapped = new Promise<void>((ok) => (started = ok));
  const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
  const start = async () => {
    await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    started();
  };
  const inBattle = () => expect(page.locator(".boss-dock .god-king").first()).toBeVisible({ timeout: 60_000 });
  const files = /\/assets\/champion-ninja[^/]*\.js/;
  let asked = 0;
  // (The page's own loads: his file failing never loads it again. It did, on a busy machine still on the Boss Battle screen at the second failure,
  // and the battle just begun went with it: Jan 1.)
  let loads = 0;
  page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++));
  // (4 s from the tap on START, and inside the 10 s a battle waits, however slow the machine.)
  await page.route(files, async (r) => (asked++, await Promise.race([tapped.then(() => wait(4000)), wait(8000)]), r.continue()));
  await page.goto("/?debug&laststand=0&boss=gingerbread&clock=60");
  await start();
  await inBattle();
  expect(await seen()).toEqual(["ninja"]);
  expect(asked).toBe(1);

  // It fails, and once more by itself: the battle opens with the God King. (Its own address stays failed, as in an older browser, CI's and
  // Safari, which never asks the server for a failed file again: he never came back there.)
  let failing = true;
  await page.evaluate(() => localStorage.removeItem("brc.soloKept"));
  await page.unroute(files);
  await page.route(files, (r) => (failing || r.request().url().endsWith(".js") ? r.abort() : r.continue()));
  await page.goto("/?debug&laststand=0&boss=gingerbread&clock=60");
  await start();
  await inBattle();
  // (It would come now. He's in this battle, so he stays.)
  failing = false;
  await page.waitForTimeout(1000);
  expect(loads, "the page loaded for the two battles alone").toBe(2);
  expect(await seen()).toEqual(["god-king"]);
  const back = page.waitForResponse((r) => files.test(r.url()) && r.ok(), { timeout: 30_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  await expect(page.getByTestId("es-title")).toBeVisible({ timeout: 20_000 });
  expect(await seen()).toEqual(["god-king"]);
  // (Asked for again at the result, which the next battle waits for.)
  await back;
  await page.mouse.click(4, 4);
  await page.getByRole("button", { name: "Play again" }).click();
  await expect.poll(seen).toEqual(["god-king", "ninja"]);
});
