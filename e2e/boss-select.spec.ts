import { expect, type Page } from "@playwright/test";
import { adminFirstBosses, BOSS_DIFFICULTY, playableBosses, unlockBosses } from "@chessroyale/core";
import { asAdmin, bossAloneFromHome, localSql, named, openBossRaid, openSoloBoss, pageAccountId, test , readsProfile } from "./helpers.ts";
import { SAY_AT, SAY_AT_DEFAULT, SELECT_LINES, rowSizes } from "../packages/app/src/characters/boss-select.ts";
import { plainLine } from "../packages/app/src/speech-icons.ts";
/** A guest's tiles, counted from the roster: the bosses you can meet, each boss unlocked by a win (his card: the Stranger, Nov 27), the
 * Hidden Boss's tile and "?". (Hard numbers here broke when he went live: 16 then 17.) */
const GUEST_TILES = playableBosses().length + unlockBosses().length + 2;
/** A computer's two rows (the first the longer: BossSelect's `--bs-two`), a phone's rows of six. */
const twoRows = (n: number) => [Math.ceil(n / 2), Math.floor(n / 2)];

// (This screen starts as a new player's does, at Very easy; the other specs' bosses play at Medium: helpers.ts, bossesAtMedium.)
test.use({ firstDifficulty: true });

/**
 * The Boss raid screen as an old-school character select (Eric, Oct 16; docs/decisions/2026-10-16-boss-character-select.md):
 * the slanted tiles, the stage (the picked boss's idle, its name and difficulty; no number since Oct 25), a tap's drop, sound and line, the "?"
 * tile, the Hidden Boss dark and locked (never named), the pick reaching Boss alone, a Solo raid and a raid you make
 * (the public queues always random), resting bosses left out, the grid (the same tall tiles with a gap, five to a row, a figure
 * and a color each, 44 px targets) and the layout at every width, and home's card turning. The grid:
 * docs/decisions/2026-10-23-boss-select-sf.md.
 */

const desktop = () => test.info().project.name === "desktop";
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const sounds = (p: Page) => p.evaluate(() => ((window as any).__soundLog ?? []) as string[]);
const tile = (p: Page, name: string) => p.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name, exact: true });
const bubble = (p: Page) => p.locator(".bs-say .bs-bubble");
type Box = { x: number; y: number; width: number; height: number };
/** The biggest difference, in px, between two boxes' edges and sizes (nothing shifts: Eric's rule). */
const boxGap = (a: Box, b: Box) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
// (Each boss's lines on the stage: characters/boss-select.ts.)
const BOINGO = SELECT_LINES.clown!;
const HOLLOW = SELECT_LINES.hollow!;
const SMUDGY = SELECT_LINES.smudgy!;
// (Moo & Moon's, as a screen reader reads them: the plain words, with his pixel icons left out.)
const MOO = SELECT_LINES.moo!.map(plainLine);
const PUDDLES = SELECT_LINES.gardener!;
const BABUR = SELECT_LINES.tiger!;
const HIDDEN = SELECT_LINES.recluse!;

test("the tiles and the stage: a tap drops the boss on, plays its sound once and says one of its lines; '?' is random; the Hidden Boss is a silhouette, unnamed, every choice locked", async ({ page }) => {
  await named(page, "Selector");
  await page.addInitScript(() => ((window as any).__soundLog = []));
  await page.goto("/?mode=raid");
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  const tiles = page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio");
  // The bosses you can meet (Bramble the last; six more since Jan 1), the Stranger's card, the Hidden Boss's tile, then "?".
  await expect(tiles).toHaveCount(GUEST_TILES);
  await expect(tiles.last()).toHaveAccessibleName("Random boss");
  await expect(tiles.nth(9)).toHaveAccessibleName("Smudgy");
  await expect(tiles.nth(10)).toHaveAccessibleName("Moo & Moon");
  await expect(tiles.nth(11)).toHaveAccessibleName("Puddles");
  await expect(tiles.nth(12)).toHaveAccessibleName("Babur");
  await expect(tiles.nth(13)).toHaveAccessibleName("Folio");
  for (const [i, name] of ["Timber", "Dash", "Don Dough", "Chandy", "Birdie", "Bramble"].entries()) await expect(tiles.nth(14 + i)).toHaveAccessibleName(name);
  await expect(tiles.nth(20)).toHaveAccessibleName(/^Locked boss: The Stranger\./);
  // (Santa's card after his, Dec 21: unlocked by his dungeon match.)
  await expect(tiles.nth(21)).toHaveAccessibleName("Locked boss: Santa. Beat him in the Holiday Dungeon");
  await expect(tiles.nth(22)).toHaveAccessibleName("Locked boss");

  // Boingo: his idle on the stage, his name and strength, his pie's splat once, one of his lines in his bubble.
  await tile(page, "Boingo the Clown").click();
  await expect(tile(page, "Boingo the Clown")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "clown");
  await expect(page.locator(".bs-name")).toHaveText("Boingo the Clown");
  await expect(page.locator(".bs-level")).toHaveText("Very easy");
  await expect(page.locator(".bs-level")).not.toContainText(/Rating|💀|\d/u);
  await expect(page.locator(".bs-level [data-glyph]")).toHaveCount(0);
  await expect(bubble(page)).toBeVisible();
  // (Nothing shifts, Eric's rule: the "Join a raid" button keeps its box whichever boss is picked, checked below.)
  const joinBox = async (): Promise<Box> => (await page.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).boundingBox())!;
  const boingoJoin = await joinBox();
  expect(BOINGO).toContain(await bubble(page).getAttribute("aria-label"));
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("clownSplat")).length).toBe(1);
  // It animates (its idle's frames change), and it dropped in (the 1 v 1 stage's drop).
  const frames = new Set<string>();
  for (let i = 0; i < 8; i++) {
    frames.add((await page.locator(".bs-sprite").getAttribute("data-frame"))!);
    await page.waitForTimeout(120);
  }
  expect(frames.size).toBeGreaterThan(1);
  expect(await page.locator(".bs-fig").evaluate((e) => getComputedStyle(e).animationName)).toBe("dv-st-drop");

  // Hollow: his darkness's sound, one of his lines.
  await tile(page, "Hollow").click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "hollow");
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("hollowCast")).length).toBe(1);
  await expect.poll(async () => HOLLOW.includes((await bubble(page).getAttribute("aria-label")) ?? "")).toBe(true);
  for (const b of await page.locator(".rd-option").all()) await expect(b).toBeEnabled();

  // Smudgy: his idle on the stage, his splash once, one of his three lines (the first is the longest, so the bubble wraps).
  await tile(page, "Smudgy").click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "smudgy");
  await expect(page.locator(".bs-name")).toHaveText("Smudgy");
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("smudgySplash")).length).toBe(1);
  await expect.poll(async () => SMUDGY.includes((await bubble(page).getAttribute("aria-label")) ?? "")).toBe(true);

  // Moo & Moon: his idle on the stage, his happy moo once, one of his three lines, with one of his pixel icons drawn in it.
  await tile(page, "Moo & Moon").click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "moo");
  await expect(page.locator(".bs-name")).toHaveText("Moo & Moon");
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("mooHappy")).length).toBe(1);
  await expect.poll(async () => MOO.includes((await bubble(page).getAttribute("aria-label")) ?? "")).toBe(true);
  await expect(bubble(page).locator("img.line-icon")).toHaveCount(1);

  // Puddles: his idle on the stage, his happy grunt and a splash once, one of his three lines.
  await tile(page, "Puddles").click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "gardener");
  await expect(page.locator(".bs-name")).toHaveText("Puddles");
  await expect(page.locator(".bs-level")).toHaveText("Very easy");
  await expect(page.locator(".bs-level")).not.toContainText(/Rating|💀|\d/u);
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("gardenerHello")).length).toBe(1);
  await expect.poll(async () => PUDDLES.includes((await bubble(page).getAttribute("aria-label")) ?? "")).toBe(true);

  // Babur: his idle on the stage, his bored yawn and a balloon squeak once, one of his three lines.
  await tile(page, "Babur").click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "tiger");
  await expect(page.locator(".bs-name")).toHaveText("Babur");
  await expect(page.locator(".bs-level")).toHaveText("Very easy");
  await expect(page.locator(".bs-level")).not.toContainText(/Rating|💀|\d/u);
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("tigerHello")).length).toBe(1);
  await expect.poll(async () => BABUR.includes((await bubble(page).getAttribute("aria-label")) ?? "")).toBe(true);

  // Folio: its idle on the stage, a page turning and a flap of its wing once, one of its lines (four since Dec 5).
  await tile(page, "Folio").click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "folio");
  await expect(page.locator(".bs-name")).toHaveText("Folio");
  await expect(page.locator(".bs-level")).toHaveText("Very easy");
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("folioHello")).length).toBe(1);
  await expect.poll(async () => SELECT_LINES.folio!.includes((await bubble(page).getAttribute("aria-label")) ?? "")).toBe(true);
  // (Its select line is said in the select's own voice: its whisper is the battle's, never heard here.)
  expect((await sounds(page)).filter((s) => s.startsWith("folioVoice"))).toEqual([]);

  // "?": a question mark on the stage, a random boss; Boss alone says so.
  await tile(page, "Random boss").click();
  await expect(page.locator(".bs-stage .bs-q-big")).toBeVisible();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveCount(0);
  await expect(page.locator(".bs-name")).toHaveText("Random boss");
  await expect(page.getByRole("button", { name: /^Boss alone/ })).toHaveText("Boss aloneJust you vs a random boss");
  const randomJoin = await joinBox();
  expect(boxGap(randomJoin, boingoJoin), "the Join a raid button: Random boss against Boingo").toBeLessThanOrEqual(1);

  // The Hidden Boss: all dark, his ominous hum, his two lines in turn, every choice locked, his name nowhere.
  await tile(page, "Locked boss").click();
  await expect(page.locator(".bs-stage.bs-dark .bs-sprite")).toBeVisible();
  expect(await page.locator(".bs-sprite").evaluate((e) => getComputedStyle(e).filter)).toMatch(/^brightness\(0\)/);
  await expect(page.locator(".bs-name")).toHaveText("???");
  expect(boxGap(await joinBox(), randomJoin), "the Join a raid button: the Hidden Boss against Random boss").toBeLessThanOrEqual(1);
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("recluseHum")).length).toBe(1);
  await expect.poll(() => bubble(page).getAttribute("aria-label")).toBe(HIDDEN[0]);
  const options = page.locator(".rd-option");
  await expect(options).toHaveCount(5);
  for (const b of await options.all()) {
    await expect(b).toBeDisabled();
    await expect(b.locator(".rd-lock")).toBeVisible();
  }
  await tile(page, "Locked boss").click();
  await expect.poll(() => bubble(page).getAttribute("aria-label")).toBe(HIDDEN[1]);
  const html = await page.content();
  expect(html).not.toContain("Fischer");
  expect(html).not.toContain("Hidden Boss");
  // Another boss unlocks them.
  await tile(page, "Ginger").click();
  for (const b of await options.all()) await expect(b).toBeEnabled();
  await expect.poll(async () => (await sounds(page)).filter((s) => s.startsWith("gingerCrackle")).length).toBe(1);
});

