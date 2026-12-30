import { expect, type Browser, type Locator, type Page } from "@playwright/test";
import { SHOP, priceMoved } from "@chessroyale/core";
import { BOARD_SEL, asSignedIn, beatSanta, giveItems, localSql, named, setCoins, soloFromHome, tapInTown, test } from "./helpers.ts";

/**
 * Board colors (Eric, Oct 18; the locker's Boards tab since Dec 19, Settings before): Classic, Green or Classic Gold (its name since Dec 12)
 * for the dark squares, on this device only. And the board keeper's boards (the town shop, Dec 12): bought in his room, put on, on a match's
 * board, and in the locker's Boards tab. Pick Green → a match's board has green dark squares (the computed color, and what's really painted)
 * → a reload keeps it → Classic again gives today's colors back. Nothing about it reaches the server. And Santa's Board (Dec 19, the
 * Christmas Board until Eric named it), a crate board: put on from the Boards tab, on a match's board in its colors and its frame of lights,
 * tradeable. And the keeper's three winter boards (Dec 19): greyed until the account has beaten Santa, then bought as any basic board.
 */
const CLASSIC = { dark: "rgb(192, 173, 144)", light: "rgb(240, 217, 181)" };
const GREEN = { dark: "rgb(143, 179, 107)", light: "rgb(240, 217, 181)" };
const GOLD = { dark: "rgb(232, 182, 64)", light: "rgb(240, 217, 181)" };

const choice = (page: Page) => page.getByRole("radiogroup", { name: "Boards" });

/** The locker's Boards tab (Dec 19: the board list's place since it left Settings). */
async function boardsTab(page: Page) {
  await page.goto("/shop?debug");
  await page.getByRole("tab", { name: "Inventory" }).click();
  await page.getByRole("tab", { name: "Boards", exact: true }).click();
  await expect(choice(page)).toBeVisible();
}
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none");

/** The dark squares' ground and the light squares' layer over it, as the stylesheet computes them. */
const squareColors = (board: Locator) =>
  board.evaluate((el) => ({ dark: getComputedStyle(el).backgroundColor, light: getComputedStyle(el, "::before").backgroundColor }));

/** The board's frame (.hb-board::after): its gradient, or "none". */
const edge = (board: Locator) => board.evaluate((el) => getComputedStyle(el, "::after").borderImageSource);

