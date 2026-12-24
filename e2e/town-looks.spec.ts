import { expect, type Page } from "@playwright/test";
import { ALL_HOMES, BOTS } from "../packages/app/src/town/world.ts";
import { giveItems, tapInTown, test, townTap, townTapPoint, wearItem, expectSameBoxes } from "./helpers.ts";
import { TOWN_ITEM_FRAMES } from "@chessroyale/core";

/**
 * This file: how people look in the town: the person cards (a bot's, a sidekick's, a real player's, the other cards' dark look),
 * rides and an item that plays. The rest of the town square: town.spec.ts (split Dec 14 so the two run side by side in CI).
 *
 * The town square (/town; hidden: docs/areas/town-square.md), on a phone and a computer: the page loads, its world is
 * drawn (not blank), a tap a few rows ahead walks you toward it, the zoom pair works (it opens zoomed out), back goes
 * home, and `?sky=` picks the sky's look whatever the clock says.
 * Slice 4: a boss's card ("Challenge alone", its confirm, Leave to the Boss raid screen with that boss's tile picked)
 * and a home's (its shop greyed, "Coming soon"). Slice 5: the Colosseum's (a tap on its gate walks you to the apron in
 * front of it; "Raids with people" greyed, "Coming soon"). Slice 6: the park's chess tables (a tap on one walks you to a
 * free stool, you sit, its card shows "Casual" and "Ranked" greyed and "Coming soon"; a tap elsewhere closes it and you
 * stand), on the bigger map round the bigger Colosseum. The lights (Oct 27): at `?sky=night` a park lamp's glass and Babur's
 * Circus's lit doorway are clearly warmer and brighter than at `?sky=day`.
 * Test hooks: the canvas carries `data-you="c,r"` (your square) and `data-ready="1"` once its first frame is drawn;
 * `window.__townAt("boss" | "home" | "coliseum", id)` says where to tap a boss, a home or the Colosseum's gate (with the
 * test switches on, as here); `__townAt("lamp", i)` where a park lamp's glass is, `__townAt("light", id)` a lit pixel of a
 * home's light with nothing in front of it.
 */
test.use({ actionTimeout: 15_000 });

/** A sidekick's line on its card ("Hollow's sidekick", "Puddles' sidekick"), as the town's words have it. */
const sidekickOf = (home: string): string | null => {
  const boss = ALL_HOMES.find((h) => h.id === home)?.boss;
  return boss ? `${boss}${boss.endsWith("s") ? "'" : "'s"} sidekick` : null;
};

// The chat log's box (Oct 28; shown where the test switches are on, as here) lies over a corner of the map and takes taps there (v4: every
// touch on its own area while it shows, the empty part too; before, its text field only); on the phone project's short screen that corner
// holds the Colosseum's gate and the marble statue. These tests aim at the map, so the box lets taps through (e2e/town-chat-box.spec.ts tests the
// box itself). The helper's rule widened from the field (`.tc-form`) to the whole box; no check changed.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

/** Every page error and console error of a test: none may happen. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

const canvas = (p: Page) => p.locator("canvas.town-canvas");
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];

/** How many distinct colors a sample of the canvas holds (a blank or one-color canvas has one or two). */
const colors = (p: Page) =>
  canvas(p).evaluate((cv: HTMLCanvasElement) => {
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    return seen.size;
  });

