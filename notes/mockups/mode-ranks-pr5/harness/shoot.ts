/**
 * MOCKUP ONLY (mode ranks PR 5): the stills. The real app on the local server (wrangler dev, :8788) with a throwaway patch for the mode
 * ranks' screens (mockup.patch), and the results on a dev page (Vite, :5199, mode-ranks-preview.html) over the real end-screen
 * components. Every number is made up: the server's /api/me, /api/profile/ID and /api/ladder answers are adjusted or replaced here.
 *   npx tsx mock-shoot.ts <out dir> [still ids…]
 */
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page, type Route } from "@playwright/test";
import { RANKED_1V1, modeRankSettings, rankView, type RankView } from "@chessroyale/core";

const OUT = process.argv[2] ?? "mock-out";
const ONLY = process.argv.slice(3);
mkdirSync(OUT, { recursive: true });
const APP = "http://localhost:8788";
const DEV = "http://localhost:5199";

const CROWD = modeRankSettings("crowd");
const SQUADS = modeRankSettings("squads");
/** A ladder at a tier's division and points ("gold", 2, 45). */
const ladderAt = (tier: string, division: number, points: number) => {
  const t = RANKED_1V1.tiers.findIndex((x) => x.name.toLowerCase() === tier);
  return (t * RANKED_1V1.divisions + (RANKED_1V1.divisions - division)) * RANKED_1V1.pointsPerDivision + points;
};
const rank = (s: typeof CROWD, games: number, ladder: number | null, place?: number): RankView => rankView({ games, ladder, place }, s);

const ME_1V1 = rank(RANKED_1V1, 59, ladderAt("gold", 3, 45));
const ME_CROWD = { rank: rank(CROWD, 41, ladderAt("gold", 2, 45)), games: 41, wins: 3, peak: rank(CROWD, 41, ladderAt("gold", 1, 12)) };
const ME_SQUADS = { rank: rank(SQUADS, 23, ladderAt("silver", 1, 62)), games: 23, wins: 4, peak: rank(SQUADS, 23, ladderAt("gold", 5, 8)) };

type Size = { id: string; width: number; height: number; phone: boolean };
const S360: Size = { id: "360x740", width: 360, height: 740, phone: true };
const S390: Size = { id: "390x844", width: 390, height: 844, phone: true };
const S430: Size = { id: "430x932", width: 430, height: 932, phone: true };
const S1366: Size = { id: "1366x768", width: 1366, height: 768, phone: false };
const S2048: Size = { id: "2048x1152", width: 2048, height: 1152, phone: false };

async function newPage(browser: Browser, s: Size, theme: "light" | "dark"): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: { width: s.width, height: s.height },
    deviceScaleFactor: s.phone ? 2 : 1,
    isMobile: s.phone,
    hasTouch: s.phone,
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  await ctx.addInitScript((t) => {
    try {
      localStorage.setItem("brc.name", "Hunter");
      localStorage.setItem("brc.theme", t);
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.quests.seenDay", "9999999999999");
      localStorage.setItem("hunchess.quests.noPop", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
    } catch {
      // No storage.
    }
  }, theme);
  const page = await ctx.newPage();
  // Your profile: signed in as "Hunter", the made-up 1 v 1 rank and the two mode ranks (PR 5 would add these to /api/me).
  await page.route(/\/api\/me(\?|$)/, async (route) => {
    const res = await route.fetch({ url: route.request().url().replace(/^https?:\/\/[^/]+/, APP) });
    const body = await res.json();
    await route.fulfill({
      json: {
        ...body,
        user: { ...body.user, name: "Hunter", signedIn: true },
        xp: 1180,
        ranked1v1: { ...(body.ranked1v1 ?? {}), rank: ME_1V1, games: 59, wins: 34, losses: 25, draws: 0 },
        crowdRank: ME_CROWD,
        squadsRank: ME_SQUADS,
      },
    });
  });
  // The dev page (Vite) has no API of its own: the local server's.
  if (true) {
    await page.route(/:5199\/api\/(?!me(\?|$))/, async (route: Route) => {
      const url = route.request().url().replace(DEV, APP);
      if (/\/api\/xp\?game=/.test(url)) return route.fulfill({ json: { xp: { before: 1180, after: 1290, levelBefore: 9, levelAfter: 9, parts: [{ label: "Placed 2nd", xp: 80 }, { label: "Match", xp: 30 }], coins: { play: 14, bonus: 10, parts: [{ label: "2nd place", coins: 10 }], step: 0, today: { play: 86, bonus: 40 } } } } });
      const res = await route.fetch({ url });
      await route.fulfill({ response: res });
    });
  }
  return page;
}