/** What's painted at the middle of an empty dark square (column 0, row 3 from the top, either way up) and an empty light one (column 1, row 3). */
async function painted(page: Page, board: Locator): Promise<{ dark: string; light: string }> {
  const png = (await board.screenshot()).toString("base64");
  return page.evaluate(async (b64) => {
    // (Decoded here, not fetched from a data: address: the site's Content-Security-Policy refuses that since Dec 17.)
    const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
    const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    const at = (col: number) => {
      const [r, g, b] = ctx.getImageData(Math.round(((col + 0.5) * bmp.width) / 8), Math.round((3.5 * bmp.height) / 8), 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    };
    return { dark: at(0), light: at(1) };
  }, png);
}

/** The Boards tab: pick `name` and see it marked. */
async function pick(page: Page, name: "Classic" | "Green" | "Classic Gold") {
  await boardsTab(page);
  await choice(page).getByRole("radio", { name, exact: true }).click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName(name);
}

/** A solo Crowd match, at your first turn: its board. */
async function matchBoard(page: Page): Promise<Locator> {
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=60&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  const board = page.locator(BOARD_SEL.squares).first();
  await expect(board).toBeVisible();
  return board;
}

test("board colors: pick Green and a match's dark squares are green, a reload keeps it, Classic gives today's colors back", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Painter");
  const requests: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));

  // Settings has no board list now (Dec 19): it's the locker's Boards tab.
  await page.goto("/settings?debug");
  await expect(page.getByRole("heading", { name: "BOARD" })).toBeVisible();
  await expect(choice(page)).toHaveCount(0);
  // The choice: Random and three boards side by side (Random first since Dec 30), Classic marked until someone picks, each preview in its own colors, each "Not tradeable".
  await boardsTab(page);
  await expect(choice(page).getByRole("radio").locator("strong")).toHaveText(["Random", "Classic", "Green", "Classic Gold"]);
  await expect(choice(page).locator(".bcol-trade")).toHaveText(["", "Not tradeable", "Not tradeable", "Not tradeable"]);
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Classic");
  const previews = choice(page).locator(".bcol-preview:not(.bcol-random)");
  expect(await previews.evaluateAll((els) => els.map((e) => ({ dark: getComputedStyle(e).backgroundColor, light: getComputedStyle(e, "::before").backgroundColor })))).toEqual([CLASSIC, GREEN, GOLD]);
  // (Side by side, on a phone too: Random, Classic and Green in one row.)
  const tops = await choice(page).getByRole("radio").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops.slice(0, 3)).size).toBe(1);
  // Today's board until a pick.
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-board-colors"))).toBe("classic");

  // Green: marked at once, kept on this device only.
  await choice(page).getByRole("radio", { name: "Green" }).click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Green");
  expect(await page.evaluate(() => [document.documentElement.getAttribute("data-board-colors"), localStorage.getItem("brc.boardColors")])).toEqual(["green", "green"]);

  // A match: its board's dark squares are the green, the light ones as ever (what the stylesheet computes, and what's painted).
  let board = await matchBoard(page);
  expect(await squareColors(board)).toEqual(GREEN);
  await expect.poll(() => painted(page, board)).toEqual(GREEN);

  // A reload: still Green (the page carries it before anything is drawn; the Boards tab marks it).
  await page.goto("/settings?debug");
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-board-colors"))).toBe("green");
  await boardsTab(page);
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Green");

  // Classic again: today's colors.
  await pick(page, "Classic");
  board = await matchBoard(page);
  expect(await squareColors(board)).toEqual(CLASSIC);
  await expect.poll(() => painted(page, board)).toEqual(CLASSIC);
  // (The free three draw no frame; a bought board's is a soft blend of its own two colors, below.)
  expect(await edge(board)).toBe("none");
  // The marks main deepened on Gold and Green: the board keeper's Gold and Paragon Boards take them too.
  const marks = (skin: string) =>
    page.evaluate((s) => {
      document.documentElement.setAttribute("data-board-colors", s);
      const v = getComputedStyle(document.documentElement);
      return [v.getPropertyValue("--ua-orange"), v.getPropertyValue("--ua-green")].map((x) => x.trim());
    }, skin);
  expect(await marks("gold-board")).toEqual(await marks("gold"));
  expect(await marks("paragon-board")).toEqual(await marks("green"));
  expect(await marks("gold-board")).not.toEqual(await marks("classic"));

  // Only this device: nothing about it was sent to the server.
  expect(requests.filter((r) => /boardColors|board-colors|brc\.board/i.test(r))).toEqual([]);
});

/**
 * A signed-in account with `coins`, at the board keeper's counter in the town shop, his card open (`santa`: one that has beaten Santa, Dec
 * 19). In at the shop's door (Colosseum Row): its Go in walks you there and into the board keeper's room; a tap on him walks you to his
 * counter and his card opens.
 */
