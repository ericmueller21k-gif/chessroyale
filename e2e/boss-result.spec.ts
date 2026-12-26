import { expect, type Page } from "@playwright/test";
import { asSignedIn, test, bossAloneFromHome, endGaps, submitMove, expectSameBoxes } from "./helpers.ts";

/**
 * Eric, Nov 7: a boss battle's result screen has no trophy or skull above its title, its title in the God King's pixel type,
 * no record text ("A win on your record", "It counts as a loss"), and the boss's line in its bubble (a victory when it wins,
 * a defeat when you do). Phone and computer. Since Nov 9 (docs/decisions/2026-11-09-boss-result-v2.md): no God King, the boss and
 * your pawn facing each other with your XP under it; a loss plays the boss's attack on your pawn, never touching it (16 px). RESULT_SHOTS=<dir> saves the two result screens (phone and computer) there.
 */
const SHOTS = process.env.RESULT_SHOTS;

/**
 * Every frame of the result's row from the page's start (`__duo`): the attack's stage and frame, whether his usual figure is hidden,
 * your pawn's jolt (its translate, px) and the painted gap: from the right of his painted figure (or his attack's) to the left of your
 * pawn's art box (bigger than the pawn: the true gap is wider), each canvas's opaque columns mapped to the screen, mirrored or not.
 */