test("the select keeps quiet when sound is off, and holds still under reduced motion", async ({ page }) => {
  test.skip(desktop(), "one run is enough: a phone");
  await page.addInitScript(() => {
    (window as any).__soundLog = [];
    localStorage.setItem("brc.muted", "1");
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?mode=raid");
  await tile(page, "Big Boy").click();
  await expect.poll(() => sounds(page)).toEqual([expect.stringMatching(/^bigboyClack:.*:muted$/)]);
  // (The line still shows: it's words, not sound.)
  await expect(bubble(page)).toBeVisible();
  const frame = await page.locator(".bs-sprite").getAttribute("data-frame");
  await page.waitForTimeout(700);
  await expect(page.locator(".bs-sprite")).toHaveAttribute("data-frame", frame!);
  expect(await page.locator(".bs-fig").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
});

test("Big Boy stands in the middle of the platform: his feet centered on it (Eric, Oct 25)", async ({ page }) => {
  test.skip(desktop(), "one run is enough: a phone");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?mode=raid");
  await tile(page, "Big Boy").click();
  const sprite = page.locator(".bs-stage .bs-sprite");
  await expect(sprite).toHaveAttribute("data-fx", "bigboy");
  // (His feet: the lowest five rows the canvas paints, their middle on the page.)
  const feet = await sprite.evaluate((c: HTMLCanvasElement) => {
    const { data, width, height } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    const painted = (x: number, y: number) => data[(y * width + x) * 4 + 3]! > 0;
    let bottom = height - 1;
    while (bottom > 0 && !Array.from({ length: width }, (_, x) => painted(x, bottom)).some(Boolean)) bottom--;
    let a = width, b = -1;
    for (let y = Math.max(0, bottom - 4); y <= bottom; y++) for (let x = 0; x < width; x++) if (painted(x, y)) (a = Math.min(a, x)), (b = Math.max(b, x));
    const r = c.getBoundingClientRect();
    return r.left + ((a + b + 1) / 2) * (r.width / width);
  });
  const plat = (await page.locator(".bs-spot:not(.bs-mine) > .dv-st-plat").boundingBox())!;
  expect(Math.abs(feet - (plat.x + plat.width / 2)), "his feet's middle from the platform's").toBeLessThan(4);
});

test("the pick reaches Boss alone, a Solo raid and a raid you make; the public queues are always a random boss", async ({ page }) => {
  test.skip(desktop(), "one run is enough: a phone");
  test.setTimeout(3 * 60_000);
  await named(page, "Picker");
  await page.goto("/?debug&pace=quick&clock=20&bossMoves=3");
  await openBossRaid(page);
  const main = page.getByRole("main");
  await expect(main.getByRole("button", { name: /^Join a Boss Battle/ })).toHaveText(/^Join a Boss BattleRandom boss · up to 50 players · bots after \d+ s$/);
  await expect(main.getByRole("button", { name: /^People only/ })).toHaveText(/^People onlyRandom boss · no bots · starts at 50, or 10 after \d+ s$/);

  // Play with friends: the raid is made for the boss picked (the lobby's bossPicked).
  await tile(page, "Grex").click();
  await main.getByRole("button", { name: /^Play with friends/ }).click();
  // (Only the request is checked: it's refused here, so no lobby is made. A lobby made would give this device a seat in it, and the
  // home screen opened next would rejoin it, as a reload does (App.tsx, rejoinCode), whenever its reply came before that goto.)
  const lobbyPost = /\/api\/lobby\?/;
  await page.route(lobbyPost, (r) => (r.request().method() === "POST" ? r.abort() : r.fallback()));
  const made = page.waitForRequest((r) => r.method() === "POST" && r.url().includes("/api/lobby?"));
  await page.getByRole("dialog", { name: "Play with friends" }).getByRole("button", { name: "Create a Boss Battle" }).click();
  const url = new URL((await made).url());
  await page.unroute(lobbyPost);
  expect(url.searchParams.get("mode")).toBe("raid");
  expect(url.searchParams.get("boss")).toBe("grex");

  // Raid with bots: you and 49 bots against the boss picked.
  await page.goto("/?debug&pace=quick&clock=20&bossMoves=3");
  await openBossRaid(page);
  await expect(tile(page, "Grex")).toHaveAttribute("aria-checked", "true");
  await tile(page, "Sawyer").click();
  // (The stage shows no number (Eric, Oct 25), and the difficulty's name under the boss (Very easy, the first, Dec 23). A Solo raid's strength is the usual one, a
  // step above your rating plus Sawyer's offset: 1350 unrated, as it was; its brain plays it with the bots as a crowd.)
  await expect(page.locator(".bs-level")).toHaveText("Very easy");
  await main.getByRole("button", { name: /^Play with bots/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.boss?.id ?? null), { timeout: 60_000 }).toBe("sawyer");
  expect(await page.evaluate(() => (window as any).match.runner.state.boss.elo)).toBe(1350);

  // Boss alone: the difficulty, and the boss picked (no list to pick from again).
  await page.goto("/?debug&pace=quick&clock=20&bossMoves=3");
  await openBossRaid(page);
  await tile(page, "Wrangler").click();
  await main.getByRole("button", { name: /^Boss alone/ }).click();
  const menu = page.getByRole("dialog", { name: "Boss alone" });
  await expect(menu.locator(".boss-row")).toHaveCount(1);
  // (Hard: the level the menu shows, 2050, is the rating its brain picks its moves at, Oct 18; the stage names only the difficulty.)
  await menu.getByRole("radio", { name: "Hard", exact: true }).click();
  const aloneElo = Number(await menu.locator(".boss-row .br-elo strong").textContent());
  expect(aloneElo).toBe(2050);
  await expect(page.locator(".bs-level")).toHaveText("Hard");
  await menu.getByRole("button", { name: /^Wrangler/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.boss?.id ?? null), { timeout: 60_000 }).toBe("pig");
  expect(await page.evaluate(() => (window as any).match.runner.bossBrainPlan("", true).rating)).toBe(aloneElo);
});

test("a resting boss has no tile, and a pick of it reads as a random boss", async ({ page }) => {
  test.skip(desktop(), "one run is enough: a phone");
  await page.route("**/api/status", (r) => r.fulfill({ json: { paused: ["boss:clown"], banner: null } }));
  await page.addInitScript(() => localStorage.setItem("brc.bossId", "clown"));
  await page.goto("/?mode=raid");
  const tiles = page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio");
  await expect(tiles).toHaveCount(GUEST_TILES - 1);
  await expect(tile(page, "Boingo the Clown")).toHaveCount(0);
  await expect(tile(page, "Random boss")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".bs-name")).toHaveText("Random boss");
});

/** The windows the select is checked at (Eric's iPhone in Safari is 428 x 777), and the tiles' size in each in the first grid (Oct 21, before the grid: width, height). */
const SIZES = () => (desktop() ? [[1280, 800]] : [[320, 568], [360, 740], [390, 844], [428, 777], [430, 932]]);
const TILE_BEFORE: Record<number, [number, number]> = { 320: [44, 39.6], 360: [50.7, 45.6], 390: [55.7, 50.1], 428: [62, 55.8], 430: [62.3, 56.1], 1280: [76, 68.4] };

/**
 * The grid's boxes (rows, tiles, their art, the block, the column and the header over it). A row is the tiles on one line: on a
 * computer's two rows the `.bs-row`s have no box of their own (display: contents), so the rows are read off the tiles' tops.
 */
function measureGrid() {
  const R = (e: Element) => {
    const b = e.getBoundingClientRect();
    return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height };
  };
  const tile = (t: Element) => {
    const inner = t.querySelector(".bs-tile-in")!;
    const art = t.querySelector(".bs-art");
    return {
      ...R(t),
      name: t.getAttribute("aria-label")!,
      text: (t.textContent ?? "").trim(),
      // (The slant, the first number of the tile's polygon: its shape's lean in pixels.)
      slant: Number(getComputedStyle(t).clipPath.match(/^polygon\(([\d.]+)px/)?.[1] ?? NaN),
      inner: R(inner),
      fill: getComputedStyle(inner).backgroundImage,
      art: art ? R(art) : null,
    };
  };
  const lines: Element[][] = [];
  let top = NaN;
  for (const t of document.querySelectorAll(".bs-tile")) {
    const y = Math.round(t.getBoundingClientRect().top);
    if (y !== top) lines.push([]);
    top = y;
    lines.at(-1)!.push(t);
  }
  const rows = lines.map((ts) => {
    const tiles = ts.map(tile);
    const x = Math.min(...tiles.map((t) => t.x));
    const y = Math.min(...tiles.map((t) => t.y));
    const r = Math.max(...tiles.map((t) => t.r));
    const b = Math.max(...tiles.map((t) => t.b));
    return { x, y, r, b, w: r - x, h: b - y, tiles };
  });
  return { rows, block: R(document.querySelector(".bs-tiles")!), column: R(document.querySelector(".rd-page")!), head: R(document.querySelector(".rd-page .fd-page-head")!) };
}
/** The tiles' lines on the page, each as many tiles as it holds (top to bottom). */
// The START form fits its window with no scroll (Eric, Nov 12: "an immutable screen... never scroll"): the grid on top, the stage
// pushed down, START at the bottom, the speech bubble above the picked boss's head. Guest (sixteen tiles, three rows) and admin
// (every admin-first boss too: a fourth row), at iPhone 14 Plus (428 x 746, Eric's baseline) and a small phone (360 x 640).
for (const admin of [false, true]) {
  test(`the Boss Battle screen never scrolls, ${admin ? "admin (every tile, four rows)" : "guest (sixteen tiles, three rows)"}: at 428 x 746 and 360 x 640 the page fits its window, START is on screen, and the picked boss's speech bubble sits above its head (Eric, Nov 12)`, async ({ page }) => {
    test.skip(desktop(), "a phone's windows");
    await named(page, "Selector");
    if (admin) await asAdmin(page);
    for (const [w, h] of [[428, 746], [360, 640]] as const) {
      const at = `${w}x${h}`;
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      await openSoloBoss(page);
      // (Counted from the roster, as the boss rows below are: each new boss is admins-first, so the admin count grows with it; a boss
      // unlocked by a win, the Stranger, has his own card, an admin's while he's admins first.)
      await expect(page.locator(".bs-tile")).toHaveCount(playableBosses().length + (admin ? adminFirstBosses().length : 0) + unlockBosses(undefined, false, admin).length + 2);
      await tile(page, "Grex").click();
      // (After its drop, which squashes it a little wider for a moment.)
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${at}: no page scroll`).toBeLessThanOrEqual(0);
      expect(await sideways(page), `${at}: no sideways scroll`).toBe(0);
      const start = (await page.locator(".bs-start").boundingBox())!;
      expect(start.y, `${at}: START's top in the window`).toBeGreaterThanOrEqual(0);
      expect(start.y + start.height, `${at}: START's foot in the window`).toBeLessThanOrEqual(h);
      // (The stage's figure comes with the match's screens, loaded as this screen opens since the bundle split, #759: wait for its paint.)
      await expect.poll(() => figureDrawn(page), { timeout: 15_000, message: `${at}: the boss's figure drawn` }).toBe(true);
      // The boss's head: its visible top, the first row of its figure's paint in the sprite's canvas (its box runs past its frame's empty rows).
      const head = await page.evaluate(() => {
        const el = document.querySelector(".bs-spot:not(.bs-mine) .bs-sprite") as HTMLElement | null;
        const cv = el && (el.tagName === "CANVAS" ? (el as HTMLCanvasElement) : el.querySelector("canvas"));
        if (!cv) return null;
        const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
        let row = -1;
        for (let y = 0; y < cv.height && row < 0; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]! > 0) { row = y; break; }
        const r = cv.getBoundingClientRect();
        return r.top + (row / cv.height) * r.height;
      });
      const bubble = (await bubbleBox(page))!;
      expect(head, `${at}: the boss's head`).not.toBeNull();
      expect(bubble.y + bubble.height, `${at}: the bubble's box above the boss's head`).toBeLessThanOrEqual(head!);
    }
  });
}

const bubbleBox = (p: Page) => p.locator(".bs-say .bs-bubble").boundingBox();

const tileLines = (p: Page) => p.locator(".bs-tile").evaluateAll((es) => [...new Set(es.map((e) => Math.round(e.getBoundingClientRect().top)))].map((y) => es.filter((e) => Math.round(e.getBoundingClientRect().top) === y).length));
/** What tile (its name) is at each point, null where none is (the page, a gap). */
const tileAt = (ps: { x: number; y: number }[]) => ps.map((p) => document.elementFromPoint(p.x, p.y)?.closest(".bs-tile")?.getAttribute("aria-label") ?? null);

// The computer's stage grows into the room the grid and START leave (Nov 12, Eric: "3X the pawn and boss size even 4"). Today's computer
// figures on main (Nov 12, the same at 1536 x 864 and 1920 x 1080): the pawn's box 145 px tall; the boss's painted figure 178 (Grex),
// 182 (Big Boy), 180 (Alfil), 167 (Chub & Chirp). The room now gives about 1.15x at 1536 x 864 (the grid takes the top of that window) and
// about 1.96x at 1920 x 1080 (the stage's 920 px column is the width's limit). 2.5x and more needs a shorter grid or a wider stage: Eric's
// call (docs/decisions/2026-11-12-select-desktop-big.md). The floors below are what the room gives, measured.
const TODAY_PAWN = 145;
const TODAY_BOSS: Record<string, number> = { Grex: 178, "Big Boy": 182, Alfil: 180, "Chub & Chirp": 167 };
/** The boss's painted figure on the stage: its top and foot, from the canvas's own pixels (as the never-scroll test reads its head). */
/** Whether the picked boss's figure has paint yet (it comes with the match's screens, loaded as the screen opens: #759). */
const figureDrawn = (p: Page) =>
  p.evaluate(() => {
    const el = document.querySelector(".bs-spot:not(.bs-mine) .bs-sprite") as HTMLElement | null;
    const cv = el && (el.tagName === "CANVAS" ? (el as HTMLCanvasElement) : el.querySelector("canvas"));
    if (!cv || !cv.width || !cv.height) return false;
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) return true;
    return false;
  });
