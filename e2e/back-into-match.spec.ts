import { expect, type Page } from "@playwright/test";
import { named, pickMode, test } from "./helpers.ts";

/**
 * Coming back into an online game (packages/app/src/match-wait.tsx; docs/decisions/2026-12-24-back-into-a-match.md): from the app's first
 * frame its own page shows, the board in its place, never the queue or a page with parts missing, however late the code and the answers are.
 */
type Frame = { board: number[] | null; queue: boolean; list: number[] | null; game: boolean };

/** Installed for every load: what each frame drew once the shell (index.html's logo, before the app's script) has gone. */
const record = () => {
  const frames: Frame[] = ((window as unknown as { __back: Frame[] }).__back = []);
  const box = (s: string) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r?.width ? [r.x, r.y, r.width, r.height] : null;
  };
  const frame = () => {
    if (document.getElementById("app")?.firstElementChild && !document.getElementById("shell")) {
      const game = box(".screen.game .board-row > .board-wrap .hb-container");
      frames.push({ board: game ?? box(".mw-board"), queue: !!document.querySelector(".fd-seats, .sq-queue, .fd-home"), list: box(".arena > .tower-side > *"), game: !!game });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

/** Loads the page again with the match's code 0.7 s late and the server's messages `late` ms late: every frame until the game is in. */
async function comesBack(page: Page, late: { ms: number }, how: "reload" | "home") {
  const board = await page.locator(".screen.game .board-row > .board-wrap .hb-container").boundingBox();
  const was = [board!.x, board!.y, board!.width, board!.height];
  if (how === "reload") await page.reload();
  else await page.goto("/?debug");
  const frames = () => page.evaluate(() => (window as unknown as { __back: Frame[] }).__back);
  await expect.poll(async () => (await frames()).filter((f) => f.game).length, { timeout: 30_000 }).toBeGreaterThan(20);
  const all = await frames();
  const at = `${how}, the answers ${late.ms} ms late`;
  expect(all.filter((f) => f.queue).length, `${at}: frames with the queue or home`).toBe(0);
  expect(all.filter((f) => !f.game).length, `${at}: it waited`).toBeGreaterThan(0);
  expect(all.filter((f) => !f.board).length, `${at}: frames without the board`).toBe(0);
  // (Every frame's board where it was before, waiting and in the game, to a pixel.)
  const off = all.filter((f) => f.board!.some((v, i) => Math.abs(v - was[i]!) > 1));
  expect(off.slice(0, 3), `${at}: frames with the board somewhere else than ${was.join(",")}`).toEqual([]);
  // (A computer's list: one box from its first frame.)
  const lists = new Set(all.flatMap((f) => (f.list ? [f.list.map(Math.round).join()] : [])));
  expect(lists.size, `${at}: the list's boxes ${[...lists].join(" | ")}`).toBeLessThanOrEqual(1);
}

async function slowly(page: Page) {
  const late = { ms: 0 };
  await page.context().route(/\/game-screens[^/]*\.js/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 700));
    await r.continue();
  });
  await page.routeWebSocket(/\/ws(\?|$)/, (ws) => {
    const server = ws.connectToServer();
    const open = Date.now() + late.ms;
    server.onMessage((m) => void setTimeout(() => ws.send(m), Math.max(0, open - Date.now())));
  });
  await page.addInitScript(record);
  return late;
}

test("back into a 50 v 50, by a reload and from home: its own page from the first frame, the board in its place", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const late = await slowly(page);
  await named(page, "Backer");
  await page.goto(`/?debug&pool=back-${test.info().project.name}-${test.info().repeatEachIndex}`);
  await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  // (Seated, a reload while it's still filling is still the queue.)
  await expect.poll(() => page.evaluate(() => !!(window as any).match?.myId)).toBe(true);
  await expect(page.locator(".fd-seats")).toBeVisible();
  await page.reload();
  await expect(page.locator(".fd-seats")).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
  for (const ms of [0, 500, 2500]) {
    late.ms = ms;
    await comesBack(page, late, "reload");
  }
  late.ms = 500;
  await comesBack(page, late, "home");
});

test("back into Squads by a reload: its own page from the first frame, the board in its place", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const late = await slowly(page);
  await named(page, "Backer");
  await page.goto("/squads/test/relay?debug");
  await expect(page.locator(".screen.game .board-row > .board-wrap .hb-container")).toBeVisible({ timeout: 60_000 });
  // (Its votes and its round's card gone, the first move due.)
  await expect(page.locator(".sq-status").first()).toContainText(/move/i, { timeout: 90_000 });
  for (const ms of [0, 2500]) {
    late.ms = ms;
    await comesBack(page, late, "reload");
  }
});

test("PLAY answered by something that isn't ours (a bare 500): the app's own line, never the browser's", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/api/play*", (r) => r.fulfill({ status: 500, contentType: "text/plain", body: "no" }));
  await named(page, "Backer");
  await page.goto("/");
  await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(page.getByText("Can't reach HunChess right now. Check your connection, then try again.")).toBeVisible();
  await expect(page.getByText("Unexpected token")).toHaveCount(0);
});
