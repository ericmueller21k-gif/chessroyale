import { expect, type Locator, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { SOLO_ABANDON } from "@chessroyale/core";
import { MOVE_PEAK } from "../packages/app/src/characters/synth.ts";
import { test, aDeployLanded, asAdmin, bossAloneFromHome, endBattle, endGaps, engineTop, openSoloBoss, pickMove, showSoloCoins, submitMove, expectSameBoxes } from "./helpers.ts";

/**
 * XP and levels on the end screen (Eric, Nov 9: "after a game, it shows your meter bar and then it shows it like moving. I don't want it
 * to skip… on every page"; the end screen, Nov 20: docs/decisions/2026-11-20-end-screen.md). Phone and computer: "XP EARNED" counts up
 * from 0, lobs into the bar's slot, and the bar fills from the old XP to the new without a jump (sampled every frame); a level-up
 * reaches the end, pops "Level 2!" and goes on from empty; the quests the game moved slide to their counts; the boxes keep their size
 * and place throughout, and so does everything round them; each "No XP" reason says why in the number's place. A tap anywhere but a
 * button skips to the end. Home shows the real level. The test switches: ?xp=<n> (your XP), ?xpgame=MINUTES (the game counts as
 * that long). Against one boss (?boss=gingerbread): ?win and ?mate need a boss whose powers don't get in their way. XP_SHOTS=<dir>
 * saves the stills (a level-up mid-fill, a counted game done, a "No XP" line).
 */
const SHOTS = process.env.XP_SHOTS;

/** Every frame from the page's start: the XP bar's fill (its scaleX), the texts, its box and its neighbors' boxes. */
async function sampleXp(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __xp: unknown[] };
    w.__xp = [];
    const rect = (sel: string) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r ? [r.x, r.y, r.width, r.height] : null;
    };
    const frame = () => {
      const fill = document.querySelector(".es-track-xp .es-fill") as HTMLElement | null;
      if (fill) {
        const m = new DOMMatrixReadOnly(getComputedStyle(fill).transform === "none" ? undefined : getComputedStyle(fill).transform);
        const es = document.querySelector("[data-es]")?.getAttribute("data-es");
        w.__xp.push({
          t: performance.now(),
          share: Math.round(m.a * 10_000) / 10_000,
          num: document.querySelector(".es-earned-xp .es-earned-num")?.textContent ?? null,
          gain: document.querySelector(".es-track-xp .es-gain")?.textContent,
          level: document.querySelector(".es-track-xp .es-level")?.textContent,
          pop: document.querySelector(".es-track-xp.es-lvl .es-pop")?.textContent ?? null,
          box: rect(".es-track-xp"),
          earned: rect(".es-earned-xp"),
          quests: rect(".es-quests"),
          title: rect(".results h1"),
          actions: rect(".results .actions"),
          wait: es === "wait",
          done: es === "done",
        });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
type Sample = { t: number; share: number; num: string | null; gain: string; level: string; pop: string | null; box: number[]; earned: number[]; quests: number[]; title: number[] | null; actions: number[] | null; wait: boolean; done: boolean };
const samples = (page: Page) => page.evaluate(() => (window as unknown as { __xp: Sample[] }).__xp);

/** The bar's top line (mockup B's row, Dec 13): your name, then the level, then the gain at the right, never overlapping. */
async function topRowFits(box: Locator) {
  const [n, l, g] = await Promise.all([".es-who", ".es-level", ".es-gain"].map((s) => box.locator(s).boundingBox()));
  expect(n!.x + n!.width, "the name ends before the level").toBeLessThanOrEqual(l!.x + 0.5);
  expect(l!.x + l!.width, "the level ends before the gain").toBeLessThanOrEqual(g!.x + 0.5);
}

/** The XP bar's row: 36 px tall, always (mockup B on every end page since Dec 13; end-screen.css `.es-track.es-row`). */
const BOX_H = 36;
/** The coin strip's height (end-screen.css `--cs-h`), as it was beside the old 80 px XP box. */
const STRIP_H = 80;
/** (A phone's boss end page on a window up to 720 px tall, Dec 24: its strip is 66 px and its quests card the short phone's.) */
const shortPhone = (page: Page) => page.viewportSize()!.width < 900 && page.viewportSize()!.height <= 720;
/**
 * The result column's zoom: a computer's boss result on a window under 870 px tall scales its column with the window's height (Nov 25,
 * docs/decisions/2026-11-25-coin-strip-fit.md), so its sizes on screen are its design sizes times this (1 everywhere else).
 */
const colZoom = (page: Page) => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".results-top") ?? document.body).zoom) || 1);
/** The end screen's rewards (data-es: wait, run, done). */
const rewards = (page: Page) => page.getByTestId("es-rewards");

/** Your account's XP, once it's loaded and the ?xp= switch has set it. */
async function xpIs(page: Page, xp: number) {
  // (The page's own account first: a request before its session cookie would make a second guest. helpers.ts, pageAccountId.)
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { xp?: number }).xp, { timeout: 20_000 }).toBe(xp);
}