const bossPaint = (p: Page) =>
  p.evaluate(() => {
    const el = document.querySelector(".bs-spot:not(.bs-mine) .bs-sprite") as HTMLElement | null;
    const cv = el && (el.tagName === "CANVAS" ? (el as HTMLCanvasElement) : el.querySelector("canvas"));
    if (!cv) return null;
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    let top = -1;
    let bot = -1;
    for (let y = 0; y < cv.height; y++) {
      for (let x = 0; x < cv.width; x++) {
        if (d[(y * cv.width + x) * 4 + 3]! > 0) {
          if (top < 0) top = y;
          bot = y;
          break;
        }
      }
    }
    const r = cv.getBoundingClientRect();
    return { top: r.top + (top / cv.height) * r.height, bottom: r.top + ((bot + 1) / cv.height) * r.height };
  });
test("on a computer the pawn and the picked boss stand bigger on the stage, as the room allows (Nov 12): at 1536 x 864 and 1920 x 1080, a guest and an admin, every boss: the pawn at least 1.1x and 1.9x today's height and the boss likewise, no page scroll, START on screen, the speech bubble's box above the boss's painted head", async ({ page }) => {
  test.skip(!desktop(), "a computer");
  for (const admin of [false, true]) {
    await named(page, "Selector");
    if (admin) await asAdmin(page);
    for (const [w, h, floor] of [[1536, 864, 1.1], [1920, 1080, 1.9]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      await openSoloBoss(page);
      for (const boss of Object.keys(TODAY_BOSS)) {
        const at = `${admin ? "admin" : "guest"} ${w}x${h} ${boss}`;
        await tile(page, boss).click();
        // (After its drop, which squashes it a little wider for a moment.)
        await page.waitForTimeout(500);
        const pawn = (await page.locator(".bs-me .fd-pawn-stage").boundingBox())!;
        expect(pawn.height / TODAY_PAWN, `${at}: the pawn's height`).toBeGreaterThanOrEqual(floor);
        // (Its figure loads with the match's screens: wait for its paint, #759.)
        await expect.poll(() => figureDrawn(page), { timeout: 15_000, message: `${at}: the boss's figure drawn` }).toBe(true);
        const fig = (await bossPaint(page))!;
        expect((fig.bottom - fig.top) / TODAY_BOSS[boss]!, `${at}: the boss's height`).toBeGreaterThanOrEqual(floor);
        expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${at}: no page scroll`).toBeLessThanOrEqual(0);
        const start = (await page.locator(".bs-start").boundingBox())!;
        expect(start.y, `${at}: START's top in the window`).toBeGreaterThanOrEqual(0);
        expect(start.y + start.height, `${at}: START's foot in the window`).toBeLessThanOrEqual(h);
        const bubble = (await bubbleBox(page))!;
        expect(bubble.y + bubble.height, `${at}: the bubble's box above the boss's head`).toBeLessThanOrEqual(fig.top);
      }
    }
  }
});

for (const scheme of ["light", "dark"] as const) {
  test(`the grid, ${scheme}: square slanted tiles all the same size with a small gap, six to a row on a phone (a short row centered), two rows across a computer's column (Eric, Nov 2), edge to edge, bigger than before, 44 px targets, each filled by its boss's figure, nothing sideways`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const [w, h] of SIZES()) {
      const at = `${scheme} ${w}x${h}`;
      await page.setViewportSize({ width: w!, height: h! });
      await page.goto("/?mode=raid");
      await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
      await expect(page.locator(".bs-tile")).toHaveCount(GUEST_TILES);
      await page.evaluate(() => document.fonts.ready);
      const g = await page.evaluate(measureGrid);

      // Six to a row on a phone, the "?" in the last. On a computer's wide column, two rows, the first the longer (Eric, Nov 2: two
      // rows of eight with sixteen tiles; docs/decisions/2026-11-02-boss-select-rows.md); the narrower window keeps six a row (Nov 12).
      expect(g.rows.map((r) => r.tiles.length), at).toEqual(desktop() && w! >= 1280 ? twoRows(GUEST_TILES) : rowSizes(GUEST_TILES, 6));
      const tiles = g.rows.flatMap((r) => r.tiles);
      const t0 = tiles[0]!;

      // Every tile the very same size and shape: square on its box (its visible width 0.8 of its height, Nov 12), its slant a fifth of its width.
      for (const t of tiles) {
        // ("?" is the smaller box since Oct 29, Eric's picture: 0.82 of a tile's width, half its height; in a computer's two rows it's
        // full height, so its edge runs parallel to its neighbor's: docs/decisions/2026-11-02-boss-select-rows.md.)
        if (t.name === "Random boss") {
          expect(Math.abs(t.w - 0.82 * t0.w), `${at} ${t.name}: width`).toBeLessThan(0.6);
          expect(Math.abs(t.h - (desktop() ? 1 : 0.5) * t0.h), `${at} ${t.name}: height`).toBeLessThan(0.6);
          continue;
        }
        expect(Math.abs(t.w - t0.w), `${at} ${t.name}: width`).toBeLessThan(0.6);
        expect(Math.abs(t.h - t0.h), `${at} ${t.name}: height`).toBeLessThan(0.6);
        expect(Math.abs(t.slant - 0.2 * t.w), `${at} ${t.name}: slant`).toBeLessThan(0.7);
      }
      // (Square on the tile's box: its height the width, its visible width 0.8 of that (the slant is a fifth), so 1.25 of it. Nov 12: was 1.24 of the width.)
      expect(Math.abs(t0.h / t0.w - 1), `${at}: square`).toBeLessThan(0.02);
      const slant = t0.slant;
      expect(slant, `${at}: the frame stays slanted`).toBeGreaterThan(8);
      expect((t0.w - slant) * 1.25, `${at}: visible width to height`).toBeCloseTo(t0.h, 0);

      // A small, even gap between neighbors (along their slanted edge) and between rows.
      const gaps: number[] = [];
      // (The "?" keeps its own, shallower slant on a phone (Nov 12: six a row puts it in a row with the bosses), so its gap is left out.)
      for (const row of g.rows) for (let i = 1; i < row.tiles.length; i++) if (row.tiles[i]!.name !== "Random boss" && row.tiles[i - 1]!.name !== "Random boss") gaps.push(row.tiles[i]!.x - (row.tiles[i - 1]!.r - slant));
      for (const gap of gaps) {
        expect(gap, `${at}: gap between neighbors`).toBeGreaterThanOrEqual(4);
        expect(gap, `${at}: gap between neighbors`).toBeLessThanOrEqual(5);
        expect(Math.abs(gap - gaps[0]!), `${at}: the same gap everywhere`).toBeLessThan(0.6);
      }
      for (let i = 1; i < g.rows.length; i++) {
        const gap = g.rows[i]!.y - g.rows[i - 1]!.b;
        expect(gap, `${at}: gap between rows ${i} and ${i + 1}`).toBeGreaterThanOrEqual(4);
        expect(gap, `${at}: gap between rows ${i} and ${i + 1}`).toBeLessThanOrEqual(6);
        expect(Math.abs(gap - gaps[0]!), `${at}: row gap as wide as the others`).toBeLessThan(1);
      }

      // Each row centered in the block (the short one too: its tiles the same size, not stretched), the block in the column.
      const rowSpan = (r: (typeof g.rows)[number]) => [r.tiles[0]!.x, r.tiles.at(-1)!.r] as const;
      const mid = (g.block.x + g.block.r) / 2;
      for (const row of g.rows) {
        const [l, r] = rowSpan(row);
        expect(Math.abs((l + r) / 2 - mid), `${at}: a row of ${row.tiles.length} centered`).toBeLessThan(1);
      }
      const left = rowSpan(g.rows[0]!)[0] - g.column.x;
      const right = g.column.r - rowSpan(g.rows[0]!)[1];
      expect(Math.abs(left - right), `${at}: even`).toBeLessThanOrEqual(1);
      const top = g.rows[0]!.y - g.head.b;
      expect(top, `${at}: top buffer`).toBeGreaterThanOrEqual(8);
      expect(top, `${at}: top buffer`).toBeLessThanOrEqual(12);
      // A phone: nearly the screen's width. A computer: the middle column's width, two rows (cards 70 px or more with all 24 tiles since Jan 1; 90 with sixteen), not capped.
      // Either way a 10 px buffer each side (a tile's corner is the edge).
      if (desktop()) expect(t0.w, `${at}: cards 70 px or more`).toBeGreaterThanOrEqual(70);
      expect(left, `${at}: left buffer`).toBeGreaterThanOrEqual(8);
      expect(left, `${at}: left buffer`).toBeLessThanOrEqual(12);
      expect(right, `${at}: right buffer`).toBeGreaterThanOrEqual(8);
      expect(right, `${at}: right buffer`).toBeLessThanOrEqual(12);

      // Bigger than the first grid, every tile a 44 px target (its width at mid-height: a slant narrower than its box). (A computer's two rows
      // hold twelve each since Jan 1, a 70 px card checked above, so this is the phone's.)
      const [bw, bh] = TILE_BEFORE[w!]!;
      if (!desktop() || w! < 1280) {
        expect(t0.w, `${at}: wider than the first grid's (${bw})`).toBeGreaterThanOrEqual(bw * 1.15);
        expect(t0.h, `${at}: taller than the first grid's (${bh})`).toBeGreaterThanOrEqual(bh * 1.15);
      }
      expect(t0.h, `${at}: 44 px high`).toBeGreaterThanOrEqual(44);
      expect(t0.w - slant, `${at}: 44 px wide at mid-height`).toBeGreaterThanOrEqual(44);

      // Each boss's tile is filled by its figure (no name on it): the figure's box covers the tile inside its frame, its color is its own.
      const fills = new Set<string>();
      for (const t of tiles) {
        if (t.name === "Random boss") {
          expect(t.text, `${at}: "?"`).toBe("?");
          expect(t.art, `${at}: "?" has no figure`).toBeNull();
          continue;
        }
        expect(t.text, `${at} ${t.name}: no name written on the tile`).toBe("");
        const a = t.art!;
        expect(a, `${at} ${t.name}: its figure`).not.toBeNull();
        expect(a.x, `${at} ${t.name}: figure to the left edge`).toBeLessThanOrEqual(t.inner.x + 0.5);
        expect(a.r, `${at} ${t.name}: figure to the right edge`).toBeGreaterThanOrEqual(t.inner.r - 0.5);
        expect(a.b, `${at} ${t.name}: figure on past the foot`).toBeGreaterThanOrEqual(t.inner.b - 0.5);
        // (A locked card is dark, the Hidden Boss's and a boss's still to win alike: its color shows once won.)
        if (t.name.startsWith("Locked boss")) expect(t.fill, `${at} ${t.name}: dark while locked`).toBe("none");
        else fills.add(t.fill);
      }
      // A color of its own for each boss you can meet, no two the same (counted from the roster, as GUEST_TILES is).
      expect(fills.size, `${at}: a color each`).toBe(playableBosses().length);

      // Nothing spills past a tile's shape: the gaps are empty, art and all (on either side of each slanted edge, and between the rows).
      const gap = gaps[0]!;
      const probes: { x: number; y: number }[] = [];
      for (const row of g.rows) {
        for (let i = 1; i < row.tiles.length; i++) {
          const a = row.tiles[i - 1]!;
          for (const f of [0.15, 0.5, 0.85]) probes.push({ x: a.r - slant * f + gap / 2, y: a.y + a.h * f });
        }
      }
      for (let i = 1; i < g.rows.length; i++) for (const t of g.rows[i - 1]!.tiles) probes.push({ x: t.x + t.w / 2, y: t.b + (g.rows[i]!.y - t.b) / 2 });
      expect(await page.evaluate(tileAt, probes), `${at}: the gaps are bare`).toEqual(probes.map(() => null));
      expect(await sideways(page), at).toBe(0);
    }
  });
}

