import { expect, type Page } from "@playwright/test";
import { RANKED_1V1, rankView } from "@chessroyale/core";
import { asAdmin, test } from "./helpers.ts";

/**
 * The sizes page and the scenes (Eric, Dec 13: "see every different screen size ... for each different possible thing on a moment's
 * notice"; docs/decisions/2026-12-13-sizes-page.md): /sizes is refused to anyone not an admin; an admin sees every key size of a scene, a
 * phone's frame a touch screen and the sideways tablet's the laptop's frame; a scene opens its screen straight from its address, with no
 * game played and no page error.
 */

/** The page's errors from now on. */
function errorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("/sizes is refused to anyone not an admin", async ({ page }) => {
  await page.goto("/sizes");
  await expect(page.getByText("This page is for admins only.")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("an admin's /sizes: every key size, labeled; phones and tablets touch screens, the sideways tablet the laptop's frame", async ({ page }) => {
  test.skip(test.info().project.name === "phone", "A computer's tool");
  await asAdmin(page);
  await page.goto("/sizes?scene=duel-countdown&theme=light");
  await expect(page.locator(".sz-cell figcaption")).toHaveText([
    "small phone · 360 × 640",
    "phone · 390 × 844",
    "big phone · 430 × 932",
    "tablet · 768 × 1024",
    "tablet across · 1024 × 768",
    "small window · 900 × 700",
    "laptop · 1366 × 768",
    "desktop · 1920 × 1080",
  ]);
  const frame = (i: number) => page.frameLocator(".sz-cell iframe").nth(i);
  // (Each frame's screen drawn: the countdown over the board. Eight games load at once: over 25 s on a slow machine, Dec 31.)
  for (const i of [1, 4, 6]) await expect(frame(i).locator(".dv-sx-timer")).toBeVisible({ timeout: 90_000 });
  const html = (i: number) => frame(i).locator("html");
  await expect(html(1)).toHaveClass(/device-touch/);
  await expect(html(4)).toHaveClass(/tablet-across/);
  await expect(html(6)).not.toHaveClass(/device-touch|tablet-across/);
  await expect(html(1)).toHaveAttribute("data-theme", "light");
});

test("scenes open straight from the address, no page error: an end page, the 1 v 1's countdown, home", async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto("/?scene=boss-win&theme=dark");
  await expect(page.locator(".es-head.es-win")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".es-head .es-title")).toHaveText("Victory!");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.goto("/?scene=duel-countdown");
  await expect(page.locator(".dv-sx-timer")).toBeVisible({ timeout: 20_000 });

  await page.goto("/?scene=home");
  await expect(page).toHaveURL(/\/\?nolanding$/);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 20_000 });
  expect(errors).toEqual([]);
});

/**
 * What the play-through of Dec 21 found on the pages a match ends on (docs/decisions/2026-12-22-play-fixes-layout.md), on the scenes that
 * draw them: on a computer the side menu stays at the window's left edge, where the match had it, with the page in the middle of the rest;
 * the knocked-out card's coins are clear of its XP bar; on the smallest phone the line under "You resigned" is clear of the gear, and
 * Play again and Home come before the tables.
 */
