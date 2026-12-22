import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asSignedIn, enterTown, keepMazeRun, pageAccountId, tapInTown, test, type TownThing } from "../../e2e/helpers.ts";
import { DUNGEON_PLACE } from "../../packages/app/src/town/world.ts";
import { THEME, viewportContext } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/**
 * Chess Town and the maze as the window crosses 1024 px (a tablet turned; a computer's window narrowed and widened), in each place: the street, a page over
 * the town (shop, profile, ladder), the big map, the dungeon's gate card, the Battle Tower's room, the maze, its map, and a fight coming back to the maze. After each crossing: is it the same
 * town (no new load, you on the same square), what's there twice, the friend notice, and every part against the same thing opened fresh at that size; at the end, where
 * Back goes. CROSS=street,shop,… and CROSS_WAY=tablet,window. cross--<place>-<way>.json; pictures <place>-<way>-<n>-{live,fresh}.png. Report: towncross-report.py.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PLACES = (process.env.CROSS ?? "street,shop,profile,ladder,map,gate,tower,maze,mazemap,fight").split(",");
const WAYS: Record<string, { phone: boolean; scale: number; steps: [number, number][] }> = {
  tablet: { phone: true, scale: 1, steps: [[768, 1024], [1024, 768], [768, 1024]] },
  window: { phone: false, scale: 1, steps: [[1366, 768], [900, 700], [1366, 768], [1023, 768], [1100, 700]] },
};
type Box = { x: number; y: number; w: number; h: number };
const W = (page: Page, name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any)[n as string]?.(...(a as unknown[])) ?? null, [name, args] as const);
const state = (page: Page) =>
  page.evaluate(() => {
    const g = window as any, n = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").length;
    const you = g.__townYou?.() ?? null;
    return {
      path: location.pathname + location.search.replace(/[?&](debug|brain|nolanding|theme|sky|snow|pace)=?[^&]*/g, ""), loads: g.__townLoads ?? null, hist: history.length,
      you: you && [you.c ?? you.at?.[0], you.r ?? you.at?.[1]], room: document.querySelector("canvas.town-shop-canvas")?.getAttribute("data-you") ?? null, maze: document.querySelector(".dt-root")?.getAttribute("data-at") ?? null,
      count: Object.fromEntries([".town-screen", "canvas.town-canvas", "canvas.town-shop-canvas", ".dt-root", ".fr-toast", ".fd-side", ".fd-right", ".town-chat, .rc-chat", ".page-layer", ".screen.shop", ".tm-scrim", ".dt-bigmap", ".town-card", ".board-wrap", "[role=dialog]", "[role=alertdialog]"].map((s) => [s, n(s)])),
      scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
    };
  });
