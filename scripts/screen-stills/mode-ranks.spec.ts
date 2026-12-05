import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Browser, type Page, type Route } from "@playwright/test";
import { LEAVES, RANKED_1V1, MODE_RANKS, rankView, type LadderAnswer, type ModeRankResult, type RankView } from "@chessroyale/core";
import { named, pickMove, soloFromHome, submitMove, test } from "../../e2e/helpers.ts";
import { KEY_SIZES } from "../key-sizes.mjs";
import { modeRankLine } from "../../packages/app/src/ranked.ts";

/**
 * 50 v 50's and Squads' ranks on screen (R2, Dec 5; docs/ideas/mode-ranks.md section 4): home with each mode picked, the profile card's
 * mode entries, the ladder's mode tabs and the 50 v 50 podium's rank box, at every key size (scripts/key-sizes.mjs). The server's
 * answers are faked (`page.route`) to show a ranked player; the podium is a real solo game whose result asks for its rank as an online
 * one does. `STILLS_OUT` (default stills-out/mode-ranks); `npx playwright test -c scripts/screen-stills mode-ranks` with the local
 * server (E2E_REUSE=1 to use one running). Then `node scripts/screen-stills/sheet.mjs`-style sheets: one per screen, every key size.
 */
const OUT = resolve(process.env.STILLS_OUT || "stills-out/mode-ranks");
mkdirSync(OUT, { recursive: true });

/** A rank as the server shows it: a tier and division with its points, a top tier, or placements. */
function rv(tier: string, division: number | null, points: number, placement?: { played: number; of: number }): RankView {
  const R = RANKED_1V1;
  if (placement) return rankView({ games: placement.played, ladder: null }, { ...R, placements: { ...R.placements, games: placement.of } });
  const t = R.tiers.findIndex((x) => x.name === tier);
  if (t < 0) return rankView({ games: R.placements.games, ladder: R.topFloor + points, place: 40 }, R);
  return rankView({ games: R.placements.games, ladder: (t * R.divisions + (R.divisions - division!)) * R.pointsPerDivision + points }, R);
}

const CROWD = { rank: rv("Gold", 2, 45), games: 24, wins: 3, peak: rv("Paragon", 4, 10) };
const SQUADS = { rank: rv("", null, 0, { played: 2, of: MODE_RANKS.squads.placements }), games: 2, wins: 0, peak: null };
const LEAVES6 = { marks: 6, level: 0, lockedUntil: null, lock: null, delaySec: 0, nextDodge: { rp: 0, lockoutMin: 0 }, dodged: null };

/** /api/me and /api/profile with the mode ranks (and 50 v 50's leaves: `leaves`). */
async function fakeProfile(page: Page, leaves: unknown = null) {
  await page.route(/\/api\/me(\?|$)/, async (route: Route) => {
    const r = await route.fetch();
    const body = await r.json();
    await route.fulfill({ response: r, json: { ...body, crowdRank: CROWD, squadsRank: SQUADS, modeLeaves: { crowd: leaves, squads: null } } });
  });
  await page.route(/\/api\/profile\//, async (route: Route) => {
    const r = await route.fetch();
    const body = await r.json();
    const now = Date.now();
    const recent = [
      { mode: "crowd", online: true, placement: 7, players: 100, team: "w", won: true, survived: null, bestMove: null, bossElo: null, playedAt: now - 40 * 60_000, ranked: true, rp: 18 },
      { mode: "squads", online: true, placement: 2, players: 8, team: null, won: null, survived: null, bestMove: null, bossElo: null, playedAt: now - 3 * 3_600_000, ranked: true, rp: null },
      { mode: "crowd", online: true, placement: 61, players: 100, team: "b", won: false, survived: null, bestMove: null, bossElo: null, playedAt: now - 26 * 3_600_000, ranked: true, rp: -9 },
    ];
    await route.fulfill({ response: r, json: { ...body, crowdRank: CROWD, squadsRank: SQUADS, recent: [...recent, ...(body.recent ?? [])] } });
  });
}

const NAMES = ["Vesper", "Kitsune", "Mo Tal", "Rookery", "Annika", "Bo", "Castle Kid", "Greta", "Hugo", "Ines", "Jules", "Kai", "Lina", "Milo"];
function ladder(mode: "50v50" | "squads"): LadderAnswer {
  const R = RANKED_1V1;
  const rows = NAMES.map((name, i) => {
    const rank = i < 2 ? rankView({ games: 30, ladder: R.topFloor + 300 - i * 90, place: i + 1 }, R) : rv(["Radiant", "Sublime", "Illustrious", "Paragon", "Gold"][Math.min(4, Math.floor((i - 2) / 3))]!, 1 + ((i * 2) % 5), 70 - i * 3);
    const games = 140 - i * 7;
    return { uid: `u${i}`, name, look: {}, place: i + 1, rank, games, wins: Math.max(0, 31 - i * 2), losses: 0, draws: 0, streak: 0 };
  });
  return { season: 1, mode, total: 400, rows, you: { placement: { played: 1, of: MODE_RANKS.crowd.placements } } };
}

