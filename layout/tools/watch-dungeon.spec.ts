import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { keepMazeRun, tapInTown, test, type TownThing } from "../../e2e/helpers.ts";
import { DUNGEON_PLACE } from "../../packages/app/src/town/world.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/** The layout watch's check of the Holiday Dungeon (PR #1649): the maze, its lines, cards, map and questions, the pages over it, the way in from the
 *  town and out again, a fight and back, a window resized, and "Leave the dungeon?" from Back and the back
 *  gesture. WATCH_PARTS="maze,cards,pages,way,resize,leave" picks parts. */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/dungeon");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const SIZES = SIX.filter((v) => !ONLY || ONLY.includes(v.id));
const PARTS = (process.env.WATCH_PARTS ?? "maze,cards,pages,way,resize").split(",");
const FREE = { pawn: null, knight: null, bishop: null, rook: null, queen: null };
const RUN = { at: { c: 10, r: 4 }, beaten: [] as string[], tokens: FREE, lives: 2, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, roll: "queen", seed: 6 };
const WAY = ["jingle", "tinsel", "sprout", "cocoa", "nutmeg", "holly"];
const root = (page: Page) => page.locator(".dt-root");
const PARTSEL = ".dt-root, .dt-top, .dt-back, .dt-title, .dt-over, .dt-line, .dt-map, .dt-tray, .dt-token, .dt-life, .dt-card, .dt-card h2, .dt-card p, .dt-card button, .dt-say, .dt-bang, .dt-pop, .fd-side, .fd-right, [role=alertdialog], [role=alertdialog] button, [role=alertdialog] p, [role=alertdialog] h2, .dt-bigmap, .dt-bigmap-title, .dt-bigmap button, .dt-bigmap canvas, .dt-bigmap-key, .dt-bigmap-key li";
const facts = (page: Page) =>
  page.evaluate((s) => {
    const maze = document.querySelector(".dt-root")?.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).map((e) => {
      const b = e.getBoundingClientRect();
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      const dt = !!e.closest(".dt-root");
      return { el: `${String(e.className).split(" ").slice(0, 2).join(".") || e.tagName} ${(e.getAttribute("aria-label") || e.innerText || "").trim().slice(0, 40)}`, box: [b.left, b.top, b.width, b.height].map((n) => Math.round(n)),
        cut: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, out: b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5,
        past: dt && !!maze && (b.left < maze.left - 0.5 || b.right > maze.right + 0.5 || b.bottom > maze.bottom + 0.5 || b.top < maze.top - 0.5), under: !!top && !e.contains(top) && !top.contains(e) ? String(top.className || top.tagName).slice(0, 30) : "" };
    });
  }, PARTSEL);

function kit(v: Viewport, all: Record<string, unknown>) {
  return async (page: Page, n: string) => {
    await page.screenshot({ path: `${OUT}/dg-${n}--${v.id}.png`, scale: "css" });
    all[n] = await facts(page);
    writeFileSync(`${OUT}/dg-${n}--${v.id}.json`, JSON.stringify({ watch: await watchMeasure(page) }));
  };
}
async function open(page: Page, run: object, result?: object) {
  await page.goto("/dungeon-tokens?allpieces");
  await expect(root(page)).toBeVisible({ timeout: 40_000 });
  await keepMazeRun(page, run);
  if (result) await page.evaluate((r) => sessionStorage.setItem("hunchess.tokenMaze.result.v1", JSON.stringify(r)), result);
  await page.reload();
  await expect(root(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(root(page)).toHaveAttribute("data-drawn", "1", { timeout: 20_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 15_000 });
  await page.waitForTimeout(700);
}
async function step(page: Page, piece: string, c: number, r: number) {
  await page.locator(`[data-piece="${piece}"]`).click();
  await expect(root(page)).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(350);
  const at = await page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r), [c, r] as const);
  await page.mouse.click(at.x, at.y);
}
const start = async (browser: import("@playwright/test").Browser, v: Viewport) => {
  const page = await (await viewportContext(browser, v)).newPage();
  page.setDefaultTimeout(20_000);
  await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
  return page;
};
const save = (v: Viewport, part: string, all: unknown) => writeFileSync(`${OUT}/facts-${part}--${v.id}.json`, JSON.stringify(all, null, 1));

