import { expect, type Page } from "@playwright/test";
import { TUTORIAL, crateDef, itemDef, tutorialPool } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asServerAdmin, localSql, routeFirst, test } from "./helpers.ts";

/**
 * The free crate each finished part gives (docs/areas/tutorial.md): it opens by itself, the walk through the locker follows the first one, and
 * one whose item never showed waits on the tutorials' list. 1 v 1 is played from its last step, begun long enough ago for the server to count.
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


/** An admin's account (the tutorials are theirs alone until TUTORIAL.live), with these parts finished and 1 v 1 begun. */
async function account(page: Page, ...finished: string[]): Promise<string> {
  await page.addInitScript(() => localStorage.setItem("hunchess.tutorials.taken", "all"));
  await page.goto("/?nolanding");
  const id = await asServerAdmin(page);
  for (const part of finished) await localSql(page, "INSERT OR REPLACE INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, ?, 1, 2)", id, part);
  await localSql(page, "INSERT OR REPLACE INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, 'duel', 1, NULL)", id);
  await page.evaluate((k) => localStorage.setItem("hunchess.tutorials.place", JSON.stringify({ [`${k}:duel`]: "leave" })), id);
  return id;
}
const layer = (page: Page) => page.locator(".cox-layer");
/** 1 v 1's last step, tapped through until its crate opens. */
async function finishDuel(page: Page) {
  await page.goto("/?nolanding&tutorial=duel&quick&tutorialcrate=winter-1");
  await tapToCrate(page);
}
/** The first crate's item card, formed. */
async function shownCard(page: Page) {
  await expect(layer(page).getByRole("button", { name: "▶ Go to your inventory" })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
}
/**
 * Its last line tapped through until the crate is up. The game gives the server TUTORIAL.cardWaitMs, then shows the end card and leaves the crate on
 * the list ("the finish answered late", below). A busy test machine can take longer than that, so for the tests about the crate itself that wait
 * is as long as the test's own (Jan 1).
 */
async function tapToCrate(page: Page) {
  await expect(page.locator('.tut-root[data-step="leave"][data-state="line"]')).toBeVisible({ timeout: 40_000 });
  await page.evaluate((cardWaitMs) => {
    const set = window.setTimeout as (f: TimerHandler, ms?: number, ...a: unknown[]) => number;
    window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => set(f, ms === cardWaitMs ? 60_000 : ms, ...a)) as typeof window.setTimeout;
  }, TUTORIAL.cardWaitMs);
  await expect(async () => {
    if (await layer(page).count()) return;
    await page.mouse.click(12, 300);
    expect(await layer(page).count()).toBe(1);
  }).toPass({ intervals: [100], timeout: 20_000 });
}
/** Its last line tapped through until the end card is up, no crate before it. */
async function tapToCard(page: Page) {
  await expect(page.locator('.tut-root[data-step="leave"][data-state="line"]')).toBeVisible({ timeout: 40_000 });
  await expect(async () => {
    if (await page.getByTestId("tut-end").count()) return;
    await page.mouse.click(12, 300);
    expect(await page.getByTestId("tut-end").count()).toBe(1);
  }).toPass({ intervals: [100], timeout: 20_000 });
}
const list = async (page: Page) => {
  await page.goto("/settings");
  await page.getByTestId("settings-tutorials").click({ timeout: 30_000 });
};
const row = (page: Page, part: string) => page.locator(`li[data-part="${part}"] .tl-play`);
const walk = (page: Page) => page.locator('.tut-root[data-tutorial="chest"]');
/** Taps the walk through to its end card: the steps it had, and any whose box stood on what it lit. */
async function walked(page: Page) {
  const [seen, covered] = [[] as string[], [] as string[]];
  await expect(walk(page)).toHaveCount(1, { timeout: 15_000 });
  await expect(async () => {
    if (!(await walk(page).count()) || (await page.getByTestId("tut-end").count())) return;
    covered.push(...(await page.evaluate(boxOverLight)));
    const at = await step(page).catch(() => null);
    if (at && at !== seen.at(-1)) seen.push(at);
    if (await page.getByTestId("tut-glow").isVisible()) await page.getByTestId("tut-glow").click({ timeout: 1000 });
    else if (await page.locator(".tut-box.on").isVisible()) await page.mouse.click(12, 300);
    expect(await page.getByTestId("tut-end").count()).toBe(1);
  }).toPass({ intervals: [80], timeout: 60_000 });
  return { seen, covered };
}