test("a counted game with a level-up: the bar fills from the old XP to the new, never a jump, to the end and on from empty; nothing moves; home's level", async ({ page }, testInfo) => {
  test.setTimeout(3 * 60_000);
  await sampleXp(page);
  await page.addInitScript(() => ((window as any).__soundLog = []));
  // 490 XP (Level 1, 98% of the way: levels of 500 since Nov 20), then a won Boss alone game counted as 12 minutes: 120 + 50 = 170,
  // to 660 (Level 2, 32%).
  await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xp=490&xpgame=12&quests=squad-up,fifty-fifty,regular"); // (quests no solo boss game can finish: a dealt "Win a Boss Battle" adds its own XP since Nov 10)
  await xpIs(page, 490);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  const box = page.getByTestId("es-track-xp");
  if (SHOTS) {
    // (Mid-fill, just after the level-up: "Level 2!" popping.)
    await expect.poll(async () => (await samples(page)).some((s) => s.level === "Level 2"), { timeout: 20_000 }).toBe(true);
    await page.waitForTimeout(120);
    await box.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/xp-levelup-${testInfo.project.name}.png` });
  }
  await expect(rewards(page)).toHaveAttribute("data-es", "done", { timeout: 30_000 });
  await expect(page.locator(".es-earned-xp .es-earned-num")).toHaveText("+170");
  await expect(box.locator(".es-gain")).toHaveText("+170 XP");
  await expect(box.locator(".es-level")).toHaveText("Level 2");
  await expect(box.getByTestId("es-now-xp")).toHaveText("160 / 500 XP");
  // Its coins: a game on your device pays from the day's 30 (SOLO_PAY.coinsPerDay, Eric, Dec 5; Dec 3 to 5 none): 12 counted minutes' 22,
  // and the strip says what such games earn, with an (i) (its card below).
  expect(await page.evaluate(async () => ((await (await fetch("/api/me")).json()) as { shop?: { coins?: number } }).shop?.coins)).toBe(22);
  const strip = page.getByTestId("es-coin-strip");
  await expect(strip).toHaveAttribute("data-total", "22");
  await expect(strip.getByTestId("es-cs-line")).toHaveText("Solo games earn up to 30 coins a day.");
  // (Never the minutes, Eric, Nov 9: "we dont want players to know they could just stall to get more XP"; the total counts them.)
  await expect(page.locator(".es-earned-xp .es-parts")).toHaveText("Win +50");
  await expect(page.locator(".es-earned-xp .es-parts")).not.toContainText("min");
  // The quest the game moved (Regular, "Complete 10 games"): 0/10 to 1/10, the only row.
  await expect(page.getByTestId("es-q")).toHaveCount(1);
  await expect(page.getByTestId("es-q").locator(".es-q-count")).toHaveText("1/10");
  // Whose XP (Eric, Nov 9): your name in the top line, then the level, then the gain at the right (mockup B's row, Dec 13).
  const name = ((await (await page.request.get("/api/me")).json()) as { user: { name: string } }).user.name;
  await expect(box.getByTestId("es-who-xp")).toHaveText(name);
  await topRowFits(box);
  const all = await samples(page);
  expect(all.some((x) => x.wait && x.done), "never done while its XP is still coming").toBe(false);
  // While its XP is coming, and through the count and the lob: the bar at the old XP, 490 of Level 1's 500, standing still.
  const first = all.findIndex((s) => s.share !== all[0]!.share);
  expect(first, "the bar moves").toBeGreaterThan(0);
  for (const s of all.slice(0, first)) expect(s.share, "the old XP, standing still").toBeCloseTo(0.98, 2);
  expect(all.at(-1)!.share, "ends at the new: 160 of Level 2's 500").toBeCloseTo(0.32, 2);
  // The count first: "+0" up to "+170", never down, over many frames, before the bar moves.
  const nums = all.slice(0, first).map((s) => Number((s.num ?? "0").replace(/[^\d]/g, "")));
  for (let i = 1; i < nums.length; i++) expect(nums[i]!).toBeGreaterThanOrEqual(nums[i - 1]!);
  expect(nums.at(-1), "counted to the total before the fill").toBe(170);
  expect(new Set(nums).size, "a count, not a jump").toBeGreaterThan(10);
  let wraps = 0;
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [all[i - 1]!, all[i]!];
    if (b.share < a.share) {
      // (The one way it goes back: a level-up, from the end to empty.)
      wraps++;
      expect(a.share, "a level-up fills to the end first").toBeGreaterThan(0.95);
      expect(b.share, "and goes on from empty").toBeLessThan(0.05);
      expect(b.level).toBe("Level 2");
    } else expect(b.share - a.share, `no jump between frames (${a.share} → ${b.share})`).toBeLessThan(0.05);
  }
  expect(wraps, "one level-up").toBe(1);
  expect(all.some((s) => s.pop === "Level 2!"), '"Level 2!" pops').toBe(true);
  // Its sounds (Eric, Nov 20: the steel pan level-up; a soft pan note at the fill's end): pings through the count and the fill, one
  // level-up, one last note; the level-up quieter than a move, the last note quieter than the level-up.
  const heard = ((await page.evaluate(() => (window as any).__soundLog)) as string[]).map((l) => l.split(":")[0]!);
  expect(heard.filter((n) => n === "xpPing").length, "pings").toBeGreaterThan(10);
  expect(heard.filter((n) => n === "acLevel").length, "one level-up").toBe(1);
  expect(heard.filter((n) => n === "xpDing").length, "one last note").toBe(1);
  expect(heard.indexOf("acLevel"), "the level-up before the last note").toBeLessThan(heard.indexOf("xpDing"));
  const loud = (n: string) => page.evaluate((n) => (window as any).__measureSound(n, 1.5), n) as Promise<{ peak: number; rms: number }>;
  const [move, levelUp, ding] = [await loud("move"), await loud("acLevel"), await loud("xpDing")];
  expect(move.peak).toBeGreaterThan(0.05);
  // Half the reference move's peak, as every synthesized sound (characters/synth.ts, MOVE_PEAK: a fixed number, not today's
  // move file. Ours since Dec 1 is as loud as the knock it replaced but peaks 1.3 dB lower; nothing else was re-leveled).
  // (`__measureSound` renders through a gain of 0.9.)
  expect(levelUp.peak, "the level-up's peak under half the reference move's (as every synthesized sound)").toBeLessThan((MOVE_PEAK * 0.9) / 2);
  expect(levelUp.rms, "the level-up's loudness under a move's").toBeLessThan(move.rms);
  expect(ding.peak, "the last note under the level-up").toBeLessThan(levelUp.peak);
  expect(ding.peak).toBeGreaterThan(0.01);
  // The fill took over a second, over many frames (never one step).
  const fill = all.slice(first);
  const end = fill.findIndex((s) => Math.abs(s.share - 0.32) < 0.001);
  expect(end).toBeGreaterThan(20);
  expect(fill[end]!.t - fill[0]!.t).toBeGreaterThan(1000);
  // Nothing shifts: the number's box, the bar, the quests, the title and the buttons keep their places (to one another: a still may
  // scroll the page) and sizes from the first frame to the last. The quests alone take their rows as their answer comes (Eric, Nov 26:
  // no empty rows kept), and the buttons under them move once then, before anything counts: from the sequence's start, nothing moves.
  // (Compared to 0.1 px with expectSameBoxes: once the column sits at a fractional place (centered beside the review board since Dec 2,
  // #1167), the same box reads 341.1 one frame and 341.09999999999997 the next.)
  const shape = (x: Sample) => [x.box[0], x.box[1]! - x.title![1]!, x.box[2], x.box[3], x.earned[1]! - x.title![1]!, x.earned[3], x.quests[1]! - x.title![1]!, x.quests[3], x.actions![1]! - x.title![1]!, x.title![2], x.title![3], x.actions![3]];
  const run = all.filter((x) => !x.wait);
  expect(run.length, "the sequence's frames").toBeGreaterThan(20);
  for (const x of run) expectSameBoxes(shape(x), shape(run[0]!), "every part in its place and size");
  // (Before it: the same but the quests' height and the buttons' place.)
  const still = (x: Sample) => shape(x).filter((_, i) => i !== 7 && i !== 8);
  for (const x of all) expectSameBoxes(still(x), still(all[0]!), "the rest in its place and size from the first frame");
  // (Exactly the rows it moved: one row, no empty row kept. The card since Dec 10: its 22 px ribbon and 5 px under it, the row, 9 px below.)
  expect(await page.getByTestId("es-quests").evaluate((e) => e.getBoundingClientRect().height / (parseFloat(getComputedStyle(document.querySelector(".results-top") ?? document.body).zoom) || 1)), "one row, no empty one").toBeCloseTo(shortPhone(page) ? 18 + 3 + 36 + 8 : 22 + 5 + 42 + 9, 0);
  expect(all[0]!.box[3]! / (await colZoom(page)), "the bar's fixed height").toBeCloseTo(BOX_H, 0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/xp-counted-${testInfo.project.name}.png` });
  // Home: the real level and its ring (Level 2, 32% of the way round). (Level 2's reward card first: it waits for OK since Nov 22.)
  await closeRewardCard(page);
  // The strip's (i), once the level's card is closed: the app's normal card saying why, which moves nothing (Eric's rule: nothing shifts).
  const stripBox = await strip.boundingBox();
  await strip.getByTestId("es-cs-info").click();
  const about = page.getByTestId("es-cs-about").getByRole("dialog");
  await expect(about.getByRole("heading")).toHaveText("Coins from solo games");
  await expect(about).toContainText("Coins can also be bought with real money, and we can't check a game played only on your device, so solo games pay just a few coins a day.");
  await about.getByRole("button", { name: "OK" }).click();
  await expect(page.getByTestId("es-cs-about")).toHaveCount(0);
  expect(await strip.boundingBox()).toEqual(stripBox);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(".fd-level")).toHaveText("LVL 2");
  const filled = await page.evaluate(() => {
    const fill = document.querySelector(".fd-level-ring .fill") as SVGPathElement;
    return parseFloat(getComputedStyle(fill).strokeDasharray.split(/[ ,]+/)[0]!) / fill.getTotalLength();
  });
  expect(filled).toBeCloseTo(0.32, 2);
});