type Size = (typeof KEY_SIZES)[number];
const ctx = (browser: Browser, s: Size) => browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });

for (const s of KEY_SIZES) {
  test(`home, profile and ladder at ${s.name} ${s.width}x${s.height}`, async ({ browser }) => {
    const id = `${s.width}x${s.height}`;
    // Home with 50 v 50 picked: its rank under your name; six leaves: how many more lock it.
    const c = await ctx(browser, s);
    const page = await c.newPage();
    await named(page, "Tess");
    await fakeProfile(page, LEAVES6);
    await page.goto("/?nolanding&mode=crowd");
    await expect(page.locator(".fd-rank-mode")).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/home-crowd-note--${id}.png` });
    // (The note dismissed: the line under your name in view.)
    await page.locator(".fd-notice").getByRole("button", { name: "Dismiss" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/home-crowd--${id}.png` });
    // Squads picked, locked: the countdown above PLAY, PLAY greyed.
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await fakeProfile(page, null);
    await page.route(/\/api\/me(\?|$)/, async (route: Route) => {
      const r = await route.fetch();
      const body = await r.json();
      await route.fulfill({ response: r, json: { ...body, crowdRank: CROWD, squadsRank: SQUADS, modeLeaves: { crowd: null, squads: { ...LEAVES6, marks: 8, lock: "leaves", lockedUntil: Date.now() + 5 * 3_600_000 } } } });
    });
    await page.goto("/?nolanding&mode=squads");
    await expect(page.locator(".fd-rank-mode")).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(800);
    if (await page.locator(".fd-notice").count()) await page.locator(".fd-notice").getByRole("button", { name: "Dismiss" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/home-squads--${id}.png` });
    // Your profile, its card on 50 v 50.
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await fakeProfile(page);
    await page.goto("/profile?nolanding");
    await page.getByRole("button", { name: /View public profile/ }).click({ timeout: 30_000 });
    const menu = page.getByRole("button", { name: /^Ranked mode/ });
    await expect(menu).toBeEnabled({ timeout: 30_000 });
    await menu.click();
    await page.getByRole("menuitemradio", { name: "50 v 50" }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/profile-crowd--${id}.png`, fullPage: s.mobile && s.width < 700 });
    // The ladder on 50 v 50.
    await page.route(/\/api\/ladder\?mode=(50v50|squads)/, (route: Route) => route.fulfill({ json: ladder(new URL(route.request().url()).searchParams.get("mode") as "50v50") }));
    await page.goto("/ladder?nolanding&mode=50v50");
    await expect(page.locator(".ld-item").first()).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/ladder-crowd--${id}.png` });
    await c.close();
  });
}

/** The podium: a real solo 50 v 50 to its end, its result asking for its rank as an online match's does (the answer faked). */
for (const mobile of [true, false]) {
  test(`podium (${mobile ? "touch" : "mouse"})`, async ({ browser }) => {
    test.setTimeout(12 * 60_000);
    const sizes = KEY_SIZES.filter((s) => s.mobile === mobile);
    const c = await ctx(browser, sizes[0]!);
    const page = await c.newPage();
    await named(page, "Tess");
    const rank: ModeRankResult = { mode: "50v50", counted: true, rp: -6, rank: CROWD.rank };
    await page.route(/\/api\/xp\?game=/, (route: Route) =>
      route.fulfill({ json: { xp: { before: 1200, after: 1290, levelBefore: 4, levelAfter: 4, parts: [{ label: "Played", xp: 90 }] }, rank } }),
    );
    await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=20&augments=0&limit=10&nolanding");
    await soloFromHome(page);
    // (Asks for its XP and rank by a code, as an online match does.)
    await page.waitForFunction(() => !!(window as any).match, null, { timeout: 60_000 });
    await page.evaluate(() => Object.assign((window as any).match, { serverPaced: true, code: "ABCDE" }));
    const stop = Date.now() + 10 * 60_000;
    while (Date.now() < stop) {
      const s = await page.evaluate(() => {
        const m = (window as any).match;
        return { kind: m?.phase?.kind as string, fen: m?.phase?.board?.fen as string | undefined, allowed: (m?.runner?.crowdAllowed?.() ?? null) as string[] | null };
      });
      if (s.kind === "results") break;
      if (s.kind === "play" && s.fen) await submitMove(page, pickMove(s.fen, { allowed: s.allowed }), s.fen);
      await page.waitForTimeout(400);
    }
    await expect(page.getByTestId("pod-rank")).toContainText("RP", { timeout: 30_000 });
    for (const s of sizes) {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.waitForTimeout(700);
      await page.mouse.click(4, 4);
      await page.waitForTimeout(700);
      await page.locator(".pod-you").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/podium--${s.width}x${s.height}.png` });
    }
    await c.close();
  });
}