/** Every frame of the locker walk (Dec 30): how many of your pawn show, the beam's and the locker's, whether the page is in full light, and any black over it. */
const watchWalk = (page: Page) =>
  page.evaluate(() => {
    const frames: unknown[] = ((window as any).__walk = []);
    const shows = (e: Element | null) => !!e && getComputedStyle(e).visibility === "visible";
    const tick = () => {
      const root = document.querySelector<HTMLElement>('.tut-root[data-tutorial="chest"]');
      if (document.querySelector(".tut-loading, .tut-black")) frames.push({ black: true });
      else if (root) frames.push({ pawns: [".tut-you .avatar", '[data-tut="locker-pawn"] .avatar'].filter((s) => shows(document.querySelector(s))).length, bare: !document.querySelector(".tut-scrim, .tut-unlit, .tut-dim") });
      requestAnimationFrame(tick);
    };
    tick();
  });

test("a finished part's crate opens by itself and the first one leads to the walk, which puts its item on; the next part's leads straight to its end card", async ({ page }) => {
  const id = await account(page);
  await finishDuel(page);
  // (No tap from here to the item.)
  await expect(page.getByTestId("crate-bonus")).toContainText("Free crate!");
  await expect(page.getByTestId("crate-bonus")).toContainText(crateDef("winter-1")!.name.split(" · ")[0]!);
  const go = layer(page).getByRole("button", { name: "▶ Go to your inventory" });
  await expect(go).toBeVisible({ timeout: 25_000 });
  await expect(layer(page).getByText("Not tradeable")).toBeVisible();
  await expect(layer(page).getByRole("button")).toHaveCount(1);
  const name = (await layer(page).locator(".reveal-name").textContent())!;
  await watchWalk(page);
  await go.click();
  const { seen, covered } = await walked(page);
  const walkFrames = await page.evaluate(() => (window as any).__walk as { pawns: number; bare?: boolean; black?: boolean }[]);
  expect(walkFrames.length).toBeGreaterThan(30);
  expect(walkFrames.filter((f) => f.pawns !== 1 || f.bare || f.black), "straight onto the dimmed locker: one pawn, no black and never in full light").toEqual([]);
  expect(seen).toEqual(["locker", "slots", "wear", "worn", "off", "keep", "find"]);
  expect(covered, name).toEqual([]);
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  await expect(page.getByTestId("tut-end").getByRole("button", { name: "Next: Boss Battle" })).toBeVisible();
  // (It's really yours, and really on.)
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Inventory" }).click();
  // (An admin's locker also has every item to try on, `admin:…`.)
  const mine = ((await (await page.request.get("/api/me")).json()) as { locker: { items: { id: string; noTrade?: true }[] } }).locker.items.filter((i) => !i.id.startsWith("admin:"));
  expect(mine).toEqual([expect.objectContaining({ noTrade: true })]);
  await expect(page.locator(".locker-item.worn")).toHaveCount(1);
  await expect(page.locator(".locker-item.worn strong")).toHaveText(name);

  // The second part, from the list: its crate waits there, and there's no walk after it.
  await localSql(page, "INSERT OR REPLACE INTO tutorials (user_id, part, started_at, finished_at) VALUES (?, 'crowd', 1, 2)", id);
  await list(page);
  await expect(row(page, "duel")).toHaveText("Play again");
  await row(page, "crowd").click();
  await layer(page).getByRole("button", { name: "▶ Done" }).click({ timeout: 30_000 });
  await expect(layer(page)).toHaveCount(0);
  await expect(page.locator(".tut-root")).toHaveCount(0);
  await expect(row(page, "crowd")).toHaveText("Play again");
  // (The walk plays again when asked.)
  await page.getByTestId("tutorials-walk").click();
  await expect(walk(page)).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText("Let me show you around your inventory.").first()).toBeVisible({ timeout: 15_000 });
});

