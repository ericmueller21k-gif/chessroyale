import { expect, type Page } from "@playwright/test";
import { bossAloneFromHome, chatTyper, named, openBossRaid, pickMode, test } from "./helpers.ts";

/**
 * Coming back into an online game (packages/app/src/match-wait.tsx; docs/decisions/2026-12-24-back-into-a-match.md): from the app's first
 * frame its own page shows, the board in its place, never the queue or a page with parts missing, however late the code and the answers are.
 */
type Frame = { board: number[] | null; queue: boolean; list: number[] | null; game: boolean; /** The way-out card. */ out: boolean; wait: boolean };

/** Installed for every load: what each frame drew once the shell (index.html's logo, before the app's script) has gone. */
const record = () => {
  const frames: Frame[] = ((window as unknown as { __back: Frame[] }).__back = []);
  const box = (s: string) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r?.width ? [r.x, r.y, r.width, r.height] : null;
  };
  const frame = () => {
    if (document.getElementById("app")?.firstElementChild && !document.getElementById("shell")) {
      const game = box(".screen.game .board-row > .board-wrap .hb-container, .duel-screen .hb-container");
      frames.push({ board: game ?? box(".mw-board"), queue: !!document.querySelector(".fd-seats, .sq-queue, .fd-home"), list: box(".arena > .tower-side > .tower"), game: !!game, out: !!document.querySelector(".mw-out"), wait: !!document.querySelector(".match-wait, .fd-splash") });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

/** Where `selector` is, once it's there: found and measured in one step (a locator's boundingBox is two, and null if a screen is swapped between them). */
async function boxOf(page: Page, selector: string): Promise<number[]> {
  const box = await page.waitForFunction((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r?.width ? [r.x, r.y, r.width, r.height] : null;
  }, selector);
  return (await box.jsonValue())!;
}

/** Loads the page again with the match's code 0.7 s late and the server's messages `late` ms late: every frame until the game is in. */
async function comesBack(page: Page, late: { ms: number }, how: "reload" | "home") {
  const was = await boxOf(page, ".screen.game .board-row > .board-wrap .hb-container");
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
  if (lists.size) expect(all.filter((f) => f.game && !f.list).length, `${at}: frames with the game's board and not the list`).toBe(0);
}

async function slowly(page: Page) {
  // (`held`: from now on the server hears this page, and nothing it says gets back.)
  const late = { ms: 0, held: false };
  await page.context().route(/\/game-screens[^/]*\.js/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 700));
    await r.continue();
  });
  await page.routeWebSocket(/\/ws(\?|$)/, (ws) => {
    const server = ws.connectToServer();
    const open = Date.now() + late.ms;
    // (Infinity: no answer at all.)
    if (late.ms === Infinity) return server.onMessage(() => undefined);
    server.onMessage((m) => late.held || void setTimeout(() => ws.send(m), Math.max(0, open - Date.now())));
  });
  await page.addInitScript(record);
  return late;
}

/** Resigns, and loads the page again before the server has answered: the empty board of the game it left never shows. */
async function resignsAndReloads(page: Page, late: { ms: number; held: boolean }, at: string) {
  late.held = true;
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign|Leave/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.reload();
  late.held = false;
  await expect.poll(() => page.evaluate(() => (window as unknown as { __back: Frame[] }).__back.length)).toBeGreaterThan(60);
  const frames = await page.evaluate(() => (window as unknown as { __back: Frame[] }).__back);
  expect(frames.filter((f) => f.board && !f.game).length, `${at}: frames with the empty board after resigning`).toBe(0);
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
  const waiting = await boxOf(page, ".mw-board");
  const out = page.getByRole("alert").filter({ hasText: "Can't reach HunChess right now." });
  await expect(out).toBeVisible({ timeout: 15_000 });
  expect(await boxOf(page, ".mw-board")).toEqual(waiting);
  // (Its boxes are another window's once this one changes size: the logo, the way home still there.)
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 60 });
  await expect(page.locator(".fd-splash")).toBeVisible();
  await expect(page.locator(".mw-board")).toHaveCount(0);
  await page.setViewportSize(size);
  await out.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  // (And loaded again in a window of another size, so the logo from the start: the page's loading cover goes as the way home comes, never over it: Dec 30.)
  await page.setViewportSize({ width: size.width, height: size.height - 60 });
  await page.reload();
  await expect(out).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#shell")).toHaveCount(0);
  await expect(page.locator(".fd-splash")).toBeVisible();
  await out.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await page.setViewportSize(size);
  late.ms = 0;
  await page.reload();
  await expect(page.locator(".screen.game .board-row > .board-wrap .hb-container")).toBeVisible({ timeout: 30_000 });
  late.ms = 1000;
  await resignsAndReloads(page, late, "50 v 50");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
});

