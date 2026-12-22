import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { asAdmin, asSignedIn, BOARD_SEL, bossAloneFromHome, endBattle, giveCrates, giveItems, named, pickMode, pickMove, soloFromHome, submitMove, switchesOff, tapInTown, test } from "../../e2e/helpers.ts";
import { demoProfile, routeProfile } from "../../e2e/public-profile-data.ts";
import { watchMeasure } from "./watch-measure.ts";
import { SIX, viewportContext, type Viewport } from "./nine.ts";

/**
 * Every main screen at every known screen size (Eric, Dec 2: "now I have to go to mobile and see how this looks"; the brief
 * notes/briefs/layout-audit-five.md on claude/director-notes). `npm run stills:layout -- <out>` plays each case for real on the local
 * server (test switches for the boss, the result and the crate) at the sizes in e2e/viewports.ts, and saves one PNG per screen per size
 * (`<screen>--<size>.png`, CSS pixels) and beside it what was measured on that screen (`.json`: page scroll, things cut off at the window's
 * edges, the board's box against the window, speech bubbles over the board or a figure, what moved between two looks). Then
 * `node scripts/screen-stills/layout-sheet.mjs <out>` writes one labeled sheet per screen and `summary.json`. Not CI.
 * `npm run stills:layout -- [<out>] -g <case>` runs some cases (a case is a test, e.g. `duel`, `front-pages`: any Playwright option after
 * the folder is passed on); STILLS_SIZES=phone-390x844,laptop-1366x768 some sizes.
 * Dec 2 (the sweep, notes/briefs/layout-sweep-all.md): every screen a player meets, not only the main ones: ranked 1 v 1 (queue, game, both
 * results), the 50 v 50's and Squads' end screens, Squads' party sheet and watching another board, the boss result's review, the Battle
 * Tower (its card, room, clerk, a floor's match and its result), a town home's card and room, the Colosseum, the locker, quests, friends,
 * another player's profile (a mock), the sign-in screen and a legal page. About 27 minutes on 3 workers.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/layout");
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
// (Every case stands alone, its own contexts and pools: they run side by side, so `--workers 3` uses three. Without this one file ran on one
// worker whatever `--workers` said, 17 minutes for the audit's 22 screens.)
test.describe.configure({ mode: "parallel" });
const SIZES = SIX.filter((v) => !ONLY || ONLY.includes(v.id));

const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? "none").catch(() => "none");

/** What a still's screen shows, measured in the page (a JSON beside the PNG). */
async function measure(page: Page) {
  return page.evaluate(() => {
    const W = innerWidth;
    const H = innerHeight;
    const shown = (e: Element) => {
      const s = getComputedStyle(e);
      return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
    };
    const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${[...e.classList].slice(0, 3).map((c) => `.${c}`).join("")}`;
    const r = (b: DOMRect) => ({ x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) });
    /** The element's box as drawn: cut by every ancestor that clips. */
    const clipped = (e: Element) => {
      let b = e.getBoundingClientRect();
      let [l, t, rt, bt] = [b.left, b.top, b.right, b.bottom];
      for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.overflowX !== "visible" || s.overflowY !== "visible" || s.contain.includes("paint")) {
          b = a.getBoundingClientRect();
          if (s.overflowX !== "visible") [l, rt] = [Math.max(l, b.left), Math.min(rt, b.right)];
          if (s.overflowY !== "visible") [t, bt] = [Math.max(t, b.top), Math.min(bt, b.bottom)];
        }
        if (s.position === "fixed") break;
      }
      return { l, t, r: rt, b: bt };
    };
    const all = [...document.body.querySelectorAll("*")].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.width > 1 && b.height > 1 && shown(e) && !e.closest("#rotate-lock,[aria-hidden='true'] svg defs");
    });
    // Cut off: drawn (after clipping) past the window's edges by more than 2 px. Outermost only.
    const cutSet = new Set<Element>();
    const cut: { el: string; box: ReturnType<typeof r>; past: string }[] = [];
    for (const e of all) {
      const c = clipped(e);
      if (c.r - c.l < 2 || c.b - c.t < 2) continue;
      const past = [c.l < -2 && "left", c.t < -2 && "top", c.r > W + 2 && "right", c.b > H + 2 && "bottom"].filter(Boolean).join(",");
      if (!past) continue;
      let p = e.parentElement;
      while (p && !cutSet.has(p)) p = p.parentElement;
      cutSet.add(e);
      if (!p && cut.length < 12) cut.push({ el: name(e), box: r(e.getBoundingClientRect()), past });
    }
    // Scroll: the page's, and every other box that scrolls (with how much it hides).
    const scrollers = all
      .filter((e) => {
        const s = getComputedStyle(e);
        return (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2) || (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2);
      })
      .slice(0, 8)
      .map((e) => ({ el: name(e), hidesY: e.scrollHeight - e.clientHeight, hidesX: e.scrollWidth - e.clientWidth }));
    // The board(s): the biggest, against the window.
    const boards = [...document.querySelectorAll(".hb-container, .hb-board")].filter(shown).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 40);
    boards.sort((a, b) => b.width - a.width);
    const board = boards[0] ? { ...r(boards[0]), ofShortSide: +(boards[0].width / Math.min(W, H)).toFixed(2), ofHeight: +(boards[0].height / H).toFixed(2), ofWidth: +(boards[0].width / W).toFixed(2) } : null;
    // Speech bubbles and banners: over the board, over a figure (a canvas or picture that isn't theirs), past the window.
    const hit = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const figures = all.filter((e) => (e.tagName === "CANVAS" || e.tagName === "IMG") && !e.closest(".hb-container, .hb-board")).map((e) => ({ e, b: e.getBoundingClientRect() }));
    const bubbles = all
      .filter((e) => /bubble/.test(e.className.toString()) && !/bubble/.test(e.parentElement?.className.toString() ?? "") && (e.textContent ?? "").trim())
      .map((e) => {
        const b = e.getBoundingClientRect();
        const overFig = figures.filter((f) => !e.contains(f.e) && !f.e.contains(e) && hit(b, f.b) > 0.15 * b.width * b.height).map((f) => name(f.e));
        return { el: name(e), text: (e.textContent ?? "").trim().slice(0, 60), box: r(b), overBoard: boards[0] ? Math.round((100 * hit(b, boards[0])) / (b.width * b.height)) : 0, overFigures: overFig.slice(0, 3) };
      });
    const banners = all.filter((e) => /fight-banner|power-banner/.test(e.className.toString())).map((e) => ({ el: name(e), box: r(e.getBoundingClientRect()) }));
    // Empty room: the main screen's content box against the window (how much of the window is drawn on).
    const main = document.querySelector("main, .screen, #app > *");
    return {
      window: { w: W, h: H },
      // (A page locked under a pop-up (overflow hidden on the root, as the coin pop-up's) doesn't scroll, whatever its height.)
      page: getComputedStyle(document.documentElement).overflowY === "hidden"
        ? { scrollX: 0, scrollY: 0, at: Math.round(scrollY) }
        : { scrollX: document.documentElement.scrollWidth - W, scrollY: document.documentElement.scrollHeight - H, at: Math.round(scrollY) },
      cut,
      scrollers,
      board,
      bubbles,
      banners,
      main: main ? r(main.getBoundingClientRect()) : null,
      phase: (window as any).match?.phase?.kind ?? null,
    };
  });
}

/** One still: the window's picture (CSS pixels) and its measurements; `moved`: what shifted between two looks, if measured. */
async function shoot(page: Page, screen: string, v: Viewport, extra: Record<string, unknown> = {}) {
  const file = `${screen}--${v.id}`;
  await page.screenshot({ path: `${OUT}/${file}.png`, scale: "css" });
  const m = await measure(page).catch((e) => ({ error: String(e) }));
  writeFileSync(`${OUT}/${file}.json`, JSON.stringify({ screen, size: v.id, url: page.url(), ...m, watch: await watchMeasure(page), ...extra }, null, 1));
}

/** The boxes that must stay put (the board, the screen's frame), to compare before and during a moment. */
const frame = (page: Page) =>
  page.evaluate(() => {
    const box = (s: string) => {
      const e = document.querySelector(s);
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)];
    };
    // (And every box around the board up to the screen, with its neighbors: a column beside the board that changes width moves it.)
    const around: Record<string, number[]> = {};
    for (let e = document.querySelector(".hb-container")?.parentElement; e && e !== document.body; e = e.parentElement)
      for (const c of e.parentElement?.children ?? []) {
        const b = c.getBoundingClientRect();
        if (b.width > 0) around[`${c.tagName.toLowerCase()}.${[...c.classList].slice(0, 2).join(".")}`] = [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)];
      }
    return { board: box(".hb-container"), dock: box(".boss-dock"), body: [document.documentElement.scrollWidth, document.documentElement.scrollHeight, Math.round(scrollY)], around };
  });
const moved = (a: Awaited<ReturnType<typeof frame>>, b: Awaited<ReturnType<typeof frame>>) => {
  const { around: x, ...ra } = a;
  const { around: y, ...rb } = b;
  const diff = (p: Record<string, unknown>, q: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(p).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(q[k])).map(([k, v]) => [k, { before: v, during: q[k] ?? null }]));
  const out = diff(ra, rb);
  // (The neighbors only when the board itself moved: what changed around it is the likely cause.)
  return out.board ? { ...out, around: diff(x, y) } : out;
};

async function open(browser: Browser, v: Viewport, name = "Layout Stills") {
  const page = await (await viewportContext(browser, v)).newPage();
  await named(page, name);
  return page;
}
const home = async (page: Page, q = "") => {
  await page.goto(`/?nolanding${q}`);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1200);
};

/** A boss battle (Boss alone) with `q`'s switches, at its first move. */
async function battle(page: Page, q: string) {
  await asAdmin(page);
  await page.goto(`/?nolanding&debug${q}`);
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
  await page.waitForTimeout(1500);
}
async function oneMove(page: Page) {
  const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  await submitMove(page, pickMove(fen, { byName: true }), fen);
}


/** Match options → Resign → confirm. */
async function resign(page: Page) {
  await page.getByRole("button", { name: "Match options" }).first().click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
}
/** An end screen at rest: its rewards run to their end (a tap that isn't a button skips them). */
async function settleEnd(page: Page) {
  await page.waitForTimeout(800);
  const rewards = page.getByTestId("es-rewards");
  if (await rewards.count()) {
    await page.mouse.click(4, 4);
    await expect(rewards.first()).toHaveAttribute("data-es", "done", { timeout: 30_000 }).catch(() => undefined);
  }
  await page.waitForTimeout(800);
}
/** A move tapped on the big board, either way up (its squares' box and the board's orientation). */
async function tapMove(page: Page, uci: string) {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!;
  const black = await page.locator(`.board-area ${BOARD_SEL.wrap}`).first().evaluate((el) => el.classList.contains("orientation-black"));
  for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    await page.mouse.click(box.x + ((black ? 7 - f : f) + 0.5) * (box.width / 8), box.y + ((black ? r : 7 - r) + 0.5) * (box.height / 8));
  }
}
/** A town home's card (a real tap, tapInTown), then its "Go in": the room drawn. */
async function townRoom(page: Page, id: string, name: string, q = "") {
  await page.goto(`/town?debug&pace=quick&sky=day${q}`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const card = await tapInTown(page, "home", id, page.getByRole("dialog", { name, exact: true }));
  await page.waitForTimeout(600);
  return card;
}
const room = (page: Page) => page.locator("canvas.town-shop-canvas");

type Case = { name: string; run: (browser: Browser, v: Viewport) => Promise<void> };
const CASES: Case[] = [
  {
    name: "home",
    run: async (browser, v) => {
      const page = await open(browser, v);
      await home(page);
      await shoot(page, "home", v);
    },
  },
  {
    name: "town",
    run: async (browser, v) => {
      const page = await open(browser, v);
      await page.goto("/town?sky=day");
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      await page.waitForTimeout(2000);
      await shoot(page, "town", v);
    },
  },
  {
    name: "boss",
    run: async (browser, v) => {
      // Dash: his start, then his Clock Slap (the test switch: his first move slaps), the stolen time in flight to him (Eric, Dec 2: it
      // flew off the bottom).
      const page = await open(browser, v);
      await battle(page, "&pace=quick&laststand=0&boss=dash&power=clockslap");
      await shoot(page, "boss-start", v);
      const before = await frame(page);
      await oneMove(page);
      // (Caught as the app draws it: the flight is about 0.4 s.)
      await page.waitForFunction(() => (window as any).match?.boss?.powers?.events?.some((e: { kind: string }) => e.kind === "slap") || document.querySelector(".dash-fly"), null, { timeout: 60_000, polling: "raf" }).catch(async (e) => {
        console.log("slap not seen", await page.evaluate(() => JSON.stringify({ phase: (window as any).match?.phase?.kind, boss: (window as any).match?.boss?.id, ev: (window as any).match?.boss?.powers?.events })));
        throw e;
      });
      await page.waitForTimeout(450);
      const during = await frame(page);
      await shoot(page, "boss-power", v, { moved: moved(before, during) });
    },
  },
  {
    name: "god-king",
    run: async (browser, v) => {
      // The God King's play-move: his cut-in banner (Eric, Dec 2: it shifted the whole page).
      const page = await open(browser, v);
      await battle(page, "&clock=60&laststand=0&boss=gingerbread");
      const before = await frame(page);
      await page.getByRole("button", { name: /God King: tap to summon/ }).click();
      await page.getByRole("menu", { name: "God King commands" }).waitFor();
      // (The menu fades in.)
      await page.waitForTimeout(700);
      await shoot(page, "god-king-menu", v);
      await page.getByRole("menuitem", { name: /Play move/ }).click();
      await page.locator(".fight-banner.king-cut").waitFor({ timeout: 20_000 });
      await page.waitForTimeout(500);
      const during = await frame(page);
      await shoot(page, "god-king-banner", v, { moved: moved(before, during) });
    },
  },
  {
    name: "results",
    run: async (browser, v) => {
      for (const outcome of ["win", "loss"] as const) {
        const page = await open(browser, v);
        await battle(page, "&clock=60&laststand=0&boss=gingerbread");
        await endBattle(page, outcome);
        await page.waitForTimeout(800);
        const rewards = page.getByTestId("es-rewards");
        if (await rewards.count()) {
          await page.mouse.click(4, 4);
          await expect(rewards.first()).toHaveAttribute("data-es", "done", { timeout: 30_000 }).catch(() => undefined);
        }
        await page.waitForTimeout(800);
        await shoot(page, `results-${outcome}`, v);
        await page.context().close();
      }
    },
  },
  {
    name: "shop",
    run: async (browser, v) => {
      const page = await open(browser, v);
      await page.addInitScript(() => localStorage.setItem("hunchess.crates.showUnowned", "1"));
      await giveCrates(page, "beta-001", 1, 2);
      await page.goto("/shop");
      await page.locator(".shop-coins-buy").waitFor({ timeout: 30_000 });
      await page.waitForTimeout(2500);
      await shoot(page, "shop", v);
      await page.locator(".shop-coins-buy").click();
      await page.waitForTimeout(1500);
      await shoot(page, "coins-popup", v);
      await page.goto("/shop?crates");
      await page.locator(".series-crate-row").first().waitFor({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "crates", v);
      await page.locator(`.crate-row[data-crate="beta-001"]`).click();
      await page.waitForTimeout(1200);
      await shoot(page, "crate-page", v);
      await page.getByRole("button", { name: /Open · 1 key/ }).click();
      await page.locator(".crate-opening .spin-tile").first().waitFor({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "crate-opening", v);
      await page.locator(".crate-opening .reveal-card").waitFor({ timeout: 40_000 });
      await page.waitForTimeout(2500);
      await shoot(page, "crate-reveal", v);
    },
  },
  {
    name: "pages",
    run: async (browser, v) => {
      const page = await open(browser, v);
      await home(page);
      for (const [screen, path, ready] of [
        ["settings", "/settings", ".fd-settings"],
        ["profile", "/profile", "main"],
        ["ladder", "/ladder", "main"],
      ] as const) {
        await page.goto(path);
        await page.locator(ready).first().waitFor({ timeout: 30_000 });
        await page.waitForTimeout(2000);
        await shoot(page, screen, v);
      }
      await page.goto("/settings");
      await page.locator(".fd-settings").getByRole("button", { name: /HunChess Handbook/ }).click();
      await expect(page.getByRole("heading", { level: 1, name: "HunChess Handbook" })).toBeVisible();
      await page.waitForTimeout(1000);
      await shoot(page, "handbook", v);
    },
  },
  {
    name: "crowd",
    run: async (browser, v) => {
      // 50 v 50 online: the lobby while the seats fill (bots after 8 s on the e2e server), then the match.
      const page = await open(browser, v);
      await home(page, `&debug&pace=quick&pool=ls${Math.random().toString(36).slice(2, 8)}`);
      await pickMode(page, "50 v 50");
      await page.getByRole("button", { name: "PLAY", exact: true }).click();
      await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("lobby");
      await page.waitForTimeout(2500);
      await shoot(page, "crowd-lobby", v);
      await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
      await page.waitForTimeout(1500);
      await shoot(page, "crowd-match", v);
    },
  },
  {
    name: "squads",
    run: async (browser, v) => {
      const page = await open(browser, v, "Tess Stills");
      await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
      const skip = page.getByRole("button", { name: "Skip votes" });
      await skip.waitFor({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "squads-votes", v);
      await skip.click();
      await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(2000);
      await shoot(page, "squads-game", v);
    },
  },
  {
    name: "duel",
    run: async (browser, v) => {
      // Ranked 1 v 1: one player alone in the queue, then the two meet (a pool of their own), the game, a resign at move 2: both results.
      const pool = `ls${Math.random().toString(36).slice(2, 8)}`;
      const pages: Page[] = [];
      for (const n of ["Ann Stills", "Bo Stills"]) {
        const p = await open(browser, v, n);
        await home(p);
        pages.push(p);
      }
      const [a, b] = pages as [Page, Page];
      await a.goto(`/1v1?nolanding&debug&pool=${pool}`);
      await expect(a.locator(".dv-search")).toContainText("Finding opponent", { timeout: 30_000 });
      await a.waitForTimeout(1500);
      await shoot(a, "duel-queue", v);
      await b.goto(`/1v1?nolanding&debug&pool=${pool}`);
      for (const p of pages) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 40_000 });
      const white = (await a.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w" ? a : b;
      const black = white === a ? b : a;
      await tapMove(white, "e2e4");
      await expect(black.locator(".dv-status")).toContainText(/Your (first )?move/, { timeout: 15_000 });
      await tapMove(black, "e7e5");
      await expect(white.locator(".dv-status")).toContainText(/Your (first )?move/, { timeout: 15_000 });
      await white.waitForTimeout(800);
      await shoot(white, "duel-game", v);
      await resign(white);
      await expect(white.getByTestId("es-title")).toHaveText("Defeat", { timeout: 20_000 });
      await settleEnd(white);
      await settleEnd(black);
      await shoot(white, "duel-result-loss", v);
      await shoot(black, "duel-result-win", v);
    },
  },
  {
    name: "crowd-end",
    run: async (browser, v) => {
      // 50 v 50 (offline, bots): its end screen after a resign.
      const page = await open(browser, v);
      await page.goto("/?nolanding&debug&pace=quick&mode=crowd&rounds=2&clock=30&augments=0");
      await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
      await soloFromHome(page);
      await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|watching)$/);
      await page.waitForTimeout(1000);
      await resign(page);
      await expect.poll(() => phase(page), { timeout: 15_000 }).toBe("results");
      await settleEnd(page);
      await shoot(page, "crowd-end", v);
    },
  },
  {
    name: "squads-more",
    run: async (browser, v) => {
      // Squads: the party sheet from home; then a Relay test lobby: your move, watching another board, resigned.
      const page = await open(browser, v, "Tess Stills");
      await home(page, `&debug&pool=ls${Math.random().toString(36).slice(2, 8)}`);
      await page.getByRole("radio", { name: /Squads/ }).click();
      await page.getByRole("radio", { name: /^Party/ }).click();
      const sheet = page.getByRole("dialog", { name: "Squads party" });
      await sheet.getByRole("button", { name: "Create a party" }).click();
      await page.locator(".sq-invite-code").waitFor({ timeout: 20_000 });
      await page.waitForTimeout(1200);
      await shoot(page, "squads-party", v);
      await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
      await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 30_000 });
      await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
      const fen = await expect
        .poll(
          () =>
            page.evaluate(() => {
              const s = (window as any).squads;
              const m = s?.lobby && [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
              const d = m?.current?.duties.find((x: any) => x.players.includes(s.myId) && x.role === "move");
              return d ? (m.boards[d.board].fen as string) : null;
            }),
          { timeout: 90_000, intervals: [250] },
        )
        .not.toBeNull()
        .then(() =>
          page.evaluate(() => {
            const s = (window as any).squads;
            const m = [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
            const d = m.current.duties.find((x: any) => x.players.includes(s.myId));
            return m.boards[d.board].fen as string;
          }),
        );
      const mine = new Chess(fen).moves({ verbose: true }).find((m) => !m.promotion && ["n", "p"].includes(m.piece))!;
      await tapMove(page, mine.from + mine.to);
      await expect(page.locator(".sq-status")).toContainText(/^Moved · Board/, { timeout: 10_000 });
      const others = page.locator("button.sq-tiny:not(.is-you)");
      await others.nth(3).click({ timeout: 10_000 });
      await expect(page.locator(".sq-status")).toContainText(/^Watching Board \d|is over/);
      await page.waitForTimeout(800);
      await shoot(page, "squads-watch", v);
      await page.locator("button.sq-tiny.is-you").click();
      await resign(page);
      await expect(page.locator(".sq-resigned h1")).toHaveText("You resigned", { timeout: 15_000 });
      await settleEnd(page);
      await shoot(page, "squads-end", v);
    },
  },
  {
    name: "review",
    run: async (browser, v) => {
      // The boss result's move-by-move review: two moves played, resigned, the review stepped to move 2 and scrolled to.
      const page = await open(browser, v);
      await page.goto("/?nolanding&debug&clock=60&laststand=0&boss=gingerbread");
      await bossAloneFromHome(page);
      for (let k = 0; k < 2; k++) {
        await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
        const plies = () => page.evaluate(() => (window as any).match?.phase?.board?.history?.length ?? (window as any).match?.moves?.length ?? 0);
        const before = await plies();
        await page.evaluate(async () => {
          const m = (window as any).match;
          const [top] = await m.runner.topMovesFor(m.phase.board.fen);
          m.submit(top.move);
        });
        await expect.poll(plies, { timeout: 30_000 }).toBeGreaterThanOrEqual(before + 2);
      }
      await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
      await resign(page);
      await expect.poll(() => phase(page), { timeout: 15_000 }).toBe("results");
      await settleEnd(page);
      const review = page.locator(".breakdown.inline").first();
      await review.scrollIntoViewIfNeeded();
      await page.getByRole("button", { name: "Next move" }).first().click().catch(() => undefined);
      await page.waitForTimeout(800);
      await shoot(page, "review", v);
    },
  },
  {
    name: "tower",
    run: async (browser, v) => {
      // The Battle Tower: its card in the town, its room and the clerk's card, floor 1's match (test switch: Qxf7 mates), its result.
      const page = await open(browser, v);
      const card = await townRoom(page, "tower", "Battle Tower", "&win=1");
      await shoot(page, "tower-card", v);
      await card.getByRole("button", { name: "Go in" }).click();
      await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "tower-room", v);
      const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
      await expect(async () => {
        if (await clerk.isVisible()) return;
        const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
        const cv = xy && (await room(page).boundingBox());
        expect(xy && cv, "the clerk on screen").toBeTruthy();
        await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
        await expect(clerk).toBeVisible({ timeout: 8000 });
      }).toPass({ timeout: 40_000 });
      await expect(clerk.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 20_000 });
      await page.waitForTimeout(800);
      await shoot(page, "tower-clerk", v);
      await clerk.getByRole("button", { name: "Start", exact: true }).click();
      await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
      await expect(page.getByText("Floor 1").first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(2500);
      await shoot(page, "tower-game", v);
      await submitMove(page, "h5f7");
      await expect(page.getByTestId("es-line")).toHaveText("Floor 1 cleared!", { timeout: 120_000 });
      await page.getByTestId("es-title").click();
      await settleEnd(page);
      await shoot(page, "tower-result", v);
    },
  },
  {
    name: "town-rooms",
    run: async (browser, v) => {
      // A boss's home: its card, then its room (Babur's Circus); the Colosseum.
      const page = await open(browser, v);
      const card = await townRoom(page, "tiger", "Babur's Circus");
      await shoot(page, "town-card", v);
      await card.getByRole("button", { name: "Go in" }).click();
      await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "town-room", v);
      await page.goto("/colosseum?fast");
      await page.waitForTimeout(4000);
      await shoot(page, "colosseum", v);
    },
  },
  {
    name: "account-pages",
    run: async (browser, v) => {
      // Signed in: the locker with two items, quests, friends, another player's profile (a mock, as a player sees it).
      const page = await open(browser, v);
      await asSignedIn(page, "stills");
      await giveItems(page, [
        { def: "beanie", color: "red" },
        { def: "beanie", color: "blue" },
      ]);
      await page.goto("/shop");
      await page.getByRole("tab", { name: "Locker", exact: true }).click({ timeout: 30_000 });
      await page.locator(".locker-item").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      await shoot(page, "locker", v);
      await page.goto("/?nolanding&quests=squad-up:1,fifty-fifty,regular:3");
      await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await page.getByRole("button", { name: /^(Daily )?Quests$/ }).first().click();
      await page.getByRole("dialog", { name: "Daily Quests" }).waitFor({ timeout: 15_000 });
      await page.waitForTimeout(1000);
      await shoot(page, "quests", v);
      await page.goto("/friends?nolanding");
      await expect(page.getByRole("heading", { name: "Friends" }).first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "friends", v);
      const other = await open(browser, v, "Viewer");
      await switchesOff(other);
      await home(other);
      const profile = demoProfile();
      await routeProfile(other, profile);
      await other.goto(`/profile/${profile.id}?nolanding`);
      await expect(other.getByRole("heading", { name: "HunChess", exact: true })).toBeVisible({ timeout: 30_000 });
      await other.waitForTimeout(1500);
      await shoot(other, "profile-other", v);
    },
  },
  {
    name: "front-pages",
    run: async (browser, v) => {
      // Signed out with accounts on: the sign-in screen; a legal page (the terms, in the Handbook).
      const page = await (await viewportContext(browser, v)).newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true } }));
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Sign in or sign up" })).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await shoot(page, "signin", v);
      const legal = await open(browser, v);
      await legal.goto("/terms");
      await expect(legal.locator("#hb-terms")).toBeInViewport({ timeout: 30_000 });
      await legal.waitForTimeout(1000);
      await shoot(legal, "legal-terms", v);
    },
  },
];

for (const c of CASES)
  for (const v of SIZES)
    test(`${c.name} on ${v.label}`, async ({ browser }) => {
      test.setTimeout(150_000);
      await c.run(browser, v);
    });