/**
 * The free crate's card and its beam on every frame from now on (Dec 27): what a player sees of each, where the beam's foot is against the
 * card, whether the title is over the beam, whether "Opening…" and the crate's strip show.
 */
type CardFrame = { t: number; beam: boolean; card: boolean; foot: boolean; title: boolean; opening: boolean; strip: boolean };
const watchCard = (page: Page) =>
  page.evaluate(() => {
    const frames: unknown[] = ((window as any).__card = []);
    const seen = (el: Element | null | undefined) => {
      if (!el || getComputedStyle(el).visibility !== "visible") return false;
      let o = 1;
      for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o > 0.01 && el.getBoundingClientRect().height > 1;
    };
    const tick = () => {
      const l = document.querySelector(".cox-layer");
      const [beam, card, title] = [".cox-bonus .cox-beam", ".cox-bonus-card", ".cox-head .ff-title"].map((s) => l?.querySelector(s));
      if (l && title) {
        const [b, c, h] = [beam, card, title].map((e) => e?.getBoundingClientRect());
        frames.push({
          t: performance.now(),
          beam: seen(beam),
          card: seen(card),
          foot: !!b && !!c && b.bottom > c.top && b.bottom < c.bottom && Number(getComputedStyle(card!).opacity) === 1,
          title: title.contains(document.elementFromPoint(h!.left + h!.width / 2, h!.top + h!.height / 2)),
          opening: l.querySelector(".cox-status")?.textContent === "Opening…",
          strip: !!l.querySelector(".cox-stage:not(.cox-bonus):not(.cox-wait):not(.cox-ahead)"),
        });
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
const cardFrames = (page: Page) => page.evaluate(() => (window as any).__card as CardFrame[]);
/** The card and the beam from the same frame, the beam's foot behind the solid card and the title over it until the card goes. */
function together(frames: CardFrame[]) {
  const first = frames.findIndex((f) => f.beam || f.card);
  expect(first, "the card came up").toBeGreaterThan(0);
  expect(frames.slice(first).filter((f) => f.beam && !f.card), "the beam without its card").toEqual([]);
  // (The card fades at the very end of its time, over a beam as good as gone.)
  const up = frames.slice(first).filter((f) => f.beam && f.t < frames[first]!.t + 1800);
  expect(up.length).toBeGreaterThan(10);
  expect(up.filter((f) => !f.card || !f.foot || !f.title), "the foot behind the solid card, the title over the beam").toEqual([]);
}
/** Holds what waits on `open` until `resolve`. */
const gate = () => {
  let resolve = () => undefined as void;
  return { open: new Promise<void>((r) => (resolve = r)), resolve: () => resolve() };
};
/** A boss crate's riders' drawings. */
const RIDES = /\/assets\/(shopping-cart|robot-vacuum|magic-carpet|skateboard|rocket)-[^/]*\.js/;
/** The picture on the crate's card is never drawn until `__drawPicture()` (it's inlined in the code, so what comes late on a phone is its decoding). */
const holdPicture = (page: Page) =>
  page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    const drawn = new Promise<void>((r) => ((window as any).__drawPicture = r));
    HTMLImageElement.prototype.decode = function () {
      return this.matches(".cox-bonus-card .boss-crate-pic") ? (((window as any).__pictureHeld = true), drawn.then(() => decode.call(this))) : decode.call(this);
    };
  });

/** Eric, Dec 27: "when you open a tutorial crate it's glitchy, let it load properly first" (the beam alone, cut off flat, no card). */
for (const reduced of [false, true])
  test(`nothing of the crate's card shows until its picture is in, then card and beam from the same frame; its strip waits for its rides${reduced ? ", with reduced motion" : ""} @phone-only`, async ({ page }) => {
    await account(page);
    if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
    const rides = gate();
    await holdPicture(page);
    await page.route(RIDES, async (r) => (await rides.open, await r.continue()));
    await page.goto("/?nolanding&tutorial=duel&quick&tutorialcrate=boss-bigboy");
    await watchCard(page);
    await tapToCrate(page);
    await expect(page.getByTestId("crate-bonus")).toHaveCount(1, { timeout: 15_000 });
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as any).__pictureHeld), "it waits for the picture").toBe(true);
    const waiting = await cardFrames(page);
    expect(waiting.filter((f) => f.beam || f.card || !f.opening), "only the title and Opening… while it waits").toEqual([]);
    await page.evaluate(() => (window as any).__drawPicture());
    await expect(page.getByTestId("crate-bonus")).toBeVisible();
    // (Transform and opacity alone: they go on together while the page is busy.)
    const moved = await page.getByTestId("crate-bonus").evaluate((el) => [...new Set(el.getAnimations({ subtree: true }).flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k))))]);
    expect(moved.filter((k) => !["offset", "computedOffset", "easing", "composite", "opacity", "transform"].includes(k))).toEqual([]);
    await expect(page.getByTestId("crate-bonus")).toHaveCount(0, { timeout: 10_000 });
    await page.waitForTimeout(800);
    const card = await cardFrames(page);
    together(card);
    expect(card.at(-1), "the strip waits for its rides").toMatchObject({ strip: false, opening: true });
    rides.resolve();
    await expect.poll(async () => (await cardFrames(page)).at(-1)!.strip).toBe(true);
  });