test("a 1 v 1 being played, the app opened at its front page: back into the game; over or resigned, plain home", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const board = ".duel-screen .hb-container";
  const [a, b] = await Promise.all(["Ann Back", "Bo Back"].map(async (name) => {
    const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await named(page, name);
    return page;
  }));
  const meet = async (page: Page, n: number) => {
    for (const p of [page, other]) await p.goto(`/1v1?nolanding&debug&pool=front-${n}-${test.info().repeatEachIndex}`);
    await expect(page.locator(".dv-status")).toContainText(/first move/, { timeout: 60_000 });
    return page.evaluate(() => location.pathname);
  };
  const isHome = async (page: Page) => {
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".match-wait")).toHaveCount(0);
    await expect(page.getByText("That game has ended.")).toHaveCount(0);
    expect(await page.evaluate(() => location.pathname)).toBe("/");
  };
  let [page, other] = [a!, b!];
  const code = await meet(page, 1);
  // (You're Black, never by chance: until the server's welcome this device takes itself for White.)
  if ((await page.evaluate(() => (window as any).duel.snapshot().you)) === "w") [page, other] = [other, page];
  const context = page.context();
  // (Both have moved: a game nobody begins ends by itself.)
  for (const [p, uci, n] of [[other, "e2e4", 1], [page, "e7e5", 2]] as const) {
    await p.evaluate((m) => (window as any).duel.move(m), uci);
    for (const q of [page, other]) await expect.poll(() => q.evaluate(() => (window as any).duel.snapshot().moves.length)).toBe(n);
  }
  // Your phone died: PLAY on another device, which knows nothing of the game, goes back into it (Dec 24).
  const phone2 = await (await browser.newContext({ ...test.info().project.use, storageState: { cookies: await context.cookies(), origins: [] } })).newPage();
  await phone2.goto(`/?nolanding&debug&pool=front-1-${test.info().repeatEachIndex}`);
  await pickMode(phone2, "1 v 1");
  await phone2.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect.poll(() => phone2.evaluate(() => (window as any).duel?.snapshot().moves), { timeout: 20_000 }).toEqual(["e2e4", "e7e5"]);
  expect(await phone2.evaluate(() => location.pathname)).toBe(code);
  await phone2.context().close();
  const late = await slowly(page);
  // Home from the page nothing answers, then the app opened again. (A 50 v 50's older seat on this device: the newest game wins.)
  late.ms = Infinity;
  await page.reload();
  await page.getByRole("alert").getByRole("button", { name: "Home", exact: true }).click({ timeout: 15_000 });
  await isHome(page);
  await page.evaluate(() => {
    localStorage.setItem("brc.current", "ZZZZZ");
    localStorage.setItem("brc.lobby.ZZZZZ", "a-seat");
  });
  // (A slow server that answers bit by bit, 5 s in all: never the card, which counts from its last word.)
  late.ms = 2500;
  await page.route(/\/api\/1v1\/game\/[A-Z2-9]{5}$/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 2500));
    await r.continue();
  });
  await page.goto("/?nolanding&debug");
  await expect(page.locator(board)).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => location.pathname)).toBe(code);
  const seen = await page.evaluate(() => (window as unknown as { __back: Frame[] }).__back);
  expect(seen.filter((f) => f.out).length, "frames with the way-out card").toBe(0);
  expect(seen.filter((f) => f.queue).length, "frames with home").toBe(0);
  // The app closed, and opened at its front page.
  await page.close();
  page = await context.newPage();
  await page.goto("/?nolanding&debug");
  await expect(page.locator(board)).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => location.pathname)).toBe(code);
  // Closed again, and the other player resigns meanwhile: home, with no note.
  await page.close();
  const resign = async (p: Page) => {
    await p.getByRole("button", { name: "Match options" }).click();
    await p.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign|Leave/ }).click();
    await p.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
    await expect.poll(() => p.evaluate(() => !!(window as any).duel?.snapshot().end)).toBe(true);
  };
  await resign(other);
  page = await context.newPage();
  await page.goto("/?nolanding&debug");
  await isHome(page);
  // You resign yourself (and load the game again before the server answers): home too.
  await meet(page, 2);
  const slow = await slowly(page);
  await page.reload();
  await expect(page.locator(".dv-status")).toContainText(/move/, { timeout: 30_000 });
  slow.ms = 4000;
  await resignsAndReloads(page, slow, "1 v 1");
  // (Nobody was just found: its waiting page leaves the words out and keeps their two lines' room, then the end page comes.)
  const finding = page.locator(".dv-st-finding");
  await expect(finding).toHaveText("");
  expect(await finding.evaluate((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(2.39);
  await page.screenshot({ path: test.info().outputPath("resigned-waiting.png") });
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 20_000 });
  await page.goto("/?nolanding&debug");
  await isHome(page);
  for (const p of [page, other]) await p.context().close();
});