/**
 * The coin strip (Nov 25; docs/decisions/2026-11-25-coin-strip.md): every frame from the page's start, its box and the XP box's, its
 * state, the count its digit columns show (from their transforms: the count moves by transform only) and the XP fill's share.
 */
async function sampleCoins(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cs: unknown[] };
    w.__cs = [];
    const frame = () => {
      const strip = document.querySelector("[data-testid=es-coin-strip]");
      const track = document.querySelector(".es-track-xp");
      if (strip && track) {
        const r = strip.getBoundingClientRect();
        const t = track.getBoundingClientRect();
        // (Each digit's column: 11 rows (0-9, 0); its translate over a row's height is the digit, rolling; both in layout px, as a zoomed column's transform is,
        // which comes back a few hundredths of a px short. The last digit's is the count's own; a higher one is its digit plus how far the digits under it
        // are past 9 (a gas pump: CoinStrip's setCount), so its digit is what's left, rounded. Nov 26: a floor with 0.01 of slack read 9.99 as 19.99, the
        // tens' column 0.99 of the way round, and the next frame's 10.1 as "down" (a flake on #974).)
        const cols = [...strip.querySelectorAll<HTMLElement>(".es-cs-col")].reverse();
        const count = cols.reduce((n, c, d) => {
          const v = -new DOMMatrixReadOnly(getComputedStyle(c).transform === "none" ? undefined : getComputedStyle(c).transform).m42 / (c.offsetHeight / 11);
          const unit = 10 ** d;
          return n + (d === 0 ? v : Math.round(v - Math.max(0, n - (unit - 1)))) * unit;
        }, 0);
        const fill = document.querySelector(".es-track-xp .es-fill");
        w.__cs.push({
          t: performance.now(),
          cs: strip.getAttribute("data-cs"),
          count: Math.round(count * 100) / 100,
          share: fill ? Math.round(new DOMMatrixReadOnly(getComputedStyle(fill).transform === "none" ? undefined : getComputedStyle(fill).transform).a * 10_000) / 10_000 : 0,
          box: [r.x - t.x, r.y - t.bottom, r.width, r.height, t.width],
          parts: [...strip.querySelectorAll(".es-cs-part")].map((p) => getComputedStyle(p).opacity === "1"),
        });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
type CoinSample = { t: number; cs: string; count: number; share: number; box: number[]; parts: boolean[] };

test("the coin strip under the XP box (Nov 25): there from the first frame, the XP box's width, never moving; the grant's coins counted after the fill; the parts; endGaps with it; a computer's Play again and Home whole in the window (phone 390×844, laptops 1536×730 and 1280×600)", { tag: "@phone-only" }, async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  for (const s of [
    { at: "phone 390×844", width: 390, height: 844, scale: 3, phone: true, root: ".screen.es-screen" },
    { at: "laptop 1536×730", width: 1536, height: 730, scale: 1.25, phone: false, root: ".boss-results > .results-top" },
    // (The shortest computer window: the result's column zoomed to fit it, Nov 25.)
    { at: "laptop 1280×600", width: 1280, height: 600, scale: 1, phone: false, root: ".boss-results > .results-top" },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, isMobile: s.phone, hasTouch: s.phone });
    const page = await ctx.newPage();
    await sampleCoins(page);
    await page.addInitScript(() => ((window as any).__soundLog = []));
    // (A won Boss alone game counted as 12 minutes, shown as paying 22 play coins: since Dec 3 a game on your device pays none, so the
    // grant's coins are put in its answer for the strip's own checks: showSoloCoins.)
    await showSoloCoins(page, 22);
    await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xpgame=12&quests=squad-up,fifty-fifty,regular");
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await submitMove(page, "h5f7");
    await expect(rewards(page)).toHaveAttribute("data-es", "done", { timeout: 120_000 });
    const strip = page.getByTestId("es-coin-strip");
    // The grant's number: the strip's total, its parts (never the minutes) and the day. (The account's coins: the server's, the same 22
    // since Dec 5: SOLO_PAY.coinsPerDay.)
    const paid = await page.evaluate(async () => ((await (await fetch("/api/me")).json()) as { shop?: { coins?: number } }).shop?.coins);
    expect(paid, s.at).toBe(22);
    await expect(strip).toHaveAttribute("data-total", "22");
    await expect(strip).toHaveAttribute("aria-label", "+22 coins");
    await expect(strip).toHaveAttribute("data-cs", "done");
    await expect(strip.getByTestId("es-cs-parts")).toHaveText("Play +22");
    await expect(strip.getByTestId("es-cs-today")).toHaveText("PLAY TODAY 22/300");
    const all = (await page.evaluate(() => (window as any).__cs)) as CoinSample[];
    expect(all.at(-1)!.count, `${s.at}: the count ends at the grant's`).toBe(22);
    // Its place and size from the first frame to the last: right under the XP box (the one gap), its width and height.
    for (const x of all) expectSameBoxes(x.box, all[0]!.box, `${s.at}: the strip in its place and size`);
    const [dx, gap, w, h, trackW] = all[0]!.box as [number, number, number, number, number];
    // (In design px: the laptop's column is zoomed to fit the window.)
    const z = await colZoom(page);
    expect(Math.abs(dx), `${s.at}: under the XP box`).toBeLessThanOrEqual(0.5);
    expectSameBoxes(w, trackW, `${s.at}: the XP box's width`);
    expect(h / z, `${s.at}: the strip's own height`).toBeCloseTo(STRIP_H, 0);
    expect(Math.abs(gap / z - 12), `${s.at}: the one gap under the XP box (${gap} px at ${z})`).toBeLessThanOrEqual(2);
    // It counts once the XP fill has ended (0.1 of 0 to 0.12: 60 XP of 500), never down, through many frames.
    const run = all.filter((x) => x.cs === "run");
    expect(run.length, `${s.at}: a count over many frames`).toBeGreaterThan(20);
    expect(all.filter((x) => x.t < run[0]!.t).every((x) => x.count === 0), `${s.at}: 0 until it starts`).toBe(true);
    expect(run[0]!.share, `${s.at}: it starts once the fill has ended`).toBeCloseTo(all.at(-1)!.share, 3);
    for (let i = 1; i < all.length; i++) expect(all[i]!.count, `${s.at}: never down`).toBeGreaterThanOrEqual(all[i - 1]!.count - 0.01);
    expect(new Set(run.map((x) => Math.floor(x.count))).size, `${s.at}: rolls through the numbers`).toBeGreaterThan(8);
    // The part shows as the count reaches it.
    expect(all.find((x) => x.parts[0])!.count, `${s.at}: "Play" once the count starts`).toBeGreaterThan(0);
    // Its sounds: a clink as each coin lands (5 for 22), then the cascade, once.
    const heard = ((await page.evaluate(() => (window as any).__soundLog)) as string[]).map((l) => l.split(":")[0]!);
    expect(heard.filter((n) => n === "clawCoin").length, `${s.at}: a clink a coin`).toBe(5);
    expect(heard.filter((n) => n === "sell").length, `${s.at}: the cascade once`).toBe(1);
    expect(heard.lastIndexOf("clawCoin"), `${s.at}: the cascade last`).toBeLessThan(heard.indexOf("sell"));
    // The one gap with the strip in the stack (endGaps).
    const g = await endGaps(page, s.root);
    expect(g.gaps.some((x) => /es-coin-strip/.test(x.between)), `${s.at}: the strip is in the stack`).toBe(true);
    for (const x of g.gaps) expect(Math.abs(x.px - g.token), `${s.at}: ${x.between}: ${x.px.toFixed(1)} px, not the one gap (${g.token} px)`).toBeLessThanOrEqual(2);
    expect(g.grow, `${s.at}: nothing grows to fill`).toEqual([]);
    // A computer (Eric: nothing hidden): Play again and Home whole in the window, the page at its top, no scrolling to reach them.
    if (!s.phone) {
      const out = await page.evaluate(() => [...document.querySelectorAll(".results-top .actions .btn")].map((b) => ({ t: b.textContent, top: b.getBoundingClientRect().top, bottom: b.getBoundingClientRect().bottom, y: scrollY, h: innerHeight })));
      expect(out.length, `${s.at}: Play again and Home`).toBe(2);
      for (const b of out) expect(b.top >= 0 && b.bottom <= b.h && b.y === 0, `${s.at}: ${b.t} whole in the window (${b.top.toFixed(0)} to ${b.bottom.toFixed(0)} of ${b.h})`).toBe(true);
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/coins-done-${s.width}x${s.height}.png` });
    await ctx.close();
  }
});

test('"No XP: test game." in the same box, the same size: a test switch on (?mate)', async ({ page }, testInfo) => {
  test.setTimeout(3 * 60_000);
  await page.goto("/?debug&pace=quick&mate=1&boss=gingerbread&xp=250");
  await xpIs(page, 250);
  await bossAloneFromHome(page);
  await expect(page.locator(".results h1")).toHaveText("Defeat", { timeout: 120_000 });
  const box = page.getByTestId("es-track-xp");
  await expect(page.locator(".es-earned-xp .es-earned-why")).toHaveText("No XP: test game.", { timeout: 20_000 });
  await expect(box.locator(".es-gain")).toHaveText("");
  await expect(box.locator(".es-level")).toHaveText("Level 1");
  await expect(page.locator(".es-quests-none")).toHaveText("Quests No quests this game.");
  await expect(rewards(page)).toHaveAttribute("data-es", "done");
  const z = await colZoom(page);
  expect((await box.boundingBox())!.height / z).toBeCloseTo(BOX_H, 0);
  // (The coin strip greyed, with why, its own height: Nov 25.)
  const strip = page.getByTestId("es-coin-strip");
  await expect(strip).toHaveClass(/es-cs-off/);
  await expect(strip.getByTestId("es-cs-why")).toHaveText("No coins: test game.");
  expect((await strip.boundingBox())!.height / z).toBeCloseTo(shortPhone(page) ? 66 : STRIP_H, 0);
  // (The bar stands at your XP: 250 of 500.)
  const share = await box.locator(".es-fill").evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e).transform).a);
  expect(share).toBeCloseTo(0.5, 2);
  if (SHOTS) {
    await box.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/xp-none-${testInfo.project.name}.png` });
  }
});