/** Eric, Dec 30: "make sure like the fucking chest opens up, it loads properly". */
test("the fifth part finished, whichever it is, offers the chest: one tap opens it, and nothing of it shows until every item's picture and the champion's code are in", async ({ page }) => {
  await account(page, "crowd", "boss");
  // (1 v 1 with Boss Battle played already: the next one is Squads.)
  const end = page.getByTestId("tut-end");
  await page.goto("/?nolanding&tutorial=duel&quick");
  await page.getByTestId("tut-skip").click({ timeout: 60_000 });
  await page.getByTestId("tut-skip-ask").getByRole("button", { name: "Skip", exact: true }).click();
  await expect(end.getByRole("button")).toHaveText(["Next: Squads", "Finish later"]);

  const id = await account(page, "squads", "tower");
  expect(id).toBeTruthy();
  // (An item whose picture is a file of its own, a ride's, in place of the first: every other item's is in the page's code.)
  const [picture, code] = [gate(), gate()];
  await page.route(/\/assets\/shopping-cart-[^/]*\.js/, async (r) => (await picture.open, await r.continue()));
  await page.route(/\/assets\/ChampionOpen-[^/]*\.js/, async (r) => (await code.open, await r.continue()));
  await page.goto("/?nolanding&tutorial=duel&quick&tutorialcrate=winter-1&championRoll=ninja");
  await tapToCrate(page);
  await shownCard(page);
  await layer(page).getByRole("button", { name: "▶ Go to your inventory" }).click();
  await walked(page);
  await expect(end).toContainText("Tutorial: 5 of 5");
  await expect(end.getByRole("button")).toHaveText(["Open your Welcome Chest", "Finish later"]);
  // (The chest's is the one dark button.)
  await expect(end.locator(".tut-btn.main")).toHaveText(["Open your Welcome Chest"]);
  await expect(page.getByTestId("tut-chest")).toBeEnabled();

  await page.route("**/api/locker/open", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { items: object[] };
    await route.fulfill({ response, json: { ...body, items: body.items.map((i, n) => (n === 0 ? { ...i, def: "shopping-cart" } : i)) } });
  });
  await watchCard(page);
  // (Every frame from the tap on: the end card or the opening is over the app.)
  await page.evaluate(() => {
    const w = window as any;
    w.__bare = 0;
    const tick = () => {
      if (!document.querySelector(".tut-over, .cox-layer")) w.__bare++;
      if (document.querySelector('[data-testid="chest-page"]')) w.__page = true;
      requestAnimationFrame(tick);
    };
    tick();
  });
  await page.getByTestId("tut-chest").click();
  const beam = page.getByTestId("crate-bonus");
  await expect(beam).toHaveCount(1, { timeout: 15_000 });
  await page.waitForTimeout(1000);
  code.resolve();
  await page.waitForTimeout(700);
  const waiting = await cardFrames(page);
  expect(waiting.length).toBeGreaterThan(10);
  expect(waiting.filter((f) => f.beam || f.card || !f.opening), "only the title and Opening… while a picture is missing").toEqual([]);
  await expect(page.locator(".reveal-card:not(.cox-bonus-card)")).toHaveCount(0);
  picture.resolve();
  await expect(beam).toBeVisible();
  await expect(page.locator(".cox-status")).toHaveText("1 of 5", { timeout: 10_000 });
  await expect(page.locator('.reveal-card .item-art[data-drawn="1"]')).toHaveCount(1);
  together(await cardFrames(page));
  expect(await page.evaluate(() => [(window as any).__bare, !!(window as any).__page]), "no frame of home, nor of the chest's page").toEqual([0, false]);
  // (The champion is still to come after the fourth; drawn while the items are up, he shows with it gone.)
  await page.evaluate(() => {
    const w = window as any;
    w.__empty = 0;
    const tick = () => {
      if (!document.querySelector(".reveal-card, .cho.ready")) w.__empty++;
      if (!document.querySelector(".cho.ready")) requestAnimationFrame(tick);
    };
    tick();
  });
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator(".cox-status")).toHaveText(`${i} of 5`);
    await page.getByTestId("chest-open").getByRole("button", { name: "▶ Next" }).click();
  }
  await expect(page.getByTestId("champion-open")).toHaveClass(/ready/, { timeout: 15_000 });
  expect(await page.evaluate(() => (window as any).__empty), "no frame with neither an item nor the champion").toBe(0);
});