async function watchDuo(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __duo: unknown[] };
    w.__duo = [];
    const painted = (cv: HTMLCanvasElement) => {
      const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
      let a = cv.width,
        z = -1;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]) ((a = Math.min(a, x)), (z = Math.max(z, x)));
      if (z < 0) return null;
      const r = cv.getBoundingClientRect();
      const k = r.width / cv.width;
      const flip = getComputedStyle(cv).transform !== "none" || getComputedStyle(cv.parentElement!).transform !== "none";
      // (Its left too, for his attack's gutter. On the layout's 1/64 px grid, as formats.spec.ts reads it: art set on 16 px can read 15.997.)
      const g = (v: number) => Math.round(v * 64) / 64;
      return flip ? { right: r.right - a * k, left: g(r.right - (z + 1) * k) } : { right: r.left + (z + 1) * k, left: g(r.left + a * k) };
    };
    const frame = () => {
      const duo = document.querySelector(".results-duo");
      if (duo) {
        const attack = document.querySelector<HTMLCanvasElement>(".rd-attack canvas");
        const fig = document.querySelector<HTMLCanvasElement>(".results-duo .boss-char-sprite");
        const span = attack ? painted(attack) : fig ? painted(fig) : null;
        const right = span ? span.right : null;
        const pawn = document.querySelector(".results-duo .you-pawn-hop")?.getBoundingClientRect();
        const jolt = document.querySelector(".results-duo .rd-pawn");
        w.__duo.push({
          // (The row's place in the page: nothing above it changes size as the XP comes, Nov 28.)
          top: duo.getBoundingClientRect().top + scrollY,
          stage: duo.getAttribute("data-attack") ?? "none",
          frame: attack?.getAttribute("data-frame") ?? null,
          figureHidden: !!fig && getComputedStyle(fig).visibility === "hidden",
          shift: jolt ? parseFloat(getComputedStyle(jolt).translate) || 0 : 0,
          // (In the row's own px: a computer's short window zooms the result's column, Nov 25.)
          gap: right !== null && pawn ? (pawn.left - right) / (parseFloat(getComputedStyle(document.querySelector(".results-top") ?? document.body).zoom) || 1) : null,
          past: right !== null && pawn ? right - pawn.right : null,
          left: span ? span.left : null,
        });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
type DuoSample = { top: number; stage: string; frame: string | null; figureHidden: boolean; shift: number; gap: number | null; past: number | null; left: number | null };
const duoSamples = (page: Page) => page.evaluate(() => (window as unknown as { __duo: DuoSample[] }).__duo);

async function resultOf(page: Page, project: string, name: string) {
  const results = page.locator(".results");
  await expect(results.locator("h1")).toHaveClass(/boss-title/);
  // No trophy and no skull above the title: nothing before the title in the top part.
  await expect(results.locator(".trophy")).toHaveCount(0);
  await expect(results).not.toContainText("💀");
  await expect(results).not.toContainText("🏆");
  await expect(results.locator('[data-glyph="skull"], [data-glyph="trophy"]')).toHaveCount(0);
  // No record line, win or loss counted, in any words.
  await expect(results).not.toContainText(/on your record|counts as a (win|loss)|a win on|a loss on/i);
  // The boss's line in its bubble, typed out in full (its rest, not yet typed, is empty), inside the screen with a 16 px gutter
  // on each side, centered over him.
  const bubble = results.locator(".bc-bubble");
  await expect(bubble).not.toBeEmpty({ timeout: 15_000 });
  await expect(bubble.locator(".speech-rest")).toHaveText("", { timeout: 15_000 });
  // Fully opaque (its entrance has faded in): the still and the checks read it as it reads.
  await expect.poll(() => bubble.evaluate((e) => getComputedStyle(e).opacity), { timeout: 15_000 }).toBe("1");
  const line = (await bubble.locator(".speech-line").innerText()).trim();
  // (Not a length floor: a short line such as "Ouch!" is a real line; the empty-rest check above is what says it's complete.)
  expect(line.length, "a line").toBeGreaterThan(0);
  // (The full line: what's typed (the shown part) is all of it now.)
  expect(await bubble.locator(".speech-line").textContent()).toContain(line);
  const vw = page.viewportSize()!.width;
  const box = (await bubble.boundingBox())!;
  expect(box.x, "left gutter").toBeGreaterThanOrEqual(16);
  expect(box.x + box.width, "right gutter").toBeLessThanOrEqual(vw - 16);
  const boss = (await page.locator(".boss-char.place-results").boundingBox())!;
  // (Nov 9: the boss is on the row's left, so his words start over him, his tail over his middle, rather than centered on him.)
  expect(box.x, "starting over him").toBeLessThanOrEqual(boss.x + boss.width / 2);
  expect(box.x + box.width, "reaching past his middle").toBeGreaterThan(boss.x + boss.width / 2);
  expect(box.y + box.height, "above him").toBeLessThanOrEqual(boss.y);
  // Eric, Nov 9: no God King on a boss result; one row, the boss on the left and your pawn on the right. The end screen (Nov 20):
  // your XP bar (your name on it) under that row, and only one on the screen.
  await expect(results.locator(".god-king, .gk-epilogue")).toHaveCount(0);
  const duo = results.locator(".results-duo");
  const pawn = (await duo.locator(".rd-you .you-pawn").boundingBox())!;
  expect(boss.x + boss.width / 2 < pawn.x + pawn.width / 2, "the boss on the left of your pawn").toBe(true);
  await expect(results.getByTestId("es-track-xp")).toHaveCount(1);
  const xp = results.getByTestId("es-track-xp");
  expect((await xp.boundingBox())!.y, "your XP under your pawn").toBeGreaterThanOrEqual(pawn.y + pawn.height - 1);
  for (const r of [pawn, (await xp.boundingBox())!]) {
    expect(r.x, "left gutter").toBeGreaterThanOrEqual(16);
    expect(r.x + r.width, "right gutter").toBeLessThanOrEqual(vw - 16);
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${project}.png` });
  // No solo "Unranked" note on a boss battle (Eric, Nov 8: it says nothing of ranking).
  await expect(results).not.toContainText("Unranked: solo");
}

test("a boss battle's victory and defeat screens: the title in the pixel type, no trophy or skull, no record text, the boss's line", async ({ page }, testInfo) => {
  test.setTimeout(3 * 60_000);
  // A boss beats you at once (?mate=1): Defeat, and the boss's victory line. Hollow, named: START's random pick can be
  // Wrangler or Sawyer, whose first move is a power's (the long pull; a pawn move for the split), not the mate, so the
  // battle went on and the result never came (main's red, Nov 9: 2026-11-09-boss-result-red.md).
  await watchDuo(page);
  await page.goto("/?debug&pace=quick&mate=1&boss=hollow");
  await bossAloneFromHome(page);
  await expect(page.locator(".results h1")).toHaveText("Defeat", { timeout: 120_000 });
  // His attack on your pawn (Eric, Nov 9): it plays (its frames advance, his usual figure hidden), your pawn jolts back, then his
  // usual figure again. At rest (before and after) his painted figure is at least 16 px from your pawn (Eric's rule: nothing touches);
  // his attack's blow lands on your pawn (pies, ink, the lasso fly to it, as to a king) but never passes it (2026-11-09-boss-result-v2.md).
  await expect(page.locator(".results-duo")).toHaveAttribute("data-attack", "done", { timeout: 10_000 });
  // (The recorder's frame after "done" reached the page: read before it, the last sample was still "on". Main run on d3c94b64, desktop.)
  await expect.poll(async () => (await duoSamples(page)).at(-1)?.stage, { timeout: 5_000 }).toBe("done");
  const s = await duoSamples(page);
  const on = s.filter((x) => x.stage === "on");
  expect(new Set(on.map((x) => x.frame)).size, "the attack's frames advance").toBeGreaterThan(8);
  expect(on.every((x) => x.figureHidden), "his usual figure hidden while he attacks").toBe(true);
  expect(on.some((x) => x.shift > 3), "your pawn jolts back").toBe(true);
  expect(s.at(-1)!.stage).toBe("done");
  for (const x of s) expectSameBoxes(x.top, s[0]!.top, "the row where it first showed (nothing over it changes size)");
  for (const x of s) {
    if (x.stage !== "on" && x.gap !== null) expect(x.gap, `16 px between the boss and your pawn (${x.stage})`).toBeGreaterThanOrEqual(16);
    if (x.stage === "on" && x.past !== null) expect(x.past, `his attack never passes your pawn (${x.frame})`).toBeLessThanOrEqual(0);
    // (Dec 6: his attack's painted pixels inside the 16 px gutter too, as his figure's are. Hollow's arm swung to 4 px past the edge at 390.)
    if (x.stage === "on" && x.left !== null) expect(x.left, `his attack inside the left gutter (${x.frame})`).toBeGreaterThanOrEqual(16);
  }
  await resultOf(page, testInfo.project.name, "defeat");
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("a boss battle won: Victory!, no trophy or skull, no record text, the boss's defeat line", async ({ page }, testInfo) => {
  test.setTimeout(3 * 60_000);
  // You mate the boss at once (?win=1): Victory!, and the boss's defeat line. Smudgy (Nov 25): his defeat's drawing comes nearest your
  // pawn of any boss's, so a row gap that doesn't keep 16 px fails here every run, not once in twenty on a random boss.
  await watchDuo(page);
  await page.goto("/?debug&pace=quick&win=1&boss=smudgy");
  await bossAloneFromHome(page);
  // Your move (?win=1: Qxf7 mates him, from h5).
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
  await submitMove(page, "h5f7");
  await expect(page.locator(".results h1")).toHaveText("Victory!", { timeout: 120_000 });
  await resultOf(page, testInfo.project.name, "victory");
  // A win: no attack (his defeat as before), and the two 16 px apart throughout.
  const s = await duoSamples(page);
  expect(s.some((x) => x.stage === "on"), "no attack on a win").toBe(false);
  for (const x of s) expectSameBoxes(x.top, s[0]!.top, "the row where it first showed (nothing over it changes size)");
  for (const x of s) if (x.gap !== null) expect(x.gap, "16 px between the boss and your pawn").toBeGreaterThanOrEqual(16);
  // The small phone, 360 × 740 (Dec 2, the layout audit's item 4: the row was 352 px in a 332 px column and the page scrolled 6 px
  // sideways): the row inside its column, nothing sideways, and Smudgy still 16 px from your pawn.
  if (testInfo.project.name === "phone") {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(300);
    const small = await page.evaluate(() => {
      // (The column is the rewards' column, the room's parent: the row's own parent is its room (.rd-room, Dec 5), as wide as the row.)
      const row = document.querySelector(".results-duo")!.getBoundingClientRect();
      const col = document.querySelector(".rd-room")!.parentElement!.getBoundingClientRect();
      return { sideways: document.documentElement.scrollWidth - innerWidth, past: Math.max(0, Math.round(row.right - col.right), Math.round(col.left - row.left)) };
    });
    expect(small, "360 × 740: the row in its column, no sideways scroll").toEqual({ sideways: 0, past: 0 });
    const gap = (await duoSamples(page)).at(-1)!.gap!;
    expect(gap, "360 × 740: 16 px between the boss and your pawn").toBeGreaterThanOrEqual(16);
    // An upright tablet, 1024 × 1366 (this touch screen turned tablet-sized; Dec 2, Eric: "why aren't you doing it based on the available
    // height"): one column, nothing scrolls, and the move by move's board as big as the room under the result lets it be: the window's
    // width less the gutters, or down to the window's bottom with its lines (the text under it ends at the screen's padding).
    await page.setViewportSize({ width: 1024, height: 1366 });
    await page.waitForTimeout(400);
    const t = await page.evaluate(() => {
      const board = document.querySelector(".results-review .bm-board-wrap")!.getBoundingClientRect();
      const text = document.querySelector(".results-review .bm-text")!.getBoundingClientRect();
      return { scroll: document.documentElement.scrollHeight - innerHeight, w: board.width, wide: innerWidth - 28 - board.width, low: innerHeight - text.bottom };
    });
    expect(t.scroll, "1024 × 1366: nothing scrolls").toBeLessThanOrEqual(0);
    expect(Math.min(t.wide, t.low - 14), `1024 × 1366: the board (${t.w} px) fills the width or the height`).toBeLessThanOrEqual(2);
    expect(t.w, "1024 × 1366: the board bigger than the phone's column (380)").toBeGreaterThan(450);
  }
});

/**
 * Eric's spacing rule (Nov 25; docs/decisions/2026-11-25-end-screens-2.md): "Make things spaced evenly and tight, and then we can always
 * just center the whole thing". A boss battle resigned (+0 XP, no quests) on a phone 390 × 844 and a laptop 1536 × 730 (125%): one gap
 * between every container (the headline, XP EARNED, the boss and your pawn, your bar, the quests' line, the buttons), to 2 px; nothing set
 * to stretch; a stack shorter than the screen centered as one block (the room above and under it within 30 px). And a skip tap on its first
 * frame leaves the "No XP" line whole (it used to keep the "+0" the skip wrote).
 */
test("a boss battle resigned: one gap between every container, nothing stretched, the short stack centered (phone 390×844, laptop 1536×730, desktop 1920×960, a big monitor 2560×1440)", async ({ browser }) => {
  test.skip(test.info().project.name !== "desktop", "opens its own phone and laptop windows");
  test.setTimeout(4 * 60_000);
  for (const s of [
    { at: "phone 390×844", width: 390, height: 844, scale: 3, phone: true, root: ".screen.es-screen" },
    { at: "laptop 1536×730", width: 1536, height: 730, scale: 1.25, phone: false, root: ".boss-results > .results-top" },
    { at: "desktop 1920×960", width: 1920, height: 960, scale: 1, phone: false, root: ".boss-results > .results-top" },
    { at: "big monitor 2560×1440", width: 2560, height: 1440, scale: 1, phone: false, root: ".boss-results > .results-top" },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, isMobile: s.phone, hasTouch: s.phone });
    const page = await ctx.newPage();
    await page.goto("/?debug&clock=60&boss=gingerbread");
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play");
    await page.getByRole("button", { name: "Match options" }).click();
    await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
    // (A tap as the page appears, before its XP has come, skips the sequence: the "No XP" line still comes in full, never "+0" in its
    // place: Eric's "XP EARNED +0", Nov 25.)
    await expect(page.getByTestId("es-title")).toBeVisible({ timeout: 20_000 });
    // (A resign is his win: he plays his victory, as at a mate, never a draw's look. Eric, Dec 17: every boss celebrates when he beats you.)
    if (s.phone) await expect(page.locator(".boss-char.place-results")).toHaveAttribute("data-anim", "victory", { timeout: 10_000 });
    await page.mouse.click(4, 4);
    await expect(page.locator(".es-earned-xp .es-earned-why")).toHaveText("No XP: test game.", { timeout: 20_000 });
    await expect(page.getByTestId("es-quests")).toHaveText("Quests No quests this game.", { timeout: 20_000 });
    await page.waitForTimeout(600);
    // ("QUESTS" in the middle of its tab (Eric, Dec 11: "not centered in that little box"): its ink's room either side equal, the type's
    // blank column after its last letter counted (pixelCentered), the tab's own padding kept on both sides.)
    const tab = await page.locator(".es-quests-head").evaluate((h) => {
      const r = h.getBoundingClientRect();
      const word = h.firstElementChild as HTMLElement;
      const w = word.getBoundingClientRect();
      const cs = getComputedStyle(h);
      const blank = parseFloat(getComputedStyle(word).fontSize) / 8;
      return { pad: parseFloat(cs.paddingLeft), left: w.left + parseFloat(getComputedStyle(word).paddingLeft) - (r.left + parseFloat(cs.borderLeftWidth)), right: r.right - parseFloat(cs.borderRightWidth) - (w.right - blank) };
    });
    expect(tab.pad, `${s.at}: the tab's own padding`).toBeGreaterThan(8);
    expect(Math.abs(tab.left - tab.right), `${s.at}: QUESTS's room left ${tab.left}, right ${tab.right}`).toBeLessThanOrEqual(1);
    const g = await endGaps(page, s.root);
    for (const x of g.gaps) expect(Math.abs(x.px - g.token), `${s.at}: ${x.between}: ${x.px.toFixed(1)} px, not the one gap (${g.token} px)`).toBeLessThanOrEqual(2);
    expect(g.spread, `${s.at}: nothing spread apart`).toEqual([]);
    expect(g.grow, `${s.at}: nothing grows to fill`).toEqual([]);
    // (Centered as one block: the room above the headline and under the buttons, within the screen, the same.)
    const m = await page.evaluate(() => {
      const t = document.querySelector(".es-head")!.getBoundingClientRect();
      const b = document.querySelector(".es-screen .actions")!.getBoundingClientRect();
      return { above: t.top, under: innerHeight - b.bottom, scroll: document.documentElement.scrollHeight - innerHeight };
    });
    if (m.scroll <= 0) expect(Math.abs(m.above - m.under), `${s.at}: centered (${m.above.toFixed(0)} above, ${m.under.toFixed(0)} under)`).toBeLessThanOrEqual(30);
    // (A computer, round 2c: the move by move beside the column, or, with no move of yours to show (resigned at once), the column
    // centered in the page: never a half-empty page.)
    if (!s.phone) {
      const c = await page.evaluate(() => {
        const page = document.querySelector(".boss-results")!.getBoundingClientRect();
        const col = document.querySelector(".boss-results > .es-rewards, .boss-results .es-track")!.getBoundingClientRect();
        return { review: !!document.querySelector(".results-review"), off: col.left + col.width / 2 - (page.left + page.width / 2) };
      });
      if (!c.review) expect(Math.abs(c.off), `${s.at}: nothing to review: the column centered in the page (${c.off.toFixed(0)} px off)`).toBeLessThanOrEqual(4);
      // (Eric, Nov 28, on a big monitor: "it should just be the full height". The column scales with the window's height, up as well
      // as down: the tallest boss's stack (870 with the padding) fills it, at most 2 times.)
      const z = await page.evaluate(() => ({ z: parseFloat(getComputedStyle(document.querySelector(".boss-results > .results-top")!).zoom) || 1, h: innerHeight }));
      expect(z.z, `${s.at}: the column scaled with the window (${z.z})`).toBeCloseTo(Math.min(2, Math.max(0.68, z.h / 870)), 1);
    }
    await ctx.close();
  }
});

// Dec 17: on a 360 × 640 phone the Hidden Boss's loss row was 228 px tall (Ginger's 108): his box kept its 172 px floor while he was drawn
// smaller, and Home went off the screen. His box's floor now scales with him (end-screen.css).
test("the Hidden Boss's loss on a 360 × 640 phone: his row as short as another boss's, Home on the screen", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  const page = await ctx.newPage();
  const measure = () => page.evaluate(() => {
    const home = [...document.querySelectorAll("button, a")].find((b) => /^\s*Home\s*$/.test(b.textContent ?? ""))!.getBoundingClientRect();
    return { row: document.querySelector(".results-duo")!.getBoundingClientRect().height, home: home.bottom, vh: innerHeight };
  });
  await page.goto("/?scene=boss-loss&boss=gingerbread");
  await expect(page.locator(".results-duo .ch-gingerbread")).toHaveCount(1, { timeout: 30_000 });
  const ginger = (await measure()).row;
  await page.goto("/?scene=boss-loss&boss=recluse");
  await expect(page.locator(".results-duo .ch-recluse")).toHaveCount(1, { timeout: 30_000 });
  const m = await measure();
  // (Was under 130 px, while every boss was drawn at one small height there. Since Dec 24 they take all the room Home leaves them.)
  expect(m.row, "his row's height, beside Gingerbread's").toBeLessThanOrEqual(ginger + 1);
  expect(m.home, "Home's bottom inside the screen").toBeLessThanOrEqual(m.vh);
  await ctx.close();
});