async function atKeeper(page: Page, label: string, coins: number, santa = false) {
  await asSignedIn(page, label);
  await page.goto("/town?sky=day");
  const town = page.locator("canvas.town-canvas");
  await expect(town).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await setCoins(page, coins);
  if (santa) await beatSanta(page);
  await page.reload();
  await expect(town).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const door = await tapInTown(page, "shop", "shop", page.getByRole("dialog", { name: "Shop", exact: true }), { glide: [0, 39] });
  await door.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(room).toHaveAttribute("data-room", "shop");
  await expect(page.getByRole("heading", { name: "Shop", exact: true })).toBeVisible();
  const keeper = page.getByRole("dialog", { name: "Boards", exact: true });
  await expect(async () => {
    if (await keeper.isVisible()) return;
    const xy = await page.evaluate(() => (window as unknown as { __shopAt?: (k: string) => { x: number; y: number } | null }).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(xy && cv, "the keeper on screen").toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(keeper).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 40_000 });
  return { keeper, room, row: (id: string) => keeper.locator(`.bk-row[data-board="${id}"]`) };
}

test("the locker's free boards show while the account is still loading, and pick at once (the review of #1569, nit 3)", async ({ page }) => {
  // (The account's answer held back: the locker opens all the same, the Boards tab's free three there before it comes.)
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/shop?debug");
  await page.getByRole("tab", { name: "Inventory" }).click();
  await page.getByRole("tab", { name: "Boards", exact: true }).click();
  await expect(choice(page).getByRole("radio").locator("strong")).toHaveText(["Random", "Classic", "Green", "Classic Gold"]);
  await choice(page).getByRole("radio", { name: "Green", exact: true }).click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Green");
  await expect(page.getByRole("group", { name: "Your default pawn color" })).toHaveCount(0);
  release();
  // (The account in: the whole locker, its pawn pick among it, and the pick kept.)
  await expect(page.getByRole("group", { name: "Your default pawn color" })).toBeVisible({ timeout: 20_000 });
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Green");
});

test("the town shop's board keeper (Dec 12): in at the shop's door, his list; Walnut bought (asked first, then it's yours, the coins gone), put on, a board previewed; a match's board in Walnut, and Walnut in Settings", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const WALNUT = { dark: "rgb(181, 136, 99)", light: "rgb(240, 217, 181)" };
  const { keeper, row } = await atKeeper(page, "boards", 500);
  // (Dec 13, Eric: the table's boards fuzzy when you stand away.) Every piece of the room is drawn nearest, whatever the shoppers drawn
  // before it smoothed: none smoothed in the frame.
  const ups = () => page.evaluate(() => (window as unknown as { __shopStill?: () => { ups: number; upsSmooth: number } | null }).__shopStill?.() ?? null);
  await expect.poll(async () => ((await ups())?.ups ?? 0) > 0).toBe(true);
  expect((await ups())?.upsSmooth).toBe(0);
  // His list of fifteen boards (the three winter boards last since Dec 19) and your coins.
  const rows = keeper.locator(".bk-row[data-board]");
  await expect(rows).toHaveCount(15);
  await expect(keeper.locator(".bk-coins")).toHaveText("500");
  // A rank board not reached: greyed, its line says why. A basic board: its price.
  await expect(row("gold-board")).toHaveAttribute("data-state", "rank");
  await expect(row("gold-board").locator(".bk-line")).toHaveText("Reach Gold to buy");
  await expect(row("gold-board").locator(".bk-act")).toBeDisabled();
  await expect(row("walnut").locator(".bk-act")).toHaveText(String(SHOP.boards.basic));
  // The winter boards (Dec 19), Santa not beaten: greyed with how to unlock them, their price shown but not tappable, each row as tall
  // as every other (its line takes two lines), so nothing moves when they unlock.
  const tall = async (id: string) => Math.round((await row(id).boundingBox())!.height);
  for (const id of ["peppermint", "snow", "cranberry"]) {
    await expect(row(id)).toHaveAttribute("data-state", "dungeon");
    await expect(row(id).locator(".bk-line")).toHaveText("Complete the Holiday Dungeon to unlock");
    await expect(row(id).locator(".bk-act")).toBeDisabled();
    expect(await tall(id)).toBe(await tall("walnut"));
  }
  // The card keeps its size whatever shows in it.
  const size = async () => (await keeper.boundingBox())!;
  const was = await size();
  // Buy Walnut: asked first, then it's yours, the coins gone, Put on.
  await row("walnut").locator(".bk-act").click();
  const ask = keeper.getByRole("alertdialog", { name: "Buy" });
  await expect(ask).toContainText(`Buy the Walnut board for ${SHOP.boards.basic} coins?`);
  expect(await size()).toEqual(was);
  // (The back gesture closes one thing at a time, the topmost, Dec 22: a computer's "Leave Chess Town?" over it, then the question, then it
  // asks to leave.)
  const leave = page.getByRole("alertdialog", { name: "Leave Chess Town?" });
  if (test.info().project.name === "desktop") {
    await page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Settings" }).click();
    await expect(leave).toBeVisible();
    await page.goBack();
    await expect(leave).toHaveCount(0);
    await expect(ask).toBeVisible();
  }
  await page.goBack();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(keeper).toBeVisible();
  await page.goBack();
  await leave.getByRole("button", { name: "Stay" }).click();
  await row("walnut").locator(".bk-act").click();
  // (Another price at the server, Dec 23: nothing is charged, the question and the list show the price now, and that one is sent next. The
  // real server's is still the first one, so it refuses that too and they follow it.)
  const now = SHOP.boards.basic + 25;
  const sent: number[] = [];
  await page.route("**/api/shop/buy", (r) => {
    sent.push((r.request().postDataJSON() as { price: number }).price);
    return sent.length === 1 ? r.fulfill({ status: 409, json: { message: priceMoved(now), price: now } }) : r.continue();
  });
  const buyIt = ask.getByRole("button", { name: "Buy", exact: true });
  await buyIt.click();
  await expect(ask).toContainText(`Buy the Walnut board for ${now} coins?${priceMoved(now)}`);
  await expect(row("walnut").locator(".bk-act")).toHaveText(String(now));
  expect(await size()).toEqual(was);
  await buyIt.click();
  await expect(ask).toContainText(`Buy the Walnut board for ${SHOP.boards.basic} coins?${priceMoved(SHOP.boards.basic)}`);
  await buyIt.click();
  const bought = keeper.getByRole("alertdialog", { name: "Bought" });
  await expect(bought).toContainText("The Walnut board is yours.");
  expect(sent).toEqual([SHOP.boards.basic, now, SHOP.boards.basic]);
  await expect(keeper.locator(".bk-coins")).toHaveText(String(500 - SHOP.boards.basic));
  expect(await size()).toEqual(was);
  await bought.getByRole("button", { name: "Put on" }).click();
  await expect(bought).toBeHidden();
  await expect(row("walnut")).toHaveAttribute("data-state", "worn");
  await expect(row("walnut").locator(".bk-act")).toHaveText("✓ On");
  await expect(row("walnut").locator(".bk-act")).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-board-colors"))).toBe("walnut");
  // A board's preview: the game's board in its colors, playing the Italian on a loop; Back to the list.
  await row("slate").getByRole("button", { name: "Preview Slate" }).click();
  const preview = keeper.locator('.bk-preview[data-preview="slate"]');
  await expect(preview.locator(".bk-board .hb-board")).toBeVisible({ timeout: 15_000 });
  expect(await preview.locator(".bk-board .hb-board").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(140, 162, 173)");
  const ply = () => preview.locator(".bk-board").getAttribute("data-ply");
  const first = await ply();
  await expect.poll(ply, { timeout: 5_000 }).not.toBe(first);
  expect(await size()).toEqual(was);
  await preview.getByRole("button", { name: "Back" }).click();
  await keeper.getByRole("button", { name: "Close" }).click();
  await expect(keeper).toBeHidden();
  // A match: its board in Walnut (what the stylesheet computes, and what's painted).
  const board = await matchBoard(page);
  expect(await squareColors(board)).toEqual(WALNUT);
  await expect.poll(() => painted(page, board)).toEqual(WALNUT);
  // Its frame (Eric, Dec 12): a soft blend of its two colors going around it, just outside the squares (the board keeps its size).
  expect(await edge(board)).toBe("conic-gradient(from 45deg, rgb(181, 136, 99), rgb(222, 193, 156), rgb(181, 136, 99), rgb(222, 193, 156), rgb(181, 136, 99))");
  expect(await board.evaluate((el) => parseFloat(getComputedStyle(el, "::after").borderImageOutset))).toBeGreaterThanOrEqual(3);
  // The Boards tab: Walnut beside the free three, marked, and like them never tradeable; Classic takes it off (the account keeps the board).
  await boardsTab(page);
  await expect(choice(page).getByRole("radio").locator("strong")).toHaveText(["Random", "Classic", "Green", "Classic Gold", "Walnut"]);
  await expect(choice(page).locator(".bcol-trade").nth(4)).toHaveText("Not tradeable");
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Walnut");
  await choice(page).getByRole("radio", { name: "Classic", exact: true }).click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Classic");
  await expect.poll(() => page.evaluate(() => fetch("/api/shop").then((r) => r.json()).then((s: { board: string | null }) => s.board))).toBeNull();
});

test("the keeper's winter boards (Dec 19): an account that has beaten Santa buys Snow at a basic board's price and puts it on, in its lights; the Boards tab says it never trades", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const { keeper, row } = await atKeeper(page, "winter", 500, true);
  for (const id of ["peppermint", "snow", "cranberry"]) await expect(row(id)).toHaveAttribute("data-state", "buy");
  await expect(row("snow").locator(".bk-line")).toHaveCount(0);
  await row("snow").locator(".bk-act").click();
  const ask = keeper.getByRole("alertdialog", { name: "Buy" });
  await expect(ask).toContainText(`Buy the Snow board for ${SHOP.boards.basic} coins?`);
  await ask.getByRole("button", { name: "Buy", exact: true }).click();
  const bought = keeper.getByRole("alertdialog", { name: "Bought" });
  await expect(bought).toContainText("The Snow board is yours.");
  await bought.getByRole("button", { name: "Put on" }).click();
  await expect(row("snow")).toHaveAttribute("data-state", "worn");
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-board-colors"))).toBe("snow");
  // (Its frame is the lights, as Santa's Board's: a picture cut 20 from each side.)
  await row("snow").getByRole("button", { name: "Preview Snow" }).click();
  const board = keeper.locator('.bk-preview[data-preview="snow"] .bk-board .hb-board');
  await expect(board).toBeVisible({ timeout: 15_000 });
  expect(await board.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el, "::after").borderImageSlice])).toEqual(["rgb(111, 148, 120)", "20"]);
  await boardsTab(page);
  const snow = choice(page).getByRole("radio", { name: "Snow" });
  await expect(snow).toHaveAttribute("aria-checked", "true");
  await expect(snow.locator(".bcol-trade")).toHaveText("Not tradeable");
});