test("a crate whose picture never comes opens all the same, after its wait @phone-only", async ({ page }) => {
  await account(page);
  await holdPicture(page);
  await page.goto("/?nolanding&tutorial=duel&quick&tutorialcrate=boss-bigboy");
  await watchCard(page);
  await tapToCrate(page);
  await page.waitForTimeout(5000);
  expect((await cardFrames(page)).filter((f) => f.beam || f.card), "still waiting at 5 s").toEqual([]);
  await expect(page.getByTestId("crate-bonus")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId("crate-bonus")).toContainText("Big Boy's Boss Crate");
  await expect(page.getByTestId("crate-bonus")).toHaveCount(0, { timeout: 10_000 });
  together(await cardFrames(page));
  await shownCard(page);
});

/** Its card whole on every key size, under the title. */
test("the free crate's card is whole and under its title on every key size @phone-only", async ({ page }) => {
  for (const { name, width, height } of [{ name: "the smallest phone", width: 320, height: 568 }, ...KEY_SIZES]) {
    await page.setViewportSize({ width, height });
    await page.goto("/?scene=free-crate");
    await expect(page.getByTestId("crate-bonus")).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(() => page.evaluate(() => {
        const [c, h] = [".cox-bonus-card", ".cox-head .ff-title"].map((s) => document.querySelector(s)!.getBoundingClientRect());
        return c!.top >= h!.bottom && c!.left >= 0 && c!.right <= innerWidth && c!.bottom <= innerHeight;
      }), { message: name, timeout: 1500 })
      .toBe(true);
  }
});

