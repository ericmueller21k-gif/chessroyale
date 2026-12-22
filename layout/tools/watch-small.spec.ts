import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { bossAloneFromHome, localSql, named, openBossRaid, pickMove, submitMove, tapInTown, test } from "../../e2e/helpers.ts";
import { phase, yourMove } from "../../e2e/boss-battle.ts";
import { THEME, type Viewport, viewportContext } from "./nine.ts";
/**
 * A raid and a tower party of four, from the banner through a pick to the next turn, in the small computer windows (900 to 1023 px wide, at
 * several heights) and on the narrow phones; the clerk's lobby too. Each picture has its boxes: what passes the window, what lies over what.
 * WATCH_FLOOR=12 for the party's floor. STILLS_OUT, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const FLOOR = Number(process.env.WATCH_FLOOR ?? 1);
test.describe.configure({ mode: "parallel" });
const at = (width: number, height: number, phone = false): Viewport => ({ id: `${width}x${height}`, label: `${width}×${height}`, width, height, scale: phone ? 3 : 1, phone });
const WINDOWS = [at(900, 700), at(960, 700), at(1023, 700), at(900, 600), at(900, 640), at(960, 950), at(1023, 768), at(1024, 768)];
const PHONES = [at(360, 640, true), at(390, 844, true), at(430, 932, true)];

const boxes = (page: Page) =>
  page.evaluate(() => {
    const NAMES: Record<string, string> = { board: ".board-row > .board-wrap", card: ".boss-card, .boss-stage", moves: ".mv-side", status: ".boss-dock .dk-text", king: ".boss-dock .gk-canvas", words: ".gk-bubble", pawn: ".pawn-unit, .dock-pawn, .you-pawn", list: ".mini-tower", chat: ".qchat", send: ".qtype-send", type: ".qtype input", title: ".tw-strip-top, .tw-col-title", hearts: ".tw-match-lives", place: ".hud-place, .hud-rank", gear: "[aria-label^='Settings'], .gear", banner: ".fight-banner", clerk: ".sh-bubble" };
    const r: Record<string, number[]> = {};
    for (const [k, s] of Object.entries(NAMES)) {
      const e = [...document.querySelectorAll(s)].find((x) => { const b = x.getBoundingClientRect(); return b.width > 1 && b.height > 1; });
      if (e) { const b = e.getBoundingClientRect(); r[k] = [b.left, b.top, b.right, b.bottom].map((n) => Math.round(n)); }
    }
    const over: string[] = [];
    const keys = Object.keys(r).filter((k) => !["banner", "card"].includes(k));
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const [a, b] = [r[keys[i]!]!, r[keys[j]!]!];
      const w = Math.min(a[2]!, b[2]!) - Math.max(a[0]!, b[0]!), h = Math.min(a[3]!, b[3]!) - Math.max(a[1]!, b[1]!);
      if (w > 1 && h > 1 && !["chat/send", "chat/type", "words/king"].includes(`${keys[i]}/${keys[j]}`)) over.push(`${keys[i]}/${keys[j]} ${w}x${h}`);
    }
    const out = Object.entries(r).filter(([, b]) => b[0]! < 0 || b[1]! < 0 || b[2]! > innerWidth || b[3]! > innerHeight).map(([k, b]) => `${k} ${b}`);
    const cut = [...document.querySelectorAll<HTMLElement>(".under-board *, .mini-tower *, .tw-strip *, .boss-dock .dk-text *")].filter((e) => !e.children.length && e.textContent?.trim() && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent!.trim().slice(0, 30)).slice(0, 8);
    return { r, over, out, cut, scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight] };
  });

/** WATCH_GRID="1100x800,1200x800,…": one match, measured at each of these windows and nothing else (a picture of each). */
const GRID = process.env.WATCH_GRID?.split(",").map((s) => s.split("x").map(Number) as [number, number]);

