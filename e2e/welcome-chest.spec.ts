import { expect, type Page } from "@playwright/test";
import { CHEST_SLOTS, CHROMAS, TUTORIAL, chestChampions, itemDef } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asServerAdmin, giveItems, localSql, test } from "./helpers.ts";

/**
 * The Welcome Chest and the locker walk after it (docs/areas/shop.md): opened with `?chest=earned`, the test servers' word that every
 * tutorial is finished, then the walk played by tapping only what glows.
 */
const step = (page: Page) => page.locator(".tut-root[data-step]").getAttribute("data-step", { timeout: 500 });

/**
 * The step whose lit items, item or pawn the narrator's box stands on, once its line is up and nothing moves: the locker glides to what a
 * step is about as the line comes in, and he takes his place as it stops (so both hold still for 300 ms, or 3 s have gone).
 */
const boxOverLight = async () => {
  const read = () => {
    const at = document.querySelector<HTMLElement>(".tut-root[data-step]")?.dataset.step ?? "";
    const lit = { locker: "locker-items", slots: "locker-tabs", wear: "locker-pick", worn: "locker-pawn", off: "locker-pick", keep: "locker-never", find: "shop-locker" }[at];
    return { at, box: document.querySelector(".tut-box.on")?.getBoundingClientRect(), el: lit && document.querySelector(`.tut-stage [data-tut="${lit}"]`)?.getBoundingClientRect() };
  };
  let now = read();
  const end = performance.now() + 3000;
  for (let since = performance.now(); now.box && now.el && performance.now() - since < 300 && performance.now() < end; ) {
    await new Promise((r) => requestAnimationFrame(r));
    const next = read();
    if (JSON.stringify(next) !== JSON.stringify(now)) since = performance.now();
    now = next;
  }
  const { at, box, el } = now;
  return box && el && el.bottom > box.top + 1 && el.top < box.bottom - 1 && el.right > box.left + 1 && el.left < box.right - 1 ? [`${at}: the box ${[box.left, box.top, box.right, box.bottom].map(Math.round)}, on ${[el.left, el.top, el.right, el.bottom].map(Math.round)}`] : [];
};

