import { expect, type Page } from "@playwright/test";
import { Chess, type Move } from "chess.js";
import { BOSS_BANNER, BANNER_PLUS_MS } from "@chessroyale/core";
import { asAdmin, pickMove, test, bossAloneFromHome } from "./helpers.ts";
import { phase, play, quietMove, yourMove } from "./boss-battle.ts";

/**
 * Every banner over the board a boss banner's whole length, and nothing of what follows under it (Eric, Oct 24: "we need
 * the banners to appear… at least… 3/4 of a second longer… when the boss ults, when your queen is down, for any mode";
 * docs/decisions/2026-10-24-banner-and-speech-time.md). Measured as on Oct 16: Boss alone, real taps, every painted
 * frame. For each, how long its banner was on the page and when the first thing after it moved: the toy block's
 * flight, the Big Bounce's leap, Hollow's drop for Lights out, Leapfrog's hop, and, after Babur's warning and QUEEN
 * DOWN!, your turn. Each asserts the banner was up its length (BOSS_BANNER.ms and the extra) and that nothing moved
 * before it had gone.
 *
 * `BANNERPLUS=0 npx playwright test e2e/banner-time.spec.ts` plays them with `?bannerplus=0` (the switch: seconds), to
 * compare; each test logs its numbers ("banner-time: …").
 */
const asked = process.env.BANNERPLUS;
const plusMs = asked === undefined ? BANNER_PLUS_MS : Math.round(Number(asked) * 1000);
const plusParam = asked === undefined ? "" : `&bannerplus=${asked}`;
const shownMs = BOSS_BANNER.ms + plusMs;

/** Your move, by tapping its squares (after a real think). */
/** quietMove's options here: a quiet move (no capture, no promotion), `want`'s first; a minute for your move. */
const calm = (want: string[] = []) => ({ wait: { timeout: 60_000 }, want, byName: true, keep: (_: string, m: Move) => !m.captured && !m.promotion });
const state = (page: Page) => page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, allowed: ((window as any).match.boss?.powers?.allowed ?? null) as string[] | null }));

type Seen = { banner: { first: number; last: number; gone: number | null } | null; motion: number | null; gaps: number };
/**
 * Watches every painted frame from now: the banner with `text` (from its first frame on the page to the last its band
 * is over the board: it slides off by its length, and QUEEN DOWN!'s stays on the page, off the board, through the
 * boss's move) and the first frame, from the banner's first, where what comes after it shows (`motion`: a selector, or
 * `play`: your turn).
 */