test("every tile can be tapped, in its middle and either side of a gap; a press shrinks it; the picked one is gold, the Hidden Boss's dark, and '?' stays in its tile", async ({ page }) => {
  await named(page, "Tapper");
  for (const [w, h] of desktop() ? [[1280, 800]] : [[320, 568], [428, 777]]) {
    const at = `${w}x${h}`;
    await page.setViewportSize({ width: w!, height: h! });
    await page.goto("/?mode=raid");
    await expect(page.locator(".bs-tile")).toHaveCount(GUEST_TILES);
    const g = await page.evaluate(measureGrid);
    const slant = g.rows[0]!.tiles[0]!.slant;
    const names = g.rows.flatMap((r) => r.tiles.map((t) => t.name));

    // Each tile in turn, by its middle: it's the one picked, and only it.
    for (const name of names) {
      await tile(page, name).click();
      await expect(tile(page, name), `${at} ${name}`).toHaveAttribute("aria-checked", "true");
      await expect(page.locator('.bs-tile[aria-checked="true"]'), `${at} ${name}`).toHaveCount(1);
    }

    // Close to each slanted edge, at its top, middle and foot: the tile on that side of it, and nothing in the gap between.
    const probes: { x: number; y: number; want: string | null }[] = [];
    for (const row of g.rows) {
      for (let i = 1; i < row.tiles.length; i++) {
        const a = row.tiles[i - 1]!;
        const b = row.tiles[i]!;
        const gap = b.x - (a.r - slant);
        // (Not beside the "?": its own, shallower slant on a phone makes its edge sit elsewhere, Nov 12.)
        if (a.name === "Random boss" || b.name === "Random boss") continue;
        for (const f of [0.1, 0.5, 0.9]) {
          const edge = a.r - slant * f;
          const y = a.y + a.h * f;
          probes.push({ x: edge - 4, y, want: a.name }, { x: edge + gap / 2, y, want: null }, { x: edge + gap + 4, y, want: b.name });
        }
      }
      // (And a tile's top and foot, a row's gap under it.)
      for (const t of row.tiles) probes.push({ x: t.x + t.w / 2, y: t.y + 4, want: t.name }, { x: t.x + t.w / 2, y: t.b - 4, want: t.name });
    }
    expect(await page.evaluate(tileAt, probes), at).toEqual(probes.map((p) => p.want));

    // A press: the tile under the finger shrinks (and springs back).
    const ginger = (await tile(page, "Ginger").boundingBox())!;
    await page.mouse.move(ginger.x + ginger.width / 2, ginger.y + ginger.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    expect(await tile(page, "Ginger").evaluate((e) => getComputedStyle(e).transform), at).toMatch(/^matrix\(0\.95, 0, 0, 0\.95/);
    await page.mouse.up();
    await page.waitForTimeout(250);
    expect(await tile(page, "Ginger").evaluate((e) => getComputedStyle(e).transform), at).toBe("none");

    // The picked tile's frame is gold (the others' is not); the Hidden Boss's tile is dark; "?" is whole inside its tile, as big as its tile.
    const gold = (rgb: string) => {
      const [r, gr, b] = rgb.match(/\d+/g)!.map(Number) as [number, number, number];
      return r > 200 && gr > 150 && b < 130;
    };
    await tile(page, "Hollow").click();
    expect(gold(await tile(page, "Hollow").evaluate((e) => getComputedStyle(e).backgroundColor)), `${at}: the picked tile's frame`).toBe(true);
    expect(gold(await tile(page, "Ginger").evaluate((e) => getComputedStyle(e).backgroundColor)), `${at}: another tile's`).toBe(false);
    expect(await tile(page, "Locked boss").locator(".bs-tile-in").evaluate((e) => getComputedStyle(e).backgroundColor), at).toBe("rgb(11, 10, 16)");
    const q = (await tile(page, "Random boss").locator(".bs-q").boundingBox())!;
    const rb = (await tile(page, "Random boss").boundingBox())!;
    expect(q.x, at).toBeGreaterThanOrEqual(rb.x);
    expect(q.x + q.width, at).toBeLessThanOrEqual(rb.x + rb.width);
    expect(q.y, at).toBeGreaterThanOrEqual(rb.y);
    expect(q.y + q.height, at).toBeLessThanOrEqual(rb.y + rb.height);
    expect(q.height, `${at}: a "?" that fills its tile`).toBeGreaterThanOrEqual(rb.height * 0.3);
  }
});

test("the layout: the stage under the tiles, the ways to play under the stage and on screen where the window allows, every boss whole on the stage; no sideways scroll at 320, 360, 390, 428, 430 and 1280 px", async ({ page }) => {
  for (const [w, h] of SIZES()) {
    await page.setViewportSize({ width: w!, height: h! });
    await page.goto("/?mode=raid");
    await tile(page, "Hollow").click();
    const block = (await page.locator(".bs-tiles").boundingBox())!;
    const stage = (await page.locator(".bs-spot:not(.bs-mine)").boundingBox())!;
    const first = (await page.locator(".rd-option").first().boundingBox())!;
    expect(stage.y, `${w}`).toBeGreaterThan(block.y + block.height);
    expect(first.y, `${w}`).toBeGreaterThan(stage.y + stage.height);
    // The tall tiles take most of a small phone: the first way to play is whole in the window from 740 px tall (the stage is smaller up to
    // 800 px tall for it), and at 568 px the boss's name is still in the window with the page scrolling on from there. That's with three
    // rows of tiles; each row past three (a fourth since Folio's tile, Oct 27: sixteen tiles, five to a row) moves both down by its
    // own height and gap, and nothing more.
    const rows = (await tileLines(page)).length;
    const rowBoxes = await page.locator(".bs-tile").evaluateAll((es) => es.map((e) => e.getBoundingClientRect().top));
    const pitch = rows > 1 ? (rowBoxes.at(-1)! - rowBoxes[0]!) / (rows - 1) : 0;
    const extra = Math.max(0, rows - 3) * pitch;
    if (h! >= 740) expect(first.y + first.height, `${w}x${h}: the first way to play whole in the window (${rows} rows)`).toBeLessThanOrEqual(h! + extra);
    else expect((await page.locator(".bs-name").boundingBox())!.y + 48, `${w}x${h}: the boss's name in the window (${rows} rows)`).toBeLessThanOrEqual(h! + extra);
    // Every boss whole inside the stage's width (Wrangler's lasso out to one side, the tallest the Hidden Boss).
    for (const name of ["Ginger", "Boingo the Clown", "Grex", "Hollow", "Big Boy", "Sawyer", "Wrangler", "Alfil", "Chub & Chirp", "Smudgy", "Moo & Moon", "Puddles", "Babur", "Folio", "Locked boss"]) {
      await tile(page, name).click();
      // (After its drop, which squashes it a little wider for a moment: wait for the drop itself to end, not a fixed time. A 500 ms sleep
      // measured Boingo mid-squash on a slow runner, 0.9 px past the stage: main's run 45613241002, Nov 25.)
      await page.locator(".bs-spot:not(.bs-mine) .bs-fig").evaluateAll((es) =>
        Promise.all(es.flatMap((e) => e.getAnimations()).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)),
      );
      // (What he draws, read from the canvas's painted pixels: its frame's empty room may hang off the spot since Dec 4, when he stands by
      // his body's middle and is drawn smaller rather than slid aside where his drawing is wide.)
      const fig = await page.locator(".bs-sprite").evaluate((c: HTMLCanvasElement) => {
        const { data, width, height } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
        let a = width;
        let b = -1;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! > 0) (a = Math.min(a, x)), (b = Math.max(b, x));
        const r = c.getBoundingClientRect();
        const k = r.width / width;
        // (A mirrored figure is drawn turned about its box's middle.)
        const turned = getComputedStyle(c).transform.startsWith("matrix(-1");
        const [l, rr] = turned ? [width - 1 - b, width - 1 - a] : [a, b];
        return { x: r.left + l * k, width: (rr - l + 1) * k };
      });
      expect(fig.x, `${w} ${name}`).toBeGreaterThanOrEqual(stage.x - 1);
      expect(fig.x + fig.width, `${w} ${name}`).toBeLessThanOrEqual(stage.x + stage.width + 1);
      expect(await sideways(page), `${w} ${name}`).toBe(0);
    }
  }
});