async function shoot(page: Page, name: string, full = false) {
  await page.evaluate(() => document.fonts.ready);
  // (An end screen: its sequence to the end, as scripts/screen-stills does: a tap that isn't a button skips it.)
  const rewards = page.getByTestId("es-rewards");
  if (await rewards.count()) {
    await page.waitForFunction(() => !/Counting your XP/.test(document.body.innerText), null, { timeout: 30_000 }).catch(() => undefined);
    await page.mouse.click(4, 4);
    await page.waitForFunction(() => document.querySelector('[data-testid="es-rewards"]')?.getAttribute("data-es") === "done", null, { timeout: 30_000 }).catch(() => console.log("not done", name));
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log("shot", name);
}

// ---- the public profile ----

const daysBack = (n: number) => Date.now() - n * 86_400_000 - 3_600_000;
function profile() {
  return {
    id: "demo-hunter",
    name: "Hunter",
    icon: "♟",
    look: {
      skin: { def: "suit-and-tie", color: "opal", color2: "opal", blemish: 4, seed: 11 },
      head: { def: "pirate-hat", color: "opal", blemish: 20, seed: 12 },
      weapon: { def: "gift-tube", color: "cobalt", blemish: 55, seed: 3 },
    },
    pawn: "white",
    joinedAt: Date.UTC(2026, 9, 2, 12),
    lastSeen: Date.now(),
    online: true,
    level: 9,
    rating: null,
    topPercent: null,
    banned: false,
    ranked1v1: { rank: ME_1V1, games: 59, wins: 34, losses: 25, draws: 0, peak: rank(RANKED_1V1, 59, ladderAt("paragon", 4, 10)), streak: 3, recent: [] },
    crowdRank: ME_CROWD,
    squadsRank: ME_SQUADS,
    crowd: { games: 41, wins: 3, avgPlace: 21.4, best: 1, cutsSurvivedPct: 80, brilliant: 4 },
    boss: { raids: 6, bossesBeaten: 2, strikesSurvived: 9, lastStands: 1, survivedPct: 50, brilliant: 2 },
    ratingHistory: [],
    bossesBeaten: [],
    recent: [
      { mode: "crowd", online: true, placement: 7, players: 100, team: "w", won: true, survived: null, bestMove: null, bossElo: null, playedAt: Date.now() - 2 * 3_600_000, ranked: true, rp: 18 },
      { mode: "squads", online: true, placement: 2, players: 32, team: null, won: false, survived: null, bestMove: null, bossElo: null, playedAt: Date.now() - 5 * 3_600_000, ranked: true, rp: 15 },
      { mode: "crowd", online: true, placement: 61, players: 100, team: "b", won: false, survived: null, bestMove: null, bossElo: null, playedAt: daysBack(1), ranked: true, rp: -6 },
      { mode: "squads", online: true, placement: 5, players: 32, team: null, won: false, survived: null, bestMove: null, bossElo: null, playedAt: daysBack(2), ranked: true, rp: -11 },
      { mode: "crowd", online: true, placement: 23, players: 100, team: "w", won: true, survived: null, bestMove: null, bossElo: null, playedAt: daysBack(3), ranked: false, rp: null },
    ],
  };
}

// ---- the ladder ----

const NAMES = ["Kestrel", "Marlowe", "Juniper", "Tobias", "Quillon", "Harper", "Rowan", "Sable", "Ines", "Dashiell", "Wren", "Otto", "Larkspur", "Beckett", "Calloway", "Delphine", "Emrys", "Fenwick", "Gideon", "Hollis", "Ivo", "Jessamy", "Kit", "Lucan"];
const LOOKS = [
  { head: { def: "wizard-hat", color: "red", blemish: 10, seed: 1 } },
  { head: { def: "party-hat", color: "cobalt", blemish: 30, seed: 2 } },
  { skin: { def: "ninja-gi", color: "midnight", blemish: 0, seed: 4 } },
  {},
  { head: { def: "pirate-hat", color: "opal", blemish: 20, seed: 12 } },
];
function ladder(mode: "50v50" | "squads") {
  const s = mode === "50v50" ? CROWD : SQUADS;
  const top = 2800 + (mode === "50v50" ? 214 : 96);
  const rows = Array.from({ length: 60 }, (_, i) => {
    const l = Math.max(0, top - i * (i < 3 ? 60 : 37));
    const games = 180 - i * 2;
    const wins = Math.max(1, Math.round(games * (mode === "50v50" ? 0.09 - i * 0.001 : 0.31 - i * 0.003)));
    return { uid: `u${i}`, name: NAMES[i % NAMES.length]! + (i >= NAMES.length ? String(i) : ""), look: LOOKS[i % LOOKS.length], place: i + 1, rank: rank(s, games, l, i + 1), games, wins, losses: 0, draws: 0, streak: 0 };
  });
  const you = mode === "50v50" ? { uid: "me", name: "Hunter", look: LOOKS[4], place: 1287, rank: ME_CROWD.rank, games: 41, wins: 3, losses: 0, draws: 0, streak: 0 } : { placement: { played: 1, of: 3 } };
  return { season: 1, mode, total: mode === "50v50" ? 8421 : 3110, rows, you };
}

// ---- the stills ----

type Still = { id: string; size: Size; theme: "light" | "dark"; run: (p: Page) => Promise<boolean | void> };
const STILLS: Still[] = [
  { id: "01-50v50-results-phone", size: S390, theme: "light", run: async (p) => void (await p.goto(`${DEV}/mode-ranks-preview.html?view=crowd`), await p.waitForSelector(".pod-rp-on"), await p.waitForTimeout(1500)) || true },
  { id: "02-50v50-results-computer", size: S1366, theme: "dark", run: async (p) => void (await p.goto(`${DEV}/mode-ranks-preview.html?view=crowd`), await p.waitForSelector(".pod-rp-on"), await p.waitForTimeout(1500)) || true },
  { id: "03-squads-results-phone", size: S360, theme: "light", run: async (p) => void (await p.goto(`${DEV}/mode-ranks-preview.html?view=squads`), await p.waitForTimeout(9000)) || true },
  { id: "04-squads-results-computer", size: S2048, theme: "light", run: async (p) => void (await p.goto(`${DEV}/mode-ranks-preview.html?view=squads`), await p.waitForTimeout(9000)) || true },
  { id: "05-results-every-case-phone", size: S390, theme: "light", run: async (p) => void (await p.goto(`${DEV}/mode-ranks-preview.html?view=states`), await p.waitForSelector(".mk-state")) || true },
  {
    id: "06-profile-50v50-phone",
    size: S430,
    theme: "dark",
    run: async (p) => {
      await p.route(/\/api\/profile\/demo-hunter$/, (r) => r.fulfill({ json: profile() }));
      await p.goto(`${APP}/profile/demo-hunter?nolanding&pp=50v50`);
      await p.waitForSelector(".pp-ranked .pp-tier");
    },
  },
  {
    id: "07-profile-squads-computer",
    size: S1366,
    theme: "light",
    run: async (p) => {
      await p.route(/\/api\/profile\/demo-hunter$/, (r) => r.fulfill({ json: profile() }));
      await p.goto(`${APP}/profile/demo-hunter?nolanding&pp=squads`);
      await p.waitForSelector(".pp-ranked .pp-tier");
    },
  },
  { id: "08-home-A-phone", size: S390, theme: "light", run: (p) => home(p, "a", "50 v 50") },
  { id: "09-home-B-phone", size: S390, theme: "light", run: (p) => home(p, "b", "50 v 50") },
  {
    id: "10-ladder-50v50-phone",
    size: S360,
    theme: "light",
    run: async (p) => {
      await p.route(/\/api\/ladder\?mode=(50v50|squads)/, (r) => r.fulfill({ json: ladder(new URL(r.request().url()).searchParams.get("mode") as "50v50") }));
      await p.goto(`${APP}/ladder?nolanding&ld=50v50`);
      await p.waitForSelector(".ld-item");
    },
  },
  {
    id: "11-ladder-squads-computer",
    size: S1366,
    theme: "dark",
    run: async (p) => {
      await p.route(/\/api\/ladder\?mode=(50v50|squads)/, (r) => r.fulfill({ json: ladder(new URL(r.request().url()).searchParams.get("mode") as "squads") }));
      await p.goto(`${APP}/ladder?nolanding&ld=squads`);
      await p.waitForSelector(".ld-item");
    },
  },
  {
    id: "12-handbook-phone",
    size: S430,
    theme: "light",
    run: async (p) => {
      await p.goto(`${APP}/handbook?nolanding#hb-crowd`);
      await p.waitForTimeout(1500);
      await p.evaluate(() => {
        // (The 50 v 50 section's new line at the top of the screen, then lit so it's easy to find.)
        const li = [...document.querySelectorAll("li")].find((x) => x.textContent?.startsWith("50 v 50 has a rank of its own"));
        li?.scrollIntoView({ block: "center" });
        for (const x of document.querySelectorAll("li")) if (/has a rank of its own/.test(x.textContent ?? "")) (x as HTMLElement).style.background = "rgba(255, 214, 64, 0.28)";
      });
    },
  },
];

async function home(p: Page, opt: "a" | "b", mode: string) {
  await p.goto(`${APP}/?nolanding&home=${opt}`);
  await p.waitForSelector(".fd-modes");
  await p.waitForTimeout(1200);
  await p.locator(".fd-ranked .fd-modes button", { hasText: mode }).first().click();
  await p.waitForTimeout(600);
}

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
for (const s of STILLS) {
  if (ONLY.length && !ONLY.some((o) => s.id.startsWith(o))) continue;
  const page = await newPage(browser, s.size, s.theme);
  try {
    await s.run(page);
    const full = s.size.phone && /results/.test(s.id);
    await shoot(page, `${s.id}-${s.size.id}-${s.theme}`, full);
  } catch (e) {
    console.log("FAILED", s.id, String(e).slice(0, 400));
    await page.screenshot({ path: `${OUT}/${s.id}-FAILED.png` }).catch(() => undefined);
  }
  await page.context().close();
}
await browser.close();