async function turn(page: Page, name: string, v: Viewport, sizes: readonly Viewport[]) {
  const out: Record<string, unknown> = {};
  if (GRID) {
    await yourMove(page, { timeout: 120_000 });
    for (const [width, height] of GRID) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/${name}-grid--${width}x${height}.png`, scale: "css" });
      out[`${width}x${height}`] = await boxes(page);
    }
    writeFileSync(`${OUT}/${name}--grid.json`, JSON.stringify(out, null, 1));
    return;
  }
  const shot = async (tag: string, s = v) => {
    await page.screenshot({ path: `${OUT}/${name}-${tag}--${s.id}.png`, scale: "css" });
    out[`${tag} ${s.id}`] = await boxes(page);
  };
  // The first banner of the match, as it stands.
  if (await page.locator(".fight-banner").first().waitFor({ state: "visible", timeout: 60_000 }).then(() => true, () => false)) {
    await page.waitForTimeout(500);
    await shot("banner");
  }
  await yourMove(page, { timeout: 120_000 });
  await page.waitForTimeout(700);
  await shot("play");
  for (const s of sizes.slice(1)) {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.waitForTimeout(500);
    await shot("play", s);
  }
  await page.setViewportSize({ width: v.width, height: v.height });
  await yourMove(page, { timeout: 120_000 });
  const type = page.locator(".qtype input").first();
  if (await type.isVisible().catch(() => false)) {
    await type.fill("Castle now, then look at the long diagonal before you take that pawn, please");
    await page.waitForTimeout(200);
    await shot("typing");
    await type.press("Enter");
  }
  const s = await page.evaluate(() => {
    const m = (window as any).match;
    return { fen: m.phase.board.fen as string, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null };
  });
  await submitMove(page, pickMove(s.fen, { allowed: s.allowed }), s.fen).catch(() => undefined);
  await page.waitForTimeout(500);
  await shot("picked");
  for (const kind of ["reveal", "boss"]) {
    if (await expect.poll(() => phase(page), { timeout: 90_000, intervals: [100] }).toBe(kind).then(() => true, () => false)) {
      await page.waitForTimeout(700);
      await shot(kind);
    }
  }
  await yourMove(page, { timeout: 120_000 });
  await page.waitForTimeout(500);
  await shot("next");
  await page.evaluate(() => (window as any).match.callKing?.(true)).catch(() => undefined);
  if (await page.locator(".king-cut").waitFor({ state: "visible", timeout: 25_000 }).then(() => true, () => false)) {
    await page.waitForTimeout(900);
    await shot("strike");
  }
  writeFileSync(`${OUT}/${name}--${v.id}.json`, JSON.stringify(out, null, 1));
}

async function fresh(browser: Browser, v: Viewport) {
  const page = await (await viewportContext(browser, v)).newPage();
  page.setDefaultTimeout(30_000);
  await named(page, "Bartholomew Longname");
  await page.goto("/?nolanding&debug");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  return page;
}

// (WATCH_GRID only: a boss battle alone, for the same measures.)
if (GRID)
  test(`alone (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000);
    const page = await fresh(browser, WINDOWS[0]!);
    await page.goto("/?nolanding&debug&clock=1500&boss=clown");
    await bossAloneFromHome(page);
    await turn(page, "sw-alone", WINDOWS[0]!, []);
    await page.context().close();
  });
// (A grid's party starts from a laptop's window: at 900 px main's town chat covers the clerk, finding 4.)
const CASES = [[GRID ? at(1366, 768) : WINDOWS[0]!, WINDOWS], [WINDOWS[4]!, [WINDOWS[4]!]], [WINDOWS[2]!, [WINDOWS[2]!]], [PHONES[0]!, PHONES], [PHONES[1]!, [PHONES[1]!]]] as const;
for (const [v, sizes] of CASES) {
  test(`raid on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(6 * 60_000);
    const page = await fresh(browser, v);
    await page.goto("/?nolanding&debug&clock=60");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).click();
    await turn(page, "sw-raid", v, sizes);
    await page.context().close();
  });
  test(`party on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(8 * 60_000);
    const page = await fresh(browser, v);
    // (One of the local test server's own made-up admin addresses (playwright.config.ts, ADMINS), one a case: an admin may add bots to a party.)
    const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
    const spot = [["tower-party", "phone"], ["tower-party", "desktop"], ["battle-tower", "phone"], ["battle-tower", "desktop"], ["claw", "phone"]][CASES.findIndex(([c]) => c === v)]!;
    const email = `ops-admin-${spot[0]}-${spot[1]}@e2e.test`;
    await localSql(page, "UPDATE users SET email = NULL WHERE email = ?", email);
    await localSql(page, "UPDATE users SET email = ? WHERE id = ?", email, id);
    await page.request.get("/api/me");
    await page.request.post("/api/locker/welcome/seen", { data: {} });
    await page.goto("/?nolanding&debug");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    if (FLOOR > 1) expect((await page.request.post("/api/tower/admin/floor", { data: { floor: FLOOR } })).status()).toBe(200);
    await page.goto("/town?debug&pace=quick&sky=day");
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    const room = page.locator("canvas.town-shop-canvas");
    await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
    await expect(room).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await page.waitForTimeout(1500);
    const lobby: Record<string, unknown> = {};
    for (const s of GRID ? [] : sizes) {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/sw-lobby${FLOOR}--${s.id}.png`, scale: "css" });
      lobby[s.id] = await page.evaluate(() => ({ clerk: (window as any).__shopAt?.("keeper") ?? null, chat: (() => { const b = document.querySelector(".town-chat")?.getBoundingClientRect(); return b && [b.left, b.top, b.right, b.bottom].map(Math.round); })() }));
    }
    writeFileSync(`${OUT}/sw-lobby${FLOOR}--${v.id}.json`, JSON.stringify(lobby, null, 1));
    await page.setViewportSize({ width: v.width, height: v.height });
    const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
    await expect(async () => {
      if (await clerk.isVisible()) return;
      const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
      const cv = xy && (await room.boundingBox());
      expect(cv).toBeTruthy();
      await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y);
      await expect(clerk).toBeVisible({ timeout: 8000 });
    }).toPass({ timeout: 40_000 });
    for (const n of [2, 3, 4]) {
      await clerk.getByRole("button", { name: "Add a bot" }).click();
      const yes = page.getByRole("alertdialog").getByRole("button").last();
      if (n === 2 && FLOOR > 10 && (await yes.waitFor({ state: "visible", timeout: 4000 }).then(() => true, () => false))) {
        await page.screenshot({ path: `${OUT}/sw-heads-up--${v.id}.png`, scale: "css" });
        await yes.click();
      }
      await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 });
    }
    await page.screenshot({ path: `${OUT}/sw-seats${FLOOR}--${v.id}.png`, scale: "css" });
    const start = clerk.getByRole("button", { name: "START", exact: true });
    await expect(start).toBeEnabled({ timeout: 20_000 });
    await start.click();
    await turn(page, `sw-party${FLOOR}`, v, sizes);
    await page.context().close();
  });
}