test("Santa's Board (Dec 19; the Christmas Board until Eric named it): a crate board in the Boards tab, tradeable; put on, a match's board in red and green in its frame of lights, the board's size kept; off again", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const XMAS = { dark: "rgb(31, 95, 54)", light: "rgb(224, 72, 63)" };
  await asSignedIn(page, "xmas");
  await page.goto("/shop?debug");
  const [copy] = await giveItems(page, [{ def: "christmas-board", color: "holly" }]);
  await localSql(page, "UPDATE items SET crate = 'claus-1' WHERE id = ?", copy!);
  // In the Boards tab after the free three, with nothing under it: it trades, though the Claus Crate's other items don't.
  await boardsTab(page);
  const xmas = choice(page).getByRole("radio", { name: "Santa's Board" });
  await expect(choice(page).getByRole("radio").locator("strong")).toHaveText(["Random", "Classic", "Green", "Classic Gold", "Santa's Board"]);
  await expect(xmas.locator(".bcol-trade")).toHaveText("");
  // (Every board's box the same height, its two-line name and its trade line's place kept: rounded, as rows land on sub-pixels.)
  const box = await xmas.boundingBox();
  expect(Math.round(box!.height)).toBe(Math.round((await choice(page).getByRole("radio", { name: "Classic", exact: true }).boundingBox())!.height));
  // Put on: every board in its colors at once, saved on the account (the shop's board names the copy).
  await xmas.click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Santa's Board");
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-board-colors"))).toBe("christmas");
  await expect.poll(() => page.evaluate(() => fetch("/api/shop").then((r) => r.json()).then((s: { board: string | null }) => s.board))).toBe(copy);
  // (In the All tab its tile says On.)
  await page.getByRole("tab", { name: "All", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Santa's Board, / }).locator(".locker-worn")).toHaveText("On");
  // A match: its board's squares in red and green, its frame the lights (a picture cut 20 from each side, its sides repeated whole), just
  // outside the squares; the board keeps its size.
  const board = await matchBoard(page);
  expect(await squareColors(board)).toEqual(XMAS);
  await expect.poll(() => painted(page, board)).toEqual(XMAS);
  const frame = await board.evaluate((el) => {
    const a = getComputedStyle(el, "::after");
    return { image: a.borderImageSource.slice(0, 30), slice: a.borderImageSlice, repeat: a.borderImageRepeat, outset: parseFloat(a.borderImageOutset) };
  });
  expect(frame).toEqual({ image: 'url("data:image/svg+xml,%3Csvg', slice: "20", repeat: "round", outset: expect.any(Number) });
  expect(frame.outset).toBeGreaterThanOrEqual(3);
  // (Its sides may be wider, so the bulbs read on a phone, but its top keeps the room every frame has: it never reaches the line above the
  // board, "Your pick for White", whose bottom the round-2 frame cut. The director's review, Dec 19.)
  const room = await board.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const [top, side] = getComputedStyle(el, "::after").borderImageOutset.split(" ").map(parseFloat);
    return { frameTop: r.top - top!, side: side ?? top!, top: top!, line: document.querySelector(".opening-name")!.getBoundingClientRect().bottom };
  });
  expect(room.line).toBeLessThanOrEqual(room.frameTop + 0.5);
  expect(room.side).toBeGreaterThanOrEqual(room.top);
  // Its twinkle (Dec 19): two layers over the frame, each exactly the board's box and cut as the frame is (so its "off" bulbs sit on
  // bulbs), fading on their own cycles; off under reduced motion.
  const layers = () =>
    board.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const box = (e: Element) => {
        const q = getComputedStyle(e, "::after");
        return { display: q.display, anim: q.animationName, w: Math.round(parseFloat(q.width)), slice: q.borderImageSlice, outset: q.borderImageOutset };
      };
      return { board: Math.round(r.width), a: box(el.closest(".hb-container")!), b: box(el.closest(".hb")!), frame: getComputedStyle(el, "::after").borderImageOutset };
    });
  const tw = await layers();
  expect([tw.a.display, tw.a.anim, tw.b.display, tw.b.anim]).toEqual(["block", "hb-twinkle-a", "block", "hb-twinkle-b"]);
  for (const l of [tw.a, tw.b]) expect([l.w, l.slice, l.outset]).toEqual([tw.board, "20", tw.frame]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect([(await layers()).a.display, (await layers()).b.display]).toEqual(["none", "none"]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const square = await board.boundingBox();
  expect(Math.round(square!.width)).toBe(Math.round(square!.height));
  // Off again: Classic takes it off; the copy stays in the locker.
  await pick(page, "Classic");
  await expect.poll(() => page.evaluate(() => fetch("/api/shop").then((r) => r.json()).then((s: { board: string | null }) => s.board))).toBeNull();
  await expect(choice(page).getByRole("radio", { name: "Santa's Board" })).toBeVisible();
});