for (const v of SIZES) {
  if (PARTS.includes("maze"))
    test(`dungeon maze on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(300_000);
      const all: Record<string, unknown> = {}, page = await start(browser, v), shoot = kit(v, all);
      await page.route(/assets\/(world|render|DungeonTokens).*\.js/, async (r) => (await new Promise((q) => setTimeout(q, 2500)), r.continue()).catch(() => undefined));
      await page.goto("/dungeon-tokens?allpieces");
      await page.waitForTimeout(2200);
      await page.screenshot({ path: `${OUT}/dg-loading--${v.id}.png`, scale: "css" });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/dg-loading2--${v.id}.png`, scale: "css" });
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await open(page, RUN);
      await shoot(page, "maze");
      await page.locator('[data-piece="pawn"]').click();
      await page.waitForTimeout(400);
      await shoot(page, "picked");
      await page.locator('[data-piece="pawn"]').click();
      await page.getByRole("button", { name: "Open the map" }).first().click();
      await page.waitForTimeout(500);
      await shoot(page, "map");
      await page.locator(".dt-bigmap").getByRole("button", { name: "Close" }).click();
      await expect(page.locator(".dt-bigmap")).toHaveCount(0);
      await page.locator(".dt-over").click();
      await page.waitForTimeout(400);
      await shoot(page, "ask-over");
      await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
      // The line after a lost fight, the longest names, with one extra life and with none.
      for (const [n, id, lives, at] of [["lost-one", "abominable-snowman", 2, { c: 7, r: 21 }], ["lost-none", "abominable-snowman", 1, { c: 7, r: 21 }], ["lost-pair", "cocoa", 2, { c: 17, r: 20 }]] as const) {
        await open(page, { ...RUN, lives, at, fight: { minion: id, from: at, at, piece: "pawn" } }, { result: { won: false, n: 9, minion: id }, fought: { refereed: false, had: null } });
        await shoot(page, n);
      }
      save(v, "maze", all);
      await page.context().close();
    });

  if (PARTS.includes("cards"))
    test(`dungeon cards on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(300_000);
      const all: Record<string, unknown> = {}, page = await start(browser, v), shoot = kit(v, all);
      await open(page, { ...RUN, at: { c: 8, r: 21 } });
      await step(page, "pawn", 7, 21);
      await expect(page.getByTestId("dt-wall")).toBeVisible();
      await page.waitForTimeout(500);
      await shoot(page, "wall");
      await page.getByRole("button", { name: "Not now" }).click();
      await page.waitForTimeout(300);
      await shoot(page, "wall-line");
      // Behind the wall: the golden present.
      await open(page, { ...RUN, at: { c: 7, r: 23 }, beaten: ["jingle", "tinsel", "abominable-snowman"], wallDown: true });
      await step(page, "pawn", 7, 24);
      const gold = page.getByRole("dialog", { name: "The golden present" });
      await gold.waitFor({ timeout: 10_000 }).catch(() => undefined);
      await page.waitForTimeout(500);
      await shoot(page, "golden");
      await open(page, { ...RUN, at: { c: 17, r: 45 }, beaten: [...WAY, "santa"], done: true });
      await page.waitForTimeout(800);
      await shoot(page, "end");
      // Seen by Jingle: the "!" and the line; then Santa's first words.
      await open(page, { ...RUN, at: { c: 17, r: 7 } });
      await step(page, "queen", 17, 10);
      await expect(root(page)).toHaveAttribute("data-stage", /spotted|fight/, { timeout: 15_000 });
      await shoot(page, "spotted");
      await open(page, { ...RUN, at: { c: 17, r: 40 }, beaten: WAY });
      await shoot(page, "storm");
      await step(page, "rook", 17, 43);
      for (const i of [1, 2, 3]) {
        await page.locator(`[data-testid="dt-say"][data-line="${i}"]`).waitFor({ timeout: 60_000 }).catch(() => undefined);
        await page.waitForTimeout(250);
        await shoot(page, `santa-${i}`);
      }
      save(v, "cards", all);
      await page.context().close();
    });

  if (PARTS.includes("pages") && v.width >= 1024)
    test(`dungeon pages on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(300_000);
      const all: Record<string, unknown> = {}, page = await start(browser, v), shoot = kit(v, all);
      await open(page, RUN);
      const menu = page.locator(".fd-side");
      const names = await menu.getByRole("button").evaluateAll((bs) => bs.map((b) => (b.getAttribute("aria-label") || (b as HTMLElement).innerText).trim().split("\n")[0]!));
      all.menu = names;
      for (const n of ["Main menu", "Handbook", "Boss Battle", "Play with friends", "Ladder", "Events", "Daily Quests", "Shop & crates", "Profile", "Settings"]) {
        const b = menu.getByRole("button", { name: new RegExp(`^${n}`) }).first();
        if (!(await b.isVisible())) { all[`none ${n}`] = true; continue; }
        await b.click();
        await page.waitForTimeout(1500);
        await shoot(page, `over-${n.toLowerCase().replace(/[^a-z]+/g, "-")}`);
        const ask = page.getByRole("alertdialog");
        if (await ask.count()) { await ask.getByRole("button", { name: "Stay" }).click(); await expect(ask).toHaveCount(0); continue; }
        if (await page.locator(".page-layer").count()) { await menu.getByRole("button", { name: "Chess Town", exact: true }).click(); await expect(page.locator(".page-layer")).toHaveCount(0); }
        else await page.keyboard.press("Escape");
        await page.waitForTimeout(500);
      }
      await shoot(page, "over-closed");
      // The right column's own button for the map, and the greyed two.
      all.tools = await page.locator(".fd-right button").evaluateAll((bs) => bs.map((b) => `${b.getAttribute("aria-label") || (b as HTMLElement).innerText} ${(b as HTMLButtonElement).disabled ? "greyed" : ""} ${JSON.stringify(b.getBoundingClientRect())}`));
      save(v, "pages", all);
      await page.context().close();
    });

  if (PARTS.includes("leave"))
    test(`dungeon leave on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      const all: Record<string, unknown> = {}, page = await start(browser, v), shoot = kit(v, all);
      const ask = page.getByRole("alertdialog", { name: "Leave the dungeon?" }).or(page.getByRole("alertdialog").filter({ hasText: "Leave the dungeon?" })).first();
      const gesture = () => page.evaluate(() => history.back());
      const asks = async (n: string, how: () => Promise<unknown>) => {
        await how();
        const up = await ask.waitFor({ timeout: 4000 }).then(() => true, () => false);
        await page.waitForTimeout(450);
        await shoot(page, `leave-${n}`);
        all[`${n} asked`] = up;
        if (!up) return;
        await ask.getByRole("button", { name: "Stay" }).click();
        await expect(ask).toHaveCount(0);
        await page.waitForTimeout(250);
        all[`${n} after Stay`] = await page.evaluate(() => ({ path: location.pathname, maze: !!document.querySelector(".dt-root"), map: !!document.querySelector(".dt-bigmap"), wall: !!document.querySelector('[data-testid="dt-wall"]'), over: !!document.querySelector("[role=alertdialog]") }));
      };
      await open(page, RUN);
      await asks("back", () => page.locator(".dt-back").click());
      await asks("gesture", gesture);
      await asks("gesture-again", gesture);
      await page.getByRole("button", { name: "Open the map" }).first().click();
      await page.waitForTimeout(400);
      await asks("map", gesture);
      await open(page, { ...RUN, at: { c: 8, r: 21 } });
      await step(page, "pawn", 7, 21);
      await expect(page.getByTestId("dt-wall")).toBeVisible();
      await asks("wall-back", () => page.locator(".dt-back").click());
      await asks("wall-gesture", gesture);
      // Left for good, from here.
      await gesture();
      await ask.getByRole("button", { name: "Leave", exact: true }).click();
      await page.waitForTimeout(1500);
      all["left to"] = await page.evaluate(() => location.pathname);
      await shoot(page, "leave-left");
      // The run finished, its end card up: neither asks.
      for (const [n, how] of [["back", () => page.locator(".dt-back").click()], ["gesture", gesture]] as const) {
        await open(page, { ...RUN, at: { c: 17, r: 45 }, beaten: [...WAY, "santa"], done: true });
        await page.waitForTimeout(600);
        await how();
        await page.waitForTimeout(1500);
        all[`end ${n}`] = { asked: await page.getByRole("alertdialog").count(), path: await page.evaluate(() => location.pathname) };
        await shoot(page, `leave-end-${n}`);
      }
      save(v, "leave", all);
      await page.context().close();
    });

  if (PARTS.includes("way"))
    test(`dungeon way on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(400_000);
      const all: Record<string, unknown> = {}, page = await start(browser, v), shoot = kit(v, all);
      const cols = () => page.evaluate(() => [".fd-side", ".fd-right"].map((q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b ? [b.x, b.y, b.width, b.height].map(Math.round) : null; }));
      const frames = () => page.evaluate(() => {
        const w = window as any;
        w.__cols = {};
        const look = () => {
          const k = [".fd-side", ".fd-right", ".dt-root", ".town-canvas", ".boss-wipe", ".dt-cover"].map((q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && b.width ? [b.x, b.y, b.width, b.height].map(Math.round).join() : "-"; }).join(" | ");
          w.__cols[k] = (w.__cols[k] ?? 0) + 1;
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
      await page.goto("/town?sky=day");
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      await keepMazeRun(page, { ...RUN, at: { c: 17, r: 7 } });
      await page.waitForTimeout(800);
      await shoot(page, "town");
      all.town = await cols();
      await frames();
      const card = page.getByRole("dialog", { name: "Holiday Dungeon", exact: true });
      await tapInTown(page, "dungeon" as TownThing, 0, card, { glide: [DUNGEON_PLACE!.door.c, DUNGEON_PLACE!.door.r] });
      await shoot(page, "gate-card");
      await card.getByRole("button", { name: "Enter", exact: true }).click();
      await expect(root(page)).toHaveAttribute("data-drawn", "1", { timeout: 40_000 });
      await page.waitForTimeout(900);
      await shoot(page, "way-in");
      all.maze = await cols();
      const tile = await page.evaluate(() => (window as any).__dungeonTile(17, 10));
      await page.locator('[data-piece="queen"]').click();
      await expect(root(page)).toHaveAttribute("data-stage", "picked");
      await page.waitForTimeout(300);
      await page.mouse.click(tile.x, tile.y);
      await expect(page.locator(".boss-wipe")).toHaveCount(1, { timeout: 30_000 });
      await page.screenshot({ path: `${OUT}/dg-wipe--${v.id}.png`, scale: "css" });
      await expect(page.getByRole("status", { name: /threat/ })).toBeVisible({ timeout: 60_000 });
      await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });
      await page.waitForTimeout(600);
      await shoot(page, "fight");
      await page.getByRole("button", { name: "Match options" }).click();
      await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
      const back = page.getByRole("button", { name: "Back to the dungeon" });
      await expect(back.or(root(page))).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(700);
      if (await back.isVisible()) { await shoot(page, "fight-over"); await back.click(); }
      await expect(root(page)).toHaveAttribute("data-drawn", "1", { timeout: 40_000 });
      await page.screenshot({ path: `${OUT}/dg-cover--${v.id}.png`, scale: "css" });
      await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 15_000 });
      await page.waitForTimeout(500);
      await shoot(page, "fight-back");
      all.after = await cols();
      await page.locator(".dt-back").click();
      const ask = page.getByRole("button", { name: "Leave", exact: true });
      await expect(ask).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(500);
      await shoot(page, "way-ask");
      await ask.click();
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      await page.waitForTimeout(900);
      await shoot(page, "way-out");
      all.out = await cols();
      all.frames = await page.evaluate(() => (window as any).__cols);
      save(v, "way", all);
      await page.context().close();
    });
}