test('"No XP: you resigned before move 10.": resigning at once, no test switch on', { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto("/?debug&boss=gingerbread");
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  await expect(page.locator(".results h1")).toHaveText("You resigned", { timeout: 30_000 });
  await expect(page.locator(".es-earned-xp .es-earned-why")).toHaveText("No XP: you resigned before move 10.", { timeout: 20_000 });
});

test("a turn you called the God King to play is one of your moves in the result the server counts (Eric, Nov 21)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  // (Eric's floor, won by mate on move 12 with 3 calls, said "No XP: the game ended before move 10": the calls weren't counted.)
  const sent: { moves?: unknown; mode?: unknown; players?: unknown; bossLevel?: unknown }[] = [];
  page.on("request", (r) => void (r.method() === "POST" && new URL(r.url()).pathname === "/api/results" && sent.push(r.postDataJSON())));
  // (?win=1: from a mate in one, Qxf7; the God King plays the judge's best, the mate. A test switch: the game itself is a test game.)
  await page.goto("/?debug&pace=quick&win=1&boss=gingerbread");
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  expect(await page.evaluate(() => (window as any).match.boss.kingCharges)).toBeGreaterThan(0);
  await page.evaluate(() => (window as any).match.callKing());
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  expect(await page.evaluate(() => (window as any).match.moves.map((m: { move: unknown; abstained?: boolean }) => [m.move, !!m.abstained]))).toEqual([[null, true]]);
  // Your one move was the God King's, and it's yours: 1 (it was 0).
  await expect.poll(() => sent.length, { timeout: 20_000 }).toBe(1);
  expect(sent[0]!.moves).toBe(1);
  // (Fair play's boss results guard weighs a Boss alone result only with the boss's strength and you alone: the post carries both, the
  // level as he played, Boss alone's Maia (the review of #1088, S7).)
  const level = await page.evaluate(() => {
    const m = (window as any).match;
    return m.settings.bossAloneMaia > 0 ? m.settings.bossAloneMaia : m.runner.boss.elo;
  });
  expect(typeof level).toBe("number");
  expect(sent[0]).toMatchObject({ mode: "boss", players: 1, bossLevel: level });
});