const RUN = { id: 7, at: { c: 10, r: 4 }, beaten: [] as string[], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 2, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, roll: "queen", seed: 6 };
const drawn = async (page: Page) => { await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 40_000 }); await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 15_000 }); };
const town = async (page: Page) => { await enterTown(page, `/town?debug&sky=day&snow=0&pace=quick&theme=${THEME}`); await W(page, "__townStill"); await page.waitForTimeout(1500); };
const walk = async (page: Page) => {
  const at = ((await W(page, "__townRide")) as any)?.you?.at as [number, number] | undefined;
  if (at) { await W(page, "__townWalk", [at[0], at[1] + 5]); await page.waitForTimeout(600); await expect.poll(async () => ((await W(page, "__townYou")) as any)?.moving, { timeout: 15_000 }).toBe(false); }
};
/** A page from the town: the side menu on a computer, the top bar or the town's own buttons on a phone. */
const from = async (page: Page, name: RegExp) => { const b = page.locator(".fd-side, .fd-top, .town-screen").getByRole("button", { name }).locator("visible=true").first(); await b.click({ timeout: 5000 }); await page.waitForTimeout(1800); };
const OPEN: Record<string, (page: Page) => Promise<void>> = {
  street: async (p) => { await town(p); await walk(p); },
  shop: async (p) => { await town(p); await walk(p); await from(p, /^Shop/); },
  profile: async (p) => { await town(p); await walk(p); await from(p, /^Profile|^Your profile/); },
  ladder: async (p) => { await town(p); await walk(p); await from(p, /^Ladder/); },
  map: async (p) => { await town(p); await walk(p); const s = p.getByRole("button", { name: "Open the map" }); if (!(await s.isVisible())) await p.getByRole("button", { name: "Map", exact: true }).click(); await s.click(); await p.locator(".tm-scrim").waitFor(); await p.waitForTimeout(600); },
  gate: async (p) => { await town(p); const card = p.locator(".town-card").filter({ visible: true }); await tapInTown(p, "dungeon" as TownThing, 0, card, { glide: [DUNGEON_PLACE!.door.c, DUNGEON_PLACE!.door.r] }); await p.waitForTimeout(800); },
  tower: async (p) => {
    await town(p);
    const card = await tapInTown(p, "home", "tower", p.getByRole("dialog", { name: "Battle Tower", exact: true }));
    await card.getByRole("button", { name: "Go in" }).click();
    const cv = p.locator("canvas.town-shop-canvas");
    await expect(cv).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
    await expect(async () => { const xy = (await W(p, "__shopAt", "square", [5, 4])) as any, b = (await cv.boundingBox())!; await p.mouse.click(b.x + xy.x, b.y + xy.y); await expect(cv).toHaveAttribute("data-you", "5,4", { timeout: 8000 }); }).toPass({ timeout: 40_000 });
  },
  maze: async (p) => { await p.goto("/dungeon-tokens?allpieces"); await p.locator(".dt-root").waitFor({ timeout: 40_000 }); await keepMazeRun(p, RUN as any); await p.reload(); await drawn(p); await p.waitForTimeout(800); },
  mazemap: async (p) => { await OPEN.maze!(p); await p.getByRole("button", { name: "Open the map" }).first().click(); await p.waitForTimeout(700); },
  fight: async (p) => {
    await p.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
    await p.locator(".dt-root").waitFor({ timeout: 40_000 });
    await keepMazeRun(p, { ...RUN, beaten: ["jingle", "sprout"], at: { c: 15, r: 21 }, fight: { minion: "tinsel", from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" } } as any);
    await p.reload();
    await expect.poll(() => p.evaluate(() => (window as any).match?.phase.kind).catch(() => ""), { timeout: 60_000 }).toBe("play");
    await p.waitForTimeout(1000);
  },
};
for (const place of PLACES)
  for (const way of (process.env.CROSS_WAY ?? "tablet,window").split(","))
    test(`${place} crossing 1024 px, ${way} (${THEME})`, async ({ browser }) => {
      test.setTimeout(400_000);
      // (A phone's town has no button for the profile or the ladder: a tablet opens them held across.)
      const w0 = WAYS[way]!, d = way === "tablet" && /profile|ladder/.test(place) ? { ...w0, steps: [[1024, 768], [768, 1024], [1024, 768]] as [number, number][] } : w0, out: any = { errors: [], steps: [] };
      const at = async (i: number) => (await viewportContext(browser, { id: place, label: place, width: d.steps[i]![0], height: d.steps[i]![1], scale: d.scale, phone: d.phone })).newPage().then(async (p) => {
        p.setDefaultTimeout(15_000); p.on("pageerror", (e) => out.errors.push(e.message)); await p.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
        await p.goto("/?nolanding"); await asSignedIn(p, `cr${place.slice(0, 4)}${way[0]}${i}`); return p;
      });
      const save = () => writeFileSync(`${OUT}/cross--${place}-${way}.json`, JSON.stringify(out, null, 1));
      const live = await at(0);
      // Someone asks to be your friend just before the first crossing: the notice stays up for all of them.
      const other = await (await browser.newContext()).newPage();
      const knock = async (p: Page) => { const id = await pageAccountId(p); await p.bringToFront(); out.asked = await other.evaluate((id) => fetch("/api/friends/request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }).then((r) => r.status), id); await p.locator(".fr-toast").waitFor({ timeout: 20_000 }).catch(() => (out.toast = "never came")); };
      await other.goto("/?nolanding"); await asSignedIn(other, `ask${place.slice(0, 4)}${way[0]}`);
      try {
        await OPEN[place]!(live);
        await knock(live);
        out.steps.push({ size: d.steps[0]!.join("x"), live: await state(live) });
        await live.screenshot({ path: `${OUT}/${place}-${way}-0-live.png` });
        for (let i = 1; i < d.steps.length; i++) {
          await live.setViewportSize({ width: d.steps[i]![0], height: d.steps[i]![1] });
          await live.waitForTimeout(3000);
          const s: any = { size: d.steps[i]!.join("x"), live: await state(live) };
          await live.screenshot({ path: `${OUT}/${place}-${way}-${i}-live.png` });
          const a = (await watchMeasure(live)).parts as Record<string, Box>;
          const fresh = await at(i);
          try {
            await OPEN[place]!(fresh);
            s.fresh = await state(fresh);
            await fresh.screenshot({ path: `${OUT}/${place}-${way}-${i}-fresh.png` });
            const b = (await watchMeasure(fresh)).parts as Record<string, Box>, off = ["x", "y", "w", "h"] as const;
            s.moved = Object.keys(a).filter((k) => b[k] && off.some((o) => Math.abs(a[k]![o] - b[k]![o]) > 4)).map((k) => [k, off.map((o) => a[k]![o]).join(), off.map((o) => b[k]![o]).join()]);
            s.onlyLive = Object.keys(a).filter((k) => !b[k]); s.onlyFresh = Object.keys(b).filter((k) => !a[k]);
          } catch (e) { s.freshFailed = String(e).slice(0, 260); await fresh.screenshot({ path: `${OUT}/${place}-${way}-${i}-fresh.png` }); }
          await fresh.context().close();
          out.steps.push(s); save();
        }
        if (place === "fight") {
          // (Resigned as a player does it: the run has an extra life, so the maze goes on.)
          await live.getByRole("button", { name: "Match options" }).click();
          await live.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
          await live.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
          const backIn = live.getByRole("button", { name: "Back to the dungeon" });
          await backIn.or(live.locator(".dt-root")).first().waitFor({ timeout: 40_000 });
          if (await backIn.isVisible()) await backIn.click();
          await drawn(live);
          for (const [i, [width, height]] of d.steps.slice(0, 2).entries()) { await live.setViewportSize({ width, height }); await live.waitForTimeout(2500); out.steps.push({ size: `back ${width}x${height}`, live: await state(live) }); await live.screenshot({ path: `${OUT}/${place}-${way}-back${i}-live.png` }); }
        }
        await live.goBack().catch(() => null);
        await live.waitForTimeout(1800);
        out.back = await state(live);
        await live.screenshot({ path: `${OUT}/${place}-${way}-zback-live.png` });
      } catch (e) { out.errors.push(String(e).slice(0, 400)); await live.screenshot({ path: `${OUT}/${place}-${way}-failed.png` }); }
      save();
      expect(out.errors).toEqual([]);
    });