test("the crate's answer is lost: the card says where it waits, the part still ends, and the list opens it with the same item @phone-only", async ({ page }) => {
  await account(page);
  let lost: { item?: { id: string } } = {};
  await routeFirst(page, "**/api/locker/open", 1, async (route) => {
    lost = (await (await route.fetch()).json()) as typeof lost;
    await route.abort();
  });
  await finishDuel(page);
  await expect(page.locator(".cox-status.error")).toHaveText("We couldn't open it, so it's waiting in your list of tutorials.");
  await layer(page).getByRole("button", { name: "OK" }).click();
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  await list(page);
  await expect(row(page, "duel")).toHaveText("Open crate");
  await expect(page.getByTestId("tutorials-walk")).toBeDisabled();
  const again = page.waitForResponse("**/api/locker/open");
  await row(page, "duel").click();
  expect(((await (await again).json()) as typeof lost).item).toEqual(lost.item);
  await shownCard(page);
  // (Back does what the card's button does.)
  await page.goBack();
  await expect(walk(page)).toHaveCount(1, { timeout: 15_000 });
  await list(page);
  await expect(row(page, "duel")).toHaveText("Play again");
  await expect(page.getByTestId("tutorials-walk")).toBeEnabled();
  // (Its item deleted: there's nothing to walk through.)
  await localSql(page, "DELETE FROM items WHERE id = ?", lost.item!.id);
  await list(page);
  await expect(row(page, "duel")).toHaveText("Play again");
  await expect(page.getByTestId("tutorials-walk")).toBeDisabled();
});

test("the finish answered late: the part's card comes up without its crate, which waits on the list @phone-only", async ({ page }) => {
  await account(page);
  const late = gate();
  await page.route("**/api/tutorial/finish", async (r) => (await late.open, await r.continue()));
  await page.goto("/?nolanding&tutorial=duel&quick");
  await tapToCard(page);
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  late.resolve();
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { tutorials: string[] }).tutorials).toEqual(["duel"]);
  await expect(layer(page)).toHaveCount(0);
  await list(page);
  await expect(row(page, "duel")).toHaveText("Open crate");
});

test("Back on the first crate's item goes on to the walk and the end card, as its button does @phone-only", async ({ page }) => {
  await account(page);
  await finishDuel(page);
  await shownCard(page);
  await page.goBack();
  const { seen } = await walked(page);
  expect(seen).toContain("find");
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
});

test("the crate's code doesn't load: the part still ends with its card, and the list says it couldn't open @phone-only", async ({ page }) => {
  await account(page);
  await page.route("**/FreeCrate*.js*", (route) => route.abort());
  await page.goto("/?nolanding&tutorial=duel&quick");
  const finished = page.waitForResponse("**/api/tutorial/finish");
  await tapToCard(page);
  // (The crate is the list's once the server has the finish, which the card waits only so long for.)
  await finished;
  await list(page);
  await row(page, "duel").click();
  await expect(page.locator('li[data-part="duel"]').getByRole("status")).toContainText("It couldn't open. Try again.");
  await expect(layer(page)).toHaveCount(0);
  await expect(row(page, "duel")).toHaveText("Open crate");
  await expect(row(page, "duel")).toBeEnabled();
});