async function watch(page: Page, text: RegExp, motion: string) {
  await page.evaluate(
    ({ src, flags, motion }) => {
      const w = window as any;
      const re = new RegExp(src, flags);
      const out: Seen = (w.__bannerTime = { banner: null, motion: null, gaps: 0 });
      let prev = 0;
      const frame = () => {
        const now = performance.now();
        if (prev && now - prev > 50) out.gaps++;
        prev = now;
        const el = [...document.querySelectorAll(".fight-banner")].find((e) => re.test(e.textContent ?? ""));
        const box = el?.getBoundingClientRect();
        const band = el?.querySelector(".fb-band")?.getBoundingClientRect();
        const over = !!box && !!band && Math.min(box.right, band.right) - Math.max(box.left, band.left) > 1;
        if (el && !out.banner) out.banner = { first: now, last: now, gone: null };
        if (over && out.banner) [out.banner.last, out.banner.gone] = [now, null];
        else if (out.banner) out.banner.gone ??= now;
        if (out.banner && out.motion === null && (motion === "play" ? w.match?.phase?.kind === "play" : !!document.querySelector(motion))) out.motion = now;
        if (out.motion === null || now - out.motion < 3000) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    { src: text.source, flags: text.flags, motion },
  );
}
const seen = (page: Page) => page.evaluate(() => (window as any).__bannerTime as Seen);

/** Its numbers, logged and checked: the banner up its length (within two frames), and nothing after it before it's gone. */
async function check(page: Page, what: string) {
  await expect.poll(async () => (await seen(page)).motion !== null, { timeout: 60_000 }).toBe(true);
  const s = await seen(page);
  const up = Math.round(s.banner!.last - s.banner!.first);
  // (The first frame without it. A machine that freezes for a second paints no frame while it's up, so its last frame alone reads as a
  // banner cut short: 943 ms on Dec 22. One really cut short is gone on the next frame.)
  const gone = Math.round(s.banner!.gone! - s.banner!.first);
  const after = Math.round(s.motion! - s.banner!.last);
  console.log(`banner-time: ${what} bannerplus=${plusMs} up=${up}ms gone=${gone}ms next=${after}ms after its last frame (frames over 50 ms: ${s.gaps})`);
  test.info().annotations.push({ type: "banner-time", description: `${what}: up ${up} ms, next ${after} ms after it` });
  // (Its band slides off over its last 240 ms (styles.css: --fb-out) and has left the board part-way through: measured
  // 190 to 210 ms before its length at 0 and at 0.75 s alike.)
  expect(gone, `${what}: over the board`).toBeGreaterThanOrEqual(shownMs - 260);
  expect(up, `${what}: over the board`).toBeLessThanOrEqual(shownMs + 70);
  expect(s.motion!, `${what}: nothing after it while it's up`).toBeGreaterThan(s.banner!.last);
}

test("the toy block: TOY BLOCK! up its length, the block thrown after it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto(`/?debug&clock=60&boss=bigboy&laststand=0${plusParam}`);
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  await watch(page, /TOY BLOCK!/, ".pw-flight.blockFly");
  await play(page, await quietMove(page, calm(["g1f3", "b1c3"])), { timeout: 60_000 });
  await check(page, "TOY BLOCK! (Big Boy) → the throw");
});

test("the Big Bounce: BIG BOUNCE! up its length, his leap after it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await asAdmin(page);
  await page.goto(`/?debug&clock=60&boss=bigboy&laststand=0${plusParam}`);
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  await page.locator(".ult-test").click();
  await expect(page.locator(".ult-test")).toHaveAccessibleName("Ultimate next turn (testing)");
  await watch(page, /BIG BOUNCE!/, ".bb-layer .bb-boy");
  await play(page, await quietMove(page, calm(["g1f3", "b1c3"])), { timeout: 60_000 });
  await check(page, "BIG BOUNCE! (Big Boy) → his leap");
});

test("Lights out: LIGHTS OUT! up its length, Hollow's drop after it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await asAdmin(page);
  await page.goto(`/?debug&clock=60&boss=hollow&laststand=0${plusParam}`);
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  await page.locator(".ult-test").click();
  await expect(page.locator(".ult-test")).toHaveAccessibleName("Ultimate next turn (testing)");
  await watch(page, /LIGHTS OUT!/, ".pm-lights .pm-hollow-spot");
  await play(page, "e2e4", { timeout: 60_000 });
  await check(page, "LIGHTS OUT! (Hollow) → his drop");
});

test("Leapfrog: LEAPFROG! up its length (was 0.72 s), the hop after it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto(`/?debug&clock=60&boss=hopper&power=leapfrog&laststand=0${plusParam}`);
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  const crowd = await page.evaluate(() => (window as any).match.boss.crowdSide as "w" | "b");
  await watch(page, /LEAPFROG!/, '.pm-hop .hp-layer[data-hop="air"]');
  await play(page, crowd === "w" ? "g1f3" : "b8c6", { timeout: 60_000 });
  await check(page, "LEAPFROG! (Chub & Chirp) → the hop");
});

test("Babur's hoops: his warning, RAGE!, up its length, your turn after it (the cast's own HOOPS! after his move: tiger.spec.ts)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&power=hoops${plusParam}`);
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  await watch(page, /RAGE!/, "play");
  for (let i = 0; i < 4 && !(await seen(page)).banner; i++) await play(page, await quietMove(page, calm(["g1f3", "b1c3", "g2g3", "b2b3"])), { timeout: 60_000 });
  await check(page, "RAGE! (Babur's hoops warning) → your turn");
});

