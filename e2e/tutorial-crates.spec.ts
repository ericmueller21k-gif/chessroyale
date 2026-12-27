import { expect, type Page } from "@playwright/test";
import { crateDef, itemDef, tutorialPool } from "@chessroyale/core";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { asServerAdmin, localSql, test } from "./helpers.ts";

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
  await expect(page.locator('.tut-root[data-step="leave"][data-state="line"]')).toBeVisible({ timeout: 40_000 });
  await expect(async () => {
    if (await layer(page).count()) return;
    await page.mouse.click(12, 300);
    expect(await layer(page).count()).toBe(1);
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

test("a finished part's crate opens by itself and the first one leads to the walk, which puts its item on; the next part's leads straight to its end card", async ({ page }) => {
  const id = await account(page);
  await finishDuel(page);
  // (No tap from here to the item.)
  await expect(page.getByTestId("crate-bonus")).toContainText("Free crate!");
  await expect(page.getByTestId("crate-bonus")).toContainText(crateDef("winter-1")!.name.split(" · ")[0]!);
  const go = layer(page).getByRole("button", { name: "▶ Go to your locker" });
  await expect(go).toBeVisible({ timeout: 25_000 });
  await expect(layer(page).getByText("Not tradeable")).toBeVisible();
  await expect(layer(page).getByRole("button")).toHaveCount(1);
  const name = (await layer(page).locator(".reveal-name").textContent())!;
  await go.click();
  const { seen, covered } = await walked(page);
  // (`quick`: its lights come on at once.)
  expect(seen.filter((s) => s !== "lights")).toEqual(["opening", "locker", "slots", "wear", "worn", "off", "keep", "find"]);
  expect(covered, name).toEqual([]);
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  await expect(page.getByTestId("tut-end").getByRole("button", { name: "Next: Boss Battle" })).toBeVisible();
  // (It's really yours, and really on.)
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker" }).click();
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
  await expect(page.getByText("Let me show you around your locker.").first()).toBeVisible({ timeout: 15_000 });
});

test("the crate's answer is lost: the card says where it waits, the part still ends, and the list opens it with the same item @phone-only", async ({ page }) => {
  await account(page);
  let lost: { item?: { id: string } } = {};
  await page.route("**/api/locker/open", async (route) => {
    lost = (await (await route.fetch()).json()) as typeof lost;
    await route.abort();
  }, { times: 1 });
  await finishDuel(page);
  await expect(page.locator(".cox-status.error")).toHaveText("We couldn't open it right now. It's waiting for you in your list of tutorials.");
  await layer(page).getByRole("button", { name: "OK" }).click();
  await expect(page.getByTestId("tut-end")).toContainText("Tutorial: 1 of 5");
  await list(page);
  await expect(page.locator('li[data-part="duel"]')).toContainText("Your free crate is waiting.");
  await expect(page.getByTestId("tutorials-walk")).toBeDisabled();
  const again = page.waitForResponse("**/api/locker/open");
  await row(page, "duel").click();
  expect(((await (await again).json()) as typeof lost).item).toEqual(lost.item);
  await layer(page).getByRole("button", { name: "▶ Go to your locker" }).click({ timeout: 30_000 });
  await expect(walk(page)).toHaveCount(1, { timeout: 15_000 });
  await list(page);
  await expect(row(page, "duel")).toHaveText("Play again");
  await expect(page.getByTestId("tutorials-walk")).toBeEnabled();
});

test("the tutorials' list is whole on every key size with crates waiting, and so are the odds over it", async ({ page }) => {
  await account(page, "crowd", "boss");
  await list(page);
  await expect(row(page, "crowd")).toHaveText("Open crate");
  await page.locator(".tl-card").evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  for (const { name, width, height } of [{ name: "the smallest phone", width: 320, height: 568 }, ...KEY_SIZES]) {
    await page.setViewportSize({ width, height });
    const card = page.locator(".tl-card");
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
    const before = await card.boundingBox();
    await page.getByTestId("tutorials-odds").click();
    const odds = page.getByRole("dialog", { name: "Free crate odds" });
    await expect(odds).toContainText("each equally likely");
    await expect.poll(() => out(".tl-odds-pop, .tl-odds-pop li, .tl-odds-pop button"), { message: `${name}: the odds` }).toEqual([]);
    // (Escape closes the odds alone.)
    await page.keyboard.press("Escape");
    await expect(odds).toHaveCount(0);
    expect(await card.boundingBox(), name).toEqual(before);
  }
});

test("the walk works for an item of any slot: he names it, it goes on, and his box is clear of it", async ({ page }) => {
  // (Every item one of these crates can give, its rider's rides too: one for each slot.)
  const bySlot = new Map(tutorialPool().flatMap((c) => [...c.items, ...(c.riders ?? [])]).map((id) => [itemDef(id)!.slot, itemDef(id)!] as const));
  expect([...bySlot.keys()].sort()).toEqual(["face", "head", "ride", "skin", "weapon"]);
  for (const [slot, def] of bySlot) {
    await page.goto(`/?nolanding&tutorial=chest&at=wear&item=${def.id}`);
    await expect(page.locator(".tut-box.on")).toContainText(`Let's try your ${def.name}.`, { timeout: 30_000 });
    expect(await page.evaluate(boxOverLight), slot).toEqual([]);
    await page.getByTestId("tut-glow").click();
    await expect(page.locator(".tut-box.on")).toContainText(slot === "ride" ? "There's your pawn riding it." : "There's your pawn wearing it.");
    await expect(page.locator(".tut-stage .locker-item.worn")).toHaveCount(1);
    expect(await page.evaluate(boxOverLight), `${slot}, on`).toEqual([]);
  }
});
