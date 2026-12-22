import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, chatTyper, named, openBossRaid, pickMove, soloFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { watchMeasure } from "./watch-measure.ts";

/**
 * The layout watch's matches: the moments the stills tool doesn't reach (menus open, votes, bubbles, a Last Stand, reveals, the longest
 * name, a full chat), at the nine sizes. STILLS_OUT, STILLS_SIZES and STILLS_THEME as in the stills tool. -g "<case> on" picks a case.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/matches");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const SIZES = SIX.filter((v) => !ONLY || ONLY.includes(v.id));
const LONG = process.env.WATCH_NAME ?? "WWMWWMWWMWWMWWMW"; // 16 letters, the longest name allowed, in the widest letter
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");

async function shoot(page: Page, screen: string, v: Viewport) {
  const f = `${OUT}/${screen}--${v.id}`;
  await page.screenshot({ path: `${f}.png`, scale: "css" });
  const p = await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight }));
  writeFileSync(`${f}.json`, JSON.stringify({ screen, size: v.id, url: page.url(), page: p, watch: await watchMeasure(page) }, null, 1));
}
async function open(browser: Browser, v: Viewport, name = LONG) {
  const page = await (await viewportContext(browser, v)).newPage();
  await named(page, name);
  await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  return page;
}
const fenOf = (p: Page) => p.evaluate(() => (window as any).match.phase.board.fen as string);
async function move(page: Page) {
  const fen = await fenOf(page);
  await submitMove(page, pickMove(fen, { byName: true }), fen);
}
/** The gear's list, then Resign's question (the 1 v 1 calls it Leave the match) over it, then both closed. */
async function menus(page: Page, screen: string, v: Viewport) {
  await page.getByRole("button", { name: "Match options" }).first().click();
  const dlg = page.getByRole("dialog", { name: "Match options" });
  await dlg.waitFor();
  await page.waitForTimeout(400);
  await shoot(page, `${screen}-options`, v);
  await dlg.getByRole("button", { name: /^(Resign|Leave the match)$/ }).click({ timeout: 10_000 });
  await page.getByRole("alertdialog").waitFor({ timeout: 10_000 });
  await page.waitForTimeout(400);
  await shoot(page, `${screen}-resign`, v);
}