test("each other \"No XP\" line, in the same box and size (the server's answer faked): ended early, left, a guest, banned, the daily solo limit", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  for (const [none, line] of [
    ["short", "No XP: the game ended before move 10."],
    ["left", "No XP: you were removed from the match."],
    ["guest", "Sign in to earn XP."],
    ["banned", "No XP: this account is banned."],
    ["limit", "No XP: daily solo limit reached."],
  ] as const) {
    await page.unrouteAll();
    await page.route(/\/api\/results$/, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, json: { ok: true, xp: { before: 4_500, after: 4_500, levelBefore: 10, levelAfter: 10, parts: [], none } } });
    });
    await page.goto("/?debug&pace=quick&mate=1&boss=gingerbread");
    await bossAloneFromHome(page);
    await expect(page.locator(".results h1")).toHaveText("Defeat", { timeout: 120_000 });
    const box = page.getByTestId("es-track-xp");
    const why = page.locator(".es-earned-xp .es-earned-why");
    await expect(why).toHaveText(line, { timeout: 20_000 });
    await expect(box.locator(".es-level")).toHaveText("Level 10");
    const b = (await box.boundingBox())!;
    expect(b.height / (await colZoom(page)), none).toBeCloseTo(BOX_H, 0);
    // (Whole on its line: not cut, inside the window.)
    const w = (await why.boundingBox())!;
    expect(w.x, `${none}: the line fits`).toBeGreaterThanOrEqual(0);
    expect(w.x + w.width, `${none}: the line fits`).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(w.height, `${none}: one line`).toBeLessThanOrEqual(44);
  }
});

test("at 320 px, the widest line and a long count fit their box", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route(/\/api\/results$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({
      response: res,
      // (Coins with the most parts a game has, three-digit day, the strip's widest: Nov 25.)
      json: {
        ok: true,
        xp: {
          before: 99_950,
          after: 100_250,
          levelBefore: 200,
          levelAfter: 201,
          parts: [{ label: "30 min", xp: 300 }, { label: "Win (paid once today)", xp: 0 }],
          coins: { play: 54, bonus: 25, parts: [{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], step: 0, today: { play: 288, bonus: 25 } },
        },
      },
    });
  });
  await page.goto("/?debug&pace=quick&mate=1&boss=gingerbread");
  // (The longest name there is, 16 wide letters: it shrinks, ellipsized, and never covers the gain or the level.)
  await expect.poll(async () => (await page.context().cookies()).some((c) => c.name === "hc_session"), { timeout: 20_000 }).toBe(true);
  expect((await page.request.patch("/api/me", { data: { name: "WWWWWWWWWWWWWWWW" } })).ok()).toBe(true);
  await page.reload();
  await bossAloneFromHome(page);
  const box = page.getByTestId("es-track-xp");
  await expect(rewards(page)).toHaveAttribute("data-es", "done", { timeout: 120_000 });
  await expect(box.getByTestId("es-who-xp")).toHaveText("WWWWWWWWWWWWWWWW");
  expect(await box.getByTestId("es-who-xp").evaluate((e) => e.scrollWidth > e.clientWidth), "the long name is cut short").toBe(true);
  await topRowFits(box);
  await expect(box.locator(".es-gain")).toHaveText("+300 XP");
  await expect(page.locator(".es-earned-xp .es-parts")).toHaveText("Win (paid once today) +0");
  await expect(box.locator(".es-level")).toHaveText("Level 201");
  for (const sel of [".es-track-top", ".es-earned-xp .es-parts"]) expect(await page.locator(sel).evaluate((e) => e.scrollWidth <= e.clientWidth), `${sel} fits at 320 px`).toBe(true);
  // The coin strip's widest parts at 320 px: every part whole inside the strip (they may take two lines), nothing cut.
  await expect(page.getByTestId("es-cs-parts")).toHaveText("Play +54 · Win +15 · Top 3 +10");
  const wordsFit = () => page.getByTestId("es-coin-strip").evaluate((strip) => {
    const b = strip.getBoundingClientRect();
    return [...strip.querySelectorAll(".es-cs-part, .es-cs-today, .es-cs-pump")].map((e) => {
      const r = e.getBoundingClientRect();
      return r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom;
    });
  });
  expect(await wordsFit(), "the strip's words whole inside it at 320 px").toEqual([true, true, true, true, true]);
  const b = (await box.boundingBox())!;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(320);
  // (An iPhone's browser window, Dec 24: the parts take two lines there too.)
  await page.setViewportSize({ width: 390, height: 664 });
  expect(await wordsFit(), "the strip's words whole inside it at 390 x 664").toEqual([true, true, true, true, true]);
});