test("a raid's end page on a computer (Dec 22): Home is whole in the window, with no scroll, for Ginger and for the boss who takes the most room; an online raid's buttons are above its chat, whole too", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's layout");
  for (const boss of ["gingerbread", "stranger"])
    for (const [width, height] of [[900, 700], [1280, 600], [1280, 720], [1366, 768], [1536, 730], [1920, 1080]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`/?scene=raid&boss=${boss}`);
      await expect(page.locator(".scariest li")).toHaveCount(3, { timeout: 20_000 });
      // (Dec 24: the names alone. Their ratings count every move, so yours would differ from the review's Est. rating.)
      await expect(page.locator(".scariest strong")).toHaveCount(0);
      await expect(page.locator(".bm-est")).toHaveText(/^Est\. rating \d+$/);
      const home = (await page.locator(".results-top").getByRole("button", { name: "Home", exact: true }).boundingBox())!;
      expect(home.y + home.height, `${boss} at ${width} × ${height}: Home's foot`).toBeLessThanOrEqual(height);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${boss} at ${width} × ${height}: no scroll`).toBeLessThanOrEqual(1);
      await page.goto(`/?scene=raid&boss=${boss}&chat`);
      const chat = (await page.locator(".results-top .qchat-page").boundingBox())!;
      const over = (await page.locator(".results-top").getByRole("button", { name: "Home", exact: true }).boundingBox())!;
      expect(over.y + over.height, `${boss} online at ${width} × ${height}: Home's foot`).toBeLessThanOrEqual(Math.min(height, chat.y));
    }
});