test("QUEEN DOWN!: up its length as the boss takes your queen, your turn after it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await page.goto(`/?debug&clock=60&boss=bigboy&laststand=0&brain=stockfish${plusParam}`);
  await bossAloneFromHome(page);
  await watch(page, /QUEEN DOWN!/, "play");
  // Your queen out, then onto a square a lesser piece of his attacks (he takes it), as soon as there is one.
  for (let i = 0; i < 8 && !(await seen(page)).banner; i++) {
    await yourMove(page, { timeout: 60_000 });
    const { fen, allowed } = await state(page);
    const legal = new Chess(fen).moves({ verbose: true }).filter((m) => !m.promotion && (!allowed || allowed.includes(m.from + m.to)));
    const his = (m: (typeof legal)[number]) => {
      const c = new Chess(fen);
      c.move({ from: m.from, to: m.to });
      return c.attackers(m.to, m.color === "w" ? "b" : "w").map((sq) => c.get(sq)?.type);
    };
    // (The shared picker, tier by tier: a hang first, then your queen out, then the king's pawn, then any quiet move; never one that lets
    // him mate at once while another doesn't: a mate before he takes the queen ends the test. docs/decisions/2026-11-30-pickmove-sweep.md)
    const lans = legal.map((m) => m.lan);
    const tiers: ((m: Move) => boolean)[] = [
      (m) => m.piece === "q" && !m.captured && his(m).some((t) => t && t !== "q" && t !== "k"),
      (m) => m.piece === "q" && !m.captured,
      (m) => ["e2e4", "e7e5"].includes(m.lan),
    ];
    const tier = (t: (m: Move) => boolean) => {
      const p = pickMove(fen, { allowed: lans, prefer: t });
      return t(legal.find((m) => m.lan === p)!) ? p : null;
    };
    const m = tiers.map(tier).find((x) => x) ?? pickMove(fen, { allowed: lans });
    await play(page, m, { timeout: 60_000 });
  }
  await check(page, "QUEEN DOWN! (Big Boy takes it) → your turn");
});

/**
 * A translated title fits its share of the banner (Dec 24): it's measured in the font it's drawn in. The banner asked only whether the
 * font's Latin file was in, so a Russian title was sized by a fallback's narrower letters and ran past its place once its own file came.
 * No Russian boss texts are needed: the English file's title is swapped for a Russian one on its way.
 */
test("a Russian title is sized in the banner's own font and stays in its place", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const title = "КОМНАТА СМЕХА!";
  await page.route(/\/assets\/english-boss-.*\.js$/, async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    expect(body).toContain("FUNHOUSE!");
    await route.fulfill({ response: res, body: body.replace("FUNHOUSE!", title) });
  });
  await asAdmin(page);
  await page.goto("/?debug&clock=40&bossMoves=8&boss=clown&power=funhouse&laststand=0");
  // (The banner's first fallback, narrower than its own face, as a phone's is: a computer whose fallback is Inter hides the miss.)
  await page.addStyleTag({ content: '@font-face { font-family: "Arial Black"; src: url("/fonts/archivo-cyrillic.woff2"); size-adjust: 75%; }' });
  await page.evaluate((w) => document.fonts.load('10px "Arial Black"', w), title);
  await bossAloneFromHome(page);
  const banner = page.locator(".power-cut").filter({ hasText: title });
  for (let i = 0; i < 2 && !(await banner.isVisible()); i++) {
    await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
    await play(page, await quietMove(page, calm()));
  }
  await expect(banner).toBeVisible({ timeout: 40_000 });
  // (The words' own file is in, so the lines are as wide as they're going to be.)
  await expect.poll(() => page.evaluate((w) => document.fonts.check('italic 900 10px "Banner Inter"', w), title), { intervals: [50] }).toBe(true);
  const share = () => banner.evaluate((el) => Math.max(...[...el.querySelectorAll<HTMLElement>(".kc-line")].map((l) => l.offsetWidth)) / (el as HTMLElement).offsetWidth);
  await expect.poll(share, { timeout: 700, intervals: [50], message: "the title's longest line, as a share of the banner" }).toBeLessThanOrEqual(0.42);
});

/** A page in Russian fetches the banners' Russian letters once it has loaded, as every page does the Latin ones (FightBanner.tsx). */
test("the banner's font is ready for the language shown before the first banner", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/?lang=ru");
  await expect.poll(() => page.evaluate(() => document.fonts.check('italic 900 10px "Banner Inter"', "ЖAя!"))).toBe(true);
});