/**
 * The match menu's Resign confirm in a ranked 50 v 50 (#1258's review, M1): a solo 50 v 50 told it's an online, ranked one (`modeRanked`,
 * the lobby's word), your 50 v 50 rank placed and its leave rules on (/api/me faked), so the confirm adds what leaving costs.
 */
for (const mobile of [true, false]) {
  test(`resign confirm (${mobile ? "touch" : "mouse"})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const sizes = KEY_SIZES.filter((s) => s.mobile === mobile);
    const c = await ctx(browser, sizes[0]!);
    const page = await c.newPage();
    await named(page, "Tess");
    await fakeProfile(page, { ...LEAVES6, marks: 0 });
    await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=60&augments=0&nolanding");
    await soloFromHome(page);
    await page.waitForFunction(() => (window as any).match?.phase?.kind === "play", null, { timeout: 90_000 });
    await page.evaluate(() => Object.assign((window as any).match, { serverPaced: true, seatToBot: true, modeRanked: true }));
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
    await expect(page.getByRole("alertdialog").locator(".mm-confirm-note")).toContainText("costs");
    for (const s of sizes) {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/resign-confirm--${s.width}x${s.height}.png` });
    }
    await c.close();
  });
}

/**
 * The Squads Resign confirm (#1263's review, M1): its sentence is the longest (six lines at 360 px against 50 v 50's four). A test lobby
 * mid-bracket told it counts for the rank (its `lobby` messages carry `ranked`, as a counted lobby's do), your Squads rank placed and its
 * leave rules on (/api/me faked), so the confirm adds "…and costs 10 RP more." Each size checks the box and its buttons whole on screen.
 */
for (const mobile of [true, false]) {
  test(`squads resign confirm (${mobile ? "touch" : "mouse"})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const sizes = KEY_SIZES.filter((s) => s.mobile === mobile);
    const c = await ctx(browser, sizes[0]!);
    const page = await c.newPage();
    await named(page, "Tess");
    await page.route(/\/api\/me(\?|$)/, async (route: Route) => {
      const r = await route.fetch();
      const body = await r.json();
      await route.fulfill({ response: r, json: { ...body, crowdRank: CROWD, squadsRank: CROWD, modeLeaves: { crowd: null, squads: { ...LEAVES6, marks: 0 } } } });
    });
    await page.routeWebSocket(/\/api\/squads\/lobby\/[A-Za-z2-9]{5}\/ws/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((m) => server.send(m));
      server.onMessage((m) => {
        const msg = typeof m === "string" && m.includes('"lobby"') ? JSON.parse(m) : null;
        ws.send(msg?.t === "lobby" ? JSON.stringify({ ...msg, lobby: { ...msg.lobby, ranked: true } }) : m);
      });
    });
    await page.goto("/squads/test/relay?nolanding&debug&clock=90,0,3,0");
    await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 60_000 });
    await expect.poll(() => page.evaluate(() => (window as any).squads?.lobby?.phase ?? null), { timeout: 20_000 }).toBe("bracket");
    await expect(page.locator(".sq-game")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm.locator(".mm-confirm-note")).toContainText(`costs ${LEAVES.leaveRp} RP more.`);
    for (const s of sizes) {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.waitForTimeout(600);
      // (Whole: the box inside the screen, its sentence not cut inside it, and each button inside the box and the screen.)
      const fit = await confirm.evaluate((box) => {
        const inside = (r: DOMRect, o: { left: number; top: number; right: number; bottom: number }) => r.left >= o.left - 0.5 && r.top >= o.top - 0.5 && r.right <= o.right + 0.5 && r.bottom <= o.bottom + 0.5;
        const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
        const b = box.getBoundingClientRect();
        const note = box.querySelector(".mm-confirm-text") as HTMLElement;
        const buttons = [...box.querySelectorAll(".mm-confirm-actions button")].map((x) => x.getBoundingClientRect());
        return { box: inside(b, view), note: note.scrollHeight <= note.clientHeight + 1 && inside(note.getBoundingClientRect(), b), buttons: buttons.length === 2 && buttons.every((r) => inside(r, b) && inside(r, view)) };
      });
      console.log(`squads resign confirm at ${s.width}x${s.height}: ${JSON.stringify(fit)}`);
      expect(fit, `${s.width}x${s.height}`).toEqual({ box: true, note: true, buttons: true });
      await page.screenshot({ path: `${OUT}/squads-resign-confirm--${s.width}x${s.height}.png` });
    }
    await c.close();
  });
}

/** One sheet per screen: its stills at every key size there are, side by side, labeled (as scripts/key-sizes.mjs's sizesSheet). */
test.afterAll(async ({ browser }) => {
  const files = readdirSync(OUT).filter((f) => f.endsWith(".png") && f.includes("--"));
  const screens = [...new Set(files.map((f) => f.split("--")[0]!))];
  for (const screen of screens) {
    const cells = KEY_SIZES.flatMap((s) => {
      const f = `${screen}--${s.width}x${s.height}.png`;
      if (!files.includes(f)) return [];
      const png = readFileSync(`${OUT}/${f}`).toString("base64");
      return [`<figure><figcaption>${s.name} · ${s.width} × ${s.height}</figcaption><img src="data:image/png;base64,${png}" style="width:${s.width / 2}px"></figure>`];
    }).join("");
    const page = await browser.newPage({ viewport: { width: 2400, height: 800 } });
    await page.setContent(
      `<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${cells}</body>` +
        `<style>figure{margin:0}figcaption{margin-bottom:6px}img{display:block;border:1px solid #555}</style>`,
    );
    await page.screenshot({ path: `${OUT}/sheet-${screen}.png`, fullPage: true });
    await page.close();
  }
});