test("the chest opens once with an item a slot, one of them Legendary or Mythic, and a champion; then the walk puts the first one on by its glow and ends", async ({ page }) => {
  await page.goto("/?nolanding&chest=earned&championRoll=ninja");
  const chest = page.getByTestId("chest-page");
  await expect(chest.getByRole("button", { name: "▶ Open" })).toBeEnabled({ timeout: 30_000 });
  await expect(chest.getByText("Not tradeable")).toBeVisible();
  // (Every slot's chances add up to 100%, as shown: within the rounding.)
  const rows = chest.locator("[data-slot]");
  const slots = await rows.count();
  await rows.first().click();
  const chances = await chest.locator(".crate-tile-pct").allTextContents();
  expect(Math.abs(chances.reduce((s, x) => s + parseFloat(x), 0) - 100)).toBeLessThan(1);
  await expect(chest.getByText("One of your items is always Legendary or Mythic.")).toBeVisible();

  await chest.getByRole("button", { name: "▶ Open" }).click();
  const open = page.getByTestId("chest-open");
  const names: string[] = [];
  const all = slots + 1; // (The champion is the last.)
  const places: unknown[] = [];
  for (let i = 1; i <= slots; i++) {
    await expect(page.locator(".cox-status")).toHaveText(`${i} of ${all}`);
    await expect(open.getByText("Not tradeable")).toBeVisible();
    names.push((await open.locator(".reveal-name").textContent())!);
    places.push(await open.locator(".reveal-actions").evaluate((el) => (el as HTMLElement).offsetTop));
    await open.getByRole("button", { name: "▶ Next" }).click();
  }
  const great = CHEST_SLOTS.flatMap((s) => s.items).map((d) => itemDef(d)!).filter((d) => ["legendary", "mythic"].includes(d.tier));
  // (The Smiley Face's name has its expression after it.)
  expect(names.filter((n) => great.some((d) => n.split(" · ")[0] === d.name)), `Legendary or Mythic among ${names.join(", ")}`).not.toEqual([]);
  // (The champion's own opening, the capsule's: a tap goes to its end.)
  const hero = page.getByTestId("champion-open");
  await expect(hero).toHaveClass(/ready/, { timeout: 15_000 });
  await expect(hero).toHaveAttribute("data-champion", "ninja");
  await expect(hero.getByText("Not tradeable", { exact: true })).toHaveCount(1);
  await hero.click({ position: { x: 20, y: 20 } });
  await page.getByTestId("champion-open-done").click();

  expect(new Set(places).size, `the button in one place on every card: ${places.join(" ")}`).toBe(1);

  const glow = page.getByTestId("tut-glow");
  await expect(page.locator(".tut-root[data-step]")).toHaveCount(1, { timeout: 15_000 });
  const seen: string[] = [];
  const covered: string[] = [];
  await expect(async () => {
    if (!(await page.locator(".tut-root").count())) return;
    covered.push(...(await page.evaluate(boxOverLight)));
    const at = await step(page).catch(() => null);
    if (at && at !== seen.at(-1)) seen.push(at);
    if (await glow.isVisible()) await glow.click({ timeout: 1000 });
    else if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    expect(await page.locator(".tut-root").count()).toBe(0);
  }).toPass({ intervals: [80], timeout: 60_000 });
  expect(seen).toEqual(["opening", "lights", "locker", "slots", "wear", "worn", "off", "keep", "find"]);
  expect(covered, `the chest gave ${names.join(", ")}`).toEqual([]);
  await expect(page.getByTestId("chest-layer")).toHaveCount(0);

  // It's really on, and nothing in the chest trades: the locker's filter.
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker" }).click();
  const items = page.locator(".locker-item");
  await expect(items).toHaveCount(slots);
  await expect(page.locator(".locker-item.worn")).toHaveCount(1);
  await expect(page.locator(".locker-item.worn strong")).toHaveText(names[0]!);
  const filter = page.getByTestId("locker-trade");
  await filter.getByRole("button", { name: "Tradeable", exact: true }).click();
  await expect(page.getByText("Nothing here can be traded.")).toBeVisible();
  // (One that can be traded, a ride, which the chest never gives: under Tradeable alone.)
  await giveItems(page, [{ def: "skateboard", color: "red" }]);
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker" }).click();
  await expect(items).toHaveCount(slots + 1);
  await filter.getByRole("button", { name: "Tradeable", exact: true }).click();
  await expect(items).toHaveText([/Skateboard/]);
  await filter.getByRole("button", { name: "Not tradeable" }).click();
  await expect(items).toHaveCount(slots);
  await expect(items.filter({ hasText: "Skateboard" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Boards" }).click();
  await expect(filter).toHaveCount(0);
});

test("the chest's page: the champion's odds open over it and close, and nothing is cut off or shifted at any key size", async ({ page }) => {
  for (const { name, width, height } of KEY_SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=welcome-chest");
    const row = page.getByTestId("chest-champion");
    await expect(row).toContainText("Random Champion", { timeout: 30_000 });
    // (Every word of the page's rows inside its own box and the window's width.)
    const cut = await page.locator(".crate-inside, .crate-inside *, .odds-more summary").evaluateAll((els) =>
      els.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !(e instanceof SVGElement)).map((e) => `${e.className}: ${e.textContent}`),
    );
    expect(cut, name).toEqual([]);
    const box = async () => row.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left + scrollX, r.top + scrollY, r.width, r.height].map(Math.round); });
    await row.scrollIntoViewIfNeeded();
    const before = await box();
    // (A phone's browser in a wide window lays the page out wider and scales it, so by the page's own size.)
    const [w, h] = (await page.evaluate(() => [innerWidth, innerHeight])) as [number, number];
    expect(before[0]! >= 0 && before[0]! + before[2]! <= w, name).toBe(true);
    expect(await row.locator("strong").evaluate((e) => e.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(e).fontSize)), `${name}: its name on one row`).toBe(true);
    await row.click();
    const odds = page.getByRole("dialog", { name: "Champion odds" });
    await expect(odds.locator("section").first().locator("dt")).toHaveCount(chestChampions().length);
    const at = (await odds.boundingBox())!;
    expect(at.x >= 0 && at.y >= 0 && at.x + at.width <= w && at.y + at.height <= h, `${name}: the odds inside the window`).toBe(true);
    await odds.getByRole("button", { name: "OK" }).click();
    await expect(odds).toHaveCount(0);
    expect(await box(), name).toEqual(before);
  }
});

/** Opens the chest and taps through its item cards, `all` things in it. */
const cards = async (page: Page, all: number) => {
  await page.getByTestId("chest-page").getByRole("button", { name: "▶ Open" }).click({ timeout: 30_000 });
  for (let i = 1; i <= CHEST_SLOTS.length; i++) {
    await expect(page.locator(".cox-status")).toHaveText(`${i} of ${all}`);
    await page.getByTestId("chest-open").getByRole("button", { name: i < all ? "▶ Next" : "▶ Go to your locker" }).click();
  }
};
const walk = (page: Page) => page.locator('.tut-root[data-tutorial="chest"]');