test("a free board picked while your account still loads (Dec 21: the locker opens before it answers): the load never puts Santa's Board back over the pick, which is saved", async ({ page }) => {
  await asSignedIn(page, "early");
  await page.goto("/shop?debug");
  const [copy] = await giveItems(page, [{ def: "christmas-board", color: "holly" }]);
  await page.evaluate((item) => fetch("/api/shop/equip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ item }) }), copy!);
  // (Your profile held back until Classic is tapped.)
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(/\/api\/me\b/, async (route) => (await held, route.continue()));
  await page.goto("/shop?debug");
  await page.getByRole("tab", { name: "Inventory" }).click();
  await page.getByRole("tab", { name: "Boards", exact: true }).click();
  await choice(page).getByRole("radio", { name: "Classic", exact: true }).click();
  release();
  await expect(choice(page).getByRole("radio", { name: "Santa's Board" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => fetch("/api/shop").then((r) => r.json()).then((s: { board: string | null }) => s.board))).toBeNull();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Classic");
});

/**
 * A board for White and a board for Black (Eric, Dec 30; docs/decisions/2026-12-30-board-per-color.md): two places over the list, each a
 * board of yours or Random. A 1 v 1's board is the one of the color you play, "Random" one of yours for the whole game.
 */
const places = (page: Page) => page.getByRole("radiogroup", { name: "White, Black" });
const colorsOf = (page: Page) => page.locator(".board-wrap[data-board-colors]").first().getAttribute("data-board-colors");

test("the two places (Dec 30): Both as it opens, so one tap changes both; a board for White, Random for Black, each place showing its own, nothing moving, kept after a reload", async ({ page }) => {
  await named(page, "Two Boards");
  await boardsTab(page);
  const place = (name: RegExp) => places(page).getByRole("radio", { name });
  const boxes = () => page.locator(".bplace, .bcol-opt").evaluateAll((els) => els.map((e) => ((r) => [r.x, r.y + scrollY, r.width, r.height].map(Math.round))(e.getBoundingClientRect())));
  await expect(place(/^Both$/)).toHaveAttribute("aria-checked", "true");
  const was = await boxes();
  await choice(page).getByRole("radio", { name: "Green", exact: true }).click();
  await expect(place(/^White: Green$/)).toBeVisible();
  await expect(place(/^Black: Green$/)).toBeVisible();
  // White's alone, then Black's.
  await place(/^White: /).click();
  await choice(page).getByRole("radio", { name: "Classic Gold", exact: true }).click();
  await place(/^Black: /).click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveAccessibleName("Green");
  await choice(page).getByRole("radio", { name: "Random", exact: true }).click();
  await expect(place(/^White: Classic Gold$/)).toBeVisible();
  await expect(place(/^Black: Random$/)).toHaveAttribute("aria-checked", "true");
  // (Two different ones: none of the list is marked for Both, the small kings say which is whose.)
  await place(/^Both$/).click();
  await expect(choice(page).getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(choice(page).getByRole("radio", { name: "Classic Gold", exact: true }).locator("[data-for]")).toHaveAttribute("data-for", "w");
  await expect(choice(page).getByRole("radio", { name: "Random", exact: true }).locator("[data-for]")).toHaveAttribute("data-for", "b");
  expect(await boxes()).toEqual(was);
  await boardsTab(page);
  await expect(place(/^White: Classic Gold$/)).toBeVisible();
  await expect(place(/^Black: Random$/)).toBeVisible();
});

/** A guest with these boards on (each side's, or both), its page keeping every board's colors it ever drew. */
async function boardPlayer(browser: Browser, name: string, picks: { w: string; b: string }): Promise<Page> {
  const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await named(page, name);
  await page.addInitScript((p) => {
    localStorage.setItem("hunchess.tutorial.dismissed", "1");
    localStorage.setItem("brc.boardColors", p.w);
    localStorage.setItem("brc.boardColorsBlack", p.b);
    const w = window as unknown as { __drawn: string[] };
    w.__drawn = [];
    const frame = () => {
      const board = document.querySelector(".board-wrap[data-board-colors], .mw-board[data-board-colors], .mw-board [data-board-colors]");
      // (The search's puzzle, before a 1 v 1, isn't the game's board.)
      const c = !board?.closest(".dv-search") && board?.getAttribute("data-board-colors");
      if (c && w.__drawn.at(-1) !== c) w.__drawn.push(c);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, picks);
  return page;
}

test("a board for each color in a 1 v 1 (Dec 30): the player of White sees their White board, Black's theirs; Random stays one board through reloads and on the end page, never another drawn", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const each = await boardPlayer(browser, "Each", { w: "green", b: "gold" });
  const any = await boardPlayer(browser, "Any", { w: "random", b: "random" });
  type Duel = { move(m: string): void; resign(): void; snapshot(): { phase: string; moves: string[] } };
  const phaseOf = (p: Page) => p.evaluate(() => (window as unknown as { duel?: Duel | null }).duel?.snapshot().phase ?? null).catch(() => null);
  const drawn = (p: Page) => p.evaluate(() => (window as unknown as { __drawn: string[] }).__drawn);
  const pool = `bc${Math.random().toString(36).slice(2, 9)}`;
  await Promise.all([each, any].map((p) => p.goto(`/1v1?nolanding&debug&pool=${pool}`)));
  for (const p of [each, any]) await expect.poll(() => phaseOf(p), { timeout: 45_000 }).toBe("play");
  const mine = (await each.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w" ? "green" : "gold";
  await expect.poll(() => colorsOf(each)).toBe(mine);
  const random = await colorsOf(any);
  expect(["classic", "green", "gold"]).toContain(random);
  for (const _ of [1, 2, 3]) {
    await any.reload();
    await expect.poll(() => phaseOf(any), { timeout: 30_000 }).toBe("play");
    await expect(any.locator(".board-wrap[data-board-colors]").first()).toBeVisible();
    expect(await drawn(any)).toEqual([random]);
  }
  await each.reload();
  await expect.poll(() => phaseOf(each), { timeout: 30_000 }).toBe("play");
  await expect.poll(() => colorsOf(each)).toBe(mine);
  expect(await drawn(each)).toEqual([mine]);
  // (A move each, so it counts and its end page comes.)
  const [white, black] = mine === "green" ? [each, any] : [any, each];
  for (const [i, p, m] of [[1, white, "e2e4"], [2, black, "e7e5"]] as const) {
    await p.evaluate((m) => (window as unknown as { duel: Duel }).duel.move(m), m);
    for (const q of [each, any]) await expect.poll(() => q.evaluate(() => (window as unknown as { duel: Duel }).duel.snapshot().moves.length)).toBe(i);
  }
  await each.evaluate(() => (window as unknown as { duel: Duel }).duel.resign());
  for (const p of [each, any]) await expect(p.getByTestId("es-title")).toBeVisible({ timeout: 20_000 });
  expect([await colorsOf(each), await colorsOf(any)]).toEqual([mine, random]);
  expect([await drawn(each), await drawn(any)]).toEqual([[mine], [random]]);
});

test("a board for each color in Focus mode's 1 v 1 (Dec 30): White's player sees their White board, Black's their Black one, the same after a reload; Random is one board per game, on the end page too", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const two = await Promise.all(["Fay", "Fox"].map((n) => boardPlayer(browser, n, { w: "green", b: "gold" })));
  // (Runs after boardPlayer's own: these picks, once the test has set them.)
  for (const p of two)
    await p.addInitScript(() => {
      localStorage.setItem("brc.focusMode", "1");
      if (sessionStorage.getItem("random")) for (const k of ["brc.boardColors", "brc.boardColorsBlack"]) localStorage.setItem(k, "random");
    });
  type Duel = { move(m: string): void; resign(): void; snapshot(): { phase: string; moves: string[]; you: "w" | "b" } };
  const snap = (p: Page) => p.evaluate(() => (window as unknown as { duel?: Duel | null }).duel?.snapshot() ?? null).catch(() => null);
  const drawn = (p: Page) => p.evaluate(() => (window as unknown as { __drawn: string[] }).__drawn);
  const pool = `bf${Math.random().toString(36).slice(2, 9)}`;
  await Promise.all(two.map((p) => p.goto(`/1v1?nolanding&debug&pool=${pool}`)));
  /** In play on Focus mode's own screen (no pawns by the names), with one board drawn since the page opened: which. */
  const board = async (p: Page) => {
    await expect.poll(async () => (await snap(p))?.phase, { timeout: 45_000 }).toBe("play");
    await expect(p.locator(".board-wrap[data-board-colors]").first()).toBeVisible();
    await expect(p.locator(".dv-strip.dv-you")).toBeVisible();
    await expect(p.locator(".dv-strip-pawn")).toHaveCount(0);
    const all = await drawn(p);
    expect(all).toHaveLength(1);
    return all[0]!;
  };
  const sides = await Promise.all(two.map(async (p) => [await board(p), (await snap(p))!.you] as const));
  expect([...sides].sort()).toEqual([["gold", "b"], ["green", "w"]]);
  await Promise.all(two.map((p) => p.reload()));
  expect(await Promise.all(two.map(board))).toEqual(sides.map(([b]) => b));
  // Random for both. (The first page after it waits with the board last on screen, the old pick's: match-wait.tsx. From then on, one board.)
  await Promise.all(two.map((p) => p.evaluate(() => sessionStorage.setItem("random", "1"))));
  await Promise.all(two.map((p) => p.reload()));
  for (const p of two) await expect(p.locator(".board-wrap[data-board-colors]").first()).toBeVisible({ timeout: 30_000 });
  const random = await Promise.all(two.map(colorsOf));
  for (const r of random) expect(["classic", "green", "gold"]).toContain(r);
  await Promise.all(two.map((p) => p.reload()));
  expect(await Promise.all(two.map(board))).toEqual(random);
  // (A move each, so it counts and its end page comes.)
  const order = sides[0]![1] === "w" ? two : [...two].reverse();
  for (const [i, m] of ["e2e4", "e7e5"].entries()) {
    await order[i]!.evaluate((m) => (window as unknown as { duel: Duel }).duel.move(m), m);
    for (const p of two) await expect.poll(async () => (await snap(p))?.moves.length).toBe(i + 1);
  }
  await two[0]!.evaluate(() => (window as unknown as { duel: Duel }).duel.resign());
  for (const p of two) await expect(p.getByTestId("es-title")).toBeVisible({ timeout: 20_000 });
  expect(await Promise.all(two.map(drawn))).toEqual(random.map((r) => [r]));
});