/** Home has read the quests, and this device keeps their counts: an end page shows the ones that went up since, so left sooner, it shows none. */
const questsRead = (page: Page) => expect.poll(() => page.evaluate(() => localStorage.getItem("hunchess.quests.shown")), { message: "home's quests, read", timeout: 20_000 }).not.toBeNull();

test("a raid's end page on a computer after a Last Stand, two quests done (Dec 24): Home is whole in the window with no scroll, and the boss keeps his size", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's layout");
  test.setTimeout(120_000);
  await page.goto("/");
  await asSignedIn(page);
  await questsRead(page);
  await page.route("**/api/quests", async (route) => {
    const answer = await route.fetch();
    const json = await answer.json();
    for (const q of json.quests.slice(0, 2)) q.progress = Math.min(q.target, q.progress + 1);
    await route.fulfill({ response: answer, json });
  });
  for (const boss of ["gingerbread", "stranger"])
    for (const [width, height] of [[1280, 600], [1366, 768], [1536, 730], [1886, 959]] as const)
      for (const chat of ["", "&chat"]) {
        const at = `${boss}${chat} at ${width} × ${height}`;
        await page.setViewportSize({ width, height });
        await page.goto(`/?scene=raid&stand&boss=${boss}${chat}`);
        await expect(page.locator(".results-top > .ls-card"), at).toBeVisible({ timeout: 20_000 });
        await expect(page.getByTestId("es-q"), at).toHaveCount(2, { timeout: 20_000 });
        const m = await page.evaluate(() => {
          const top = document.querySelector(".results-top")!;
          const home = [...top.querySelectorAll(".actions .btn")].map((b) => b.getBoundingClientRect().bottom);
          return { home: Math.max(...home), chat: top.querySelector(".qchat-page")?.getBoundingClientRect().top ?? Infinity, boss: top.querySelector(".results-duo .boss-char")!.getBoundingClientRect().height };
        });
        expect(m.home, `${at}: Home's foot`).toBeLessThanOrEqual(Math.min(height, m.chat));
        if (!chat) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${at}: no scroll`).toBeLessThanOrEqual(1);
        // (He and your pawn shrink only with the whole column: his least height is a share of the window's.)
        expect(m.boss, `${at}: his height`).toBeGreaterThan(height * (boss === "stranger" ? 0.2 : 0.11));
      }
});

test("a phone's end pages with two quests done (Dec 24): Play again, or Back to the tower, whole on the screen with no scroll at 440 × 786, 390 × 664 and 360 × 640; no box over another", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/");
  await asSignedIn(page);
  await questsRead(page);
  await page.route("**/api/quests", async (route) => {
    const answer = await route.fetch();
    const json = await answer.json();
    for (const q of json.quests.slice(0, 2)) q.progress = Math.min(q.target, q.progress + 1);
    await route.fulfill({ response: answer, json });
  });
  // (An online raid with its chat; a boss battle with a Last Stand; a tower climb's end; the 50 v 50's podium, whose quests are lower down.
  // The numbers: the boss's least height at each size. He and your pawn give up room last, after the gaps, the coin strip and the quests:
  // full size is 230 and 198 px for the Stranger, 137 for Gingerbread. The first try drew them at 116, 51 and 51 in the raid.)
  // (The raid at 360 × 640 is 54, the least he may be there: with a line off the page since #1811, Home fits whole and comes first, bosses.md.)
  for (const [scene, name, tall] of [["raid&boss=stranger&chat", "Play again", [200, 100, 54]], ["boss-win-stand", "Play again", [137, 85, 64]], ["boss-win", "Play again", [137, 137, 88]], ["tower-climb-over", "Back to the Battle Tower", null], ["crowd-ranked", "Play again", null]] as const)
    for (const [i, [width, height]] of ([[440, 786], [390, 664], [360, 640]] as const).entries()) {
      const at = `${scene} at ${width} × ${height}`;
      await page.setViewportSize({ width, height });
      await page.goto(`/?scene=${scene}`);
      const boss = page.locator(".results-duo .boss-char.place-results");
      const first = tall && (await boss.boundingBox())!.height;
      await expect(page.getByTestId("es-q"), at).toHaveCount(2, { timeout: 20_000 });
      if (tall) {
        const now = (await boss.boundingBox())!.height;
        expect(now, `${at}: his size`).toBeGreaterThanOrEqual(tall[i]!);
        expect(Math.abs(now - first!), `${at}: his size as the quests come`).toBeLessThanOrEqual(0.5);
      }
      const button = page.getByRole("button", { name, exact: true }).first();
      const box = (await button.boundingBox())!;
      expect(box.y + box.height, `${at}: ${name}'s foot`).toBeLessThanOrEqual(height);
      if (scene === "tower-climb-over") {
        const faces = (await page.getByTestId("tw-climb-bosses").boundingBox())!;
        expect(faces.y + faces.height, `${at}: the row of beaten bosses above the button`).toBeLessThanOrEqual(box.y);
      } else {
        const over = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll(".results-top .es-coin-strip, .results-top .es-quests, .results-top .ls-card, .results-top .actions")].map((e) => e.getBoundingClientRect()).sort((a, b) => a.top - b.top);
          return boxes.slice(1).map((b, i) => Math.round(b.top - boxes[i]!.bottom)).filter((gap) => gap < 0);
        });
        expect(over, `${at}: boxes over each other`).toEqual([]);
      }
    }
});