/** Where to tap Babur (or his circus; or another boss, `id`) now, in the page; null while he isn't drawn. */
async function tapPoint(p: Page, kind: "boss" | "home", id = "tiger") {
  const xy = await p.evaluate(([k, i]) => (window as unknown as { __townAt?: (k: string, id: string) => { x: number; y: number } | null }).__townAt?.(k, i) ?? null, [kind, id] as const);
  if (!xy) return null;
  const cv = (await canvas(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
/**
 * Brings Babur's Circus into view: it's often there from the start; else its chip glides the camera to it. (The click goes to the
 * chip itself, in the page: the chips slide along the edge while the camera follows your walk (after a tap on a table, say), so a
 * click at where the chip was a moment before landed on the map, walked you there and called off the glide: the flaky "the circus
 * comes into view: null", Nov 2.)
 */
async function toBabur(p: Page, id = "tiger", home = "Babur's Circus") {
  if (await tapPoint(p, "home", id)) return;
  // (A home without its chip on the edge just now, as Folio's on a phone: the camera glides there, as the chip would.)
  // (Found and clicked in one step, Nov 23: counting the chip and then clicking it raced its slide off the edge as the camera moved,
  // and the click waited 15 s for a chip that was gone: the flaky town.spec:1244 on a computer.)
  await p.evaluate(
    ([name, i]) => {
      const chip = document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
      if (chip) chip.click();
      else (window as unknown as { __townGlide?: (id: string) => void }).__townGlide?.(i);
    },
    [`Go to ${home}`, id] as const,
  );
  expect(await townTapPoint(p, "home", id, 20_000), `${home} comes into view (the glide landed)`).not.toBeNull();
}
/**
 * Taps Babur or his circus until its card opens (helpers.ts tapInTown: the view held still; he may stroll a step between the look and the
 * tap; a tap that met someone else first, Babur strolling in front of his home, opened their card: closed first).
 */
const openCard = (p: Page, kind: "boss" | "home", name: string, id = "tiger") => tapInTown(p, kind, id, p.getByRole("dialog", { name, exact: true }));

/** Each table's state now (the test hook): "still", "waiting:<free stool>" or "playing". */
const tables = (p: Page) => p.evaluate(() => (window as unknown as { __townTables: () => string[] }).__townTables());
// ---------------- Playing a town bot (Oct 27, Eric; docs/areas/town-square.md, "Playing a bot") ----------------

type BotRow = { name: string; at: string; table: number; moving: boolean; home: boolean; anim: "idle" | "walk" | "sit" | "wave" | null };
const bots = (p: Page) => p.evaluate(() => (window as unknown as { __townBots: () => BotRow[] }).__townBots());
/** A tap on a bot or a table, on the frame its point was read from (`townTap`: a bot strolling past moved off a point read a few frames before). */
const tapAt = async (p: Page, kind: "bot" | "table", id: number) => {
  expect(await townTap(p, kind, id, 5000), `${kind} ${id} is drawn`).toBe(true);
};
// ---------------- The person card (Oct 28, Eric's mockup; docs/decisions/2026-10-28-town-card.md) ----------------
//
// Every card is dark with a gold border; a person's (a bot's, and a real player's when they come) is one row at one size: their picture in
// a round ring, their name ("(bot)" in gray), a sidekick's line and the rating with its bars, and Play with crossed swords (no triangle),
// greyed and reading "Full" when every table is taken. Eric's rule (nothing hidden, nothing shifts): the card is one size whoever it is;
// a name or line too long for its row shrinks its own words (Oct 29, Eric), never the card.

/** The card's colors (town.css) as the browser computes them. */
const CARD = { bg: "rgb(32, 33, 42)", gold: "rgb(217, 187, 140)", white: "rgb(255, 255, 255)", gray: "rgb(165, 164, 170)", blue: "rgb(69, 117, 250)", ivory: "rgb(234, 223, 198)", bars: "rgb(224, 180, 110)" };
/** The card's size: 210 × 53 CSS pixels, on a phone and a computer alike (Eric's mockup, about 189 × 53 measured against its name tags; Oct 29). */
const CARD_SIZE = { w: 210, h: 53 };

type Rect = { x: number; y: number; w: number; h: number };
const rectIn = (p: Page, sel: string): Promise<Rect> =>
  p.locator(sel).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
/** The same rectangle, to a hundredth of a pixel. */
const sameRect = (a: Rect, b: Rect, what: string) => expect([a.x, a.y, a.w, a.h].map((v) => Math.round(v * 100)), what).toEqual([b.x, b.y, b.w, b.h].map((v) => Math.round(v * 100)));

/** A color of `rgb(r, g, b)` or `rgba(…)` as [r, g, b]. */
const channels = (css: string): [number, number, number] => (css.match(/[\d.]+/g)!.slice(0, 3).map(Number) as [number, number, number]);
/** WCAG's contrast ratio of two colors. */
function contrast(a: string, b: string): number {
  const lum = ([r, g, bl]: [number, number, number]) => {
    const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
  };
  const [x, y] = [lum(channels(a)), lum(channels(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/**
 * The text color of `sel` against the card's own color (or, `on`, against the color of another element: a button's background; a
 * gradient counts at each of its stops, the worst of them), and the first element's text color too.
 */
async function contrastOf(p: Page, sel: string, on?: string): Promise<number> {
  const got = await p.locator(sel).first().evaluate((el, onSel) => {
    const fg = getComputedStyle(el).color;
    const back = onSel ? getComputedStyle(document.querySelector(onSel)!) : getComputedStyle(document.querySelector(".town-card")!);
    const stops = back.backgroundImage.startsWith("linear-gradient") ? (back.backgroundImage.match(/rgb\([^)]*\)/g) ?? []) : [];
    return { fg, bgs: stops.length ? stops : [back.backgroundColor] };
  }, on ?? null);
  return Math.min(...got.bgs.map((bg) => contrast(got.fg, bg)));
}
const WCAG_TEXT = 4.5;

/** A bot comes to stand beside you and holds still; a tap on it opens its card. */
async function openBotCard(p: Page, name: string) {
  const i = BOTS.findIndex((b) => b.name === name);
  await p.evaluate((i) => (window as unknown as { __townCall: (i: number) => void }).__townCall(i), i);
  await expect.poll(async () => (await bots(p))[i]!.moving, { timeout: 10_000 }).toBe(false);
  await p.waitForTimeout(400);
  // (Dec 4: on a phone a bot standing just right of and below you can be under an arrow key, which is 44 px now. The camera glides two
  // squares east first, so the bot is drawn left of the keys, and the tap reaches it.)
  if (!(await townTap(p, "bot", i, 2000))) {
    await p.evaluate(() => {
      const w = window as unknown as { __townYou: () => { c: number; r: number }; __townGlide: (to: readonly [number, number]) => void };
      const me = w.__townYou();
      w.__townGlide([me.c + 2, me.r]);
    });
    // (Settled before the tap: a card is placed every frame, so one opened on a camera still easing moves between two reads of its box.)
    await camSettles(p);
    await tapAt(p, "bot", i);
  }
  const card = p.getByRole("dialog", { name: `${name} (bot)`, exact: true });
  await expect(card).toBeVisible();
  // (And after it: a tap sets the camera following you again, so after the last card's glide it eases back as this one opens. Dec 4, main
  // 7956f56b: Tempo Tess's card was read the first time in that ease's last tenth of a pixel.)
  await camSettles(p);
  return card;
}
/** The camera holds still: where it looks, to a thousandth of a square, the same in two reads 400 ms apart. */
async function camSettles(p: Page) {
  let last = "";
  await expect.poll(async () => { const f = (await p.evaluate(() => (window as unknown as { __townCam: () => { focus: [number, number] } }).__townCam().focus)).map((v) => v.toFixed(3)).join(","); const same = f === last; last = f; return same; }, { message: "the camera settles", timeout: 15_000, intervals: [400] }).toBe(true);
}
const fillTables = (p: Page, on: boolean) => p.evaluate((on) => (window as unknown as { __townFull: (on: boolean) => void }).__townFull(on), on);

test("a person's card (Eric's mockup, Oct 28): a sidekick's has its picture in a blue ring (no button), its name in bold white with '(bot)' gray, its line, its rating with bars and Play with crossed swords; a pawn's has an ivory ring, the same size and places", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // ---- A sidekick: Glim, Hollow's.
  let card = await openBotCard(page, "Glim");
  // Dark, with a thin warm-gold border and rounded corners.
  const look = await card.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, border: s.borderTopColor, width: parseFloat(s.borderTopWidth), radius: parseFloat(s.borderTopLeftRadius) };
  });
  expect(look.bg).toBe(CARD.bg);
  expect(look.border).toBe(CARD.gold);
  expect(look.width, "a thin border").toBeGreaterThanOrEqual(1);
  expect(look.width).toBeLessThanOrEqual(2);
  expect(look.radius).toBeGreaterThanOrEqual(12);
  // One size, on a phone and a computer alike.
  const size = await rectIn(page, ".town-card");
  expectSameBoxes([size.w, size.h], [CARD_SIZE.w, CARD_SIZE.h]);
  // Its picture: a sidekick's face (an image of its idle's first frame) in a blue ring, round; not a button.
  const pic = card.locator(".town-pic");
  await expect(pic).toHaveClass(/sidekick/);
  const ring = await pic.evaluate((el) => {
    const s = getComputedStyle(el);
    return { tag: el.tagName, tabIndex: (el as HTMLElement).tabIndex, role: el.getAttribute("role"), hidden: el.getAttribute("aria-hidden"), cursor: s.cursor, border: s.borderTopColor, width: parseFloat(s.borderTopWidth), radius: s.borderTopLeftRadius, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height };
  });
  expect(ring).toMatchObject({ tag: "DIV", tabIndex: -1, role: null, hidden: "true", cursor: "default", border: CARD.blue, width: 3, radius: "50%" });
  expect(Math.abs(ring.w - ring.h), "a round").toBeLessThan(0.01);
  expect(ring.w).toBeCloseTo(38, 1);
  const face = pic.locator("img");
  await expect(face).toBeVisible();
  expect(await face.getAttribute("src")).toMatch(/^data:image\/png/);
  expect(await face.evaluate((img: HTMLImageElement) => img.naturalWidth > 10 && img.naturalHeight > 10)).toBe(true);
  // Its words: the name bold white, "(bot)" gray after it (the heading still reads "Glim (bot)"), the line, the rating with its bars.
  await expect(card.getByRole("heading", { name: "Glim (bot)", exact: true })).toBeVisible();
  const name = await card.locator(".town-name").evaluate((el) => ({ text: el.textContent, color: getComputedStyle(el).color, weight: getComputedStyle(el).fontWeight }));
  expect(name).toEqual({ text: "Glim", color: CARD.white, weight: "700" });
  expect(await card.locator(".town-bot").evaluate((el) => ({ text: el.textContent, color: getComputedStyle(el).color }))).toEqual({ text: " (bot)", color: CARD.gray });
  await expect(card.getByText("Hollow's sidekick", { exact: true })).toBeVisible();
  await expect(card.getByText("Rating 2500", { exact: true })).toBeVisible();
  const bars = card.locator(".town-rate svg.town-ico-bars");
  await expect(bars).toBeVisible();
  expect(await bars.evaluate((el) => getComputedStyle(el).color), "the bars are gold").toBe(CARD.bars);
  // Play, with a plain crossed-swords icon (SVG, hidden from screen readers) and no triangle; its name is still "Play".
  const playBtn = card.getByRole("button", { name: "Play", exact: true });
  await expect(playBtn).toBeEnabled();
  const swords = playBtn.locator("svg.town-ico-swords");
  await expect(swords).toHaveCount(1);
  await expect(swords).toHaveAttribute("aria-hidden", "true");
  expect(await swords.evaluate((el) => getComputedStyle(el).color), "the icon is the button's text color").toBe(await playBtn.evaluate((el) => getComputedStyle(el).color));
  expect(await card.innerText()).not.toMatch(/[▶►▸⏵▷⯈]/);
  // The picture is the only other thing in the row, and the only button is Play: a bot's picture opens nothing.
  await expect(card.getByRole("button")).toHaveCount(1);
  await pic.click();
  await page.waitForTimeout(400);
  await expect(card).toBeVisible();
  await expect(page.locator(".fd-overlay")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/town");
  // Where each part sits (for the pawn's card to match).
  const parts = async () => ({ card: await rectIn(page, ".town-card"), pic: await rectIn(page, ".town-card .town-pic"), name: await rectIn(page, ".town-card h2"), sub: await rectIn(page, ".town-card .town-sub"), rate: await rectIn(page, ".town-card .town-rate"), play: await rectIn(page, ".town-card .town-play") });
  const kid = await parts();
  // The words on the dark card, 4.5:1 or better (WCAG's number for text): white, gray, the line, the rating, Play on its gold (at each end of the gradient).
  for (const sel of [".town-name", ".town-bot", ".town-sub", ".town-rate span"]) expect(await contrastOf(page, `.town-card ${sel}`), sel).toBeGreaterThanOrEqual(WCAG_TEXT);
  expect(await contrastOf(page, ".town-card .town-play", ".town-card .town-play"), "Play on its gold").toBeGreaterThanOrEqual(WCAG_TEXT);
  expect(await contrastOf(page, ".town-card .town-ico-bars"), "the bars (a picture: 3:1)").toBeGreaterThanOrEqual(3);
  expect(contrast(CARD.blue, CARD.bg), "the blue ring reads on the card (a picture: 3:1)").toBeGreaterThanOrEqual(3);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  // ---- A pawn: Tempo Tess. An ivory ring, her own picture (the pawn as dressed), no line; every part where the sidekick's was.
  card = await openBotCard(page, "Tempo Tess");
  await expect(card.locator(".town-pic")).toHaveClass(/pawn/);
  expect(await card.locator(".town-pic").evaluate((el) => getComputedStyle(el).borderTopColor), "an ivory ring").toBe(CARD.ivory);
  expect(contrast(CARD.ivory, CARD.bg), "the ivory ring reads on the card (a picture: 3:1)").toBeGreaterThanOrEqual(3);
  const pawn = card.locator(".town-pic img");
  await expect(pawn).toBeVisible();
  expect(await pawn.evaluate((img: HTMLImageElement) => img.naturalWidth > 20 && img.naturalHeight > 20)).toBe(true);
  await expect(card.getByText(/sidekick/)).toHaveCount(0);
  expect(await card.locator(".town-sub").innerText(), "the line's row is there, empty").toBe("");
  await expect(card.getByText("Rating 1500", { exact: true })).toBeVisible();
  await expect(card.getByRole("button")).toHaveCount(1);
  const pawnParts = await parts();
  for (const k of ["card", "pic", "name", "sub", "rate", "play"] as const) sameRect({ ...pawnParts[k], x: pawnParts[k].x - pawnParts.card.x, y: pawnParts[k].y - pawnParts.card.y }, { ...kid[k], x: kid[k].x - kid.card.x, y: kid[k].y - kid.card.y }, `${k} sits where the sidekick's did`);
  expect(errors).toEqual([]);
});

test("tables full: a bot's Play is greyed (not tappable) and reads 'Full'; the card, its words and its Play don't move or change size (sidekick and pawn)", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  for (const name of ["Glim", "Tempo Tess"]) {
    const card = await openBotCard(page, name);
    const play = card.locator(".town-play");
    await expect(play).toBeEnabled();
    await expect(play).toHaveText("Play");
    const rects = async () => ({ card: await rectIn(page, ".town-card"), pic: await rectIn(page, ".town-card .town-pic"), name: await rectIn(page, ".town-card h2"), sub: await rectIn(page, ".town-card .town-sub"), rate: await rectIn(page, ".town-card .town-rate"), play: await rectIn(page, ".town-card .town-play") });
    const before = await rects();
    await fillTables(page, true);
    // Greyed and not tappable, reading "Full" (its name says why: "Play: tables are full"); the old "Play · Tables are full" is gone.
    await expect(play).toBeDisabled();
    await expect(play).toHaveText("Full");
    await expect(card.getByRole("button", { name: "Play: tables are full", exact: true })).toBeVisible();
    await expect(card.getByRole("button", { name: "Play · Tables are full" })).toHaveCount(0);
    // Nothing moved: the same card (place and size), picture, words and button.
    const full = await rects();
    for (const k of ["card", "pic", "name", "sub", "rate", "play"] as const) sameRect(full[k], before[k], `${name}: ${k} stays put`);
    expect(await contrastOf(page, ".town-card .town-play", ".town-card .town-play"), "the greyed Full on its grey").toBeGreaterThanOrEqual(WCAG_TEXT);
    // A tap on the greyed button does nothing: the card stays and no game starts.
    await play.click({ force: true });
    await page.waitForTimeout(400);
    await expect(card).toBeVisible();
    await expect(page.locator(".duel-screen")).toHaveCount(0);
    // A table frees: Play is back, nothing moved.
    await fillTables(page, false);
    await expect(play).toBeEnabled();
    await expect(play).toHaveText("Play");
    for (const k of ["card", "pic", "name", "sub", "rate", "play"] as const) sameRect(await rectIn(page, `.town-card ${k === "card" ? "" : { pic: ".town-pic", name: "h2", sub: ".town-sub", rate: ".town-rate", play: ".town-play" }[k]}`.trim()), before[k], `${name}: ${k} is back where it was`);
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test("a long name or line shrinks its own words to fit its row (Eric, Oct 29), never below its floor, and never the card: every bot's name, line and rating fit", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  let card = await openBotCard(page, "Tempo Tess");
  // Every bot's words, measured in the card's own fonts against its rows: the size each would shrink to is at or above its floor.
  const room = await card.evaluate(async (el, bots) => {
    await document.fonts.load("700 13px Archivo");
    await document.fonts.load("500 12px Archivo");
    await document.fonts.load("500 9.5px Archivo");
    const g = document.createElement("canvas").getContext("2d")!;
    const w = (font: string, text: string) => ((g.font = font), g.measureText(text).width);
    const h2 = el.querySelector("h2")!;
    const sub = el.querySelector<HTMLElement>(".town-sub")!;
    const rateRow = el.querySelector(".town-rate")!;
    return {
      nameRoom: h2.clientWidth,
      lineRoom: sub.clientWidth,
      rateRoom: rateRow.getBoundingClientRect().width - el.querySelector(".town-rate svg")!.getBoundingClientRect().width - parseFloat(getComputedStyle(rateRow).columnGap),
      nameMin: parseFloat(getComputedStyle(h2).getPropertyValue("--fit-min")),
      lineMin: parseFloat(getComputedStyle(sub).getPropertyValue("--fit-min")),
      names: bots.map((b) => ({ b: b.label, w: w("700 13px Archivo", b.name) + w("500 12px Archivo", " (bot)") })),
      lines: bots.filter((b) => b.line).map((b) => ({ b: b.line!, w: w("500 9.5px Archivo", b.line!) })),
      rates: bots.map((b) => ({ b: b.rating, w: w("500 9.5px Archivo", b.rating) })),
    };
  }, BOTS.map((b) => ({ name: b.name, label: `${b.name} (bot)`, line: b.boss ? sidekickOf(b.boss) : null, rating: `Rating ${b.rating}` })));
  expect(room.nameMin).toBe(10);
  expect(room.lineMin).toBe(7.5);
  for (const n of room.names) expect((13 * room.nameRoom) / n.w, `${n.b}: the size it shrinks to`).toBeGreaterThanOrEqual(room.nameMin + 0.25);
  for (const n of room.lines) expect((9.5 * room.lineRoom) / n.w, `${n.b}: the size it shrinks to`).toBeGreaterThanOrEqual(room.lineMin + 0.25);
  for (const n of room.rates) expect(n.w + 4, `${n.b} fits its row at full size`).toBeLessThanOrEqual(room.rateRoom);
  // On the card itself: Tempo Tess's name (the widest) is smaller than 13 px and whole; nothing of the card is cut; the card's size is the same.
  const sizeOf = (sel: string) => card.locator(sel).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const whole = async () => {
    for (const sel of ["h2", ".town-sub", ".town-rate"]) expect(await card.locator(sel).evaluate((el) => el.scrollWidth <= el.clientWidth + 0.5), `${sel} is whole`).toBe(true);
  };
  const tess = await sizeOf("h2");
  expect(tess).toBeLessThan(13);
  expect(tess).toBeGreaterThanOrEqual(10);
  await whole();
  const tessSize = await rectIn(page, ".town-card");
  expectSameBoxes([tessSize.w, tessSize.h], [CARD_SIZE.w, CARD_SIZE.h]);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // Bun & Bug (Chub & Chirp's sidekick, the widest line): the line shrinks, the rating doesn't, all whole; same rows, same card.
  card = await openBotCard(page, "Bun & Bug");
  const line = await sizeOf(".town-sub");
  expect(line).toBeLessThan(9.5);
  expect(line).toBeGreaterThanOrEqual(7.5);
  expect(await sizeOf(".town-rate")).toBe(9.5);
  await whole();
  /** Each row's place in the card and height, to a hundredth of a pixel. */
  const rows = async () => {
    const c = await rectIn(page, ".town-card");
    const out: Record<string, number[]> = {};
    for (const [k, sel] of [["name", "h2"], ["sub", ".town-sub"], ["rate", ".town-rate"]] as const) {
      const r = await rectIn(page, `.town-card ${sel}`);
      out[k] = [r.x - c.x, r.y - c.y, r.w, r.h].map((v) => Math.round(v * 100));
    }
    return out;
  };
  const bunRows = await rows();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // Glim (a short name and line): full size, and its rows exactly where Bun & Bug's were (a shrunk row keeps its height).
  card = await openBotCard(page, "Glim");
  expect(await sizeOf("h2")).toBe(13);
  expect(await sizeOf(".town-sub")).toBe(9.5);
  await whole();
  expect(await rows(), "every row where Bun & Bug's was, the same size").toEqual(bunRows);
  expect(errors).toEqual([]);
});

test("the other cards on the same dark look: the boss's, the home's, the Colosseum's, a table's and 'Leave the town square?' keep their words and buttons; gold primary buttons, greyed ones and 'Coming soon' read on the dark (4.5:1)", async ({ page }) => {
  // (Five cards, each tapped once the view holds still: under a full shard's slow frames that can outlast 2 minutes, Nov 13.)
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  /** The open card is dark with a gold border, white words, a gold primary button, greyed ones and "Coming soon" that read. */
  const onDark = async (what: string, texts: string[]) => {
    const look = await page.locator(".town-card").evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, border: s.borderTopColor, color: s.color };
    });
    expect(look, what).toMatchObject({ bg: CARD.bg, border: CARD.gold, color: CARD.white });
    for (const sel of texts) expect(await contrastOf(page, `.town-card ${sel}`), `${what}: ${sel}`).toBeGreaterThanOrEqual(WCAG_TEXT);
    const primary = page.locator(".town-card .town-btn.primary");
    if (await primary.count()) {
      expect(await primary.first().evaluate((el) => getComputedStyle(el).backgroundImage), `${what}: a gold primary button`).toContain("linear-gradient");
      expect(await contrastOf(page, ".town-card .town-btn.primary", ".town-card .town-btn.primary"), `${what}: its words on the gold`).toBeGreaterThanOrEqual(WCAG_TEXT);
    }
    const grey = page.locator(".town-card .town-btn:disabled");
    if (await grey.count()) {
      expect(await contrastOf(page, ".town-card .town-btn:disabled", ".town-card .town-btn:disabled"), `${what}: a greyed button's words on it`).toBeGreaterThanOrEqual(WCAG_TEXT);
      expect(await contrastOf(page, ".town-card .town-soon"), `${what}: Coming soon`).toBeGreaterThanOrEqual(WCAG_TEXT);
    }
  };
  // The Colosseum's (a tap on its gate; it's in view at the start).
  // (The tap on the frame its point came from: `townTap`, Nov 14.)
  expect(await townTap(page, "coliseum", "coliseum"), "the Colosseum is drawn at the start").toBe(true);
  let card = page.getByRole("dialog", { name: "The Colosseum", exact: true });
  await expect(card.getByRole("button", { name: "Raids with people" })).toBeDisabled();
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  await onDark("the Colosseum's card", ["h2"]);
  await page.keyboard.press("Escape");
  // A chess table's (no title): the camera goes to the park's seventh table, which is out of view from the Colosseum's gate.
  await page.evaluate(() => (window as unknown as { __townGlide: (to: [number, number]) => void }).__townGlide([19, 27]));
  await expect.poll(() => page.evaluate(() => (window as unknown as { __townAt: (k: string, i: number) => unknown }).__townAt("table", 7)), { message: "the table is in view" }).not.toBeNull();
  await page.waitForTimeout(600);
  await tapAt(page, "table", 7);
  card = page.getByRole("dialog", { name: "Chess table", exact: true });
  await expect(card.getByRole("button", { name: "Ranked", exact: true })).toBeEnabled();
  await expect(card.getByRole("button", { name: "Casual", exact: true })).toBeDisabled();
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  await onDark("a table's card", []);
  await page.keyboard.press("Escape");
  // A boss's (Babur's) and its confirm.
  await toBabur(page);
  card = await openCard(page, "boss", "Babur");
  await expect(card.getByRole("heading", { name: "Babur" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Challenge alone" })).toBeEnabled();
  await onDark("the boss's card", ["h2"]);
  await card.getByRole("button", { name: "Challenge alone" }).click();
  // (His is a challenge in his home now, Nov 2: its own confirm, on the same look as "Leave the town square?".)
  const confirm = page.getByRole("dialog", { name: "Challenge Babur?" });
  await expect(confirm.getByText("You'll fight Babur in Boss Battle, then come back here.")).toBeVisible();
  await expect(confirm.getByRole("button", { name: "Fight", exact: true })).toBeEnabled();
  await expect(confirm.getByRole("button", { name: "Stay", exact: true })).toBeEnabled();
  await onDark("the confirm", ["h2", ".town-card-text"]);
  expect(await contrastOf(page, ".town-card .town-btn:not(.primary)", ".town-card .town-btn:not(.primary)"), "the confirm's plain button").toBeGreaterThanOrEqual(WCAG_TEXT);
  await confirm.getByRole("button", { name: "Stay" }).click();
  await expect(confirm).toBeHidden();
  // His home's.
  card = await openCard(page, "home", "Babur's Circus");
  await expect(card.getByRole("button", { name: "Go in" })).toBeEnabled();
  await onDark("the home's card", ["h2"]);
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});

test("a real player's card (a test player; no real players walk in the town yet): the same row and size, a ring in ivory and their profile icon, which is a button named 'View <name>'s profile' that opens their profile, as a tap on a name does elsewhere", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  // Another player's account (a guest, named), to have a real profile to open.
  const other = await (await browser.newContext()).newPage();
  await other.goto("/");
  // (Your profile: "View profile" on your card on a phone, the side menu's Profile on a computer.)
  await expect(other.getByRole("button", { name: "View profile", exact: true }).or(other.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first()).toBeVisible();
  await other.evaluate(() => fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Cyrus" }) }));
  const uid = ((await (await other.request.get("/api/me")).json()) as { user: { id: string; name: string } }).user.id;
  expect(((await (await other.request.get("/api/me")).json()) as { user: { name: string } }).user.name).toBe("Cyrus");
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  // The test player: a pawn with that account's id, a drawn icon and a rating, beside you.
  await page.evaluate(
    ([id]) => {
      const c = document.createElement("canvas");
      c.width = c.height = 48;
      const g = c.getContext("2d")!;
      g.fillStyle = "#3f48cc";
      g.fillRect(0, 0, 48, 48);
      g.fillStyle = "#ffc90e";
      g.fillRect(12, 12, 24, 24);
      (window as unknown as { __townPlayer: (uid: string, name: string, icon: string, rating: number) => number }).__townPlayer(id!, "Cyrus", c.toDataURL("image/png"), 1432);
    },
    [uid],
  );
  // (Beside you, on your right as the town opens: a real tap on them, helpers.ts tapInTown.)
  const card = await tapInTown(page, "player", uid, page.getByRole("dialog", { name: "Cyrus", exact: true }));
  // The same size and row as a bot's; no "(bot)", no line; their rating; Play greyed (challenging a player isn't built yet), with its note.
  const size = await rectIn(page, ".town-card");
  expectSameBoxes([size.w, size.h], [CARD_SIZE.w, CARD_SIZE.h]);
  await expect(card.getByRole("heading", { name: "Cyrus", exact: true })).toBeVisible();
  await expect(card.getByText("(bot)")).toHaveCount(0);
  await expect(card.getByText("Rating 1432", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Play", exact: true })).toBeDisabled();
  await expect(card.locator("svg.town-ico-swords")).toHaveAttribute("aria-hidden", "true");
  await expect(card.getByText("Coming soon", { exact: true })).toBeVisible();
  // The picture is their profile icon, in an ivory ring, and a button.
  const pic = card.getByRole("button", { name: "View Cyrus's profile", exact: true });
  await expect(pic).toBeVisible();
  expect(await pic.evaluate((el) => ({ tag: el.tagName, cursor: getComputedStyle(el).cursor, border: getComputedStyle(el).borderTopColor, radius: getComputedStyle(el).borderTopLeftRadius }))).toEqual({ tag: "BUTTON", cursor: "pointer", border: CARD.ivory, radius: "50%" });
  const icon = pic.locator("img.user-icon");
  await expect(icon).toBeVisible();
  expect(await icon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(48);
  // A tap on it opens that player's profile (the same one a name opens), over the town; Back, and the town is as it was.
  await pic.click();
  const sheet = page.locator(".fd-overlay");
  await expect(sheet.getByRole("heading", { name: "Cyrus" })).toBeVisible({ timeout: 15_000 });
  await sheet.getByRole("button", { name: "Back", exact: true }).first().click();
  await expect(sheet).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(card).toBeVisible();
  expect(errors).toEqual([]);
});

/** A ride's drawing's chunk (Nov 1, rides lazy: components/rides/load.ts): `/assets/<its item id>-<hash>.js`. */
const DRAWING_CHUNK = /^\/assets\/[a-z]+(-[a-z]+)+-[\w-]{8}\.js$/;

/** What `__townRide()` answers (rides, Oct 31; Nov 1: its view, its step's time and your trail; `coming`: the ride whose frames are on their way). */
interface RideSeen {
  you: {
    ride: string | null;
    color: string | null;
    scale: number | null;
    ready: boolean;
    coming: string | null;
    anim: "" | "idle" | "move";
    frame: number;
    facing: number;
    view: number;
    box: { x0: number; y0: number; x1: number; y1: number; fx: number; fy: number; hy: number } | null;
    at: [number, number];
    stepMs: number;
    marks: { side: number; back: number; front: number; drops: number };
    /** Your destination's gold ring drawn in the last frame (on foot only: Eric, Nov 27). */
    ring: boolean;
    /** ride-sound.ts `rideSoundState`. */
    sound: { ride: string | null; live: number; loop: unknown[] | null; level: number; rate: number; boings: number; boingsLive: number; decoded: string[] };
  };
  others: { id: string; ride: string; color: string; ready: boolean; box: { y0: number; y1: number; fy: number; hy: number } | null; stepMs: number | null }[];
}
const rideNow = (p: Page) => p.evaluate(() => (window as unknown as { __townRide: () => RideSeen }).__townRide());
/**
 * A rider's tag's foot and head (its drawn box's `hy`) in the same frame: read together in one call (Nov 2). Read in two calls, a
 * frame or more apart, the idle's bob had moved the head by a pixel or so between them: the flaky "toBeCloseTo … 319.67 / 318.78".
 */
const tagOverHead = (p: Page, id: string, name: string) =>
  p.evaluate(
    ([id, name]) => {
      const w = window as unknown as { __townRide: () => RideSeen; __townTags: () => { text: string; kind: string; y: number; h: number }[] };
      const r = w.__townRide();
      const box = id === "you" ? r.you.box : r.others.find((o) => o.id === id)?.box;
      const tag = w.__townTags().find((t) => (id === "you" ? t.kind === "you" : t.text === name));
      return { foot: tag ? tag.y + tag.h : null, hy: box?.hy ?? null };
    },
    [id, name],
  );

test("rides (Oct 31; Nov 1, every boss's): your pawn sits on its ride, the ride's idle standing and its move walking, its side, back or front the way it goes; its trail instead of the droplets; its tag over its top; nothing fetched for it; another rider as others see them", { tag: "@phone-only" }, async ({ page }) => {
  // (Five town loads since Nov 23: Birdie's Train's sound too. 300 s since Dec 8: the other riders' wait below can take a minute on CI.)
  test.setTimeout(300_000);
  const errors = watchErrors(page);
  await page.goto("/");
  // (Your profile: "View profile" on your card on a phone, the side menu's Profile on a computer.)
  await expect(page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first()).toBeVisible();
  // (No crate holds a ride yet: given straight, as only admins have them.)
  const [chirp, shoes, dozer, pogo, train] = await giveItems(page, [
    { def: "riding-chirp", color: "cobalt", blemish: 40 },
    { def: "cheetah-shoes", color: "red", blemish: 0 },
    { def: "sawyer-dozer", color: "gold", blemish: 0 },
    { def: "boingo-pogo", color: "gold", blemish: 0 },
    { def: "birdie-train", color: "yellow", blemish: 0 },
  ]);
  await wearItem(page, "ride", chirp!);
  // Nothing is fetched for a ride but its drawing (Nov 1: its frames are drawn from it, no sheets; Nov 1, rides lazy: each ride's
  // drawing is its own chunk, loaded when it's worn) and, for a ride that has one, its moving sound (Nov 14: /sounds/rides/<id>.wav).
  const fetched: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/ride/i.test(path) && !DRAWING_CHUNK.test(path) && !/^\/sounds\/rides\/[\w-]+\.wav$/.test(path)) fetched.push(r.url());
  });
  // The bots hold still from the town's first moment (`__townCall(-1)`, called as the town sets its hooks: no walk, no turns), where it
  // places them: each at least 3 steps from you (world.ts `freeSpot`). So none stands on the squares beside you that the taps below aim
  // at, or on the squares in front of them (toward the camera), drawn over them on a phone. (Frozen only after the ride's checks below,
  // about 20 s on CI's WebGL phone run, they had wandered: Crumb stood on 23,16, in front of the square beside you, the tap opened its
  // card and you didn't move: "beside you: 23,17" on f5e73337, both tries. docs/decisions/2026-11-05-rides-test-beside-you.md)
  await page.addInitScript(() => {
    let call: ((i: number) => void) | undefined;
    Object.defineProperty(window, "__townCall", {
      configurable: true,
      get: () => call,
      set: (f: ((i: number) => void) | undefined) => {
        call = f;
        f?.(-1);
      },
    });
  });
  // Your ride is in the town's first drawn frame (Eric, Nov 10: "your rider doesnt appear for a few seconds"; it came 1.5 to 2 s after):
  // read as that frame sets `data-ready`. (Within 500 ms of it at worst: past TOWN_FEEL.youWaitMs the town shows without it.)
  await page.addInitScript(() => {
    const w = window as unknown as { __townRide?: () => RideSeen; __firstRide?: { anim: string; gap: number | null } };
    new MutationObserver(() => {
      if (w.__firstRide || document.querySelector("canvas.town-canvas")?.getAttribute("data-ready") !== "1") return;
      const t0 = performance.now();
      const first = (w.__firstRide = { anim: w.__townRide!().you.anim, gap: null as number | null });
      const look = () => (w.__townRide?.().you.anim ? (first.gap = performance.now() - t0) : requestAnimationFrame(look));
      look();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-ready"] });
  });
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your ride's frames are ready", timeout: 30_000 }).toBe(true);
  const first = await page.evaluate(() => (window as unknown as { __firstRide: { anim: string; gap: number | null } }).__firstRide);
  console.log(`your ride in the town's first frame: ${first.anim || "on foot"}, drawn ${Math.round(first.gap ?? -1)} ms after it`);
  expect(first.gap, "your ride drawn within 500 ms of the town's first frame").toBeLessThanOrEqual(500);
  expect(fetched).toEqual([]);
  // Standing: its idle, frame after frame, at every ride's size (0.75, Nov 1).
  const seen = new Set<number>();
  for (let i = 0; i < 24; i++) {
    const r = await rideNow(page);
    expect([r.you.ride, r.you.color, r.you.anim, r.you.scale, r.you.stepMs]).toEqual(["riding-chirp", "cobalt", "idle", 0.75, 90]);
    seen.add(r.you.frame);
    await page.waitForTimeout(100);
  }
  expect(seen.size).toBeGreaterThanOrEqual(4);
  // Walking: its move, its view and its facing the way it goes, and its trail (watched every frame from before the tap). Its steps slowed to
  // 450 ms for these walks (`__townPace`): at its 90 ms a step, CI's slowest runs drew frames 300 ms apart, none of them in the 3-step walk
  // down ("move:2:1" never seen, Nov 27, main 3d8b5ae; slowed CPU made it every time). Its pace is checked above, standing.
  await page.evaluate(() => (window as unknown as { __townPace: (ms: number | null) => void }).__townPace(450));
  await page.evaluate(() => {
    const w = window as unknown as { __townRide: () => RideSeen; __rideSeen: Set<string>; __marksSeen: Set<string> };
    w.__rideSeen = new Set();
    w.__marksSeen = new Set();
    const look = () => {
      const r = w.__townRide();
      if (r) {
        w.__rideSeen.add(`${r.you.anim}:${r.you.view}:${r.you.facing}`);
        const m = r.you.marks;
        for (const k of ["side", "back", "front"] as const) if (m[k]) w.__marksSeen.add(k);
        if (m.drops) w.__marksSeen.add("drops");
        if (r.you.ring) w.__marksSeen.add("ring");
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const walkTo = async (c: number, r: number) => {
    // (A quick tap on the frame its point came from, once the view holds still: `townTap`, Nov 14.)
    expect(await townTap(page, "tap-square", [c, r], 10_000), `square ${c},${r}: drawn, clear and still`).toBe(true);
    // (There, or beside it if a bot stands there: one pawn a square.)
    await expect.poll(async () => Math.abs((await you(page))[0] - c) + Math.abs((await you(page))[1] - r)).toBeLessThanOrEqual(1);
    await expect.poll(async () => (await rideNow(page)).you.anim).toBe("idle");
  };
  // (The bots held still from the start, above: none walks across your way, and none stands on or in front of the squares tapped.)
  await expect.poll(() => page.evaluate(() => (window as unknown as { __townBots: () => { name: string; moving: boolean }[] }).__townBots().filter((b) => b.moving).map((b) => b.name)), { message: "the bots stand still", timeout: 15_000 }).toEqual([]);
  // (The street town's start sits just below the park's fountain, so move onto column 24, a clear lane from the park up to the gate, for
  // the directional walks; everyone's town since Nov 13.)
  await page.evaluate(() => (window as unknown as { __townWalk: (s: readonly [number, number]) => boolean }).__townWalk([24, 25]));
  await expect.poll(() => you(page), { message: "onto the clear lane", timeout: 10_000 }).toEqual([24, 25]);
  await expect.poll(async () => (await rideNow(page)).you.anim).toBe("idle");
  const [c0, r0] = await you(page);
  // No bot on the two squares the taps below aim at (yours and the one on your right), nor in front of them toward the camera (the two rows
  // below, a column either side), where it would be drawn over them. (Nov 13: "within 2 steps of you" counted Gambit Gus, frozen at 26,25
  // beside the lane, two columns over on your row, where he covers neither: every run, on CI and locally.)
  const near = await page.evaluate(
    ([c0, r0]) =>
      (window as unknown as { __townBots: () => { name: string; at: string; home: boolean }[] }).__townBots()
        .filter((b) => {
          const [c, r] = b.at.split(",").map(Number) as [number, number];
          return !b.home && ((r === r0 && c >= c0 && c <= c0 + 1) || (r < r0 && r >= r0 - 2 && c >= c0 - 1 && c <= c0 + 2));
        })
        .map((b) => `${b.name} ${b.at}`),
    [c0, r0] as const,
  );
  expect(near, "no bot on the squares tapped or in front of them").toEqual([]);
  // A tap on the square right beside you walks you there, as on foot: your ride's reach isn't you (taps take the pawn's box).
  for (const c of [c0 + 1, c0]) {
    expect(await townTap(page, "tap-square", [c, r0], 10_000), `square ${c},${r0}: drawn, clear and still`).toBe(true);
    await expect.poll(() => you(page), { message: `beside you: ${c},${r0}` }).toEqual([c, r0]);
    await expect.poll(async () => (await rideNow(page)).you.anim).toBe("idle");
  }
  // (Up the promenade onto the walk, clear of the tables and the lamps, then right, then left, then down.)
  await walkTo(c0, r0 + 5);
  // Standing after walking up: its back view's idle.
  expect([(await rideNow(page)).you.anim, (await rideNow(page)).you.view]).toEqual(["idle", 1]);
  await walkTo(c0 + 3, r0 + 5);
  // (In two taps: from 3 columns right, 4 to the left is off a phone's screen, Nov 13.)
  await walkTo(c0 + 1, r0 + 5);
  await walkTo(c0 - 1, r0 + 5);
  // Stopped: the idle again, its side, facing left as it came.
  expect([(await rideNow(page)).you.anim, (await rideNow(page)).you.view, (await rideNow(page)).you.facing]).toEqual(["idle", 0, -1]);
  // (Down by the walk hook, as a tap would walk you: 3 rows down is behind you, below a phone's chase camera, so no tap reaches it. Down the
  // lane's column, a step right and then straight down: the park's fountain stands on rows 28 and 29 of column 23, and a walk round it ends
  // sideways. Nov 13.)
  await page.evaluate(([c, r]) => (window as unknown as { __townWalk: (s: readonly [number, number]) => boolean }).__townWalk([c, r]), [c0, r0 + 2] as const);
  await expect.poll(() => you(page), { message: "down 3 rows" }).toEqual([c0, r0 + 2]);
  await expect.poll(async () => (await rideNow(page)).you.anim).toBe("idle");
  // Standing after walking down: its front view's idle.
  expect([(await rideNow(page)).you.anim, (await rideNow(page)).you.view]).toEqual(["idle", 2]);
  await page.evaluate(() => (window as unknown as { __townPace: (ms: number | null) => void }).__townPace(null));
  expect((await rideNow(page)).you.stepMs, "its own pace again").toBe(90);
  const steps = await page.evaluate(() => [...(window as unknown as { __rideSeen: Set<string> }).__rideSeen]);
  // Side (0) walking left and right, mirrored to face its walk; back (1) up and front (2) down, as drawn (never mirrored).
  expect(steps).toEqual(expect.arrayContaining(["move:0:1", "move:0:-1", "move:1:1", "move:2:1", "idle:0:-1", "idle:1:1", "idle:2:1"]));
  expect(steps.filter((s) => /^\w+:[12]:-1$/.test(s))).toEqual([]);
  // Its trail: Chirp's prints on the squares you left, pointing each way you went; never the droplets while it rides, and never the
  // destination's gold ring (Eric, Nov 27: "only when we're not on anything"): taps and the walk hook alike.
  const marks = await page.evaluate(() => [...(window as unknown as { __marksSeen: Set<string> }).__marksSeen]);
  expect(marks.sort()).toEqual(["back", "front", "side"]);
  // Nothing while you stand: the last prints fade (in 600 ms) and none come.
  await page.waitForTimeout(800);
  expect((await rideNow(page)).you.marks).toEqual({ side: 0, back: 0, front: 0, drops: 0 });
  // Its tag sits over it (the tag's foot 2 px over its head).
  const me = await tagOverHead(page, "you", "");
  expect(me.foot!).toBeCloseTo(me.hy! - 2, 0);
  // Another rider, as others see them (a test player on Moon's Ride; no real players walk in the town yet): on their ride, drawn
  // as it, its tag over its head; and one in Cheetah Shoes, whose steps take half a bot's (Nov 1: twice as fast).
  const look = { ride: { def: "moon-ride", color: "pearl", blemish: 10, seed: 3 } };
  const ridersFrom = Date.now();
  await page.evaluate(([look]) => (window as unknown as { __townPlayer: (uid: string, name: string, icon?: string, rating?: number, wear?: unknown) => number }).__townPlayer("rider-1", "Moony", undefined, 1500, look), [look]);
  await page.evaluate(() => (window as unknown as { __townPlayer: (uid: string, name: string, icon?: string, rating?: number, wear?: unknown) => number }).__townPlayer("rider-2", "Speedy", undefined, 1500, { ride: { def: "cheetah-shoes", color: "red", blemish: 0, seed: 1 } }));
  // (Another's rider is listed once its frames are composed, one job an animation frame (rides.ts `compose`; only yours is hurried):
  // Moon's Ride is 84 jobs, about 86 frames, 1.5 s at 60 fps. CI's software-GL phone draws one every 0.35 to 0.8 s, so 30 to 70 s
  // there: 30 s was short by a frame or two on #1333's run 48140549196, both tries. docs/decisions/2026-12-08-riders-wait.md)
  await expect.poll(async () => (await rideNow(page)).others.map((o) => [o.id, o.ride, o.color, o.ready, !!o.box, o.stepMs]).sort(), { message: "the other riders' frames composed", timeout: 90_000 }).toEqual([
    ["player:rider-1", "moon-ride", "pearl", true, true, 200],
    ["player:rider-2", "cheetah-shoes", "red", true, true, 100],
  ]);
  console.log(`the other riders composed in ${((Date.now() - ridersFrom) / 1000).toFixed(1)} s`);
  expect(fetched).toEqual([]);
  const moony = (await rideNow(page)).others.find((o) => o.id === "player:rider-1")!.box!;
  const moonyTag = await tagOverHead(page, "player:rider-1", "Moony");
  expect(moonyTag.foot, "the rider's tag").not.toBeNull();
  expect(moonyTag.foot!).toBeCloseTo(moonyTag.hy! - 2, 0);
  expect(moony.hy).toBeLessThan((moony.y0 + moony.fy) / 2);
  // At a size (Nov 1: every ride 0.75, RIDES.defaultScale; an admin's `?rideScale=1` tries it as drawn): the ride bigger under the
  // same pawn, standing on the same square. The pawn's tap box is as wide, the picture taller, the head higher (the pawn sits
  // higher on the bigger ride), the tag still over it.
  await page.evaluate(() => (window as unknown as { __townCall: (i: number) => void }).__townCall(-1));
  const small = (await rideNow(page)).you;
  expect(small.scale).toBe(0.75);
  await page.goto("/town?sky=day&rideScale=1");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your ride's frames are ready", timeout: 30_000 }).toBe(true);
  await page.evaluate(() => (window as unknown as { __townCall: (i: number) => void }).__townCall(-1));
  await expect.poll(async () => (await rideNow(page)).you.anim).toBe("idle");
  // (Facing as it stood: the box's sides are the pawn's either way.)
  const full = (await rideNow(page)).you;
  expect([full.ride, full.scale]).toEqual(["riding-chirp", 1]);
  const [a, b] = [full.box!, small.box!];
  expect(b.x1 - b.x0).toBeCloseTo(a.x1 - a.x0, 1);
  expect(b.y1 - b.y0).toBeLessThan(a.y1 - a.y0);
  expect(b.fy - b.hy).toBeLessThan(a.fy - a.hy);
  const fullTag = await tagOverHead(page, "you", "");
  expect(fullTag.foot!).toBeCloseTo(fullTag.hy! - 2, 0);
  // Cheetah Shoes (Nov 1, Dash's): your step takes half its time (45 ms, youStepMs / RIDES.speed), and its frames are drawn.
  await wearItem(page, "ride", shoes!);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your shoes' frames are ready", timeout: 30_000 }).toBe(true);
  expect([(await rideNow(page)).you.ride, (await rideNow(page)).you.stepMs]).toEqual(["cheetah-shoes", 45]);
  // Its moving sound (Nov 14, Eric: "one continuous sound"; RIDE_SOUND): Cheetah Shoes tap once a square (a `steps` ride since Dec 2,
  // as the pogo), never a loop; Sawyer's Dozer plays one looping source from its first step, and standing still it stops (holdMs after
  // the last step; a hard stop since Nov 16, no fade).
  // (Each ride line of the sound log with its time, as the app writes it: ride-sound.ts.)
  const logRides = () =>
    page.evaluate(() => {
      const w = window as unknown as { __soundLog: string[]; __rideLog: [string, number][] };
      w.__rideLog = [];
      w.__soundLog = new Proxy([] as string[], { get: (a, k) => (k === "push" ? (l: string) => (/^ride:/.test(l) && w.__rideLog.push([l, performance.now()]), a.push(l)) : Reflect.get(a, k)) });
    });
  await logRides();
  const rideLog = () => page.evaluate(() => (window as unknown as { __rideLog: [string, number][] }).__rideLog);
  const stillAt = () => page.evaluate(() => (window as unknown as { __townYou: () => { moving: boolean } }).__townYou().moving);
  /** A walk up the clear lane and back (the walk hook, after a key has switched the sound on), until you stand. */
  const ride = async (to: readonly [number, number]) => {
    await page.evaluate((sq) => (window as unknown as { __townWalk: (s: readonly [number, number]) => boolean }).__townWalk(sq), to);
    await expect.poll(stillAt, { message: `walked to ${to}`, timeout: 10_000 }).toBe(false);
  };
  // (A key switches the sound on, as a player's first tap or key does.)
  await page.keyboard.press("Shift");
  await ride([24, 25]);
  await ride([24, 29]);
  await page.waitForTimeout(400);
  // (Their taps come once their file is in: the town fetches it after its first frame, so by the second walk at the latest.)
  const taps = (await rideLog()).map(([l]) => l);
  expect(taps.length, "Cheetah Shoes tap as they walk").toBeGreaterThan(0);
  expect(taps.filter((l) => !/^ride:boing:cheetah-shoes:[0-3]$/.test(l)), "only their taps: no loop").toEqual([]);
  expect((await rideNow(page)).you.sound).toMatchObject({ ride: null, live: 0 });
  await wearItem(page, "ride", dozer!);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your dozer's frames are ready", timeout: 30_000 }).toBe(true);
  expect((await rideNow(page)).you.ride).toBe("sawyer-dozer");
  await logRides();
  await page.keyboard.press("Shift");
  await ride([24, 25]);
  // (The first walk may come before the loop is decoded: from here, a walk with it ready.)
  await expect.poll(async () => (await rideNow(page)).you.sound.decoded, { message: "the dozer's loop decoded", timeout: 5_000 }).toContain("sawyer-dozer");
  await expect.poll(async () => (await rideNow(page)).you.sound.live, { message: "the first walk's loop let go", timeout: 5_000 }).toBe(0);
  await page.evaluate(() => ((window as unknown as { __rideLog: unknown[] }).__rideLog.length = 0));
  // Moving: one source, looping 0.1 to 1.1 s. Read each frame, just after the town's own frame (which steps you and starts the loop), until
  // it has seen you move and stand. (A 15 ms timer poll missed the whole walk on a slow CI runner: the browser ran its frames back to back,
  // the walk's 360 ms inside two of them, with no timer between, so the poll never saw you move and waited out the test's 300 s (main
  // 8c636e3d, run 48752321158). The frame a step begins on always shows you moving. Capped at 10 s, so a miss fails here instead.)
  const heard = page.evaluate(
    () =>
      new Promise<unknown[]>((done) => {
        const w = window as unknown as { __townRide: () => { you: { sound: unknown } }; __townYou: () => { moving: boolean } };
        const all: unknown[] = [];
        const t0 = performance.now();
        let went = false;
        const look = () => {
          const m = w.__townYou().moving;
          if (m) all.push(w.__townRide().you.sound);
          went ||= m;
          if ((went && !m) || performance.now() - t0 > 10_000) return done(all);
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );
  await ride([24, 29]);
  const during = (await heard) as { ride: string | null; live: number; loop: unknown[] | null }[];
  // (No count of reads: CI's software WebGL draws only 3 or 4 frames in this walk. What matters: once the loop starts, it plays on
  // one source, never two at once. A CI frame longer than RIDE_SOUND.holdMs can stop it for that frame (a phone's never is): then a
  // read finds none, and the next frame starts it again.)
  expect(during.length, "read while moving").toBeGreaterThan(0);
  expect(Math.max(...during.map((d) => d.live)), "never more than one source").toBe(1);
  const from = during.findIndex((d) => d.live === 1);
  expect(from, "the loop plays as you ride").toBeGreaterThanOrEqual(0);
  for (const d of during.slice(from)) expect([[1, "sawyer-dozer", [true, 0.1, 1.1]], [0, null, null]]).toContainEqual([d.live, d.ride, d.loop]);
  // Standing still: it stops (RIDE_SOUND.holdMs after the last step).
  await expect.poll(async () => (await rideNow(page)).you.sound, { message: "standing: stopped", timeout: 2_000 }).toMatchObject({ ride: null, live: 0 });
  const said = (await rideLog()).map(([l]) => l.replace(/:sawyer-dozer$/, ""));
  // Started, then stopped once you stood: each start its stop (a slow CI frame's stop and start mid-walk come in pairs too).
  expect(said.length % 2, "each start its stop").toBe(0);
  said.forEach((l, i) => expect(l, "start, stop, ...").toBe(i % 2 ? "ride:stop" : "ride:start"));
  expect(said.length, "started as you rode").toBeGreaterThan(0);
  // Boingo's Pogo (Nov 15, Eric: "every time ... you go from one square to the next, it should be a boing"): no loop, a boing a
  // square, its own source each, the 4 in turn. (Counted by step events, so CI's few frames in a walk still give every square's.)
  await wearItem(page, "ride", pogo!);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your pogo's frames are ready", timeout: 30_000 }).toBe(true);
  expect((await rideNow(page)).you.ride).toBe("boingo-pogo");
  await logRides();
  await page.keyboard.press("Shift");
  await ride([24, 25]);
  await expect.poll(async () => (await rideNow(page)).you.sound.decoded, { message: "the pogo's boings decoded", timeout: 5_000 }).toContain("boingo-pogo");
  await page.evaluate(() => ((window as unknown as { __rideLog: unknown[] }).__rideLog.length = 0));
  const b0 = (await rideNow(page)).you.sound.boings;
  await ride([24, 29]);
  const boings = (await rideLog()).map(([l]) => l);
  expect(boings, "a boing a square, the 4 in turn (4 squares)").toHaveLength(4);
  const n0 = Number(boings[0]!.split(":").at(-1));
  expect(boings).toEqual([0, 1, 2, 3].map((i) => `ride:boing:boingo-pogo:${(n0 + i) % 4}`));
  expect((await rideNow(page)).you.sound).toMatchObject({ boings: b0 + 4, ride: null, live: 0 });
  await expect.poll(async () => (await rideNow(page)).you.sound.boingsLive, { message: "standing: every boing played out", timeout: 2_000 }).toBe(0);
  // Birdie's Train (Nov 23; the review's N2): its loop made in code, no file, in a real browser: made before your first move, never on
  // it (the review's N1), then one live source as you ride.
  await wearItem(page, "ride", train!);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your train's frames are ready", timeout: 30_000 }).toBe(true);
  expect((await rideNow(page)).you.ride).toBe("birdie-train");
  await expect.poll(async () => (await rideNow(page)).you.sound.decoded, { message: "the train's loop made as the town shows", timeout: 5_000 }).toContain("birdie-train");
  await page.keyboard.press("Shift");
  // (Read each frame, just after the town's, from before the walk until it plays: the frame your first step begins on starts the loop.)
  const trainHeard = page.evaluate(
    () =>
      new Promise<unknown>((done) => {
        const w = window as unknown as { __townRide: () => { you: { sound: { ride: string | null; live: number } } } };
        const t0 = performance.now();
        const look = () => {
          const s = w.__townRide().you.sound;
          if ((s.ride === "birdie-train" && s.live === 1) || performance.now() - t0 > 10_000) return done(s);
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  await ride([24, 25]);
  expect(await trainHeard, "the train's loop plays as you ride").toMatchObject({ ride: "birdie-train", live: 1, loop: [true, expect.any(Number), expect.any(Number)], decoded: expect.arrayContaining(["birdie-train"]) });
  await expect.poll(async () => (await rideNow(page)).you.sound, { message: "standing: the train's loop stopped", timeout: 2_000 }).toMatchObject({ ride: null, live: 0 });
  expect(fetched).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe("rides lazy", () => {
  // (No service worker: it would serve the ride's chunk from its cache, past the hold.)
  test.use({ serviceWorkers: "block" });
  test("rides lazy (Nov 1): while your ride's drawing loads (its own chunk), your pawn is on foot in the box and under the tag it will have on its ride; when it comes, the ride appears there and nothing moves", { tag: "@phone-only" }, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    // (Your profile: "View profile" on your card on a phone, the side menu's Profile on a computer.)
    await expect(page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first()).toBeVisible();
    const [chirp] = await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 40 }]);
    await wearItem(page, "ride", chirp!);
    // (Its drawing's chunk held back until the boxes are read.)
    let open!: () => void;
    const held = new Promise<void>((r) => (open = r));
    await page.route(/\/assets\/riding-chirp-[\w-]{8}\.js$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/town?sky=day");
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    await page.evaluate(() => (window as unknown as { __townCall: (i: number) => void }).__townCall(-1));
    await expect.poll(async () => (await rideNow(page)).you.coming, { message: "your ride is on its way" }).toBe("riding-chirp");
    /** Your box and your tag once the camera has settled (it glides a moment after the town opens). */
    const settled = async () => {
      const read = async () => {
        const box = (await rideNow(page)).you.box!;
        const tag = (await page.evaluate(() => (window as unknown as { __townTags: () => { kind: string; x: number; y: number; w: number; h: number }[] }).__townTags())).find((t) => t.kind === "you")!;
        return [box.x0, box.y0, box.x1, box.y1, box.hy, tag.x, tag.y, tag.w, tag.h].map((v) => Math.round(v * 2) / 2);
      };
      let prev = await read();
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(100);
        const now = await read();
        if (now.join() === prev.join()) return now;
        prev = now;
      }
      throw new Error("the camera never settled");
    };
    const before = await settled();
    const onFoot = (await rideNow(page)).you;
    expect([onFoot.ride, onFoot.ready, onFoot.anim]).toEqual([null, false, ""]);
    open();
    await expect.poll(async () => (await rideNow(page)).you.ready, { message: "your ride's frames are ready", timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await rideNow(page)).you.anim).toBe("idle");
    // The ride appears under the same tap box and the same tag: nothing moved.
    expect(await settled()).toEqual(before);
    expect((await rideNow(page)).you.coming).toBeNull();
    expect(errors).toEqual([]);
  });
});

test("an item that plays in the town (Eric, Nov 27: \"it needs to be playing in the town\"): your pawn wearing the Gift-Wrap Tube twists, its loop's frames painted once as you're dressed, the picture drawn changing as time passes, and walking uploads none of them", { tag: "@phone-only" }, async ({ page }) => {
  type W = { __townYou: () => { moving: boolean; item: { frames: number; drawn: number } | null } | null; __townWalk: (s: readonly [number, number]) => boolean; __townHush: (on: boolean) => void; __townPaint: () => { uploads: number; resets: number } };
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first()).toBeVisible();
  const [tube] = await giveItems(page, [{ def: "gift-tube", color: "cobalt", blemish: 30 }]);
  await wearItem(page, "weapon", tube!);
  await page.goto("/town?sky=day");
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.evaluate(() => (window as unknown as W).__townHush(true));
  // The frames drawn over 2 s (its loop is 1.5 s): several of them, each picked by the clock, none made in the frame.
  const look = () =>
    page.evaluate(async () => {
      const w = window as unknown as W;
      const seen = new Set<number>();
      const t0 = performance.now();
      while (performance.now() - t0 < 2000) {
        await new Promise((go) => requestAnimationFrame(go));
        const it = w.__townYou()?.item;
        if (it) seen.add(it.drawn);
      }
      return { frames: w.__townYou()?.item?.frames ?? 0, seen: [...seen] };
    });
  const still = await look();
  expect(still.frames, "the tube's loop: its frames").toBe(TOWN_ITEM_FRAMES.items["gift-tube"]!.n);
  expect(still.seen.filter((i) => i >= 0).length, `frames drawn standing (${still.seen.join(", ")})`).toBeGreaterThanOrEqual(3);
  // (Its loop plays the whole cycle, so every frame drew one of its frames: all of them went up on the loading screen. Dec 17: only the
  // one showing then did, and each other's first turn drew the still alone, which on a slow runner was most of the frames drawn.)
  expect(still.seen, "frames drawn standing with the still alone (-1)").not.toContain(-1);
  // Walking a few squares, the loop still playing: nothing uploaded, no atlas page started again (its frames were kept on the loading screen).
  const before = await page.evaluate(() => (window as unknown as W).__townPaint());
  for (const sq of [[25, 20], [20, 20], [22, 17]] as const) {
    await page.evaluate((s) => (window as unknown as W).__townWalk(s), sq);
    await page.waitForTimeout(300);
    await page.waitForFunction(() => !(window as unknown as W).__townYou()?.moving, null, { timeout: 8000 }).catch(() => undefined);
  }
  const walked = await look();
  expect(walked.seen.filter((i) => i >= 0).length, `frames drawn after the walk (${walked.seen.join(", ")})`).toBeGreaterThanOrEqual(3);
  const after = await page.evaluate(() => (window as unknown as W).__townPaint());
  expect(after.uploads - before.uploads, "pictures uploaded while it played and you walked").toBe(0);
  expect(after.resets - before.resets, "atlas pages started again").toBe(0);
  expect(errors, "no page or console errors").toEqual([]);
});