test("a 1 v 1 found meanwhile is what you see: a crate opening from the list or in a tutorial closes and waits, and so does the Welcome Chest's locker @phone-only", async ({ browser }) => {
  test.setTimeout(240_000);
  for (const where of ["list", "tutorial", "chest"] as const) {
    const pool = `c${Math.random().toString(36).slice(2, 9)}`;
    const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext({ ...test.info().project.use })).newPage()));
    await account(a!, "crowd");
    // (The server's answer never comes, so the crate stays on "Opening…".)
    if (where !== "chest") await a!.route("**/api/locker/open", () => undefined);
    await a!.goto(`/1v1?nolanding&debug&pool=${pool}${{ list: "", tutorial: "&tutorial=duel&quick", chest: "&chest=earned&championRoll=ninja" }[where]}`);
    if (where === "list") {
      await expect(a!.locator(".dv-search")).toContainText("Finding opponent…", { timeout: 30_000 });
      await a!.getByRole("button", { name: /Back/ }).first().click();
      await a!.getByRole("button", { name: "Settings" }).first().click();
      await a!.getByTestId("settings-tutorials").click();
      await row(a!, "crowd").click();
    } else if (where === "tutorial") await tapToCrate(a!);
    else {
      await a!.getByTestId("chest-page").getByRole("button", { name: "▶ Open" }).click({ timeout: 30_000 });
      const hero = a!.getByTestId("champion-open");
      await expect(async () => {
        if (!(await hero.count())) await a!.getByTestId("chest-open").getByRole("button", { name: "▶ Next" }).click({ timeout: 1000 });
        expect(await hero.count()).toBe(1);
      }).toPass({ timeout: 30_000 });
      await expect(hero).toHaveClass(/ready/, { timeout: 15_000 });
      await hero.click({ position: { x: 20, y: 20 } });
      await a!.getByTestId("champion-open-done").click();
    }
    const over = where === "chest" ? a!.locator(".page-layer") : layer(a!);
    await expect(over, where).toHaveCount(1, { timeout: 15_000 });
    await b!.goto(`/1v1?nolanding&debug&pool=${pool}`);
    await expect(a!, where).toHaveURL(/\/1v1\/\w+/, { timeout: 40_000 });
    await expect(over, where).toHaveCount(0);
    await expect(a!.locator(".tut-root, .tl-card"), where).toHaveCount(0);
    if (where !== "chest") {
      await a!.goto("/settings");
      await a!.getByTestId("settings-tutorials").click({ timeout: 30_000 });
      await expect(row(a!, where === "list" ? "crowd" : "duel"), where).toHaveText("Open crate");
    }
    await Promise.all([a!.context().close(), b!.context().close()]);
  }
});

test("the tutorials' list is whole on every key size with crates waiting", async ({ page }) => {
  await account(page, "crowd", "boss");
  await list(page);
  await expect(row(page, "crowd")).toHaveText("Open crate");
  await page.locator(".tl-card").evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  for (const { name, width, height } of [{ name: "the smallest phone", width: 320, height: 568 }, ...KEY_SIZES]) {
    await page.setViewportSize({ width, height });
    /** Past the window's edges, by the page's own size (a phone's browser may lay a wide window out wider and scale it), or cut off in its own box. */
    const out = (sel: string) =>
      page.locator(sel).evaluateAll((els) =>
        els.flatMap((e) => {
          const r = e.getBoundingClientRect();
          // (The card's close button is over its corner.)
          const cut = !e.matches(".tl-card") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !(e instanceof SVGElement);
          return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || cut ? [`${e.className} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`] : [];
        }),
      );
    await expect.poll(() => out(".tl-card, .tl-card .qo-x, .tl-play, .tl-text, .tl-walk, .tl-hide"), { message: name }).toEqual([]);
  }
});

test("the walk works for an item of any slot: he names it, it goes on, and his box is clear of it", async ({ page }) => {
  // (Every item one of these crates can give, its rider's rides too: one for each slot.)
  const bySlot = new Map(tutorialPool().flatMap((c) => [...c.items, ...(c.riders ?? [])]).map((id) => [itemDef(id)!.slot, itemDef(id)!] as const));
  expect([...bySlot.keys()].sort()).toEqual(["face", "head", "ride", "skin", "weapon"]);
  for (const [slot, def] of bySlot) {
    await page.goto(`/?nolanding&tutorial=chest&at=wear&item=${def.id}`);
    await expect(page.locator(".tut-box.on")).toContainText(`Tap your ${def.name} to try it.`, { timeout: 30_000 });
    expect(await page.evaluate(boxOverLight), slot).toEqual([]);
    await page.getByTestId("tut-glow").click();
    await expect(page.locator(".tut-box.on")).toContainText(slot === "ride" ? "There's your pawn riding it." : "There's your pawn wearing it.");
    await expect(page.locator(".tut-stage .locker-item.worn")).toHaveCount(1);
    expect(await page.evaluate(boxOverLight), `${slot}, on`).toEqual([]);
  }
});