test("on a computer the tiles go in two rows across the middle column, and START shows at 1280 x 800 (Eric, Nov 2); a window under 1280 px wide keeps six a row (Nov 12)", async ({ page }) => {
  test.skip(!desktop(), "one run is enough: a computer");
  await named(page, "Tapper");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await openSoloBoss(page);
  // Two rows, the first the longer: the rows fill the column with the same 10 px buffer as a phone's, and START is in the window.
  expect(await tileLines(page)).toEqual(twoRows(GUEST_TILES));
  const column = (await page.locator(".rd-page").boundingBox())!;
  const rowEnd = (await page.locator(".bs-tile").nth(twoRows(GUEST_TILES)[0]! - 1).boundingBox())!;
  const buffer = rowEnd.x + rowEnd.width - (column.x + column.width);
  expect(buffer, "right buffer").toBeGreaterThanOrEqual(-12);
  expect(buffer, "right buffer").toBeLessThanOrEqual(-8);
  const start = (await page.locator(".bs-start").boundingBox())!;
  expect(start.y + start.height, "START in the window at 1280 x 800").toBeLessThanOrEqual(800);
  // A narrower window: six a row (Nov 12, Eric: six a row; was five).
  await page.setViewportSize({ width: 1100, height: 800 });
  expect(await tileLines(page)).toEqual(rowSizes(GUEST_TILES, 6));
});

