import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { longPlayProbe } from "./long-play-probe.js";
import { memProbe } from "./mem-probe.js";
import { asAdmin, asSignedIn, endBattle, matchScreens, named, pickMode, startBotLevel, test } from "./helpers.ts";

/**
 * The long evening (Dec 24, notes/briefs/tight-jobs.md 19): one page, never loaded again, that goes from home to a place and back over and
 * over, and what's left behind each time, once the browser has collected its garbage: the heap, elements, listeners, timers, sounds,
 * sockets, pictures, storage, and the frames at rest. Growth that repeats each round is something held for good.
 * `LONG_PLAY=shop,town,…` which places (none by default, so none in CI), `LONG_ROUNDS` how many times each (6), `LONG_OUT` a folder for
 * what each round left. `LONG_PLAY=evening` goes through all of them in turn. `LONG_BOSSES=moo,folio` the battles' bosses, in turn (every one, by default).
 */
const PLACES = (process.env.LONG_PLAY ?? "").split(",").filter(Boolean);
const ROUNDS = Number(process.env.LONG_ROUNDS ?? 6);
const OUT = process.env.LONG_OUT ?? "";
const BOSSES = (process.env.LONG_BOSSES ?? "").split(",").filter(Boolean);

// (The app's own service worker, as a player has it: blocked, home waits for one that never comes, and nothing here is like a phone's.)
test.use({ serviceWorkers: "allow" });

const desktop = () => test.info().project.name === "desktop";
const play = (page: Page) => page.getByRole("button", { name: "PLAY", exact: true });
const phase = (page: Page) => page.evaluate(() => (window as any).match?.phase?.kind ?? null);

/** Home's way to a page: a computer's side menu, a phone's own button. */
async function open(page: Page, name: string) {
  const at = desktop() ? page.getByRole("navigation", { name: "Menu" }) : page.locator("body");
  await at.getByRole("button", { name, exact: true }).first().click();
}
const back = (page: Page) => page.locator(".fd-center").getByRole("button", { name: "Back", exact: true }).first().click();

async function resign(page: Page, word: RegExp) {
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: word }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /^(Resign|Leave)/ }).click();
}

const PLACE: Record<string, (page: Page, round: number) => Promise<void>> = {
  async home(page) {
    await page.waitForTimeout(500);
  },
  async shop(page) {
    await open(page, "Shop & crates");
    for (const tab of ["Crates", "Champions", "Locker", "Shop"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      await page.waitForTimeout(700);
    }
    await back(page);
  },
  async locker(page) {
    await open(page, "Shop & crates");
    await page.getByRole("tab", { name: "Locker", exact: true }).click();
    await page.waitForTimeout(1200);
    await back(page);
  },
  async champions(page) {
    await open(page, "Shop & crates");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
    await page.waitForTimeout(3000);
    await back(page);
  },
  async profile(page) {
    await page.locator(".fd-hero").getByRole("button", { name: "View profile", exact: true }).click();
    await page.waitForTimeout(700);
    await back(page);
  },
  async pages(page) {
    for (const p of desktop() ? ["Ladder", "Events", "Handbook", "Settings"] : ["Friends"]) {
      await open(page, p);
      await page.waitForTimeout(600);
      if (desktop()) await open(page, "Main menu");
      else await back(page);
      await play(page).waitFor();
    }
  },
  async town(page) {
    await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).click();
    await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
    for (const k of ["ArrowLeft", "ArrowUp", "ArrowRight"]) (await page.keyboard.down(k), await page.waitForTimeout(700), await page.keyboard.up(k));
    await page.goBack();
    await page.getByRole("alertdialog", { name: "Leave Chess Town?" }).getByRole("button", { name: "Leave", exact: true }).click();
  },
  async battle(page, n) {
    await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    await matchScreens(page);
    const tiles = page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio");
    await tiles.first().waitFor();
    const tile = BOSSES.length ? page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: BOSSES[n % BOSSES.length]!, exact: true }) : tiles.nth(n % (await tiles.count()));
    console.log(`battle ${n + 1}: ${await tile.getAttribute("aria-label")}`);
    await tile.click();
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
    await page.waitForTimeout(1500);
    await endBattle(page, (["win", "loss", "draw"] as const)[n % 3]!);
    await page.waitForTimeout(4000);
    await page.getByRole("button", { name: "Home", exact: true }).last().click();
  },
  async crowd(page) {
    await pickMode(page, "50 v 50");
    await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
    await play(page).click();
    await startBotLevel(page);
    await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
    await page.waitForTimeout(4000);
    await resign(page, /^Resign$/);
    await expect.poll(() => phase(page), { timeout: 10_000 }).toBe("results");
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "Home", exact: true }).last().click();
  },
  async autochess(page) {
    await page.getByRole("main").getByRole("button", { name: /^Auto chess/i }).click();
    const bot = page.getByRole("button", { name: "Play a bot" });
    const root = page.locator(".ac-root");
    await expect(bot.or(root).first()).toBeVisible({ timeout: 15_000 });
    if (await bot.isVisible()) await bot.click();
    await expect(root).toBeVisible();
    await page.waitForTimeout(25_000);
    await resign(page, /^Leave$/);
  },
};