/** The ranked Squads lines (ranked.ts modeRankLine): [still's name, text, class, tier color]. */
const SQUADS_GOLD = rv("Gold", 2, 45);
const SQUADS_LINES: readonly (readonly [string, string, string, string])[] = [
  ["wait", modeRankLine({ mode: "squads", counted: false, rp: null, rank: SQUADS_GOLD, waiting: true }, true), " wait", ""],
  ["gain", modeRankLine({ mode: "squads", counted: true, rp: 18, rank: SQUADS_GOLD }, true), "", SQUADS_GOLD.color],
  ["bots", modeRankLine({ mode: "squads", counted: false, rp: null, rank: SQUADS_GOLD }, false), "", ""],
  ["late", modeRankLine({ mode: "squads", counted: false, rp: null, rank: SQUADS_GOLD, late: true }, true), "", ""],
];

/** Squads' results (a test lobby straight at the final, ended by Next round): your rank's line under your squad's place. */
for (const mobile of [true, false]) {
  test(`squads results (${mobile ? "touch" : "mouse"})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000);
    const sizes = KEY_SIZES.filter((s) => s.mobile === mobile);
    const c = await ctx(browser, sizes[0]!);
    const page = await c.newPage();
    await named(page, "Tess");
    await page.goto("/squads/test/final?nolanding&debug&clock=90,0,3,0");
    await page.getByRole("button", { name: "Skip votes" }).click({ timeout: 60_000 });
    await page.getByRole("button", { name: "Next round" }).click({ timeout: 60_000 });
    await expect(page.getByTestId("sq-rank")).toBeVisible({ timeout: 30_000 });
    for (const s of sizes) {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.waitForTimeout(700);
      await page.mouse.click(4, 4);
      await page.waitForTimeout(700);
      await page.getByTestId("sq-rank").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/squads-results--${s.width}x${s.height}.png` });
      // (#1258's review, M4: a test lobby's line is always "Unranked match", so the ranked lines are written into the same element, with
      // their own class and color, and each is measured whole: its text never wider than its box.)
      for (const [name, text, cls, tier] of SQUADS_LINES) {
        const cut = await page.getByTestId("sq-rank").evaluate(
          (el, [text, cls, tier]) => {
            el.textContent = text;
            el.className = `sq-rank-line${cls}`;
            if (tier) el.setAttribute("style", `--tier: ${tier}`);
            else el.removeAttribute("style");
            return el.scrollWidth > el.clientWidth;
          },
          [text, cls, tier] as const,
        );
        console.log(`squads line ${name} at ${s.width}x${s.height}: ${cut ? "CUT" : "whole"}`);
        await page.screenshot({ path: `${OUT}/squads-${name}--${s.width}x${s.height}.png` });
      }
    }
    await c.close();
  });
}