test("a tap anywhere but a button skips the whole sequence to its end (Eric, Nov 20): the final numbers at once, and it stays there", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await sampleXp(page);
  // (Quests no solo boss game can finish, as the level-up test's.)
  await page.goto("/?debug&pace=quick&win=1&boss=gingerbread&xp=490&xpgame=12&quests=squad-up,fifty-fifty,regular");
  await xpIs(page, 490);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(rewards(page)).toHaveAttribute("data-es", "run", { timeout: 120_000 });
  // Mid-count: a tap on the headline (not a button).
  await expect.poll(async () => Number(((await page.locator(".es-earned-xp .es-earned-num").textContent()) ?? "").replace(/[^\d]/g, "")), { timeout: 10_000 }).toBeGreaterThan(0);
  const at = await page.evaluate(() => performance.now());
  await page.getByTestId("es-title").click();
  await expect(rewards(page)).toHaveAttribute("data-es", "done", { timeout: 5_000 });
  const box = page.getByTestId("es-track-xp");
  await expect(page.locator(".es-earned-xp .es-earned-num")).toHaveText("+170");
  await expect(box.locator(".es-gain")).toHaveText("+170 XP");
  await expect(box.locator(".es-level")).toHaveText("Level 2");
  await expect(box.getByTestId("es-now-xp")).toHaveText("160 / 500 XP");
  // (From the tap on, the bar stands at the end: no fill plays after it.)
  await page.waitForTimeout(2_500);
  const after = (await samples(page)).filter((s) => s.t > at + 300);
  for (const s of after) expect(s.share, "at its end, still").toBeCloseTo(0.32, 3);
  expect(after.length).toBeGreaterThan(10);
  // The buttons still work: Play again's neighbor, Home (Level 2's reward card closed first: it waits for OK since Nov 22).
  await closeRewardCard(page);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.locator(".fd-level")).toHaveText("LVL 2");
});

/** The level-up's reward card (Nov 22): it waits over the end screen until OK. */
async function closeRewardCard(page: Page) {
  const card = page.getByTestId("reward-box");
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.getByRole("button", { name: "▶ OK" }).click();
  await expect(card).toHaveCount(0);
}

/** Your turns played in this solo game so far (a missed one isn't; none before the game is made, just after START). */
const ownSoFar = (page: Page) =>
  page.evaluate(() => (((window as any).match?.moves ?? []) as { move: unknown; abstained?: boolean }[]).filter((m) => m.move !== null || m.abstained).length);

/** `lan` on `fen` ends the game (a mate or a stalemate by the rules of chess; a move they don't know, as a power's, doesn't). */
const endsGame = (fen: string, lan: string): boolean => {
  const c = new Chess(fen);
  try {
    c.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] });
  } catch {
    return false;
  }
  return c.isGameOver();
};

/**
 * Your turn in the battle on screen. A battle that ended instead fails here at once and says how (main's run on Dec 4 read "results"
 * where the test waited a minute for its turn, and nothing kept said whether Ginger had mated or the battle had stopped early): the
 * result, the board and whether it's a mate by the rules of chess, the moves and the boss's powers so far.
 */
async function yourTurn(page: Page) {
  let kind: string | null = null;
  await expect.poll(async () => (kind = await page.evaluate(() => ((window as any).match?.phase?.kind as string | undefined) ?? null)), { timeout: 60_000 }).toMatch(/^(play|results)$/);
  if (kind === "play") return;
  const how = await page.evaluate(() => {
    const m = (window as any).match;
    const r = m.runner;
    const board = r?.boards?.get(r.state.boards[0]);
    const { bossResult, timeout, left } = m.phase;
    return {
      result: { bossResult, timeout, left },
      fen: (board?.fen ?? null) as string | null,
      moves: ((board?.history ?? []) as string[]).join(" "),
      powers: ((r?.state.boss?.powers?.events ?? []) as { kind: string; turn: number }[]).map((e) => `${e.kind}@${e.turn}`).join(" "),
    };
  });
  throw new Error(`The battle ended before the test's turn: ${JSON.stringify({ ...how, mate: how.fen ? new Chess(how.fen).isCheckmate() : null })}`);
}

/**
 * Plays your turns in a boss battle alone until `n` are yours, once it's your turn: the engine's best move the boss's powers allow
 * that doesn't end the game (pickMove's quiet one if none). The game must still be going after `n`: main's run on Nov 22, pickMove's
 * quiet knight and pawn moves only dodged a mate in one, and Ginger mated in a few before the 12th; main's run 45584074647 (Nov 25),
 * the engine's best move mated Ginger on your 9th, the battle was won (rightly nothing kept), and the reload's card never came. The
 * best moves also fill his meter soonest, so a test that plays past about 10 turns takes his ultimate out (`ult=0`: Dec 4).
 */
async function playOwnMoves(page: Page, n: number) {
  for (let i = 0; i < 3 * n && (await ownSoFar(page)) < n; i++) {
    await yourTurn(page);
    const s = await page.evaluate(() => {
      const m = (window as any).match;
      return { fen: m.phase.board.fen as string, allowed: (m.runner.crowdAllowed() ?? null) as string[] | null, n: m.moves.length as number };
    });
    const { fen, top } = await engineTop(page);
    const goesOn = (mv: string) => (!s.allowed || s.allowed.includes(mv)) && !endsGame(s.fen, mv);
    const best = fen === s.fen ? top.map((t) => t.move).find(goesOn) : undefined;
    const quiet = new Chess(s.fen).moves({ verbose: true }).map((m) => m.lan).filter(goesOn);
    await submitMove(page, best ?? pickMove(s.fen, { allowed: quiet.length ? quiet : s.allowed }), s.fen);
    await expect.poll(() => page.evaluate(() => (window as any).match.moves.length), { timeout: 30_000 }).toBeGreaterThan(s.n);
  }
  expect(await ownSoFar(page)).toBe(n);
}