test("the pages a match ends on: the side menu at the window's edge and the page centered beside it; the knocked-out card's coins under its XP bar; a resigned 50 v 50's line clear of the gear, its buttons above the tables; Squads' place said once", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "it opens its own windows");
  test.setTimeout(3 * 60_000);
  const open = async (w: number, h: number, touch: boolean) => (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch })).newPage();
  const scene = async (page: Page, id: string) => {
    await page.goto(`/?scene=${id}&theme=dark`);
    await expect(page.locator(id === "squads-out" ? ".sq-out .es-coin-strip" : ".es-head")).toBeVisible({ timeout: 20_000 });
  };

  const pc = await open(1366, 768, false);
  for (const id of ["crowd-resigned", "crowd-ranked"]) {
    await scene(pc, id);
    for (const [width, height] of [[1280, 800], [1366, 768], [1920, 1080]] as const) {
      await pc.setViewportSize({ width, height });
      const g = await pc.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const side = document.querySelector(".gm-frame > .fd-side")!.getBoundingClientRect();
        const box = document.querySelector(".gm-main > .screen")!.getBoundingClientRect();
        return { left: side.left, off: (box.left + box.right) / 2 - (side.right + document.documentElement.clientWidth) / 2 };
      });
      expect(Math.abs(g.left), `${id}, ${width} px: the menu ${g.left} px in from the edge`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(g.off), `${id}, ${width} px: the page ${g.off} px off the middle of the rest`).toBeLessThanOrEqual(1);
    }
  }

  const phone = await open(360, 640, true);
  await scene(phone, "squads-out");
  const gap = await phone.evaluate(() => document.querySelector(".sq-out .es-coin-strip")!.getBoundingClientRect().top - document.querySelector('.sq-out [data-testid="es-track-xp"]')!.getBoundingClientRect().bottom);
  expect(gap, "the coins under the XP bar").toBeGreaterThanOrEqual(8);
  // (Its buttons' words whole on one row: Dec 22, "Spectate the bracket" took two.)
  for (const width of [320, 360]) {
    await phone.setViewportSize({ width, height: 640 });
    const rows = await phone.locator(".sq-out .fd-btn").evaluateAll((els) =>
      els.map((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return { words: e.textContent, rows: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, cut: e.scrollWidth > e.clientWidth };
      }),
    );
    expect(rows, `${width} px`).toEqual([{ words: "Watch the bracket", rows: 1, cut: false }, { words: "Queue again", rows: 1, cut: false }]);
  }
  await phone.setViewportSize({ width: 360, height: 640 });

  // (Squads' end page says your place once, in its headline.)
  await scene(phone, "squads");
  await expect(phone.locator(".sq-results .es-title")).toHaveText("2nd of 8");
  await expect(phone.locator(".sq-results .es-line")).toHaveText("Rooks");
  await expect(phone.locator(".sq-results > p.muted").first()).toHaveText("You got 1 crate.");
  // (Reloaded there, what you earned shows as it ended, never counted up a second time: Dec 31.)
  await phone.addInitScript(() => {
    const seen: string[] = ((window as any).__es = []);
    new MutationObserver(() => {
      const now = document.querySelector(".sq-results [data-es]")?.getAttribute("data-es");
      if (now && seen.at(-1) !== now) seen.push(now);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-es"] });
  });
  for (const [id, runs] of [["squads", ["wait", "run", "done"]], ["squads&reloaded", ["wait", "done"]]] as const) {
    await phone.goto(`/?scene=${id}&theme=dark`);
    await expect.poll(() => phone.evaluate(() => (window as any).__es), { timeout: 20_000 }).toEqual(runs);
  }

  await scene(phone, "crowd-resigned");
  const end = await phone.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(".left-line")!);
    const gear = document.querySelector(".mm-more")!.getBoundingClientRect();
    const under = [...range.getClientRects()].filter((r) => r.right > gear.left && r.left < gear.right && r.bottom > gear.top && r.top < gear.bottom).length;
    const rewards = document.querySelector(".es-rewards")!.getBoundingClientRect();
    const actions = document.querySelector(".es-screen .actions")!.getBoundingClientRect();
    return { under, below: actions.top - rewards.bottom, buttons: document.querySelectorAll(".es-screen .actions .btn").length };
  });
  expect(end.under, "the line's rows under the gear").toBe(0);
  expect(end.buttons).toBe(2);
  expect(end.below, "Play again and Home right under the rewards").toBeGreaterThanOrEqual(0);
  expect(end.below, "Play again and Home right under the rewards").toBeLessThanOrEqual(24);
});

/**
 * The layout watch's findings 38 and 51 to 54 (docs/decisions/2026-12-22-layout-ends.md), each at the size it failed: the 50 v 50 podium's names
 * whole at 11 px or more (its longest bot names, and sixteen W's, the widest name a player can have, on two rows); the Last Stand card's
 * line broken between its two parts; the tower's longest line clear of the gear; and, on a tablet across, the ended trial in the frame's
 * middle and the ladder no taller than the frame; and the shop's cards on a computer, each one's picture, name and price in its middle.
 */