type Case = { name: string; run: (b: Browser, v: Viewport) => Promise<void> };
const CASES: Case[] = [
  {
    name: "m-boss",
    run: async (b, v) => {
      const page = await open(b, v);
      await asAdmin(page);
      await page.goto("/?nolanding&debug&pace=quick&clock=60&laststand=0&boss=tiger");
      await bossAloneFromHome(page);
      await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
      await page.waitForTimeout(300);
      await shoot(page, "m-boss-first", v);
      for (let i = 0; i < 3; i++) {
        await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
        await move(page);
        await expect.poll(() => phase(page), { timeout: 20_000 }).not.toBe("play");
        if (i === 0) {
          await page.waitForTimeout(500);
          await shoot(page, "m-boss-turn", v);
        }
      }
      await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
      await page.waitForTimeout(500);
      await shoot(page, "m-boss-move4", v);
      await menus(page, "m-boss", v);
    },
  },
  {
    name: "m-laststand",
    run: async (b, v) => {
      const page = await open(b, v);
      await asAdmin(page);
      await page.goto("/?nolanding&debug&pace=quick&clock=60&boss=1600&laststand=1");
      await bossAloneFromHome(page);
      await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
      await move(page);
      await page.getByRole("alert", { name: /The God King's Last Stand/ }).waitFor({ timeout: 40_000 });
      await shoot(page, "m-laststand-warning", v);
      await page.locator(".ls-dmg, .ka-hp").first().waitFor({ timeout: 20_000 });
      await shoot(page, "m-laststand-blow", v);
      await page.getByRole("img", { name: "The God King has fallen" }).waitFor({ timeout: 20_000 });
      await page.waitForTimeout(400);
      await shoot(page, "m-laststand-fallen", v);
      await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
      await page.waitForTimeout(600);
      await shoot(page, "m-laststand-again", v);
    },
  },
  {
    name: "m-raid",
    run: async (b, v) => {
      const page = await open(b, v);
      await asAdmin(page);
      await page.goto("/?nolanding&debug&pace=quick&clock=60&laststand=0&boss=gardener");
      await openBossRaid(page);
      await page.getByRole("button", { name: /^Play with bots/ }).click();
      await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
      await page.waitForTimeout(600);
      await shoot(page, "m-raid-first", v);
      await move(page);
      await page.waitForTimeout(700);
      await shoot(page, "m-raid-picked", v);
      await expect.poll(() => phase(page), { timeout: 70_000, intervals: [100] }).toBe("reveal");
      await page.waitForTimeout(500);
      await shoot(page, "m-raid-reveal", v);
    },
  },
  {
    name: "m-crowd",
    run: async (b, v) => {
      const page = await open(b, v);
      await page.goto("/?nolanding&debug&pace=quick&mode=crowd&rounds=2&clock=20&augments=0");
      await soloFromHome(page);
      await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
      await page.waitForTimeout(600);
      await shoot(page, "m-crowd-pick", v);
      await move(page);
      await page.waitForTimeout(700);
      await shoot(page, "m-crowd-picked", v);
      await expect.poll(() => phase(page), { timeout: 60_000, intervals: [100] }).toBe("reveal");
      await page.waitForTimeout(700);
      await shoot(page, "m-crowd-reveal", v);
      await expect.poll(() => phase(page), { timeout: 60_000, intervals: [100] }).toMatch(/^(play|watching|stageBreak)$/);
      await page.waitForTimeout(700);
      await shoot(page, "m-crowd-next", v);
      await menus(page, "m-crowd", v);
    },
  },
  {
    name: "m-vote",
    run: async (b, v) => {
      const page = await open(b, v);
      await page.goto("/?nolanding&debug&mode=crowd&augments=1");
      await soloFromHome(page);
      await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("vote");
      await page.waitForTimeout(1500);
      await shoot(page, "m-vote", v);
      await expect.poll(() => page.evaluate(() => (window as any).match?.phase.vote?.index ?? 0), { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
      await page.waitForTimeout(1200);
      await shoot(page, "m-vote-2", v);
    },
  },
  {
    name: "m-duel",
    run: async (b, v) => {
      // Two players with the longest names, their chat on: long lines, the options, a draw offer.
      const pool = `lw${Math.random().toString(36).slice(2, 8)}`;
      const ps: Page[] = [];
      for (const n of [LONG, process.env.WATCH_NAME ? "Fool's Mate Finn" : "MWMMWMMWMMWMMWMM"]) {
        const p = await open(b, v, n);
        await p.goto("/?nolanding");
        await chatTyper(p);
        ps.push(p);
      }
      for (const p of ps) await p.goto(`/1v1?nolanding&debug&pool=${pool}`);
      const [a, c] = ps as [Page, Page];
      await expect(a.locator(".dv-status")).toBeVisible({ timeout: 60_000 });
      await a.waitForTimeout(800);
      await shoot(a, "m-duel-start", v);
      for (const p of ps) await expect(p.locator(".dv-status")).toContainText(/first move|Your move|Their move/, { timeout: 60_000 });
      const field = (p: Page) => p.locator("input.qtype-field, textarea.qtype-field").first();
      const long = "This is a long line of chat to see how it wraps, how it scrolls, and whether it pushes anything out of place.";
      for (let i = 0; i < 4; i++) for (const p of [c, a]) {
        if (!(await field(p).isVisible().catch(() => false))) break;
        await field(p).fill(`${i + 1}. ${long}`);
        await field(p).press("Enter");
        await p.waitForTimeout(350);
      }
      await a.waitForTimeout(500);
      await shoot(a, "m-duel-chat", v);
      await menus(a, "m-duel", v);
    },
  },
  {
    name: "m-squads",
    run: async (b, v) => {
      const page = await open(b, v);
      await page.goto("/squads/test/pairs?nolanding&debug&clock=60,0,3,0");
      await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 40_000 });
      await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "m-squads-pairs", v);
      await expect.poll(() => page.evaluate(() => [...(window as any).squads.matches.values()].some((m: any) => m.state === "show")), { timeout: 90_000, intervals: [100] }).toBe(true);
      await page.waitForTimeout(400);
      await shoot(page, "m-squads-show", v);
      await menus(page, "m-squads", v);
    },
  },
];
for (const c of CASES)
  for (const v of SIZES)
    test(`${c.name} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(240_000);
      await c.run(browser, v);
    });