/** What a page has done since the test began: its loads (a reload, the app's own included), and its errors. */
function pageLog(page: Page) {
  const log = { loads: 0, errors: [] as string[] };
  page.on("load", () => void log.loads++);
  page.on("pageerror", (e) => void log.errors.push(e.message.slice(0, 160)));
  page.on("console", (m) => void (m.type() === "error" && log.errors.push(m.text().slice(0, 160))));
  return log;
}
/**
 * Home → Boss Battle → START, and the battle's first turn: from Boss Battle itself when it's on screen (a battle reloaded comes back on
 * the page it was started from, its address /boss: front-steps.ts, Dec 3). Failing within 30 s, never at the test's timeout, naming what the screen
 * shows (the director, Nov 22: main's run waited 5 minutes on a START that never came, the page back on home): the address, the
 * headings, any card or dialog on screen, the match's phase, and the page's loads and errors so far.
 */
async function bossAloneNow(page: Page, log: ReturnType<typeof pageLog>) {
  const screen = () =>
    page.evaluate(() => ({
      at: location.pathname + location.search,
      headings: [...document.querySelectorAll("h1, h2")].map((h) => h.textContent?.trim()).filter(Boolean),
      cards: [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter((d) => (d as HTMLElement).checkVisibility?.() ?? true).map((d) => d.textContent?.trim().slice(0, 80)),
      phase: (window as any).match?.phase?.kind ?? null,
    }));
  const fail = async (what: string) => {
    throw new Error(`${what}: ${JSON.stringify({ ...(await screen()), loads: log.loads, errors: log.errors.slice(-5) })}`);
  };
  const ok = (l: import("@playwright/test").Locator) => l.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const home = page.getByRole("main").getByRole("button", { name: /^Boss Battle/ });
  const boss = page.getByRole("heading", { name: "Boss Battle", exact: true });
  if (!(await ok(home.or(boss).first()))) await fail("Home's Boss Battle never came");
  if (!(await boss.isVisible())) await openSoloBoss(page);
  const start = page.getByRole("main").getByRole("button", { name: "START" });
  if (!(await ok(start))) await fail("Boss Battle's START never came");
  await start.click();
  const turn = await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play").then(() => true, () => false);
  if (!turn) await fail("The battle's first turn never came");
}

test(`a solo battle left mid-game: the reload's card, "You have a game in progress", Resume (the same board) or Forfeit (past ${SOLO_ABANDON.minMoves} of your moves a loss on your profile; under it, nothing) (Eric, Nov 22)`, { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(6 * 60_000);
  // (No test switch that makes a test game: those are never marked, nor kept. `ult=0`, which doesn't: no Blizzard this battle. Against
  // the engine's best moves its meter is full by about your 12th move, and a turn sooner your 11th and 12th are the one or few pieces
  // it leaves free, which Ginger can mate through: main's run on Dec 4, "Defeat" where the test waited for its turn.)
  const log = pageLog(page);
  await page.goto("/?debug&boss=gingerbread&ult=0");
  const marks: { game: string }[] = [];
  const forfeits: unknown[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (r.method() === "POST" && path === "/api/xp/solo/real") marks.push(r.postDataJSON());
    if (r.method() === "POST" && path === "/api/xp/solo/forfeit") forfeits.push(r.postDataJSON());
  });
  const recent = async () => {
    const id = ((await (await page.request.get("/api/me")).json()) as { user: { id: string } }).user.id;
    return ((await (await page.request.get(`/api/profile/${id}`)).json()) as { recent: { mode: string; online: boolean; won: boolean | null }[] }).recent;
  };
  const card = page.getByTestId("game-in-progress");
  const position = () => page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, moves: (window as any).match.moves.length as number }));
  // Under the mark: a reload shows the card; Forfeit records nothing, and the server was never told.
  await bossAloneNow(page, log);
  await playOwnMoves(page, SOLO_ABANDON.minMoves - 1);
  await page.reload();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText("You have a game in progress");
  await expect(card).toContainText(`Ginger · Move ${SOLO_ABANDON.minMoves - 1}`);
  await expect(card).toContainText(`Under ${SOLO_ABANDON.minMoves} moves, forfeiting doesn't count.`);
  // (Its last line is never one word alone, at any width: "count." was.)
  const { width, height } = page.viewportSize()!;
  for (const w of [360, 390, 430, width]) {
    await page.setViewportSize({ width: w, height });
    const lastLine = await card.locator(".gp-note").evaluate((el) => {
      const text = el.firstChild as Text, r = document.createRange();
      const top = (i: number) => (r.setStart(text, i), r.setEnd(text, i + 1), r.getBoundingClientRect().top);
      let from = text.length - 1;
      while (from > 0 && Math.abs(top(from - 1) - top(text.length - 1)) < 4) from--;
      return text.data.slice(from).trim();
    });
    expect(lastLine, `${w} wide`).toContain(" ");
    if (process.env.STILLS) await card.screenshot({ path: `${process.env.STILLS}/card-${test.info().project.name}-${w}.png` });
  }
  await card.getByRole("button", { name: "Forfeit" }).click();
  await expect(card).toHaveCount(0);
  expect(marks).toEqual([]);
  expect(forfeits).toEqual([]);
  expect(await recent()).toEqual([]);
  // Past the mark (12 moves): told once; a reload records nothing (the load names the game it keeps) and shows the card.
  await bossAloneNow(page, log);
  // (The battle started after the reload has no ultimate either: the address kept its switches.)
  expect(await page.evaluate(() => (window as any).match.settings.bossNoUltTest)).toBe(true);
  await playOwnMoves(page, 12);
  await expect.poll(() => marks.length, { timeout: 10_000 }).toBe(1);
  // (With the boss's level as he plays, Boss alone's Maia, as the result has it: a game left after the mark is its loss at that level for
  // fair play's boss results guard; without it the loss would go unweighed (the delta review of #1088, N-b).)
  const level = await page.evaluate(() => {
    const m = (window as any).match;
    return m.settings.bossAloneMaia > 0 ? m.settings.bossAloneMaia : m.runner.boss.elo;
  });
  expect(typeof level).toBe("number");
  expect(marks[0]).toMatchObject({ mode: "boss", players: 1, bossId: "gingerbread", bossLevel: level });
  await yourTurn(page);
  const before = await position();
  // (The reload's account load slowed, and Resume tapped the moment the card shows, as a fast player would: Nov 23, main's run
  // 45088115360 had the card close and come back with nothing started.)
  const slowMe = /\/api\/me\?/;
  await page.route(slowMe, async (r) => (await new Promise((f) => setTimeout(f, 1_500)), r.continue()));
  await page.reload();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await page.unroute(slowMe);
  await expect(card).toContainText("Ginger · Move 12");
  await expect(card).toContainText("Forfeiting counts as a loss.");
  // Resume: the same battle, the same board, your turn; nothing recorded.
  await card.getByRole("button", { name: "Resume" }).click();
  await expect(card).toHaveCount(0);
  await yourTurn(page);
  await expect(card).toHaveCount(0);
  expect(await position()).toEqual(before);
  expect(await recent()).toEqual([]);
  // A reload again, and Forfeit: one loss on your profile, a boss battle lost, solo.
  await page.reload();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole("button", { name: "Forfeit" }).click();
  await expect(card).toHaveCount(0);
  await expect.poll(async () => (await recent()).length, { timeout: 20_000 }).toBe(1);
  expect((await recent())[0]).toMatchObject({ mode: "boss", online: false, won: false });
  expect(forfeits).toHaveLength(1);
  // Another game starts with no question (none kept): still one loss, never recorded again; every mark was that one game's.
  await bossAloneNow(page, log);
  expect(await recent()).toHaveLength(1);
  expect(new Set(marks.map((m) => m.game)).size).toBe(1);
});