if (PARTS.includes("resize"))
  for (const [a, b] of [[[1366, 768], [900, 700]], [[900, 700], [1366, 768]], [[1100, 768], [1023, 768]], [[1023, 768], [1024, 768]], [[1920, 1080], [1024, 600]], [[2000, 1030], [390, 844]]] as const)
    test(`dungeon resize ${a.join("x")} to ${b.join("x")} (${THEME})`, async ({ browser }) => {
      test.setTimeout(200_000);
      const page = await (await browser.newContext({ viewport: { width: a[0], height: a[1] }, colorScheme: THEME })).newPage();
      const name = `${a.join("x")}--${b.join("x")}`;
      const box = async () => (await facts(page)).map((f) => `${f.el} ${f.box}`);
      const out: Record<string, unknown> = {};
      await open(page, RUN);
      for (const s of ["maze", "map", "ask"]) {
        await page.setViewportSize({ width: a[0], height: a[1] });
        await page.waitForTimeout(500);
        if (s === "map") await page.getByRole("button", { name: "Open the map" }).first().click();
        if (s === "ask") await page.locator(".dt-over").click();
        await page.waitForTimeout(300);
        await page.setViewportSize({ width: b[0], height: b[1] });
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${OUT}/rs-${s}--${name}.png` });
        const got = await box();
        await page.reload();
        await expect(root(page)).toHaveAttribute("data-drawn", "1", { timeout: 40_000 });
        await page.waitForTimeout(700);
        if (s === "map") await page.getByRole("button", { name: "Open the map" }).first().click();
        if (s === "ask") await page.locator(".dt-over").click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/rs-${s}--${name}-fresh.png` });
        const want = await box();
        out[s] = JSON.stringify(got) === JSON.stringify(want) ? "same" : { got: got.filter((x) => !want.includes(x)), want: want.filter((x) => !got.includes(x)) };
        await page.reload();
        await expect(root(page)).toHaveAttribute("data-drawn", "1", { timeout: 40_000 });
      }
      writeFileSync(`${OUT}/resize--${name}.json`, JSON.stringify(out, null, 1));
      await page.context().close();
    });