test("the end pages' words whole and clear on a phone, the ended trial and the ladder inside a sideways tablet's frame, the shop's cards centered (Dec 22)", async ({ browser }) => {
  test.skip(test.info().project.name === "phone", "it opens its own windows");
  const open = async (w: number, h: number) => (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage();
  const phone = await open(360, 640);
  const sizes = [[360, 640], [390, 844]] as const;

  for (const name of ["King's Indian Kip", "Pawn Storm Pete", "W".repeat(16)]) {
    await phone.goto(`/?scene=crowd-ranked&third=${encodeURIComponent(name)}`);
    const third = phone.locator(".pod-3 .pod-name");
    await expect(third).toHaveText(name, { timeout: 20_000 });
    for (const [width, height] of sizes) {
      await phone.setViewportSize({ width, height });
      // (Fitted again once the resize settles.)
      await phone.waitForTimeout(400);
      const n = await third.evaluate((el) => {
        const words = document.createRange();
        words.selectNodeContents(el.querySelector("button")!);
        const rows = [...words.getClientRects()];
        const step = el.parentElement!.getBoundingClientRect();
        return { px: parseFloat(getComputedStyle(el).fontSize), rows: new Set(rows.map((r) => Math.round(r.top))).size, out: Math.max(step.left - Math.min(...rows.map((r) => r.left)), Math.max(...rows.map((r) => r.right)) - step.right), high: el.getBoundingClientRect().height };
      });
      const at = `${name} at ${width} px: ${JSON.stringify(n)}`;
      expect(n.px, at).toBeGreaterThanOrEqual(11);
      expect(n.rows, at).toBe(name.startsWith("WW") ? 2 : 1);
      expect(n.out, at).toBeLessThanOrEqual(0.1);
      expect(n.high, `${at}, inside the name's 22 px`).toBeLessThanOrEqual(22.5);
    }
  }

  await phone.goto("/?scene=boss-win-stand");
  await expect(phone.locator(".ls-card-cost")).toHaveText("your chances 62% → 20%", { timeout: 20_000 });
  const stand = await phone.evaluate(() =>
    [".ls-card-move", ".ls-card-cost"].map((sel) => {
      const words = document.createRange();
      words.selectNodeContents(document.querySelector(sel)!);
      return new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size;
    }),
  );
  expect(stand, "the move and the chances, a row each").toEqual([1, 1]);
  await expect(phone.locator(".ls-card-dot"), "no dot left at the end of the first row").toBeHidden();

  await phone.goto("/?scene=tower-climb-over");
  await expect(phone.getByTestId("es-line")).toHaveText("Floor 22 lost · no lives left", { timeout: 20_000 });
  for (const [width, height] of sizes) {
    await phone.setViewportSize({ width, height });
    const gap = await phone.evaluate(() => {
      const words = document.createRange();
      words.selectNodeContents(document.querySelector('[data-testid="es-line"]')!);
      return words.getBoundingClientRect().top - document.querySelector(".mm-more")!.getBoundingClientRect().bottom;
    });
    expect(gap, `${width} px: the line under the gear's foot`).toBeGreaterThanOrEqual(5);
  }

  // (Dec 24: the Squads page's longest place, its letters counted as the page counts them. The gear lay over its "8".)
  await phone.goto("/?scene=squads");
  await expect(phone.getByTestId("es-title")).toHaveText(/ of 8$/, { timeout: 20_000 });
  for (const [width, height] of sizes) {
    await phone.setViewportSize({ width, height });
    const gap = await phone.evaluate(() => {
      const title = document.querySelector<HTMLElement>('[data-testid="es-title"]')!;
      title.textContent = "3rd–4th of 8";
      title.style.setProperty("--es-n", "12");
      const words = document.createRange();
      words.selectNodeContents(title);
      return document.querySelector(".mm-more")!.getBoundingClientRect().left - words.getBoundingClientRect().right;
    });
    expect(gap, `${width} px: "3rd–4th of 8" clear of the gear`).toBeGreaterThanOrEqual(8);
  }

  const across = await open(1024, 768);
  await across.goto("/?scene=trial-ended");
  await expect(across.locator(".trial-card")).toBeVisible({ timeout: 20_000 });
  const off = await across.evaluate(() => {
    const [card, frame] = [document.querySelector(".trial-card")!, document.documentElement].map((e) => e.getBoundingClientRect());
    return (card!.top + card!.bottom - frame!.top - frame!.bottom) / 2;
  });
  expect(Math.abs(off), "the ended trial in the frame's middle").toBeLessThanOrEqual(1);
  await across.goto("/ladder");
  await expect(across.locator(".fd-page.ld")).toBeVisible({ timeout: 20_000 });
  expect(await across.evaluate(() => document.querySelector(".fd-page.ld")!.getBoundingClientRect().bottom - document.documentElement.getBoundingClientRect().bottom), "the ladder inside the frame").toBeLessThanOrEqual(0.5);

  // (The ladder's biggest numbers, a made-up answer: three and four digits each way clear of the rank's emblem, a top rank's points whole.)
  const small = await open(360, 640);
  const rows = [[1234, 1180], [700, 480], [99, 100]].map(([wins, losses], i) => ({ uid: `x${i}`, name: `Player ${i}`, look: null, place: i + 1, rank: rankView({ games: 99, ladder: 9990 - i, place: i + 1 }, RANKED_1V1), games: wins! + losses!, wins, losses, draws: 0, streak: 2 }));
  await small.route(/\/api\/ladder/, (r) => r.fulfill({ json: { season: 1, mode: "1v1", total: 3, rows, you: null } }));
  await small.goto("/ladder");
  await expect(small.locator(".ld-rec strong").first()).toHaveText("1234 – 1180", { timeout: 20_000 });
  for (const [width, height] of [...sizes, [900, 700], [1366, 768]] as const) {
    await small.setViewportSize({ width, height });
    const seen = await small.locator(".ld-list .ld-row").evaluateAll((els) =>
      els.map((row) => {
        const [rec, rank] = [row.querySelector(".ld-rec strong")!, row.querySelector(".ld-rank")!];
        const words = document.createRange();
        words.selectNodeContents(rec);
        return { gap: words.getBoundingClientRect().left - row.querySelector(".ld-emblem")!.getBoundingClientRect().right, cut: rank.scrollWidth - rank.clientWidth, px: Math.min(...[rec, rank].map((e) => parseFloat(getComputedStyle(e).fontSize))) };
      }),
    );
    expect(seen).toHaveLength(3);
    for (const [i, r] of seen.entries()) {
      const at = `${width} px, row ${i + 1}: ${JSON.stringify(r)}`;
      expect(r.gap, at).toBeGreaterThanOrEqual(4);
      expect(r.cut, at).toBeLessThanOrEqual(0);
      expect(r.px, at).toBeGreaterThanOrEqual(11);
    }
  }

  // (Finding 38: a crate's picture wider than its card's inside pushed the picture, the name and the price 2 to 7 px to the right.)
  const pc = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await pc.goto("/?scene=shop");
  await expect(pc.locator(".shop-card")).toHaveCount(6, { timeout: 20_000 });
  for (const width of [1366, 1240]) {
    await pc.setViewportSize({ width, height: 768 });
    const offs = await pc.locator(".shop-card").evaluateAll((els) =>
      els.flatMap((c) =>
        [".shop-price", ".shop-card-art", "strong"].map((sel) => {
          const [b, r] = [c, c.querySelector(sel)!].map((e) => e.getBoundingClientRect());
          return Math.abs(r!.left + r!.right - b!.left - b!.right) / 2;
        }),
      ),
    );
    expect(Math.max(...offs), `${width} px: the farthest off its card's middle`).toBeLessThanOrEqual(0.5);
  }
});