type Row = { round: number; heapMB: number; nodes: number; jsListeners: number; documents: number; workers: number; canvasMB: number; canvases: number; bitmapMB: number; imageMB: number; textureMB: number; glContexts: number } & Record<string, number>;

for (const place of PLACES)
  test(`${place}, there and back ${ROUNDS} times on one page: what each visit leaves`, async ({ page }) => {
    test.setTimeout(3 * 3600_000);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("HeapProfiler.enable");
    let loads = 0;
    page.on("load", () => loads++);
    const threw: string[] = [];
    page.on("pageerror", (e) => threw.push(e.stack ?? String(e)));
    await page.addInitScript(() => (((window as any).__memWhoOn = true), undefined));
    await page.addInitScript(memProbe);
    await page.addInitScript(longPlayProbe);
    await asAdmin(page);
    await named(page, "Evening");
    await page.goto("/?nolanding&debug&pace=quick&sky=day");
    await asSignedIn(page, "evening");
    await page.reload();
    await play(page).waitFor();
    await matchScreens(page);
    loads = 0;
    const rows: Row[] = [];
    let whole: any = null;
    const measure = async (round: number) => {
      await play(page).waitFor({ timeout: 60_000 });
      await page.waitForTimeout(2500);
      for (let i = 0; i < 3; i++) (await cdp.send("HeapProfiler.collectGarbage"), await page.waitForTimeout(250));
      const heap = (await cdp.send("Runtime.getHeapUsage")) as { usedSize: number };
      const dom = (await cdp.send("Memory.getDOMCounters")) as { documents: number; nodes: number; jsEventListeners: number };
      const m = await page.evaluate(() => (window as any).__mem());
      const long = await page.evaluate(() => (window as any).__long(1000));
      const row = { round, heapMB: Math.round(heap.usedSize / 1e4) / 100, nodes: dom.nodes, jsListeners: dom.jsEventListeners, documents: dom.documents, workers: page.workers().length, ...m, ...long.counts } as Row;
      rows.push(row);
      whole = { ...long, who: await page.evaluate(() => (window as any).__memWho()) };
      if (OUT) {
        mkdirSync(OUT, { recursive: true });
        appendFileSync(`${OUT}/${place}-${test.info().project.name}.jsonl`, JSON.stringify({ row, detail: whole }) + "\n");
      }
    };
    await measure(0);
    const order = Object.keys(PLACE).filter((p) => p !== "home");
    for (let n = 1; n <= ROUNDS; n++) {
      for (const p of place === "evening" ? order : [place]) await PLACE[p]!(page, n - 1), await play(page).waitFor({ timeout: 60_000 });
      await measure(n);
    }
    if (process.env.LONG_SNAP) {
      // (A heap snapshot at the end, to find what holds a thing: every retaining path is in it.)
      const parts: string[] = [];
      cdp.on("HeapProfiler.addHeapSnapshotChunk", (c: { chunk: string }) => parts.push(c.chunk));
      await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
      writeFileSync(`${OUT}/${place}-${test.info().project.name}.heapsnapshot`, parts.join(""));
    }
    const keys = Object.keys(rows[0]!).filter((k) => new Set(rows.map((r) => r[k])).size > 1 && k !== "round");
    console.log(`${place} (${test.info().project.name}), rounds 0 to ${ROUNDS}\n${keys.map((k) => `  ${k.padEnd(12)} ${rows.map((r) => r[k]).join("  ")}`).join("\n")}`);
    expect(loads, "the page was never loaded again").toBe(0);
    expect(threw, "nothing thrown").toEqual([]);
  });