test.describe(() => {
  // (No service worker: it answers the game's files from its copy, so a failed load can't be staged through it.)
  test.use({ serviceWorkers: "block" });
  test("Resume whose game won't load: the page loads again and the tap goes on there, the same board, never the card again (main's run 45088115360, Nov 23)", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(3 * 60_000);
    const log = pageLog(page);
    await page.goto("/?debug&boss=gingerbread");
    await bossAloneNow(page, log);
    await playOwnMoves(page, 2);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    const before = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, moves: (window as any).match.moves.length as number }));
    // (The solo game's code fails to load until the page loads again: stale.ts's reload, for a deploy's missing file.)
    await aDeployLanded(page);
    const loads = log.loads;
    let failed = 0;
    await page.route(/\/assets\/solo-[^/]*\.js$/, (r) => (log.loads - loads >= 2 ? r.continue() : (failed++, r.abort())));
    await page.reload();
    const card = page.getByTestId("game-in-progress");
    await card.getByRole("button", { name: "Resume" }).click({ timeout: 30_000 });
    await expect.poll(() => log.loads - loads, { timeout: 30_000 }).toBe(2);
    expect(failed).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await expect(card).toHaveCount(0);
    expect(await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, moves: (window as any).match.moves.length as number }))).toEqual(before);
  });

  test("a file dropped with no deploy, and its try again too (main's run 45559755980; #942's older Chromium, Nov 25): the page loads again once, back on Boss Battle, and START plays", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(3 * 60_000);
    // (The same build on the server: a dropped connection, not a deploy. One failure is tried again at once (no reload: stale.test.ts);
    // the try again fails too, refused here, or in Chromium 141 (CI's) by itself, as it keeps a failed import and fails it again
    // without asking: the page loads again, keeping Boss Battle. Until Nov 25 the first failure loaded the page again, back to home;
    // on #942's first fix the second stuck on "Couldn't load the game.")
    let loads = 0;
    page.on("request", (r) => r.isNavigationRequest() && r.frame() === page.mainFrame() && loads++);
    let refused = 0;
    await page.route(/\/assets\/openings-[^/]*\.js$/, (r) => (loads === 1 ? (refused++, r.fulfill({ status: 500, body: "" })) : r.continue()));
    await page.goto("/?debug&pace=quick&mate=1&boss=gingerbread");
    // (The new page's load, not a framenavigated: that fires for a pushState too, and opening Boss Battle pushes its address, /boss,
    // since Dec 3. The old page's START, tapped as it unloads, goes nowhere: #1216's run 47190686658.)
    const reloaded = page.waitForEvent("load", { timeout: 30_000 });
    await openSoloBoss(page);
    await reloaded;
    expect(new URL(page.url()).pathname, "the reload on Boss Battle's own address").toBe("/boss");
    await expect(page.getByRole("heading", { name: "Boss Battle", exact: true }), "back on Boss Battle, not home").toBeVisible();
    await page.getByRole("main").getByRole("button", { name: "START" }).click({ timeout: 20_000 });
    await expect(page.locator(".results h1")).toHaveText("Defeat", { timeout: 120_000 });
    expect(refused, "the first page's loads refused").toBeGreaterThan(0);
    expect(loads, "the page loaded again once").toBe(2);
  });
});

test("a solo battle played to its end (lost, not resigned): nothing kept, and Play again asks nothing (the review of #885, I4)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const log = pageLog(page);
  // (The end hook needs the 🏆's admin; being one makes no test game, so the battle is kept as a player's is.)
  await asAdmin(page);
  await page.goto("/?debug&boss=gingerbread");
  await bossAloneNow(page, log);
  const kind = () => page.evaluate(() => (window as any).match?.phase?.kind ?? null);
  // One move of yours: the battle is kept on the device from then on.
  await playOwnMoves(page, 1);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("brc.soloKept")), { timeout: 20_000 }).not.toBeNull();
  // Lost by the battle's own end (helpers.ts endBattle: the end a mate takes), not a resign.
  await endBattle(page, "loss");
  await expect(page.locator(".results h1")).toHaveText("Defeat", { timeout: 60_000 });
  expect(await ownSoFar(page)).toBeGreaterThan(0);
  // Nothing kept on the device: the game is over.
  expect(await page.evaluate(() => localStorage.getItem("brc.soloKept"))).toBeNull();
  // Play again: no "Forfeit your game in progress?", straight into a new battle.
  await page.getByRole("button", { name: "Play again" }).click();
  await expect.poll(kind, { timeout: 60_000 }).toBe("play");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByTestId("game-in-progress")).toHaveCount(0);
});