test("the Battle Tower's end pages on the narrowest phones (Dec 24: your pawn stood 20 to 25 px past the edge at 320 px): nothing past either side, no sideways scroll; at 360 px the figures keep their size", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  for (const [width, height] of [[320, 568], [340, 640], [360, 640]] as const) {
    await page.setViewportSize({ width, height });
    for (const scene of ["tower-floor", "tower-loss-dough", "tower-win-ginger", "tower-party"]) {
      const at = `${scene} at ${width} × ${height}`;
      await page.goto(`/?scene=${scene}`);
      await expect(page.locator(".es-duo .es-pawn"), at).toBeVisible({ timeout: 20_000 });
      const seen = await page.locator(".es-duo").evaluate((row) => {
        const you = row.querySelector(".es-pawn")!.getBoundingClientRect();
        return { left: row.querySelector(".es-lineup")!.getBoundingClientRect().left, right: you.right, sideways: document.scrollingElement!.scrollWidth - innerWidth, size: you.width / 70 };
      });
      expect(seen.left, `${at}: ${JSON.stringify(seen)}`).toBeGreaterThanOrEqual(0);
      expect(seen.right, `${at}: ${JSON.stringify(seen)}`).toBeLessThanOrEqual(width - 13);
      expect(seen.sideways, at).toBeLessThanOrEqual(0);
      // (Only the px that are missing: 292 of 317 at 320 px, with three bosses.)
      expect(seen.size, `${at}: your pawn's size`).toBeGreaterThan(width === 360 ? 0.99 : 0.91);
    }
  }
});

