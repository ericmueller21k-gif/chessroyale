// What the Battle Tower's specs share: the way in, taps in its rooms and a floor's match.
import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { matchScreens, tapInTown, test } from "./helpers.ts";

export const STILLS = process.env.STILLS;
export const moves = (page: Page) => page.evaluate(() => (window as any).match?.boss?.crowdMoves ?? null);
type Floor = { floor: number; mode: string; bosses: string[]; t: number | null; go: number | null; arrow: { to: string; x: number; y: number; a: number } | null } | null;
export const floorNow = (page: Page): Promise<Floor> => page.evaluate(() => (window as any).__towerFloor?.() ?? null);
export const room = (page: Page) => page.locator("canvas.town-shop-canvas");

export async function still(page: Page, name: string) {
  if (!STILLS) return;
  mkdirSync(STILLS, { recursive: true });
  await page.screenshot({ path: `${STILLS}/${name}-${test.info().project.name}.png` });
}

/** playQuiet's options for a move of yours here: the first of these quiet openers the bosses' powers allow (runner), else a quiet one. */
export const A_MOVE = { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3", "b1c3", "e2e3", "d2d3", "c2c3", "h2h3", "a2a3"], timeout: false } as const;

/**
 * Into the tower's lobby from the street (its card's Go in). `fromHome`: from home, as a player comes (Eric's phone, Dec 9): home loads
 * the match's chunk a moment after it shows, so its stylesheets go in before the town's (the order the menu's icons broke in); then Chess
 * Town. (Its code in, `<html data-match-chunk>`, its stylesheets with it: not a file's name, which the build picks. Dec 11: the same
 * stylesheet's file was named after another module once the match's code came in pieces.)
 */
export async function intoTower(page: Page, query = "", fromHome = false) {
  if (fromHome) {
    await page.goto(`/?debug&pace=quick&sky=day${query}`);
    await matchScreens(page);
    await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).click();
  } else await page.goto(`/town?debug&pace=quick&sky=day${query}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room(page)).toHaveAttribute("data-room", "tower");
}

/** A thing in the room tapped (its point as drawn, `__shopAt`) until its card shows. */
export async function tapRoom(page: Page, kind: "keeper" | "aside" | "pass", name: string, part?: "top" | "front") {
  const card = page.getByRole("dialog", { name, exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    // (A door below the room's fixed view (the way down, on a phone) brought into it, as a drag there would.)
    if (kind === "pass" && !(await page.evaluate(([k, p]) => (window as any).__shopAt?.(k, p) ?? null, [kind, part] as const))) {
      await page.evaluate((p) => (window as any).__shopLook?.("pass", p), part);
      await page.waitForTimeout(300);
    }
    const xy = await page.evaluate(([k, p]) => (window as any).__shopAt?.(k, p) ?? null, [kind, part] as const);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv, `${kind} on screen`).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}

/** The floor room of floor `n`, its bosses out and walking in, then its match. */
export async function floorThenMatch(page: Page, n: number, bosses: number) {
  await expect.poll(async () => (await floorNow(page))?.floor ?? null, { timeout: 30_000 }).toBe(n);
  const f = (await floorNow(page))!;
  expect(f.mode).toBe("fight");
  expect(f.bosses).toHaveLength(bosses);
  // (Its number on its walls; its bosses walking out of the elevator: a still mid-walk.)
  await expect.poll(async () => (await floorNow(page))?.t ?? 0, { timeout: 10_000 }).toBeGreaterThan(1200);
  await still(page, `floor-${n}-walk-in`);
  // (This floor's match in play: its bosses the floor's. `window.match` keeps the last match after you leave one (App.tsx sets it,
  // never clears it), so a floor left mid-play read "play" before the next floor's match was even made; main's run on Nov 26
  // (227ad6a, desktop) then measured the board during the intro and caught it swapped for the play screen's, null.)
  const ids = [...f.bosses].sort();
  await expect
    .poll(
      () =>
        page.evaluate((ids) => {
          const m = (window as any).match;
          const b = m?.boss;
          const now: string[] = (b?.side ? b.side.bosses.map((x: { id?: string }) => x.id) : [b?.id]).slice().sort();
          return m?.phase?.kind === "play" && JSON.stringify(now) === JSON.stringify(ids);
        }, ids),
      { timeout: 90_000, message: `floor ${n}'s match (${ids.join(", ")}) in play` },
    )
    .toBe(true);
  await expect(page.locator(".tw-strip, .tw-col-title").first()).toContainText(`Floor ${n}`);
}