test("home's Boss Battle card: a still portrait that moves on to the next boss you can meet, never the Hidden Boss, the card never changing size", async ({ page }) => {
  // (?cardMs=: the turn quicker than its 30 s, a test switch: a second, so a busy machine's looks, about every 0.2 s,
  // never miss one.)
  await page.goto("/?debug&cardMs=1000");
  const card = page.getByRole("main").getByRole("button", { name: /^Boss Battle/ });
  const face = card.locator(".rd-face-stack");
  await expect(face).toBeVisible();
  // (Measured once the page's fonts are in: the card's words in Archivo Black are a little taller than the fallback's.)
  await page.evaluate(() => document.fonts.ready);
  const size = (await card.boundingBox())!;
  const seen: string[] = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 5_500) {
    const id = (await face.getAttribute("data-boss"))!;
    if (seen.at(-1) !== id) seen.push(id);
    const b = (await card.boundingBox())!;
    expect(Math.abs(b.height - size.height)).toBeLessThan(0.5);
    expect(Math.abs(b.width - size.width)).toBeLessThan(0.5);
    await page.waitForTimeout(100);
  }
  expect(seen.length).toBeGreaterThanOrEqual(4);
  expect(seen).not.toContain("recluse");
  // Each the next in roster order (wherever the first look found it: the first turn may come before it).
  const order = ["gingerbread", "clown", "grex", "hollow", "bigboy", "sawyer", "pig"];
  for (let i = 1; i < seen.length; i++) expect(order.indexOf(seen[i]!), seen.join(" ")).toBe((order.indexOf(seen[i - 1]!) + 1) % order.length);
  // Still portraits: one canvas each, no animation loop (no data-frame on them).
  await expect(card.locator("canvas[data-frame]")).toHaveCount(0);
});

/**
 * Your profile as the server would answer it, with a rating (and an admin's: the Hidden Boss in the full picker, its
 * longest list): Eric's, Oct 17 (1580).
 */
async function rated(page: Page, rating: number, admin = false) {
  await page.route("**/api/me*", async (route) => {
    if (!readsProfile(route.request())) return route.continue();
    try {
      const res = await route.fetch();
      const body = await res.json().catch(() => null);
      await route.fulfill({ response: res, json: body ? { ...body, rating, ...(admin ? { admin: true } : {}) } : body });
    } catch {
      // The page is gone: nothing to answer.
    }
  });
}

/**
 * The menu's box inside the window (on a computer, a dialog with room all round: never glued to the window's foot), and
 * its last row: scrolled to inside the menu, inside the window and the list's visible box, and clickable (a trial click:
 * nothing else over it).
 */
async function expectMenuFits(page: Page, menu: ReturnType<Page["getByRole"]>, what: string) {
  const vw = page.viewportSize()!;
  const box = (await menu.boundingBox())!;
  expect(box.y, `${what}: its top`).toBeGreaterThanOrEqual(0);
  expect(box.x, `${what}: its left`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${what}: its right`).toBeLessThanOrEqual(vw.width + 0.5);
  expect(box.y + box.height, `${what}: its foot`).toBeLessThanOrEqual(vw.height + 0.5);
  if (vw.width >= 600) {
    expect(box.y, `${what}: room above`).toBeGreaterThanOrEqual(15.5);
    expect(vw.height - (box.y + box.height), `${what}: room below`).toBeGreaterThanOrEqual(15.5);
  }
  const last = menu.locator(".boss-row").last();
  await last.scrollIntoViewIfNeeded();
  const row = (await last.boundingBox())!;
  const list = (await menu.locator(".boss-menu-list").boundingBox())!;
  expect(row.y, `${what}: the last row's top`).toBeGreaterThanOrEqual(Math.max(0, list.y) - 0.5);
  expect(row.y + row.height, `${what}: the last row's foot`).toBeLessThanOrEqual(Math.min(vw.height, list.y + list.height) + 0.5);
  await last.click({ trial: true, timeout: 5_000 });
}

test("Boss alone's menu and the /bosses picker fit any window: whole, or their rows scrolling to the last, which can be tapped; a computer's in the middle with room all round", async ({ page }) => {
  // (Eric, Oct 17: on a laptop the menu sat glued to the window's foot, its row under the taskbar.)
  await named(page, "Fitter");
  await rated(page, 1580, true);
  const sizes = desktop()
    ? [[1280, 600], [1280, 720], [1366, 768], [1920, 1080]]
    : [[320, 568], [360, 640], [390, 844]];
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w!, height: h! });
    // Boss alone's menu, for the boss picked. An admin's has no brain picker any more (Eric, Oct 25: "get rid of that
    // Maia, no guard thing"): the difficulty, then the boss.
    await page.goto("/?mode=raid");
    await tile(page, "Sawyer").click();
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    const alone = page.getByRole("dialog", { name: "Boss alone" });
    await expect(alone.locator(".boss-difficulty")).toBeVisible();
    await expect(alone.getByRole("combobox")).toHaveCount(0);
    await expect(alone.getByText(/BRAIN|Maia/)).toHaveCount(0);
    await expectMenuFits(page, alone, `${w}x${h} Boss alone`);
    // The full picker (/bosses): every boss and a random one, for an admin the Hidden Boss and the admins-first bosses
    // (Timber, Nov 1) too: the longest list.
    await page.goto("/bosses");
    const all = page.getByRole("dialog", { name: "Choose your boss" });
    await expect(all.locator(".boss-row")).toHaveCount(playableBosses().length + adminFirstBosses().length + 2);
    await expectMenuFits(page, all, `${w}x${h} /bosses`);
    expect(await sideways(page), `${w}x${h}`).toBe(0);
  }
});

test("the stage shows no number (Eric, Oct 25), the difficulty's name (Very easy until you pick, Eric, Dec 23); Boss alone's menu shows the boss's strength at your difficulty and follows it as it changes", async ({ page }) => {
  test.skip(desktop(), "one run is enough: a phone");
  await named(page, "Counter");
  // (1580: the tier a step above is 1600; Sawyer and Big Boy are 250 under it, Ginger 100: BOSS_DIFFICULTY's
  // Very easy −800, Easy −300, Medium 0, Hard +250, Very hard +500 on top.)
  await rated(page, 1580);
  await page.goto("/?mode=raid");
  const main = page.getByRole("main");
  const stage = page.locator(".bs-level");
  const menu = page.getByRole("dialog", { name: "Boss alone" });
  // (Boss alone's level: the difficulty's Maia rating, whatever the boss or your rating, Oct 18.)
  const cases: [string, string, number][] = [
    ["Sawyer", "Hard", 2050],
    ["Sawyer", "Medium", 1600],
    ["Ginger", "Easy", 1150],
    ["Ginger", "Very hard", 2500],
    ["Ginger", "Very easy", 600],
    ["Big Boy", "Hard", 2050],
  ];
  for (const [boss, level, elo] of cases) {
    await tile(page, boss).click();
    await main.getByRole("button", { name: /^Boss alone/ }).click();
    await menu.getByRole("radio", { name: level, exact: true }).click();
    // The menu's row shows the number; the stage behind it names the difficulty.
    await expect(menu.locator(".boss-row .br-elo strong")).toHaveText(String(elo));
    await expect(stage).toHaveText(level);
    await menu.getByRole("button", { name: "Close" }).click();
    await expect(menu).toHaveCount(0);
    await expect(stage).toHaveText(level);
  }
  // Remembered on this device: the stage after a reload, before the menu opens.
  await page.reload();
  await expect(page.locator(".bs-name")).toHaveText("Big Boy");
  await expect(stage).toHaveText("Hard");

  // The widest difficulty name (Very hard) on one line at 320 px, inside the window.
  await rated(page, 2950);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.reload();
  await tile(page, "Ginger").click();
  await main.getByRole("button", { name: /^Boss alone/ }).click();
  await menu.getByRole("radio", { name: "Very hard", exact: true }).click();
  await menu.getByRole("button", { name: "Close" }).click();
  await expect(stage).toHaveText("Very hard");
  const line = (await stage.boundingBox())!;
  expect(line.x).toBeGreaterThanOrEqual(0);
  expect(line.x + line.width).toBeLessThanOrEqual(320);
  // (One line of 14 px text is about 20 px tall with its emoji; two would be over 32.)
  expect(line.height).toBeLessThan(28);
  expect(await sideways(page)).toBe(0);
});