test("a game kept to go back into, and an account that doesn't load: home as soon as without one; come late, back in only if nothing was started", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const [a, b] = await Promise.all(["Ann Late", "Bo Late"].map(async (name) => {
    const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await named(page, name);
    await page.goto(`/1v1?nolanding&debug&pool=late-${test.info().repeatEachIndex}`);
    return page;
  }));
  for (const p of [a!, b!]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 60_000 });
  const white = (await a!.evaluate(() => (window as any).duel.snapshot().you)) === "w";
  for (const [p, uci, n] of [[white ? a! : b!, "e2e4", 1], [white ? b! : a!, "e7e5", 2]] as const) {
    await p.evaluate((m) => (window as any).duel.move(m), uci);
    for (const q of [a!, b!]) await expect.poll(() => q.evaluate(() => (window as any).duel.snapshot().moves.length)).toBe(n);
  }
  const context = a!.context();
  const kept = (await a!.evaluate(() => localStorage.getItem("brc.1v1.current")))!;
  expect(kept).toContain("code");
  await a!.close();
  const play = (page: Page) => page.getByRole("button", { name: "PLAY", exact: true });
  // Opened at the front page, more than 2 minutes on (no waiting page left), with the game's servers as `api` has them.
  const open = async (api: "offline" | "silent", keys: Record<string, string> = { "brc.1v1.current": kept }) => {
    const page = await context.newPage();
    let answer = () => {};
    const answered = new Promise<void>((ok) => (answer = ok));
    await page.route(/\/api\//, async (r) => {
      if (api === "offline") return r.abort();
      await answered;
      await r.continue().catch(() => undefined);
    });
    await page.addInitScript((k) => {
      for (const key of ["brc.matchPage", "brc.1v1.current", "brc.current", "brc.squads.current"]) localStorage.removeItem(key);
      for (const [key, v] of Object.entries(k)) localStorage.setItem(key, v);
    }, keys);
    await page.goto("/?nolanding&debug");
    return { page, answer };
  };
  // (A 50 v 50's or a raid's seat the same.)
  for (const api of ["offline", "silent"] as const)
    for (const keys of [undefined, { "brc.current": "ZZZZZ", "brc.lobby.ZZZZZ": "a-seat" }]) {
      const { page } = await open(api, keys);
      await expect(play(page), `${api}, ${keys ? "a 50 v 50" : "a 1 v 1"} kept: home`).toBeVisible({ timeout: 10_000 });
      await page.close();
    }
  // A battle against a boss started by then, or another page open: it stays, and the 1 v 1 is still kept for the next time.
  for (const to of ["battle", "settings"]) {
    const { page, answer } = await open("silent");
    const on = to === "battle" ? page.locator(".screen.game .hb-container").first() : page.getByRole("heading", { name: "Settings" });
    await expect(play(page)).toBeVisible({ timeout: 10_000 });
    if (to === "battle") await bossAloneFromHome(page);
    else await page.getByRole("button", { name: "Settings", exact: true }).first().click();
    await expect(on).toBeVisible({ timeout: 30_000 });
    await Promise.all([page.waitForResponse((r) => r.url().includes("/api/me") && r.ok(), { timeout: 20_000 }), answer()]);
    await page.waitForTimeout(2_000);
    await expect(on).toBeVisible();
    await expect(page.locator(".duel-screen")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("brc.1v1.current"))).toBe(kept);
    await page.close();
  }
  // Home and nothing started: the account comes, and it's back in the game.
  const idle = await open("silent");
  await expect(play(idle.page)).toBeVisible({ timeout: 10_000 });
  idle.answer();
  await expect(idle.page.locator(".duel-screen .hb-container")).toBeVisible({ timeout: 20_000 });
  for (const p of [idle.page, b!]) await p.context().close();
});

