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
    // (Infinity: no answer at all.)
    if (late.ms === Infinity) return server.onMessage(() => undefined);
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
  // No answer at all: the page stays as it is and says so, with a way home. Nothing is resigned: opened again, it's back in the match.
  late.ms = Infinity;
  await page.reload();
  const waiting = await page.locator(".mw-board").boundingBox();
  const out = page.getByRole("alert").filter({ hasText: "Can't reach HunChess right now." });
  await expect(out).toBeVisible({ timeout: 15_000 });
  expect(await page.locator(".mw-board").boundingBox()).toEqual(waiting);
  // (Its boxes are another window's once this one changes size: the logo, the way home still there.)
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 60 });
  await expect(page.locator(".fd-splash")).toBeVisible();
  await expect(page.locator(".mw-board")).toHaveCount(0);
  await page.setViewportSize(size);
  await out.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  late.ms = 0;
  await page.reload();
  await expect(page.locator(".screen.game .board-row > .board-wrap .hb-container")).toBeVisible({ timeout: 30_000 });
  // Resigned: loaded again, the board it left never shows.
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("button", { name: "Resign" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Resign" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.waitForTimeout(1500);
  late.ms = 1000;
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
  expect((await page.evaluate(() => (window as unknown as { __back: Frame[] }).__back)).filter((f) => f.board).length, "frames with the board after resigning").toBe(0);
});

test("back into a 1 v 1 on a computer: the side menu waits where it was too", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's side menu");
  test.setTimeout(3 * 60_000);
  const pages: Page[] = [];
  for (const name of ["Ann Back", "Bo Back"]) {
    // (A window wider than the game: its frame stands in the middle, the menu with it.)
    const page = await (await browser.newContext({ ...test.info().project.use, viewport: { width: 1536, height: 730 } })).newPage();
    pages.push(page);
    await named(page, name);
    await page.goto(`/1v1?nolanding&debug&pool=back-${test.info().project.name}-${test.info().repeatEachIndex}`);
  }
  const page = pages[0]!;
  await expect(page.locator(".dv-status")).toContainText(/first move/, { timeout: 60_000 });
  const late = await slowly(page);
  const places = async (board: string) => [await page.locator(".gm-frame > .fd-side").boundingBox(), await page.locator(board).boundingBox()].map((b) => [b!.x, b!.width].map(Math.round));
  const was = await places(".duel-screen .hb-container");
  late.ms = 2500;
  await page.reload();
  await expect(page.locator(".mw-board")).toBeVisible();
  expect(await places(".mw-board"), "the menu and the board, waiting").toEqual(was);
  await expect(page.locator(".duel-screen .hb-container")).toBeVisible({ timeout: 30_000 });
  expect(await places(".duel-screen .hb-container"), "and in the game").toEqual(was);
  for (const p of pages) await p.context().close();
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

test("back to a game that ended meanwhile: it says so, with the way home, and the waiting page goes", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Backer");
  await page.goto("/");
  for (const [path, seat, words] of [
    ["/1v1/ZZZZZ", null, "That game has ended."],
    ["/lobby/ZZZZZ", "brc.lobby.ZZZZZ", "That match has ended."],
    ["/squads/ZZZZZ", "brc.squads.ZZZZZ", "That match has ended."],
  ] as const) {
    // (As if this device had been in it a moment ago.)
    await page.evaluate((seat) => {
      const box = { x: 20, y: 120, w: 320, h: 320 };
      localStorage.setItem("brc.matchPage", JSON.stringify({ code: "ZZZZZ", at: Date.now(), win: `${innerWidth}x${innerHeight} ${document.documentElement.dataset.theme}`, labels: false, board: box, status: null, panels: [] }));
      if (seat) localStorage.setItem(seat, "a-seat");
    }, seat);
    await page.goto(path);
    await expect(page.getByText(words), path).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".match-wait"), path).toHaveCount(0);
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