test("a boss you've beaten wears a green ribbon on his platform (Eric, Dec 4): at the difficulties you've beaten him on alone, on every one for a win with no difficulty kept, none for a boss not beaten; in the platform's own box, so nothing moves; the tiles have no marks and their titles still say it; Boss alone's menu keeps its mark", async ({ page }) => {
  test.skip(desktop(), "one run is enough: a phone");
  await named(page, "Marker");
  await page.goto("/?mode=raid");
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
  const clown = tile(page, "Boingo the Clown");
  const ribbon = page.locator(".bs-spot:not(.bs-mine) .bs-ribbon");
  const harder = page.getByRole("button", { name: "Harder" });
  // (Boxes on the page: his spot, his platform, his name, the difficulty and what's under them.)
  const frame = () => page.evaluate(() => [".bs-spot:not(.bs-mine)", ".bs-spot:not(.bs-mine) > .dv-st-plat", ".bs-name", ".bs-diff", ".bs-dots", ".bs-stage"].map((q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height]; }));
  // Not beaten yet: no ribbon, and no mark on any tile (Dec 4); the tile's title says it.
  await clown.click();
  await expect(page.locator(".bs-name")).toHaveText("Boingo the Clown");
  await expect(clown).toHaveAttribute("title", "Not beaten yet");
  await expect(ribbon).toHaveCount(0);
  await expect(page.locator(".bs-tile .boss-mark")).toHaveCount(0);
  const before = await frame();
  // What the server keeps: a Boss alone win on Hard (its result, and fair play's row with Hard's Maia rating), an online raid's win
  // (no difficulty), a loss on Very hard.
  await localSql(
    page,
    "INSERT INTO results (user_id, mode, online, placement, players, team_won, boss_id, played_at) VALUES (?, 'boss', 0, 1, 1, 1, 'clown', 1), (?, 'boss', 1, 1, 8, 1, 'gingerbread', 2), (?, 'boss', 0, 1, 1, 0, 'sawyer', 3)",
    id,
    id,
    id,
  );
  await localSql(page, "INSERT INTO fairplay_bosses (user_id, at, kind, battle, boss, level, outcome) VALUES (?, 1, 'alone', 'e2e:a', 'clown', 2050, 'won'), (?, 3, 'alone', 'e2e:b', 'sawyer', 2500, 'lost')", id, id);
  await page.reload();
  await clown.click();
  await expect(clown).toHaveAttribute("title", "Beaten on Hard");
  await expect(page.locator(".bs-tile .boss-mark")).toHaveCount(0);
  // Beaten on Hard: the ribbon on Very easy (the first) up to Hard, none on Very hard; nothing moves as it comes and goes.
  await expect(page.locator(".bs-level")).toHaveText("Very easy");
  await expect(ribbon).toBeVisible();
  expect(await frame(), "the ribbon on: nothing moved").toEqual(before);
  // (In the platform's own box, its band inside the platform's left half, in our green: the dark theme's or the light theme's.)
  const boxes = await page.evaluate(() => {
    const box = (q: string) => { const r = document.querySelector(`.bs-spot:not(.bs-mine) ${q}`)!.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
    return { plat: box("> .dv-st-plat"), svg: box(".bs-ribbon"), band: box(".bs-ribbon .rb") };
  });
  expect(boxGap(boxes.plat, boxes.svg)).toBeLessThan(0.5);
  expect(boxes.band.width).toBeGreaterThanOrEqual(10);
  expect(boxes.band.x).toBeGreaterThanOrEqual(boxes.plat.x);
  expect(boxes.band.x + boxes.band.width).toBeLessThanOrEqual(boxes.plat.x + boxes.plat.width / 2);
  expect(boxes.band.y).toBeGreaterThanOrEqual(boxes.plat.y - 0.5);
  expect(boxes.band.y + boxes.band.height).toBeLessThanOrEqual(boxes.plat.y + boxes.plat.height + 0.5);
  await expect(ribbon.locator(".rb")).toHaveCSS("fill", /^rgb\((34, 197, 94|31, 170, 79)\)$/);
  for (const name of ["Easy", "Medium", "Hard"]) {
    await harder.click();
    await expect(page.locator(".bs-level")).toHaveText(name);
    await expect(ribbon).toBeVisible();
  }
  await harder.click();
  await expect(page.locator(".bs-level")).toHaveText("Very hard");
  await expect(ribbon).toHaveCount(0);
  expect(await frame(), "the ribbon off: nothing moved").toEqual(before);
  // A raid's win keeps no difficulty: his ribbon on every difficulty. A boss you only lost to: none.
  await tile(page, "Ginger").click();
  await expect(tile(page, "Ginger")).toHaveAttribute("title", "Beaten");
  await expect(ribbon).toBeVisible();
  await tile(page, "Sawyer").click();
  await expect(tile(page, "Sawyer")).toHaveAttribute("title", "Not beaten yet");
  await expect(page.locator(".bs-name")).toHaveText("Sawyer");
  await expect(ribbon).toHaveCount(0);
  // Boss alone's menu keeps its mark on his portrait's corner, and the same words.
  await clown.click();
  await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
  const row = page.getByRole("dialog", { name: "Boss alone" }).locator(".boss-row:not(.match)");
  await expect(row).toHaveAttribute("title", "Beaten on Hard");
  await expect(row.locator(".br-icon .boss-mark.won")).toHaveAttribute("data-level", "hard");
});

test("a player's first battle is at Very easy (Eric, Dec 23): START with nothing picked, and the boss plays at that strength", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/?debug");
  await bossAloneFromHome(page, "Ginger");
  await expect.poll(() => page.evaluate(() => (window as any).match?.boss?.id ?? null), { timeout: 45_000 }).toBe("gingerbread");
  const veryEasy = BOSS_DIFFICULTY.find((d) => d.id === "very-easy")!;
  const plays = await page.evaluate(() => { const r = (window as any).match.runner; return { ...r.bossBrainPlan("", true), elo: r.state.settings?.bossDifficulty ?? r.settings?.bossDifficulty }; });
  expect(plays).toMatchObject({ rating: veryEasy.maia, draw: veryEasy.draw, elo: veryEasy.elo });
});

test("Boss Battle (Eric, Oct 29): home's card and the screen's header say so; five difficulty levels, the arrows stepping through them and stopping at the ends (greyed there, not hidden); your two bot circles (\"Add a bot\", Dec 17) are there, named, and nothing moves", async ({ page }) => {
  await named(page, "Party");
  await page.goto("/");
  await expect(page.getByRole("main").locator(".rd-card").filter({ hasText: /^Boss Battle$/ })).toBeVisible();
  await openSoloBoss(page);
  const level = page.locator(".bs-level");
  const easier = page.getByRole("button", { name: "Easier" });
  const harder = page.getByRole("button", { name: "Harder" });
  // (Boxes on the page, not the window: a tap may scroll the page a little, which moves nothing in it.)
  const frame = () => page.evaluate(() => [".bs-stage", ".bs-start", ".bs-diff", ".bs-dots", ".bs-back.bs-l", ".bs-back.bs-r"].map((q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height]; }));
  await expect(page.locator(".bs-dot")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Add a bot", exact: true })).toHaveCount(2);
  await expect(page.locator(".bs-back")).toHaveCount(2);
  // Very easy until you pick (Eric, Dec 23): the arrows stop there; then up to the other end, back down, and each stop holds.
  await expect(level).toHaveText("Very easy");
  const still = await frame();
  const colors = new Set<string>();
  let arrowsMid: number | undefined;
  const seen = async (name: string, dotAt: number) => {
    await expect(level).toHaveText(name);
    colors.add(await level.evaluate((e) => getComputedStyle(e).color));
    await expect(page.locator(".bs-dot").nth(dotAt)).toHaveClass(/\bon\b/);
    expect(await page.locator(".bs-dot.on").count()).toBe(1);
    expect(await frame(), `${name}: nothing moves`).toEqual(still);
    // Its name sits in the middle between the two arrows, which stay where they are (Eric, Dec 4: "VERY HARD" sat 4 px to the right).
    const mid = await page.evaluate(() => {
      const [l, r] = [...document.querySelectorAll(".bs-diff .bs-arrow")].map((e) => e.getBoundingClientRect());
      const text = document.createRange();
      text.selectNodeContents(document.querySelector(".bs-level")!);
      const t = text.getBoundingClientRect();
      return { arrows: (l!.right + r!.left) / 2, text: t.x + t.width / 2 };
    });
    expect(Math.abs(mid.text - mid.arrows), `${name}: centered between the arrows`).toBeLessThanOrEqual(1);
    expect(mid.arrows, `${name}: the arrows stay in place`).toBe((arrowsMid ??= mid.arrows));
  };
  await seen("Very easy", 0);
  await harder.click();
  await seen("Easy", 1);
  await easier.click();
  await seen("Very easy", 0);
  await expect(easier).toHaveAttribute("aria-disabled", "true");
  await easier.click({ force: true });
  await seen("Very easy", 0);
  for (const [name, at] of [["Easy", 1], ["Medium", 2], ["Hard", 3], ["Very hard", 4]] as const) {
    await harder.click();
    await seen(name, at);
  }
  await expect(harder).toHaveAttribute("aria-disabled", "true");
  await harder.click({ force: true });
  await seen("Very hard", 4);
  expect(colors.size, "each level its own color").toBe(5);
  // Remembered by its stored id: a reload keeps it. (A reload stays on Boss Battle since Dec 3: one history step per page.)
  await page.reload();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await expect(page.locator(".bs-level")).toHaveText("Very hard");
});