test("a raid with others and Squads, resigned and loaded again before the server answers: the board it left never shows", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const late = await slowly(page);
  await named(page, "Leaver");
  await page.goto(`/?debug&pool=leave-${test.info().repeatEachIndex}`);
  await openBossRaid(page);
  await page.getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind), { timeout: 90_000 }).toBe("play");
  late.ms = 1000;
  await resignsAndReloads(page, late, "a raid");
  late.ms = 0;
  await page.goto("/squads/test/relay?debug");
  await expect(page.locator(".sq-status").first()).toContainText(/move/i, { timeout: 90_000 });
  late.ms = 1000;
  await resignsAndReloads(page, late, "Squads");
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
  const places = async (board: string) => [await boxOf(page, ".gm-frame > .fd-side"), await boxOf(page, board)].map(([x, , width]) => [x!, width!].map(Math.round));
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
  test.setTimeout(5 * 60_000);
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
  // On into the next round, its matches coming one by one: the waiting page never comes back.
  const frames = () => page.evaluate(() => (window as unknown as { __back: Frame[] }).__back);
  const before = (await frames()).length;
  await page.getByRole("button", { name: "Next round" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).squads.lobby.bracket.some((b: { round: number; state: string }) => b.round === 1 && b.state === "playing")), { timeout: 90_000 }).toBe(true);
  await page.waitForTimeout(500);
  expect((await frames()).slice(before).filter((f) => f.wait).length, "frames waiting, a round later").toBe(0);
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
    // (The 1 v 1's own page: its Home is a button's height, never the rest of the screen, Eric's iPhone, Dec 28. The others go home with a notice.)
    if (path.startsWith("/1v1/")) expect((await page.locator(".dv-gone > .btn").boundingBox())!.height, "Home's height").toBeLessThanOrEqual(60);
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

/**
 * A phone put to sleep and woken, for the page under test: its own clock (`performance.now`) stands still while it sleeps, and what the
 * server says meanwhile lands all at once as it wakes. `down`: the frames that said "Reconnecting…"; `made`: the sockets opened to the match;
 * `syncs`: the times it asked for the match afresh on the socket it had (Squads).
 */
async function sleeper(page: Page, socket: RegExp) {
  const held: (() => void)[] = [];
  const s = { asleep: false, made: 0, syncs: 0 };
  await page.routeWebSocket(socket, (ws) => {
    s.made++;
    const server = ws.connectToServer();
    ws.onMessage((m) => {
      if (/"t":"sync"/.test(String(m))) s.syncs++;
      server.send(m);
    });
    server.onMessage((m) => (s.asleep ? void held.push(() => ws.send(m)) : ws.send(m)));
  });
  await page.addInitScript(() => {
    const w = window as any;
    const real = performance.now.bind(performance);
    let [lag, stopped, state] = [0, null as number | null, "visible"];
    performance.now = () => stopped ?? real() - lag;
    const raf = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf(() => cb(performance.now()));
    Object.defineProperty(document, "visibilityState", { get: () => state });
    Object.defineProperty(document, "hidden", { get: () => state === "hidden" });
    w.__down = 0;
    const look = () => {
      if (document.body?.innerText.includes("Reconnecting…")) w.__down++;
      raf(look);
    };
    raf(look);
    w.__show = (on: boolean) => {
      if (on) lag = real() - stopped!;
      stopped = on ? null : performance.now();
      state = on ? "visible" : "hidden";
      document.dispatchEvent(new Event("visibilitychange"));
    };
  });
  return {
    get made() {
      return s.made;
    },
    get syncs() {
      return s.syncs;
    },
    async sleep(ms: number) {
      s.asleep = true;
      await page.evaluate(() => (window as any).__show(false));
      await page.waitForTimeout(ms);
    },
    /** Messages waiting for the sleeping phone. */
    get waiting() {
      return held.length;
    },
    async wake() {
      s.asleep = false;
      const late = held.splice(0);
      for (const send of late) send();
      await page.evaluate(() => (window as any).__show(true));
      return late.length;
    },
    down: () => page.evaluate(() => (window as any).__down as number),
  };
}

/** The furthest apart two players' clocks are, over the deadlines both have (`null`: none in common yet). Both pages run on this computer's time. */
const apart = async (a: Page, b: Page, ends: () => Record<string, number>): Promise<number | null> => {
  const [x, y] = await Promise.all([a.evaluate(ends), b.evaluate(ends)]);
  const both = Object.keys(x).filter((k) => k in y);
  return both.length ? Math.max(...both.map((k) => Math.abs(x[k]! - y[k]!))) : null;
};