test("every champion in every color owned: the chest's row says so inside its box, and the last item goes on to the walk @phone-only", async ({ page }) => {
  await page.goto("/?nolanding&chest=earned&championRoll=ninja");
  const row = page.getByTestId("chest-champion");
  await expect(row).toContainText("in a random color", { timeout: 30_000 });
  const id = await page.evaluate(async () => ((await (await fetch("/api/me")).json()) as { user: { id: string } }).user.id);
  for (const c of CHROMAS) await localSql(page, "INSERT INTO champions (user_id, champion, chroma, got_at) VALUES (?, 'ninja', ?, 1)", id, c.id);
  await page.reload();
  await expect(row).toContainText("You have every champion in every color.", { timeout: 30_000 });
  await page.setViewportSize({ width: 360, height: 640 });
  expect(await row.evaluate((e) => [e, ...e.querySelectorAll("*")].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== "inline").length)).toBe(0);
  await cards(page, CHEST_SLOTS.length);
  await expect(walk(page)).toHaveCount(1, { timeout: 15_000 });
});

test("the champion's opening doesn't load: a plain window says who he is, and Done goes on to the walk @phone-only", async ({ page }) => {
  await page.route(/\/ChampionOpen-[^/]*\.js/, (route) => route.abort());
  await page.goto("/?nolanding&chest=earned&championRoll=ninja");
  await cards(page, CHEST_SLOTS.length + 1);
  const plain = page.getByRole("dialog", { name: "Your new champion" });
  await expect(plain).toContainText(/You got the Ninja in .+\. The champion is yours to use, but you can never trade it\./);
  await expect(page.getByTestId("champion-open")).toHaveCount(0);
  await plain.getByRole("button", { name: "Done" }).click();
  await expect(walk(page)).toHaveCount(1, { timeout: 15_000 });
});

test("the walk's pawn wears the item in the light, though home's hidden pawn has the same clip shape", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=chest&at=worn");
  await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".tut-stage .locker-avatar .avatar-items")).toHaveCount(1);
  // (Another drawing with the clip's id, first in the page and hidden with the app, as home's pawn once it wears an item.)
  const hidden = await page.evaluate(() => {
    const app = document.querySelector("#app > :not(.tut-root)")!;
    app.insertAdjacentHTML("afterbegin", '<svg><defs><clipPath id="avatar-cap"><rect width="100" height="100"/></clipPath></defs></svg>');
    return [getComputedStyle(app).visibility, getComputedStyle(app.querySelector("#avatar-cap rect")!).visibility];
  });
  expect(hidden).toEqual(["hidden", "visible"]);
});

test("on a wide window the walk starts at the top of the page: the shop's tabs under the skip, the pawn and the items whole", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's window");
  for (const [width, height] of [[1240, 730], [1536, 730]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/?nolanding&tutorial=chest&at=locker");
    await expect(page.locator(".tut-box.on")).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(700); // (A smooth scroll, if there were one, is over.)
    const at = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const items = box(".tut-stage .locker-grid");
      return { tabs: box(".tut-stage .area-tabs").top >= box('[data-testid="tut-skip"]').bottom, items: items.bottom <= innerHeight, clear: items.right <= box(".tut-box").left };
    });
    expect(at, `${width}`).toEqual({ tabs: true, items: true, clear: true });
  }
});