// Every boss centered on his platform at every size, nothing overlapping (Eric, Dec 4: "we need to go through every fucking screen size and
// make sure that these bosses are standing in the center"; "centered from their body ... they should all be down on the platform the same
// amount"). Every tile an admin has, at the phones' and the computers' sizes and a 900 to 1100 px computer window whose grid goes four
// rows (Eric's: START sat over the difficulty row). His body's middle (data-mid, measured from his drawing: characters/stand.ts) within
// 2 px of the platform's middle, his soles (data-sole) on the platform's line within 1 px, START over neither the difficulty row nor the
// stage, no page scroll. docs/decisions/2026-12-04-boss-stage-center.md.
test("every boss stands on his platform's middle by his body, his soles on its line, at every size; START clear of the difficulty row and the stage, no scroll (Eric, Dec 4)", async ({ page }) => {
  test.setTimeout(6 * 60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await named(page, "Selector");
  await asAdmin(page);
  const sizes = desktop() ? [[1024, 768], [1280, 800], [1366, 768], [1536, 864], [1920, 1080], [1100, 720], [900, 700]] : [[360, 640], [390, 844], [428, 746]];
  for (const [w, h] of sizes as [number, number][]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await openSoloBoss(page);
    const names = (await page.locator(".bs-tile").evaluateAll((es) => es.map((e) => e.getAttribute("aria-label")!))).filter((n) => n !== "Random boss");
    let last = "";
    for (const name of names) {
      const at = `${w}x${h} ${name}`;
      await tile(page, name).first().click();
      // (His figure comes with the match's screens: wait for this boss's paint, #759.)
      await expect.poll(async () => (await figureDrawn(page)) && (await page.locator(".bs-stand canvas").getAttribute("data-fx")) !== last, { timeout: 15_000, message: `${at}: drawn` }).toBe(true);
      last = (await page.locator(".bs-stand canvas").getAttribute("data-fx"))!;
      const m = await page.evaluate(() => {
        const cv = document.querySelector<HTMLCanvasElement>(".bs-spot:not(.bs-mine) .bs-stand canvas")!;
        const stand = cv.closest<HTMLElement>(".bs-stand")!;
        const r = cv.getBoundingClientRect();
        const spot = document.querySelector(".bs-spot:not(.bs-mine)")!.getBoundingClientRect();
        const plat = document.querySelector(".bs-spot:not(.bs-mine) > .dv-st-plat")!.getBoundingClientRect();
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect();
        const over = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const start = box(".bs-start");
        return {
          mid: r.left + Number(stand.dataset.mid) * (r.width / cv.width) - (plat.left + plat.width / 2),
          // (The platform's line: 12% up the spot, where `.bs-fig` stands the figure.)
          sole: r.top + (Number(stand.dataset.sole) + 1) * (r.height / cv.height) - (spot.bottom - 0.12 * spot.height),
          diff: over(start, box(".bs-diff")),
          stage: over(start, box(".bs-stage")),
          scroll: document.documentElement.scrollHeight - innerHeight,
        };
      });
      expect(Math.abs(m.mid), `${at}: his body's middle from the platform's (px)`).toBeLessThanOrEqual(2);
      expect(Math.abs(m.sole), `${at}: his soles from the platform's line (px)`).toBeLessThanOrEqual(1);
      expect(m.diff, `${at}: START over the difficulty row`).toBe(false);
      expect(m.stage, `${at}: START over the stage`).toBe(false);
      expect(m.scroll, `${at}: no page scroll`).toBeLessThanOrEqual(0);
    }
  }
});

test("Chandy stands as tall as the others on the stage, sized by his body, not his rifle's room (Eric, Nov 18: \"why is this mofo so SMALL\")", async ({ page }) => {
  // (Admins first, Nov 16: his tile is on an admin's Boss raid screen.)
  await asAdmin(page);
  for (const [w, h] of [[1280, 800], [360, 640]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/?mode=raid");
    const tall = async (name: string) => {
      await tile(page, name).click();
      await expect.poll(() => figureDrawn(page)).toBe(true);
      await page.waitForTimeout(500);
      const b = (await bossPaint(page))!;
      return b.bottom - b.top;
    };
    const sawyer = await tall("Sawyer");
    const chandy = await tall("Chandy");
    // (His body is about 0.9 of the others', his slung rifle's tip at the stage's room: before, about 0.7 with the rifle, his body 0.63.)
    expect(chandy, `${w}: Chandy's painted height (rifle and all) against Sawyer's`).toBeGreaterThanOrEqual(sawyer * 0.95);
    expect(await sideways(page), `${w}: no sideways scroll`).toBe(0);
  }
});

// The speech tail points at the picked boss's mouth (Eric, Nov 20: "pointing at the head or near the mouth"): its tip's x within 24 px of
// the mouth's x (SAY_AT, as a fraction of the boss's art box), on a computer and a phone alike. The bubble stays put; only its tail moves.
test("the speech tail points at the picked boss's mouth: its tip within 24 px of the mouth, for Ginger and Hollow (Eric, Nov 20)", async ({ page }) => {
  await named(page, "Selector");
  await page.goto("/?mode=raid");
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  for (const [name, id] of [["Ginger", "gingerbread"], ["Hollow", "hollow"]] as const) {
    const at = SAY_AT[id] ?? SAY_AT_DEFAULT;
    // (The figure comes with the match's screens, loaded as this screen opens (lazy-game.ts): the first tap can beat it, and on a slow
    // machine his one line is over before it's drawn (CI main Nov 20 and Dec 29). Both are measured in one step, and a line already gone
    // is said again by another tap, as a player would hear it.)
    let tail: { tipX: number; mouthX: number } | null = null;
    await expect(async () => {
      await tile(page, name).click();
      await expect(page.locator(".bs-name")).toHaveText(name);
      await expect(bubble(page)).toBeVisible();
      await expect.poll(() => figureDrawn(page), { timeout: 15_000, message: `${name}'s figure drawn` }).toBe(true);
      tail = await page.evaluate(
        ({ x }) => {
          const sprite = document.querySelector(".bs-spot:not(.bs-mine) .bs-sprite")?.getBoundingClientRect();
          const bub = document.querySelector(".bs-say .bs-bubble");
          if (!sprite || !bub) return null;
          const b = bub.getBoundingClientRect();
          // (The tail is the bubble's ::after, 12 px square with its borders: its middle sits 7.5 px in from its `right`.)
          const right = parseFloat(getComputedStyle(bub, "::after").right);
          return { tipX: b.right - right - 7.5, mouthX: sprite.left + x * sprite.width };
        },
        { x: at.x },
      );
      expect(tail, `${name}'s line still up with him drawn`).not.toBeNull();
    }).toPass({ timeout: 45_000 });
    const { tipX, mouthX } = tail!;
    expect(Math.abs(tipX - mouthX)).toBeLessThanOrEqual(24);
  }
});

// Santa in Boss Battle (Dec 21; docs/areas/santa-match.md, "Santa in Boss Battle"): his card is locked, greyed with how to unlock him, until
// his dungeon match is won; then it's his tile, and START meets him as any boss.
test("Santa's card: locked with how to unlock him until his dungeon match is won, then START meets him (Dec 21)", async ({ page }) => {
  test.skip(desktop(), "the phone covers it: the computer's grid is checked by the tests above");
  await named(page, "Elf");
  await page.goto("/?debug");
  await openSoloBoss(page);
  // (A dungeon win that didn't unlock him, held, voided or played on the device, still writes a won result: his locked card shows no
  // ribbon and its title never says "Beaten", Dec 21, the review's S1.)
  await localSql(page, "INSERT INTO results (user_id, mode, online, placement, players, team_won, boss_id, played_at) VALUES (?, 'boss', 1, 1, 1, 1, 'santa', 1)", await pageAccountId(page));
  await page.reload();
  const card = page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: /^Locked boss: Santa\./ });
  await card.click();
  await expect(page.locator(".bs-line")).toHaveText("Beat him in the Holiday Dungeon");
  await expect(page.locator(".bs-start")).toBeDisabled();
  await expect(card).not.toHaveAttribute("title", /Beaten/);
  await expect(page.locator(".bs-spot:not(.bs-mine) .bs-ribbon")).toHaveCount(0);
  // (The row his refereed win writes with the Claus Crate: server santa-match.ts settleWin. The admins' switch writes the same.)
  await localSql(page, "INSERT INTO boss_unlocks (user_id, boss, at) VALUES (?, 'santa', ?)", await pageAccountId(page), Date.now());
  // (The screen's own address, /boss: the reload opens it again, its cards asked of the server afresh.)
  await page.reload();
  await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
  await tile(page, "Santa").click();
  await expect(page.locator(".bs-name")).toHaveText("Santa");
  await expect(page.locator(".bs-start")).toBeEnabled();
  // (Unlocked, the same win shows as any boss's: his ribbon, and "Beaten" in his tile's title.)
  await expect(tile(page, "Santa")).toHaveAttribute("title", "Beaten");
  await expect(page.locator(".bs-spot:not(.bs-mine) .bs-ribbon")).toBeVisible();
  await page.locator(".bs-start").click();
  await expect.poll(() => page.evaluate(() => (window as any).match?.boss?.id ?? null), { timeout: 30_000 }).toBe("santa");
});