/** Two players into one match by PLAY, the first of them the one whose phone sleeps. */
async function twoIn(page: Page, other: Page, mode: "50 v 50" | "Squads", pool: string) {
  for (const [p, name] of [[page, "Ann Wake"], [other, "Bo Wake"]] as const) {
    await named(p, name);
    await p.goto(`/?nolanding&debug&afk=0&pool=${pool}`);
  }
  await chatTyper(page);
  for (const p of [page, other]) {
    await pickMode(p, mode);
    await p.getByRole("button", { name: "PLAY", exact: true }).click();
  }
}

test("a phone asleep in a 50 v 50 wakes: its clock is the other player's, nothing says Reconnecting, and what you were doing is still there", async ({ page, browser }) => {
  test.setTimeout(4 * 60_000);
  const other = await (await browser.newContext({ ...test.info().project.use })).newPage();
  const phone = await sleeper(page, /\/ws(\?|$)/);
  await twoIn(page, other, "50 v 50", `wake-${test.info().project.name}-${test.info().repeatEachIndex}`);
  const ends = () => {
    const phase = (window as any).match?.phase;
    return (phase?.kind === "play" || phase?.kind === "watching" ? { [phase.board.fen]: phase.deadline } : {}) as Record<string, number>;
  };
  await expect.poll(() => apart(page, other, ends), { timeout: 90_000 }).not.toBeNull();
  // (A chat line half typed, on a computer, where the chat is beside the board; the way out asked, and left open.)
  const typed = test.info().project.name === "desktop" ? page.locator(".qchat-side").getByRole("textbox") : null;
  await typed?.fill("Castle and th");
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /Resign|Leave/ }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  const made = phone.made;
  // Looking away and back quickly, again and again: the same socket.
  for (let i = 0; i < 6; i++) {
    await phone.sleep(150);
    await phone.wake();
  }
  expect(phone.made, "sockets after quick looks away").toBe(made);
  // Asleep as a turn begins, and awake 2 s into it: that turn's clock is the one a late message used to set.
  await phone.sleep(6_000);
  const turn = async () => Object.keys(await other.evaluate(ends))[0];
  const was = await turn();
  await expect.poll(async () => ![was, undefined].includes(await turn()), { timeout: 60_000, intervals: [100] }).toBe(true);
  await page.waitForTimeout(2_000);
  expect(await phone.wake(), "messages that waited for the phone").toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await expect.poll(() => apart(page, other, ends), { timeout: 20_000, intervals: [100] }).not.toBeNull();
  expect(await apart(page, other, ends), "ms between the two clocks").toBeLessThanOrEqual(250);
  await page.waitForTimeout(2_000);
  expect(phone.made, "one socket for one waking").toBe(made + 1);
  expect(await phone.down(), "frames that said Reconnecting…").toBe(0);
  await expect(page.getByRole("alertdialog")).toBeVisible();
  if (typed) await expect(typed).toHaveValue("Castle and th");
  await other.context().close();
});

test("a phone asleep in Squads wakes: it asks for the match afresh, once, on the same socket; its clocks are the other player's, and nothing says Reconnecting", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(6 * 60_000);
  const other = await (await browser.newContext({ ...test.info().project.use })).newPage();
  const phone = await sleeper(page, /\/api\/squads\/(?!party).*\/ws/);
  await twoIn(page, other, "Squads", `wake-sq-${test.info().repeatEachIndex}`);
  const ends = () => {
    const all: Record<string, number> = {};
    for (const m of (window as any).squads?.matches.values() ?? []) for (const d of (m.state === "half" && m.current?.duties) || []) all[`${m.key}/${m.current.seq}/${d.board}`] = d.deadline;
    return all;
  };
  await expect.poll(() => apart(page, other, ends), { timeout: 180_000 }).not.toBeNull();
  const { made, syncs } = phone;
  expect(made).toBeGreaterThan(0);
  await phone.sleep(7_000);
  // (A quiet match can go longer than that without a word: asleep till the server has said something.)
  await expect.poll(() => phone.waiting, { message: "messages that waited for the phone", timeout: 45_000 }).toBeGreaterThan(0);
  await phone.wake();
  await page.waitForTimeout(1_000);
  await expect.poll(() => apart(page, other, ends), { timeout: 60_000 }).not.toBeNull();
  expect(await apart(page, other, ends), "ms between the two clocks").toBeLessThanOrEqual(250);
  await page.waitForTimeout(2_000);
  expect(phone.made, "the same socket").toBe(made);
  expect(phone.syncs, "the match asked for afresh, once").toBe(syncs + 1);
  expect(await phone.down(), "frames that said Reconnecting…").toBe(0);
  await other.context().close();
});