test("the chest's cards are one height whatever the item, so the button never moves", async ({ page }) => {
  await page.goto("/?scene=welcome-chest-reveal");
  await expect(page.locator(".reveal-card.steady")).toBeVisible({ timeout: 30_000 });
  const words = CHEST_SLOTS.flatMap((s) => s.items).map((id) => [itemDef(id)!.name, itemDef(id)!.description] as const);
  for (const width of [320, 360, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    // (Every item's words on the card, plain and shiny.)
    const tops = await page.evaluate((all) => {
      const at = (s: string) => document.querySelector<HTMLElement>(`.reveal-card.steady ${s}`)!;
      document.querySelector(".reveal-card .reveal-shiny")?.remove();
      const go = () => all.map(([name, words]) => ((at(".reveal-name").textContent = name), (at(".reveal-desc").textContent = words), at(".reveal-actions").offsetTop));
      const plain = go();
      at(".reveal-finish").insertAdjacentHTML("afterend", '<span class="reveal-shiny">Shiny!</span>');
      return [...plain, ...go()];
    }, words);
    expect([...new Set(tops)], `${width}`).toHaveLength(1);
  }
});

test("the walk skipped: it asks, then closes with no end card", async ({ page }) => {
  await page.goto("/?nolanding&tutorial=chest&at=slots");
  await page.getByTestId("tut-skip").click({ timeout: 30_000 });
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(page.getByTestId("tut-end")).toHaveCount(0);
});

test("a chest earned by the five finished parts waits in the Crates tab until its cards have shown: an answer lost on the way shows the same items the next time", async ({ page }) => {
  // (An admin, as the tutorials are theirs alone until TUTORIAL.live.)
  await page.goto("/?nolanding");
  const id = await asServerAdmin(page);
  const finish = (part: string) => localSql(page, "INSERT OR REPLACE INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, ?, 1, 2)", id, part);
  for (const part of TUTORIAL.parts.slice(1)) await finish(part);
  const row = page.locator('[data-crate="welcome-chest"]');
  const crates = async () => {
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Crates", exact: true }).click();
    await expect(page.getByRole("region", { name: "Ready to open" })).toBeVisible();
  };
  const open = async () => {
    await row.click();
    await page.getByTestId("chest-page").getByRole("button", { name: "▶ Open" }).click();
  };
  const listed = page.locator(".tl-chest");
  const list = async () => {
    await page.goto("/settings");
    await page.getByTestId("settings-tutorials").click();
  };
  await crates();
  await expect(row).toHaveCount(0);
  // (A mark left with no chest to open: the server refuses, and the mark is gone.)
  const mark = () => page.evaluate((k) => localStorage.setItem(k, "1"), `hunchess-chest-unseen.${id}`);
  await mark();
  await crates();
  await open();
  await expect(page.locator(".cox-status.error")).toHaveText("Finish all five tutorials to open your Welcome Chest.");
  await crates();
  await expect(row).toHaveCount(0);
  await finish(TUTORIAL.parts[0]!);
  await crates();
  // (The server opens it and the answer is lost; then the page is loaded again.)
  const lost: unknown[] = [];
  let champion: unknown;
  await page.route("**/api/locker/open", async (route) => {
    const got = (await (await route.fetch()).json()) as { items: unknown[]; champion?: unknown };
    lost.push(...got.items);
    champion = got.champion;
    expect(champion).toMatchObject({ noTrade: true });
    await route.abort();
  }, { times: 1 });
  await open();
  await expect(page.locator(".cox-status.error")).toBeVisible();
  // (The tutorials' list says the same as the Crates tab.)
  await list();
  await expect(listed).toHaveClass(/(^| )ready( |$)/);
  await expect(listed).toContainText("Yours to open.");
  await expect(listed.getByRole("button", { name: "Open", exact: true })).toBeEnabled();
  await page.goto("/?nolanding");
  await expect(page.getByTestId("home-tutorials")).toHaveText("Tutorial 5/5", { timeout: 30_000 });
  await crates();
  await expect(row).toBeVisible();
  // (An item newer than the open page, an update while it's open: it says to reload, and the chest still waits.)
  await page.route("**/api/locker/open", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { items: object[] };
    await route.fulfill({ response, json: { ...body, items: body.items.map((i, n) => (n === 1 ? { ...i, def: "newer-than-this-page" } : i)) } });
  }, { times: 1 });
  await open();
  await expect(page.locator(".cox-status.error")).toHaveText("Reload to see your new item.");
  // (Reload, where OK would be: the page loads again and the cards show by themselves.)
  const again = page.waitForResponse("**/api/locker/open");
  await page.getByRole("button", { name: "▶ Reload", exact: true }).click();
  await expect(page.locator(".cox-status")).toHaveText(/^1 of /);
  const shown = (await (await again).json()) as { items: unknown[]; champion: unknown };
  expect(shown.items).toEqual(lost);
  expect(shown.champion).toEqual(champion);
  await crates();
  await expect(row).toHaveCount(0);
  // (Its page left open with nothing more to show says it's opened, never to finish the five.)
  await mark();
  await crates();
  await page.route("**/api/locker/open", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), items: [] } });
  }, { times: 1 });
  await open();
  await expect(page.locator(".crate-open-btn")).toHaveText(/You've opened it\.$/);
  await expect(page.locator(".crate-open-btn")).toBeDisabled();
  // (Opened, the tutorials' list plays its walk again.)
  await list();
  await expect(listed).toContainText("You've opened it.");
  await page.getByTestId("tutorials-chest").click();
  await expect(page.locator('.tut-root[data-tutorial="chest"]')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText("Let me show you around your locker.").first()).toBeVisible({ timeout: 15_000 });
});