test("a tower floor's end page (Eric, Dec 26: \"standing on roughly the same pixel\"): your pawn's base is on the front boss's soles once he has come to rest, not on his shadow's foot", { tag: "@phone-only" }, async ({ page }) => {
  for (const [scene, rest] of [["tower-loss-dough", /^victoryLoop:/], ["tower-win-ginger", /^defeat:7$/], ["tower-party", /^defeatLoop:/]] as const) {
    await page.goto(`/?scene=${scene}`);
    await expect(page.locator(".es-duo .es-pawn"), scene).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".es-duo .es-front .es-fig-cv"), `${scene}: he has come to rest`).toHaveAttribute("data-frame", rest, { timeout: 15_000 });
    // The ground is his lowest soles over a whole loop: some hop in it (Don Dough's cheer, 5 rows up for two of its 8 frames).
    const off = await page.locator(".es-duo").evaluate(async (row) => {
      const cv = row.querySelector<HTMLCanvasElement>(".es-front .es-fig-cv")!;
      const { width: w, height: h } = cv;
      let low = Infinity;
      for (const end = performance.now() + 2000; performance.now() < end; await new Promise(requestAnimationFrame)) {
        const d = cv.getContext("2d")!.getImageData(0, 0, w, h).data;
        let y = h - 1;
        const solid = () => Array.from({ length: w }, (_, x) => d[(y * w + x) * 4 + 3]!).some((a) => a > 200);
        while (y > 0 && !solid()) y--;
        const b = cv.getBoundingClientRect();
        const piece = row.querySelector(".you-pawn-bob piece")!.getBoundingClientRect();
        // (A pawn's base is 40.25 of its square's 45 down.)
        low = Math.min(low, piece.top + (piece.height * 40.25) / 45 - (b.top + ((y + 1) / h) * b.height));
      }
      return low;
    });
    expect(Math.abs(off), `${scene}: your pawn's base off his soles, px`).toBeLessThanOrEqual(2);
  }
});
