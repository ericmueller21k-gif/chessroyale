import { expect, type Page } from "@playwright/test";
import { CHAT, COMPUTER_CHAT_RIGHT, computerChatFoot, phoneChatFoot } from "../packages/app/src/town/chat.ts";
import { NAME_COLORS } from "../packages/app/src/town/names.ts";
import { asServerAdmin, asSignedIn, chatOnFor, test, enterTown, expectSameBoxes, holdClock, settled, tapInTown } from "./helpers.ts";

/**
 * This file: the box itself (its place and look, the stream and its scrolling, what's kept, moving it, the edge chips, the
 * keyboard, the text's tone by the sky). Its modes, typing and players' messages: town-chat.spec.ts (split Dec 14 so the two run
 * side by side in CI).
 *
 * The town square's chat log (Oct 28; docs/areas/town-square.md, "The chat log"), on a phone and a computer. v2 (Eric, Oct 28): one
 * see-through box flush in the map's top left corner, a line a message ("[9:41] Name: message"), every line of the last minute kept
 * and scrolling (a finger, the wheel), a text field at its foot (no send button), no backing; a chat icon in the
 * header with three modes (always on, new messages only, off) and a gear opening "Town settings"; in new messages the lines show when
 * a message comes and fade after `fadeAfterMs`, and a tap on one brings back the rest; a tap on the box away from a line reaches
 * the map; a tap on a player's name opens its menu; press and hold to move the box, remembered; the edge chips keep off its box
 * (always on and new messages, shown or not); the keyboard doesn't resize or move the town. (v4, below: the tap is for typing.) And players' messages
 * (docs/decisions/2026-10-28-town-chat-typing.md): two signed-in players see each other's lines within a few seconds and a guest
 * none; the server's limits and reasons in the field; a line's menu (Profile, Mute, Report, a moderator's Remove); the switch off.
 * Test hooks (the test switches on): `__townSay()` (someone from the table talks now) or `__townSay(name, text, kind, agoMs)`,
 * `__townChatter(false)` (no chatter of its own while a test looks), `__townTapped` (taps on player lines).
 *
 * Oct 28, Eric's phone (docs/decisions/2026-10-28-town-chat-v2.md, "Oct 28, Eric's phone"): the field is in always on and nowhere
 * else (new messages has none: you can't chat there); the icon's bubbles (always on both green, new messages the top one, off none);
 * nothing drawn behind or round the text (no backing, border, bar, box-shadow or text-shadow: computed styles); no "Wait N s": a
 * try inside the 15 s gets a gray line only you see and nothing goes to the server, and so does every refusal; players' names bold in
 * a palette color, the same on every screen; the text black by day and white by night, following the town's sky (`?sky=`).
 *
 * v4 (Oct 28, Eric's phone; docs/decisions/2026-10-28-town-chat-v2.md, "v4"): no "Say something…" anywhere; you chat by tapping the box
 * anywhere but a player's name, which shows a slight blur behind the box and a focused typing line (no placeholder, no border, no
 * backing) at its foot, which a send, a press on the map or Escape closes; the stream takes touches itself (it scrolls by finger and
 * wheel, and always on never fades); 5 minutes or 100 lines kept; new messages differs from always on only in the fade (a tap while the
 * lines show is "high text" until you finish); the "Chat background" setting keeps the blur on while the chat shows. The long test
 * (a line 4 minutes old, reported) is in town-chat-history.spec.ts.
 */
test.use({ actionTimeout: 15_000 });

/**
 * Each test's own town and chat (`?townroom=`, the test switch: the server keeps its chat room apart from the others', and no other
 * test's players or lines reach it). Set before every test; a worker runs one test at a time, so this one is the running test's.
 */
let room = "";
test.beforeEach(() => {
  room = `chat${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
});

type Box = { x: number; y: number; w: number; h: number };
const canvas = (p: Page) => p.locator("canvas.town-canvas");
const log = (p: Page) => p.locator(".tc-log");
const rectOf = (p: Page, sel: string): Promise<Box> =>
  p.locator(sel).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
const meets = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!;
/** Waits until your pawn has stopped (its square the same for a while). */
async function settle(p: Page) {
  let last = "";
  for (let n = 0; n < 40; n++) {
    const now = await you(p);
    if (now === last) return;
    last = now;
    await p.waitForTimeout(800);
  }
}
/** The same box, within a pixel (a place is remembered to whole pixels). */
const near = (a: Box, b: Box) => expect([a.x, a.y, a.w, a.h].map((v, i) => Math.abs(v - [b.x, b.y, b.w, b.h][i]!) <= 1)).toEqual([true, true, true, true]);
const say = (p: Page, name: string, text: string, kind = "boss", agoMs = 0) => p.evaluate(([n, t, k, a]) => (window as any).__townSay(n, t, k, a), [name, text, kind, agoMs] as const);
/** The header's chat icon (a tap goes to the next mode) and what it says now. */
const icon = (p: Page) => p.locator("button.tc-mode");
const LABEL = { always: "Chat: always on", new: "Chat: new messages only", off: "Chat: off" } as const;
/** Taps the icon until the chat is in `mode`. */
async function goMode(p: Page, mode: keyof typeof LABEL) {
  for (let n = 0; n < 3 && (await icon(p).getAttribute("aria-label")) !== LABEL[mode]; n++) await icon(p).click();
  await expect(icon(p)).toHaveAttribute("aria-label", LABEL[mode]);
}
/** The alpha of a computed color ("rgba(14, 18, 26, 0)" is 0; "rgb(...)" is 1). */
const alphaOf = (css: string) => (css.startsWith("rgba") ? Number(css.slice(css.lastIndexOf(",") + 1, -1)) : css === "transparent" ? 0 : 1);
const bg = (p: Page, sel: string) => p.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
/** A palette color as the browser gives it: "#880b0b" is "rgb(136, 11, 11)". */
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
/** The chat text's colors by the town's sky (town-chat.css): ink by day (and dawn and dusk), white by night. */
const INK = { day: "rgb(29, 31, 36)", night: "rgb(255, 255, 255)" } as const;
const GRAY = { day: rgb("#4f5561"), night: rgb("#c8ccd2") } as const;
const GOLD = { day: rgb("#7a5600"), night: rgb("#ffd479") } as const;
const MINT = { day: rgb("#0a5f36"), night: rgb("#9be8c0") } as const;
/** The computed color of `sel`'s `pseudo` (or the element). */
const colorOf = (p: Page, sel: string, pseudo?: string) => p.locator(sel).first().evaluate((el, ps) => getComputedStyle(el, ps ?? null).color, pseudo);
/**
 * Nothing is drawn behind or round `sel` (or its `pseudo`): no background color or image, no border, no outline, no box-shadow, no
 * text-shadow, no backdrop, no mask or gradient (Eric, Oct 28: "clearly a container still showing behind the text"; "I don't want the
 * shadow text period"). Computed styles. (The box's own `--chat-back` backing is a color with alpha 0.)
 */
async function expectBare(p: Page, sel: string, pseudo?: string) {
  const what = `${sel}${pseudo ?? ""}`;
  const c = await p.locator(sel).first().evaluate((el, ps) => {
    const s = getComputedStyle(el, ps ?? null);
    return { bg: s.backgroundColor, img: s.backgroundImage, border: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth], outline: s.outlineStyle, box: s.boxShadow, text: s.textShadow, backdrop: s.backdropFilter, mask: s.maskImage, filter: s.filter };
  }, pseudo);
  expect(alphaOf(c.bg), `${what}: no background color`).toBe(0);
  expect(c.img, `${what}: no background image or gradient`).toBe("none");
  expect(c.border, `${what}: no border`).toEqual(["0px", "0px", "0px", "0px"]);
  expect(c.outline, `${what}: no outline`).toBe("none");
  expect(c.box, `${what}: no box-shadow`).toBe("none");
  expect(c.text, `${what}: no text-shadow`).toBe("none");
  expect(c.backdrop, `${what}: no backdrop`).toBe("none");
  expect(c.mask, `${what}: no mask`).toBe("none");
  expect(c.filter, `${what}: no filter`).toBe("none");
}
/** The camera now (the test hook): the zoom and where it looks. */
const cam = (p: Page) => p.evaluate(() => { const c = (window as any).__townCam(); return { zoom: c.zoom as number, focus: c.focus as number[] }; });
/**
 * A finger drags on the page at (x, y), `dy` pixels down (older lines): real touch events (CDP's), so the browser does its own
 * touch scroll, as a thumb makes it. (CDP's synthesized scroll gesture does nothing in headless Chromium.)
 */
async function swipe(p: Page, x: number, y: number, dy: number) {
  const cdp = await p.context().newCDPSession(p);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at: number | null) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at === null ? [] : [{ x, y: at }] });
  await touch("touchStart", y);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", y + (dy * i) / 10);
    await p.waitForTimeout(16);
  }
  await touch("touchEnd", null);
  await cdp.detach();
}
/** The log's scroll now: how far from its foot (0: at it) and how far it can go. */
const scrollOf = (p: Page) => p.locator(".tc-log").evaluate((el) => ({ top: el.scrollTop, fromFoot: el.scrollHeight - el.scrollTop - el.clientHeight, room: el.scrollHeight - el.clientHeight }));

/**
 * The town, open, with the bosses' and kids' own chatter stopped (it speaks every 20 to 45 s: a test looks at its own lines). By day
 * unless told (`sky`: the town's own `?sky=` override: day, dawn, dusk or night).
 * (`enterTown`: any other town open here is held while it loads.)
 */
async function open(page: Page, query = "", sky = "day") {
  await enterTown(page, `/town?sky=${sky}&townroom=${room}${query}`);
  await page.waitForFunction(() => typeof (window as any).__townSay === "function");
  await page.evaluate(() => (window as any).__townChatter(false));
}

/**
 * The town, open, as a signed-in player (the field and other players' lines are theirs only): the account gets an email in
 * the local database (`asSignedIn`), then the town opens. `admin`: the chat moderator's address instead
 * (playwright.config.ts' ADMIN_EMAILS). Answers the account's id.
 * (The account is made before the town opens, by the page's own first /api/me: `pageAccountId`. Until Nov 16 the town opened first as
 * a guest's and again signed in: a whole town load each time, 5 to 6 s on a quiet machine, for nothing.)
 */
async function openSignedIn(page: Page, admin = false) {
  const id = admin ? await asServerAdmin(page, "chat") : await asSignedIn(page, "town");
  // (With chat on, as a player who accepted "Turn on chat?": the town honors it since Dec 3, as every chat does.)
  await chatOnFor(page, id);
  await open(page);
  // (Signed in: the typing line is enabled, not greyed. It isn't visible until a tap opens it.)
  await expect(page.locator(".tc-form input")).toBeEnabled();
  return id;
}

/** Whether this page is a touch screen (the phone project's): a tap is a finger, else the mouse. */
const isTouch = (p: Page) => p.evaluate(() => navigator.maxTouchPoints > 0);
/** A tap at (x, y): a finger on a phone, a click on a computer. */
async function tapAt(p: Page, x: number, y: number) {
  if (await isTouch(p)) await p.touchscreen.tap(x, y);
  else await p.mouse.click(x, y);
}
/** Where a tap on the box lands that is no one's name: the stream's bottom right corner, inside its padding. */
const empty = (b: Box) => ({ x: b.x + b.w - 14, y: b.y + b.h - 12 });
/** Opens typing with a tap on the box (v4: "to chat you tap the chat box anywhere that isn't someone's name"). */
async function openTyping(p: Page) {
  const at = empty(await rectOf(p, ".tc-log"));
  await tapAt(p, at.x, at.y);
  await expect(p.locator(".town-chat")).toHaveAttribute("data-typing", "1");
}
/** Types a message and sends it with the keyboard's own Send (Enter), after a tap on the box that opens typing. */
async function send(page: Page, text: string) {
  await openTyping(page);
  const field = page.locator(".tc-form input");
  await field.fill(text);
  await field.press("Enter");
}
/** Every chip showing: its face's box, and what it points to. (Dec 6, round 3: drawn on the overlay's canvas; the town's hook.) */
const chips = (p: Page) =>
  p.evaluate(() =>
    (window as unknown as { __townChips: () => { shown: { x: number; y: number; w: number; h: number; name: string }[] } })
      .__townChips()
      .shown.map(({ x, y, w, h, name }) => ({ x, y, w, h, name })),
  );

/** Press and hold on the map where the box lies, then drag: the box is picked up and put down at the end. */
async function carry(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // (Picked up once the page's own hold is up (`.grab`), not after a fixed wait from the test's side: a busy machine handles the press
  // late, and a move before the page's hold ends is a scroll of the stream. Main run 46193055074: the box didn't move, 0 of 60 px.)
  await expect(page.locator(".town-chat")).toHaveClass(/\bgrab\b/, { timeout: CHAT.holdMs + 5_000 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}
/** Where to press on the box: on its first line (the lines start at the box's top), away from the text field's strip. */
const grip = (b: Box) => ({ x: b.x + 24, y: b.y + 8 });

test("the chat box (always on, the default): one see-through box flush in the map's top left, the lines from its top, newest last above the typing line's strip; nothing behind or round the text until you type (no backing, border, bar or shadow), ink by day; no send button; no \"Say something…\" anywhere", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  await open(page);
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.always);
  const map = await rectOf(page, ".town-box");
  const b0 = await rectOf(page, ".town-chat");
  // Flush in the map's top left corner, a small inset (8 px), under the header; a phone's from its left edge to about two thirds
  // across and down about a fifth (to a quarter), a computer's wider and taller; clear of the buttons (−, +, "Back to me").
  expect(b0.x - map.x, "8 px in from the map's left edge").toBeGreaterThanOrEqual(6);
  expect(b0.x - map.x).toBeLessThanOrEqual(10);
  expect(b0.y - map.y, "8 px down from the map's top").toBeGreaterThanOrEqual(6);
  expect(b0.y - map.y).toBeLessThanOrEqual(10);
  if (phone) {
    expect(b0.w / map.w).toBeGreaterThan(0.55);
    expect(b0.w / map.w).toBeLessThan(0.75);
    expect(b0.h / map.h).toBeGreaterThan(0.15);
    expect(b0.h / map.h).toBeLessThan(0.3);
  } else {
    expect(b0.w).toBeGreaterThanOrEqual(400);
    // (In the frame a third of the 340 it was, Eric, Oct 30; about half as tall again, 190, Eric, Nov 12.)
    expect(b0.h).toBeGreaterThanOrEqual(180);
    expect(b0.h).toBeLessThanOrEqual(200);
  }
  expect(meets(b0, await rectOf(page, ".town-controls")), "the box never covers the buttons").toBe(false);
  // (A computer has no bar since Nov 7, its tools in the right column's slot: there the box is just on the map.)
  const bar = phone ? await rectOf(page, ".town-bar") : null;
  expect(b0.y, "under the bar: on the map").toBeGreaterThanOrEqual(bar ? bar.y + bar.h : map.y);

  // Always on: it shows with nothing said (the stream empty), and keeps its place and size. The typing line is there only while you're
  // typing (v4): not now, and no blur behind the box.
  await expect(page.locator(".tc-line")).toHaveCount(0);
  await expect(log(page)).toHaveCSS("opacity", "1");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-on", "1");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-blur", "0");
  await expect(page.locator(".tc-form input"), "the typing line shows only while you're typing").toBeHidden();

  await say(page, "Hollow", "The park gets quiet after dark.");
  const first = page.locator(".tc-line").first();
  await expect(first).toHaveText(/^\[(1[0-2]|[1-9]):[0-5]\d\] Hollow: The park gets quiet after dark\.$/);
  const name = first.locator("b.tc-name");
  await expect(name).toHaveText("Hollow");
  expect(Number(await name.evaluate((el) => getComputedStyle(el).fontWeight)), "the name is bold").toBeGreaterThanOrEqual(700);
  // The time is this device's clock, hours and minutes, 12-hour, no am/pm.
  const shown = (await first.locator(".tc-time").textContent())!;
  const clocks = await page.evaluate(() => [0, -1].map((m) => { const d = new Date(Date.now() + m * 60000); return `[${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}]`; }));
  expect(clocks, "this device's time").toContain(shown);
  // Names keep their colors by kind: a boss's gold and a kid's mint (deeper shades by day), a player's from the palette (bold).
  await say(page, "Sparky", "Ooh, sparkly!", "kid");
  await say(page, "Ann", "hello town", "player");
  expect(await colorOf(page, ".tc-boss .tc-name")).toBe(GOLD.day);
  expect(await colorOf(page, ".tc-kid .tc-name")).toBe(MINT.day);
  const ann = page.locator(".tc-player .tc-name");
  const pick = Number(await ann.getAttribute("data-c"));
  expect(pick, "a place in the palette").toBeGreaterThanOrEqual(0);
  expect(pick).toBeLessThan(NAME_COLORS.length);
  expect(await colorOf(page, ".tc-player .tc-name"), "the day shade of its palette color").toBe(rgb(NAME_COLORS[pick]!.day));
  expect(Number(await ann.evaluate((el) => getComputedStyle(el).fontWeight)), "a player's name is bold").toBeGreaterThanOrEqual(700);

  // Nothing behind or round the text, anywhere (Eric, Oct 28: "clearly a container still showing behind the text", "no shadow"):
  // the box, the stream, a line, a name, the field and its placeholder (a guest's, greyed, here). The one dial for a backing,
  // `--chat-back`, is an opacity at 0. The text is our ink by day.
  // (v4: the one thing that may be behind them is the box's blur, `.tc-back`, and it has nothing until you type or the setting is on.)
  for (const sel of [".town-chat", ".tc-back", ".tc-log", ".tc-line", ".tc-time", ".tc-name", ".tc-form", ".tc-form input"]) await expectBare(page, sel);
  await expectBare(page, ".tc-form input", "::placeholder");
  expect(await colorOf(page, ".tc-line"), "near-black ink by day").toBe(INK.day);
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "day");

  // The lines start at the box's top (the corner), a few pixels in for the blur's rounded corner; the newest is last, above the typing line's strip.
  const lb = await rectOf(page, ".tc-line");
  expect(lb.y - b0.y, "the first line is at the box's top, a few pixels in").toBeLessThanOrEqual(9);
  expect(lb.x).toBeGreaterThanOrEqual(b0.x - 1);
  expect(lb.x + lb.w).toBeLessThanOrEqual(b0.x + b0.w + 1);
  const last = await rectOf(page, ".tc-line:last-child");
  expect(last.y, "newest last").toBeGreaterThan(lb.y);
  expect(last.y + last.h, "above the text field's strip").toBeLessThanOrEqual(b0.y + b0.h - 30);
  // The typing line is your words on nothing: no box round it, no bar under it (the old rule is gone), no send button
  // anywhere in the box (the keyboard's Send or Enter only).
  const field = await page.locator(".tc-form input").evaluate((el) => { const c = getComputedStyle(el); return { w: [c.borderTopWidth, c.borderLeftWidth, c.borderRightWidth, c.borderBottomWidth], radius: c.borderTopLeftRadius }; });
  expect(field.w, "no box round the typing line").toEqual(["0px", "0px", "0px", "0px"]);
  await expect(page.locator(".tc-rule"), "no bar under the field").toHaveCount(0);
  // (A guest's typing line has the one tap that is the app's sign-in, "Make a free account to chat."; that's no send button.)
  await expect(page.locator(".tc-form > :not(.tc-signup)"), "nothing in the typing line's strip but the input (and its count)").toHaveCount(1);
  await expect(page.locator(".town-chat button:not(.tc-signup)"), "no send button").toHaveCount(0);
  await expect(page.locator(".town-chat [type=submit], .town-chat svg"), "no send icon").toHaveCount(0);

  // A long message wraps to two lines at most, then "…"; the box keeps its place and size whatever it holds.
  const long = "word ".repeat(40).trim();
  await say(page, "Eric", long, "player");
  const mine = page.locator(".tc-line").last();
  const m = await mine.evaluate((el) => ({ h: el.clientHeight, sh: el.scrollHeight, lh: parseFloat(getComputedStyle(el).lineHeight), clamp: getComputedStyle(el).webkitLineClamp }));
  expect(m.clamp).toBe("2");
  expect(m.h, "at most two lines").toBeLessThanOrEqual(2 * m.lh + 6);
  expect(m.sh, "cut off, with dots").toBeGreaterThan(m.h);
  expectSameBoxes(await rectOf(page, ".town-chat"), b0);
  // About 5 lines of messages on a phone and 8 on a computer (Eric, Oct 30, 4 to 5; Nov 12, "about 4 or 5 more lines") fit the box before it scrolls.
  const fit = await page.locator(".tc-log").evaluate((el) => Math.floor(el.clientHeight / (parseFloat(getComputedStyle(el.querySelector(".tc-line")!).lineHeight) + 2)));
  expect(fit, "single lines that fit before it scrolls").toBeGreaterThanOrEqual(phone ? 5 : 8);
  if (!phone) expect(fit, "no more than about 9 on a computer").toBeLessThanOrEqual(9);
  // It doesn't fade: always on.
  await page.waitForTimeout(CHAT.fadeAfterMs + 1500);
  await expect(log(page)).toHaveCSS("opacity", "1");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-on", "1");
  expectSameBoxes(await rectOf(page, ".town-chat"), b0);
});

/** The stream's box and whether a line lies wholly inside it, as `inBox(line)`. */
const logBox = (p: Page) => rectOf(p, ".tc-log");
const inBox = async (p: Page, el: ReturnType<Page["locator"]>) => {
  const [b, r] = [await logBox(p), await el.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })];
  return r.y >= b.y - 1 && r.y + r.h <= b.y + b.h + 1;
};
/** Scrolls the stream back (older lines) by hand: a finger on a phone, the wheel on a computer, the pointer on the box at (x, y). */
async function scrollBack(p: Page, phone: boolean, at: { x: number; y: number }, by = 600) {
  if (phone) await swipe(p, at.x, at.y, by);
  else {
    await p.mouse.move(at.x, at.y);
    await p.mouse.wheel(0, -by);
  }
}
async function scrollFwd(p: Page, phone: boolean, at: { x: number; y: number }, by = 600) {
  if (phone) await swipe(p, at.x, at.y, -by);
  else {
    await p.mouse.move(at.x, at.y);
    await p.mouse.wheel(0, by);
  }
}

test("the stream takes touches itself and scrolls back, by finger on a phone and by wheel on a computer, to a line 4 minutes old (5 minutes are kept); the map under the box doesn't pan or zoom; a line is gone for good 5 minutes after it was said", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  // (The page's clock, held from the first line to the last scroll (Dec 12, #1376's flake): the 4 minute line has a minute left, and a
  // starved CI runner spent most of it on the steps before the scroll, so it went mid-test. Held, a line goes only when the test says.)
  await page.clock.install();
  await open(page);
  await holdClock(page);
  const start = await you(page);
  // One line said 298 s ago (it has about 2 s left), one 4 minutes ago, then plenty of new ones: more than the box holds.
  await page.evaluate(() => {
    const say = (window as any).__townSay;
    say("Tex", "ALMOST GONE from 298 seconds ago", "kid", 298_000);
    say("Hollow", "OLD LINE from four minutes ago", "boss", 240_000);
    for (let i = 1; i <= 24; i++) say(i % 2 ? "Sparky" : "Tex", `new line ${i}`, "kid");
  });
  const lines = page.locator(".tc-line");
  // A line past its 5 minutes goes for good; the 4 minute one stays (Eric, Oct 28: "keep up to 5 minutes of chat").
  await page.clock.fastForward("00:03");
  await expect(page.locator(".tc-line").filter({ hasText: "ALMOST GONE" })).toHaveCount(0);
  await expect(lines).toHaveCount(25);
  const old = lines.first();
  await expect(old).toContainText("OLD LINE from four minutes ago");

  // The stream itself takes the touches (iPhone Safari scrolls a scroller only when it is hit-testable), by finger and by wheel:
  // `pointer-events: auto`, `overflow-y: auto`, `touch-action: pan-y`, momentum scrolling; and the point over its empty part is the stream's, not the map's.
  const css = await log(page).evaluate((el) => { const c = getComputedStyle(el) as CSSStyleDeclaration & { webkitOverflowScrolling?: string }; return { pe: c.pointerEvents, oy: c.overflowY, ta: c.touchAction, vis: c.visibility, wos: c.webkitOverflowScrolling }; });
  expect(css).toMatchObject({ pe: "auto", oy: "auto", ta: "pan-y", vis: "visible" });
  const lg = await logBox(page);
  expect(await page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y)!; return e.closest(".tc-log") ? "the stream" : e.tagName; }, { x: lg.x + lg.w - 14, y: lg.y + lg.h - 12 }), "a touch on the stream's empty part is the stream's").toBe("the stream");
  const sc = await scrollOf(page);
  expect(sc.room, "more than the box holds: it scrolls").toBeGreaterThan(50);
  expect(sc.fromFoot, "at its foot, the newest lines in view").toBeLessThanOrEqual(2);
  expect(await inBox(page, lines.last())).toBe(true);
  expect(await inBox(page, old), "the 4 minute old line is out of view").toBe(false);
  const cam0 = await cam(page);
  const b0 = await rectOf(page, ".town-chat");

  const b = await logBox(page);
  const at = { x: b.x + 40, y: b.y + b.h / 2 };
  // (Each scroll read once it has come to rest, its momentum done: on a starved runner a 5 s poll of the line's place ran out while the
  // page was still answering the reads before it.)
  await scrollBack(page, phone, at);
  expect((await settled(page, () => scrollOf(page))).fromFoot, "it scrolled back").toBeGreaterThan(40);
  for (let n = 0; n < 4 && !(await inBox(page, old)); n++) {
    await scrollBack(page, phone, at, 1500);
    await settled(page, () => scrollOf(page));
  }
  expect(await inBox(page, old), "the 4 minute old line is in view").toBe(true);
  await expect(old).toContainText("OLD LINE from four minutes ago");
  // (A second of the town's frames, then the clock runs again: a touch the map took would have panned it or set you walking by now.)
  await page.clock.runFor(1000);
  await page.clock.resume();
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the box itself stayed");
  // The map under the box didn't pan or zoom, you didn't set off walking, and a scroll isn't a tap: typing didn't open.
  expect(await cam(page), "the map stayed").toEqual(cam0);
  expect(await you(page)).toBe(start);
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");
  // Off the box the wheel is the map's again (it zooms), and over the box it didn't (above).
  if (!phone) {
    await page.mouse.move(page.viewportSize()!.width - 300, 400);
    await page.mouse.wheel(0, -400); // (up: zooms in; the page opens zoomed out)
    await expect.poll(async () => (await cam(page)).zoom, { message: "the wheel off the box zooms the map" }).not.toBe(cam0.zoom);
  }
});

test("at most 100 lines are kept, the oldest first (and the box still scrolls to the newest)", { tag: "@phone-only" }, async ({ page }) => {
  await open(page);
  await page.evaluate(() => { for (let i = 1; i <= 105; i++) (window as any).__townSay(i % 2 ? "Sparky" : "Tex", `cap line ${i}`, "kid"); });
  const lines = page.locator(".tc-line");
  await expect(lines).toHaveCount(100);
  await expect(lines.first()).toContainText("cap line 6");
  await expect(lines.last()).toContainText("cap line 105");
  expect((await scrollOf(page)).fromFoot, "at its foot").toBeLessThanOrEqual(2);
});

test("new lines keep the stream at its foot unless you've scrolled up, then it stays where you are and says \"↓ new\" until you go down (the marker's tap, or the foot by hand)", { tag: "@phone-only" }, async ({ page }, info) => {
  const phone = info.project.name === "phone";
  await open(page);
  await page.evaluate(() => { for (let i = 1; i <= 24; i++) (window as any).__townSay(i % 2 ? "Sparky" : "Tex", `line ${i}`, "kid"); });
  const lines = page.locator(".tc-line");
  await expect(lines).toHaveCount(24);
  expect((await scrollOf(page)).fromFoot).toBeLessThanOrEqual(2);
  // At its foot, a new line keeps it there.
  await say(page, "Chip", "first new", "kid");
  await expect(lines.last()).toContainText("first new");
  expect((await scrollOf(page)).fromFoot, "kept up").toBeLessThanOrEqual(2);
  await expect(page.locator(".tc-new")).toHaveCount(0);
  const b = await logBox(page);
  const at = { x: b.x + 40, y: b.y + b.h / 2 };
  // Scrolled up, it stays where you are when a line comes, and says so: "↓ new".
  await scrollBack(page, phone, at, 300);
  await expect.poll(async () => (await scrollOf(page)).fromFoot, { timeout: 5000 }).toBeGreaterThan(40);
  const before = (await scrollOf(page)).top;
  await say(page, "Chip", "a line while you read", "kid");
  await expect(page.locator(".tc-new")).toHaveText("↓ new");
  expect(Math.abs((await scrollOf(page)).top - before), "stays where you are").toBeLessThanOrEqual(2);
  await say(page, "Chip", "and another", "kid");
  expect(Math.abs((await scrollOf(page)).top - before)).toBeLessThanOrEqual(2);
  await expect(page.locator(".tc-new")).toHaveCount(1);
  // The marker's tap goes to the newest, and it keeps up again.
  await page.locator(".tc-new").click();
  await expect(page.locator(".tc-new")).toHaveCount(0);
  expect((await scrollOf(page)).fromFoot).toBeLessThanOrEqual(2);
  await say(page, "Chip", "pinned again", "kid");
  await expect(lines.last()).toContainText("pinned again");
  expect((await scrollOf(page)).fromFoot, "at its foot again").toBeLessThanOrEqual(2);
  // Up again, a line comes, and then back down to the foot by hand: the marker goes and it keeps up.
  await scrollBack(page, phone, at, 300);
  await expect.poll(async () => (await scrollOf(page)).fromFoot, { timeout: 5000 }).toBeGreaterThan(40);
  await say(page, "Chip", "one more", "kid");
  await expect(page.locator(".tc-new")).toHaveCount(1);
  await scrollFwd(page, phone, at, 3000);
  await expect.poll(async () => (await scrollOf(page)).fromFoot, { timeout: 5000 }).toBeLessThanOrEqual(2);
  await expect(page.locator(".tc-new")).toHaveCount(0);
  await say(page, "Chip", "last one", "kid");
  await expect(lines.last()).toContainText("last one");
  expect((await scrollOf(page)).fromFoot).toBeLessThanOrEqual(2);
});

test("\"Chat background\": off by default; on, the faint tint stays behind the box whenever it shows, always on and new messages, when you aren't typing too, and the slight blur comes with typing (the blur only while typing is the frame rate's corner cut); remembered on this device; the tint is faint light by day and faint dark by night (white text on it)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const box = page.locator(".town-chat");
  const back = (p: Page) => p.locator(".tc-back").evaluate((el) => { const c = getComputedStyle(el); return { bg: c.backgroundColor, blur: c.backdropFilter || (c as any).webkitBackdropFilter }; });
  await say(page, "Hollow", "The park gets quiet after dark.");
  // Off by default, and remembered: nothing stored yet.
  expect(await page.evaluate((k) => localStorage.getItem(k), CHAT.backgroundKey)).toBeNull();
  await expect(box).toHaveAttribute("data-blur", "0");
  expect(await back(page)).toMatchObject({ bg: "rgba(255, 255, 255, 0)", blur: "none" });
  const sheet = page.getByRole("dialog", { name: "Town settings" });
  const sw = sheet.getByRole("switch", { name: "Chat background" });
  await page.getByRole("button", { name: "Town settings" }).click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await expect(sw).toContainText("On");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  // On: the background is behind the box with nothing typed, and stays (it's one rounded rectangle behind the whole box): the tint alone (the
  // blur is only while you type: the frame rate's corner cut, town-chat.css).
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect.poll(() => back(page)).toMatchObject({ bg: "rgba(255, 255, 255, 0.26)", blur: "none" });
  const bb = await rectOf(page, ".town-chat");
  const tb = await rectOf(page, ".tc-back");
  expectSameBoxes(tb, bb, "behind the whole box");
  expect(await page.evaluate((k) => localStorage.getItem(k), CHAT.backgroundKey), "remembered on this device").toBe("1");
  // A tap adds the slight blur, and a finish (Escape) takes it away and leaves the tint on (always on never fades).
  await openTyping(page);
  await expect.poll(() => back(page)).toMatchObject({ bg: "rgba(255, 255, 255, 0.26)", blur: "blur(3px)" });
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect.poll(() => back(page)).toMatchObject({ bg: "rgba(255, 255, 255, 0.26)", blur: "none" });
  // New messages: it shows whenever the box does: faded, none; the lines showing, the blur with them; faded again, gone.
  await goMode(page, "new");
  await say(page, "Sparky", "Ooh, sparkly!", "kid");
  await expect(box).toHaveAttribute("data-on", "1");
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect(log(page)).toHaveCSS("opacity", "0", { timeout: CHAT.fadeAfterMs + 8000 });
  await expect(box).toHaveAttribute("data-on", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect.poll(() => back(page)).toMatchObject({ blur: "none" });
  await expect.poll(async () => alphaOf((await back(page)).bg), { message: "no tint on a faded box" }).toBeLessThan(0.05);
  // Off: no box at all.
  await goMode(page, "off");
  await expect(box).toBeHidden();
  await goMode(page, "always");
  await expect(box).toHaveAttribute("data-blur", "1");
  // Remembered: a reload comes back with it on.
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page.locator(".town-chat")).toHaveAttribute("data-blur", "1");
  // By night the tint is a faint dark one (the text is white: white on a light tint wouldn't read).
  await open(page, "", "night");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-tone", "night");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-blur", "1");
  await expect.poll(() => back(page)).toMatchObject({ bg: "rgba(8, 12, 24, 0.34)", blur: "none" });
  await say(page, "Hollow", "The park gets quiet after dark.");
  expect(await colorOf(page, ".tc-boss")).toBe(INK.night);
  // Turned off again: gone when you aren't typing, there while you are.
  await page.getByRole("button", { name: "Town settings" }).click();
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-blur", "0");
  expect(await page.evaluate((k) => localStorage.getItem(k), CHAT.backgroundKey)).toBe("0");
  await openTyping(page);
  await expect(page.locator(".town-chat")).toHaveAttribute("data-blur", "1");
  await expect.poll(() => back(page)).toMatchObject({ bg: "rgba(8, 12, 24, 0.34)", blur: "blur(3px)" });
});

test("always on never fades: after the wait, after minutes, with the lines still taking the touches; a line 4 minutes old is still there, and one is gone for good at 5 minutes", { tag: "@phone-only" }, async ({ page }) => {
  // (Eric, Oct 28: "both chat is green, yet it disappears still". The page's clock, so the minutes pass at once.)
  await page.clock.install({ time: new Date(2026, 9, 28, 12, 0, 0) });
  // (The away rule off: these jumps are 5 minutes of no input, which would send the player home; town-afk.spec.ts has that rule.)
  await page.goto(`/town?sky=day&townroom=${room}&townafk=off`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await page.waitForFunction(() => typeof (window as any).__townSay === "function");
  await page.evaluate(() => (window as any).__townChatter(false));
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.always);
  const box = page.locator(".town-chat");
  // (The clock held from here, so each jump below is exactly its length: with time flowing, the clock's own catch-up, running
  // a slow frame's timer as a jump starts, can set the time back when it ends and undo the jump. Software WebGL's frames
  // are slow enough to do it about one run in four.)
  await holdClock(page);
  await say(page, "Hollow", "said at noon", "boss");
  const lg = await rectOf(page, ".tc-log");
  const touchable = () => page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".town-chat"), { x: lg.x + lg.w - 14, y: lg.y + lg.h - 12 });
  for (const [label, jump, remains] of [["after the wait", "00:20", 1], ["a minute on", "01:00", 1], ["four minutes on", "03:00", 1]] as const) {
    await page.clock.fastForward(jump);
    await expect(box, label).toHaveAttribute("data-on", "1");
    await expect(log(page), label).toHaveCSS("opacity", "1");
    await expect(log(page), label).toHaveCSS("visibility", "visible");
    await expect(page.locator(".tc-line"), `${label}: still there`).toHaveCount(remains);
    expect(await touchable(), `${label}: still takes the touches`).toBe(true);
  }
  // (4 minutes 20 s after it was said: still there. A line said now is a new one, and the old one goes at its 5 minutes.)
  await say(page, "Sparky", "said four minutes on", "kid");
  await page.clock.fastForward("00:50");
  await expect(page.locator(".tc-line")).toHaveCount(1);
  await expect(page.locator(".tc-line")).toContainText("said four minutes on");
  await expect(box).toHaveAttribute("data-on", "1");
  await expect(log(page)).toHaveCSS("opacity", "1");
});

test("the chat text follows the town's sky: near-black ink by day, dawn and dusk, white by night, and the names and gray lines in a deeper or a lighter shade of the same colors", { tag: "@phone-only" }, async ({ page }) => {
  const lines = async () => {
    await say(page, "Hollow", "The park gets quiet after dark.", "boss");
    await say(page, "Sparky", "Ooh, sparkly!", "kid");
    await say(page, "Ann", "hello town", "player");
    await say(page, "", "A line only you see.", "system");
  };
  for (const [sky, tone] of [["day", "day"], ["dawn", "day"], ["dusk", "day"], ["night", "night"]] as const) {
    await open(page, "", sky);
    await lines();
    const box = page.locator(".town-chat");
    await expect(box, `${sky}: the tone`).toHaveAttribute("data-tone", tone);
    expect(await colorOf(page, ".tc-boss"), `${sky}: a line's text`).toBe(INK[tone]);
    expect(await colorOf(page, ".tc-time"), `${sky}: the time`).toBe(INK[tone]);
    expect(await colorOf(page, ".tc-boss .tc-name"), `${sky}: a boss's name (gold)`).toBe(GOLD[tone]);
    expect(await colorOf(page, ".tc-kid .tc-name"), `${sky}: a kid's name (mint)`).toBe(MINT[tone]);
    expect(await colorOf(page, ".tc-system"), `${sky}: a gray line`).toBe(GRAY[tone]);
    const c = Number(await page.locator(".tc-player .tc-name").getAttribute("data-c"));
    expect(await colorOf(page, ".tc-player .tc-name"), `${sky}: a player's name, the same palette color's ${tone} shade`).toBe(rgb(NAME_COLORS[c]![tone]));
    expect(await colorOf(page, ".tc-form input", "::placeholder"), `${sky}: the placeholder`).toMatch(tone === "day" ? /^rgba\(29, 31, 36, 0\.6\d*\)$/ : /^rgba\(255, 255, 255, 0\.8\d*\)$/);
    await expect(page.locator(".tc-form input")).toHaveCSS("-webkit-text-fill-color", tone === "day" ? /^rgba\(29, 31, 36, 0\.6\d*\)$/ : /^rgba\(255, 255, 255, 0\.8\d*\)$/); // (a guest's field is greyed)
    // Still nothing behind or round it, in either tone.
    for (const sel of [".town-chat", ".tc-log", ".tc-line", ".tc-name", ".tc-form input"]) await expectBare(page, sel);
  }
});

test("the text's tone flips with the clock when the sky does: ink before 19:30 and white after, ink again from 5:30 (the town's own blend), changing one attribute on the box, once a minute", { tag: "@phone-only" }, async ({ page }) => {
  // The device's clock: just before dusk's blend is half through; the town reads the sky from it (no ?sky=).
  await page.clock.install({ time: new Date(2026, 9, 28, 19, 28, 0) });
  // (?townafk=off: the clock jumps hours, and the away rule would send this idle page home: town/afk.ts.)
  await page.goto(`/town?townafk=off&townroom=${room}`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const box = page.locator(".town-chat");
  await expect(box).toHaveAttribute("data-tone", "day");
  await page.waitForFunction(() => typeof (window as any).__townSay === "function");
  await page.evaluate(() => (window as any).__townChatter(false));
  // (The clock held from here, so each jump is exactly its length: as "always on never fades" says.)
  await holdClock(page);
  await say(page, "Hollow", "The park gets quiet after dark.", "boss");
  expect(await colorOf(page, ".tc-boss"), "ink").toBe(INK.day);
  // It's read about once a minute: three minutes on, past the threshold at 19:30, it is night (one tick, due timers fire once).
  await page.clock.fastForward("03:00");
  await expect(box).toHaveAttribute("data-tone", "night");
  await say(page, "Hollow", "The park gets quiet after dark.", "boss"); // (the first line's minute is long gone)
  expect(await colorOf(page, ".tc-boss"), "white").toBe(INK.night);
  expect(await colorOf(page, ".tc-boss .tc-name")).toBe(GOLD.night);
  // And back to ink in the morning, once dawn's blend is half through (5:30).
  await page.clock.fastForward("09:30:00");
  await expect(box).toHaveAttribute("data-tone", "night"); // (about 5:01: still night)
  await page.clock.fastForward("01:00:00");
  await expect(box).toHaveAttribute("data-tone", "day");
  await say(page, "Hollow", "The park gets quiet after dark.", "boss");
  expect(await colorOf(page, ".tc-boss")).toBe(INK.day);
});

test("press and hold on the box and drag it anywhere on the map; it stays, is remembered, never leaves the map or covers the buttons; a tap on it opens typing and a drag without the hold scrolls the stream: neither is the map's, and neither moves the box", async ({ page }) => {
  await open(page);
  await say(page, "Hollow", "The park gets quiet after dark.");
  await expect(log(page)).toHaveCSS("opacity", "1");
  const map = await rectOf(page, ".town-box");
  const b0 = await rectOf(page, ".town-chat");
  const start = await you(page);
  const cam0 = await page.evaluate(() => (window as any).__townCam().focus as number[]);

  // A plain tap on the box away from its lines opens typing (v4; it was the map's): you don't walk and no card opens, the box stays.
  // (Low in the box, where the map under it is ground or the Colosseum: it would have walked you.)
  const tap = { x: b0.x + b0.w / 2, y: b0.y + b0.h - 60 };
  await page.mouse.click(tap.x, tap.y);
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "1");
  await page.waitForTimeout(700);
  expect(await you(page), "the map didn't see the tap").toBe(start);
  expect(await page.getByRole("dialog").count()).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");
  expectSameBoxes(await rectOf(page, ".town-chat"), b0);
  await settle(page);

  // A drag that starts on the box without the hold, away from its lines, is not the map's (v4; the camera used to look around): the box
  // takes it (a finger scrolls the stream; a mouse drag does nothing), the camera and you stay, typing doesn't open, and the box stays.
  const here = await you(page);
  const free = { x: b0.x + b0.w - 30, y: b0.y + b0.h - 60 };
  {
    // (The press and the first move go to the browser together: on a busy machine a round trip between them outlasted the hold, 400 ms,
    // and the drag became a carry. Nov 16, the desktop's run locally: the box carried to 280, 128.)
    const cdp = await page.context().newCDPSession(page);
    const at = (i: number) => ({ x: free.x + (40 * i) / 6, y: free.y + (120 * i) / 6 });
    const ev = (type: "mousePressed" | "mouseMoved" | "mouseReleased", i: number, buttons: number) =>
      cdp.send("Input.dispatchMouseEvent", { type, ...at(i), button: type === "mouseMoved" && !buttons ? "none" : "left", buttons, clickCount: type === "mouseMoved" ? 0 : 1 });
    await ev("mouseMoved", 0, 0);
    await Promise.all([ev("mousePressed", 0, 1), ev("mouseMoved", 1, 1)]);
    for (let i = 2; i <= 6; i++) await ev("mouseMoved", i, 1);
    await ev("mouseReleased", 6, 0);
    await cdp.detach();
  }
  expectSameBoxes(await rectOf(page, ".town-chat"), b0);
  const cam1 = await page.evaluate(() => (window as any).__townCam().focus as number[]);
  expect(Math.hypot(cam1[0]! - cam0[0]!, cam1[1]! - cam0[1]!), "the camera didn't move: the box took the drag").toBeLessThan(0.05);
  expect(await you(page)).toBe(here);
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");

  // Press and hold, then drag: it goes with the finger (a little right and down), the map doesn't see it.
  await settle(page);
  const walk = await you(page);
  await carry(page, grip(b0), { x: grip(b0).x + 60, y: grip(b0).y + 90 });
  const b1 = await rectOf(page, ".town-chat");
  expect(b1.x - b0.x).toBeCloseTo(60, 0);
  expect(b1.y - b0.y).toBeCloseTo(90, 0);
  expectSameBoxes(b1.w, b0.w);
  expectSameBoxes(b1.h, b0.h);
  await page.waitForTimeout(600);
  expect(await you(page), "a held box isn't a tap on the map").toBe(walk);
  expect(await page.getByRole("dialog").count()).toBe(0);
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), CHAT.storageKey))!)).toEqual({ x: Math.round(b1.x - map.x), y: Math.round(b1.y - map.y) });

  // Dropped over the buttons or off the map: it ends inside the map and clear of them.
  const controls = await rectOf(page, ".town-controls");
  await carry(page, grip(b1), { x: controls.x + controls.w / 2, y: controls.y + controls.h / 2 });
  const b2 = await rectOf(page, ".town-chat");
  expect(meets(b2, controls), "never over the buttons").toBe(false);
  expect(b2.x).toBeGreaterThanOrEqual(map.x);
  expect(b2.y).toBeGreaterThanOrEqual(map.y);
  expect(b2.x + b2.w).toBeLessThanOrEqual(map.x + map.w);
  expect(b2.y + b2.h).toBeLessThanOrEqual(map.y + map.h);
  await carry(page, grip(b2), { x: map.x + 2, y: map.y + 2 });
  const b3 = await rectOf(page, ".town-chat");
  expect(b3.x).toBeGreaterThanOrEqual(map.x);
  expect(b3.y).toBeGreaterThanOrEqual(map.y);

  // It stays where it was dropped, also after a reload (remembered on this device).
  await carry(page, grip(b3), { x: grip(b3).x + 30, y: grip(b3).y + 40 });
  const b4 = await rectOf(page, ".town-chat");
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  near(await rectOf(page, ".town-chat"), b4);
});

test("the edge chips keep off the chat box (always on and new messages, shown or faded) wherever it's put; off, they may use its space", async ({ page }) => {
  // (Signed in, so the box has its field: faded and without one, the box can't be seen, and a press there is the map's.)
  await openSignedIn(page);
  // (The town held still before the chips' own places are read, as it is for the log below: a bot's name tag passing an edge nudges a
  // chip along it by 6 px a step, so a place read while the bots walk can be a nudged one. Dec 4, main 7956f56b: the chip "took its old
  // place back" 18 px off, three steps, against a place read as the bots walked.)
  await page.evaluate(() => (window as any).__townStill());
  await expect.poll(() => page.evaluate(() => ((window as any).__townBots() as { moving: boolean; fading: string | null }[]).filter((b) => b.moving || b.fading).length), { timeout: 30_000 }).toBe(0);
  const quiet = await chips(page);
  expect(quiet.length, "some chips show").toBeGreaterThan(0);
  const box = await rectOf(page, ".town-chat");
  for (const c of quiet) expect(meets(c, box), `${c.name} not under the box`).toBe(false);

  // Put the box over a chip's place: the chip gives way (the box's place is reserved wherever it is), and none is under it.
  // (Some chips lie where the buttons keep the box off: try them in turn.)
  const map = await rectOf(page, ".town-box");
  let proved = false;
  let slid: { name: string; x: number; y: number } | null = null;
  for (let k = 0; k < quiet.length && !proved; k++) {
    const now = await chips(page);
    const target = now[k % now.length]!;
    const was = await rectOf(page, ".town-chat");
    const g = grip(was);
    const want = { x: target.x + target.w / 2, y: target.y + target.h / 2 };
    await carry(page, g, { x: g.x + (want.x - (was.x + was.w / 2)), y: g.y + (want.y - (was.y + was.h / 2)) });
    const moved = await rectOf(page, ".town-chat");
    expect(moved.x).toBeGreaterThanOrEqual(map.x);
    await expect.poll(async () => (await chips(page)).filter((c) => meets(c, moved)).map((c) => c.name), { message: "no chip under the moved box", timeout: 4000 }).toEqual([]);
    if (want.x > moved.x && want.x < moved.x + moved.w && want.y > moved.y && want.y < moved.y + moved.h) {
      const same = (await chips(page)).find((c) => c.name === target.name);
      if (same) expect(Math.hypot(same.x - target.x, same.y - target.y), "that chip slid to a clear spot").toBeGreaterThan(10);
      // (Its own place is where it lay before any box was put over it: an earlier try may already have nudged it.)
      const own = quiet.find((c) => c.name === target.name) ?? target;
      slid = { name: target.name, x: own.x, y: own.y };
      proved = true;
    }
  }
  expect(proved, "the box lay over a chip's old place, and the chip gave way").toBe(true);
  expect(slid).not.toBeNull();

  // A chip by the box never jumps when the log appears or fades (new messages: the box shows with a message and fades after the
  // wait): its place is reserved always. (Only the chips round the box
  // are compared, and a slide of a step or two is let go: a boss's or bot's name tag passing an edge nudges a chip by `chipSlideStep`
  // (6 px) now and then. A chip let back under the box would jump at least its radius, 27 px, as the box was put over its place.)
  const moved = await rectOf(page, ".town-chat");
  const round = { x: moved.x - 90, y: moved.y - 90, w: moved.w + 180, h: moved.h + 180 };
  const byTheBox = async () => (await chips(page)).filter((c) => meets(c, round));
  const stay = (a: Awaited<ReturnType<typeof chips>>, b: Awaited<ReturnType<typeof chips>>, when: string) => {
    for (const c of a) {
      const d = b.find((o) => o.name === c.name);
      if (d) expect(Math.hypot(c.x - d.x, c.y - d.y), `${c.name} stays put ${when}`).toBeLessThan(15);
    }
  };
  // (The town held still first: no bot sets off, and the walks under way end. A bot walking by an edge chip pushes it along the
  // edge by its name tag, by as many steps as the tag is wide: main run 1171, Crumb's tag took Wrangler's chip 24-30 px down
  // the left edge as the log faded. What's measured here is the log, not the walkers.)
  await page.evaluate(() => (window as any).__townStill());
  await expect.poll(() => page.evaluate(() => ((window as any).__townBots() as { moving: boolean; fading: string | null }[]).filter((b) => b.moving || b.fading).length), { timeout: 30_000 }).toBe(0);
  await goMode(page, "new");
  await page.waitForTimeout(300);
  const before = await byTheBox();
  expect(before.length, "a chip lies by the box").toBeGreaterThan(0);
  await say(page, "Hollow", "The park gets quiet after dark.");
  await expect(log(page)).toHaveCSS("opacity", "1");
  await page.waitForTimeout(300);
  stay(before, await byTheBox(), "as the log appears");
  await expect(log(page)).not.toHaveCSS("opacity", "1", { timeout: 15_000 }); // (the fade begins)
  const fading = await byTheBox();
  await expect(log(page)).toHaveCSS("opacity", "0", { timeout: 3000 });
  stay(fading, await byTheBox(), "as the log fades");

  // Off: no box, and the chips may use its space: the chip that gave way comes back to its own place.
  await goMode(page, "off");
  await expect(page.locator(".town-chat")).toBeHidden();
  await expect.poll(async () => {
    const c = (await chips(page)).find((o) => o.name === slid!.name);
    return c ? Math.hypot(c.x - slid!.x, c.y - slid!.y) : 999;
  }, { message: "the chip took its old place back", timeout: 5000 }).toBeLessThan(15);
});

test("the keyboard opening doesn't resize or move the town: while the typing line has focus the screen keeps its height and follows the visual viewport", { tag: "@phone-only" }, async ({ page }) => {
  await openSignedIn(page);
  const screen = page.locator(".town-screen");
  const field = page.locator(".tc-form input");
  const cv0 = await rectOf(page, "canvas.town-canvas");
  await openTyping(page);
  await expect(field).toBeFocused();
  await expect(screen).toHaveAttribute("style", /height: \d+(\.\d+)?px/);
  // (A browser that pans the page to show the field: the visual viewport's offset, stood in for here.)
  await page.evaluate(() => {
    const vv = window.visualViewport!;
    Object.defineProperty(vv, "offsetTop", { get: () => 120, configurable: true });
    vv.dispatchEvent(new Event("scroll"));
  });
  await expect(screen).toHaveAttribute("style", /translate3d\(0px, 120px, 0(px)?\)/);
  const cv1 = await rectOf(page, "canvas.town-canvas");
  expectSameBoxes([cv1.w, cv1.h], [cv0.w, cv0.h], "the map's box is the same size");
  await page.evaluate(() => delete (window.visualViewport as any).offsetTop);
  await page.locator("canvas.town-canvas").click({ position: { x: 5, y: 300 } }); // (a tap on the map: the keyboard closes)
  await expect(field).not.toBeFocused();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");
  await expect(screen).not.toHaveAttribute("style", /height|transform/);
  expectSameBoxes(await rectOf(page, "canvas.town-canvas"), cv0);
});

/**
 * Every shop as you walk in on a phone (Dec 24, layout finding 137): the chat box lay over the Shopkeeper, so a tap on him opened typing.
 * The room is drawn lower by what he needs (ShopRoom.tsx, `lowerView`): he and his tag are under the box, your pawn and the way out are
 * on the screen and off the keys at each phone size, the real tap walks you to his card, and the view never jumps on the way.
 */
const PHONES = [[320, 568], [360, 640], [440, 786], [390, 664]] as const;
for (const homes of [["tiger", "gardener", "alfil"], ["bigboy", "hollow", "pig"], ["gingerbread", "folio", "smudgy"], ["clown", "grex"], ["sawyer", "hopper", "moo"]])
  test(`the Shopkeeper stands clear of the chat box as you walk in, and a tap on him walks you to him, on every phone: ${homes.join(", ")}`, { tag: "@phone-only" }, async ({ page: p }) => {
    test.setTimeout(150_000);
    await p.setViewportSize({ width: 390, height: 664 });
    await enterTown(p, `/town?sky=day&debug&townroom=${room}`);
    const shop = p.locator("canvas.town-shop-canvas");
    for (const home of homes) {
      const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) });
      await tapInTown(p, "home", home, door);
      await door.getByRole("button", { name: "Go in" }).click();
      await expect(shop).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
      for (const [width, height] of PHONES) {
        const where = `${home}, ${width} x ${height}`;
        await p.setViewportSize({ width, height });
        await expect.poll(() => shop.evaluate((cv) => cv.getBoundingClientRect().width), { message: where }).toBeCloseTo(width, 0);
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        // (On a slow machine the room may not have drawn him yet: Dec 31.)
        await expect.poll(() => p.evaluate(() => !!(window as any).__shopCam().keeper), { message: `the Shopkeeper is drawn (${where})` }).toBe(true);
        const at = await p.evaluate(() => {
          const w = window as any;
          const map = document.querySelector("canvas.town-shop-canvas")!.getBoundingClientRect();
          const box = (q: string) => document.querySelector(q)!.getBoundingClientRect();
          return { chat: box(".town-chat").bottom - map.top, keeper: w.__shopCam().keeper as { hy: number }, foot: w.__shopRide().foot as [number, number], keys: { x: box(".town-key").left - map.left, y: box(".town-controls").top - map.top }, door: w.__shopAt("pic", "out"), h: map.height };
        });
        expect(phoneChatFoot(at.h), `the room's idea of the box's foot (${where})`).toBeCloseTo(at.chat, 0);
        // (His tag's pill is 21 px tall over his head.)
        expect(at.keeper.hy - 21, `his tag's top is under the chat box (${where})`).toBeGreaterThanOrEqual(at.chat);
        expect(at.foot[1] < at.keys.y || at.foot[0] + 24 < at.keys.x, `your pawn is off the keys (${where}: ${JSON.stringify(at)})`).toBe(true);
        expect(at.door, `the way out is on the screen (${where})`).not.toBeNull();
      }
      // (Two apps on one screen, a very short window: he may not fit under the box, but your pawn never leaves the bottom, Dec 24.)
      for (const [width, height] of [[360, 400], [412, 420]] as const) {
        const where = `${home}, ${width} x ${height}`;
        await p.setViewportSize({ width, height });
        await expect.poll(() => shop.evaluate((cv) => cv.getBoundingClientRect().width), { message: where }).toBeCloseTo(width, 0);
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const at = await p.evaluate(() => ({ foot: (window as any).__shopRide().foot[1] as number, h: document.querySelector("canvas.town-shop-canvas")!.getBoundingClientRect().height }));
        expect(at.foot, `your feet are above the bottom edge (${where})`).toBeLessThanOrEqual(at.h - 5);
      }
      await p.setViewportSize({ width: 390, height: 664 });
      await expect.poll(() => shop.evaluate((cv) => cv.getBoundingClientRect().width)).toBeCloseTo(390, 0);
      // His tap, as a finger makes it: what's on top there is the room, not the chat.
      const map = (await shop.boundingBox())!;
      const tapHim = async () => {
        const b = await p.evaluate(() => (window as any).__shopCam().keeper as { x0: number; x1: number; hy: number; y1: number });
        await p.touchscreen.tap(map.x + (b.x0 + b.x1) / 2, map.y + (b.hy + b.y1) / 2);
      };
      const from = (await shop.getAttribute("data-you"))!;
      await p.evaluate(() => {
        const w = window as any;
        w.__lows = [];
        const look = (at: number) => (w.__lows.push([at, w.__shopCam?.()?.low ?? 0]), (w.__lowRaf = requestAnimationFrame(look)));
        w.__lowRaf = requestAnimationFrame(look);
      });
      await tapHim();
      const card = p.getByRole("dialog", { name: "Shopkeeper", exact: true });
      // (Grex's forklift can roll into your way, and you stop: a second tap goes round it, as in shop.spec.ts. A tap that never set you off fails.)
      if (home === "grex" && !(await card.waitFor({ timeout: 10_000 }).then(() => true, () => false))) {
        await expect(shop, "the tap set you off").not.toHaveAttribute("data-you", from);
        await tapHim();
      }
      await expect(card, `his card, in ${home}`).toBeVisible({ timeout: 15_000 });
      await expect(p.locator(".town-chat"), `typing never opened, in ${home}`).toHaveAttribute("data-typing", "0");
      const lows = await p.evaluate(() => (cancelAnimationFrame((window as any).__lowRaf), (window as any).__lows as [ms: number, low: number][]));
      // (By the time each frame took: a slow one covers more of the walk. Measured Dec 24: 0.24 at most; a jump of it all is 1 or more.)
      const pace = lows.slice(1).map(([ms, low], k) => Math.abs(low - lows[k]![1]) / Math.max(16, ms - lows[k]![0]));
      expect(Math.max(...pace), `the view eases back, never jumps (px a ms), in ${home}`).toBeLessThan(0.5);
      expect(lows.at(-1)![1], `the view is where it always was at the counter, in ${home}`).toBe(0);
      await p.getByRole("button", { name: "Back", exact: true }).click();
      await expect(shop).toHaveCount(0, { timeout: 15_000 });
    }
  });

test("a shop's view isn't lowered for the chat where the Shopkeeper stands beside it: an upright tablet's window, and a laptop's and a big one's in Babur's shop", async ({ page: p }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's windows");
  await p.setViewportSize({ width: 1366, height: 768 });
  await enterTown(p, `/town?sky=day&debug&townroom=${room}`);
  const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) });
  await tapInTown(p, "home", "tiger", door);
  await door.getByRole("button", { name: "Go in" }).click();
  const shop = p.locator("canvas.town-shop-canvas");
  await expect(shop).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  for (const [width, height, map] of [[768, 1024, 768], [1536, 730, 984], [1886, 959, 1334]] as const) {
    await p.setViewportSize({ width, height });
    await expect.poll(() => shop.evaluate((cv) => Math.round(cv.getBoundingClientRect().width)), { message: `${width} x ${height}` }).toBe(map);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await p.evaluate(() => (window as any).__shopCam().low), `${width} x ${height}`).toBe(0);
  }
});

test("a shop drawn without the world engine keeps its back while the view rests, and draws it again when only the lowering for the chat changes", { tag: "@phone-only" }, async ({ page: p }) => {
  // (The one thing that moves the view with the camera still: this browser's answer on whether the chat is laid out as a computer's.)
  await p.addInitScript((query) => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => {
      const m = real(q);
      if (q.replace(/\s/g, "").includes(query.replace(/\s/g, ""))) Object.defineProperty(m, "matches", { get: () => (window as any).__computerChat ?? false });
      return m;
    };
  }, CHAT.computerQuery);
  await p.setViewportSize({ width: 390, height: 664 });
  await enterTown(p, `/town?engine=old&sky=day&debug&townroom=${room}`);
  const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) });
  await tapInTown(p, "home", "tiger", door);
  await door.getByRole("button", { name: "Go in" }).click();
  await expect(p.locator("canvas.town-shop-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const now = () => p.evaluate(() => ({ ...((window as any).__shopStill() as { drawn: number; made: number }), low: (window as any).__shopCam().low as number, focus: String((window as any).__shopCam().focus) }));
  const rests = async (made: number) => {
    await expect.poll(async () => (await now()).made, { message: "the back is kept" }).toBeGreaterThan(made);
    const { drawn } = await now();
    await expect.poll(async () => (await now()).drawn, { message: "and drawn from" }).toBeGreaterThan(drawn + 3);
    return now();
  };
  const lowered = await rests(0);
  expect(lowered.low).toBeGreaterThan(50);
  await p.evaluate(() => ((window as any).__computerChat = true));
  await expect.poll(async () => (await now()).low).toBe(0);
  const plain = await rests(lowered.made);
  expect(plain.focus, "the camera stood still").toBe(lowered.focus);
});

/**
 * The same on a computer (Dec 28): in most shops he stood fully under the 500 px box in a laptop's window, so a click on him opened typing. A room far
 * to the left (Hollow's), one drawn high (Wrangler's), Moo & Moon's and Folio's, at the windows from 900 px to a big one, where he's beside the box
 * and the room stays as it was.
 */
const WINDOWS = [[900, 700], [1024, 768], [1366, 768], [1536, 730], [1886, 959]] as const;
for (const home of ["hollow", "pig", "moo", "folio"])
  test(`the Shopkeeper stands clear of the chat box as you walk in, and a click on him walks you to him, on a computer: ${home}`, async ({ page: p }) => {
    test.skip(test.info().project.name !== "desktop", "a computer's windows");
    test.setTimeout(120_000);
    await p.setViewportSize({ width: 1366, height: 768 });
    await enterTown(p, `/town?sky=day&debug&townroom=${room}`);
    const shop = p.locator("canvas.town-shop-canvas");
    const door = p.locator(".town-card[role=dialog]").filter({ has: p.getByRole("button", { name: "Go in" }) });
    await tapInTown(p, "home", home, door);
    await door.getByRole("button", { name: "Go in" }).click();
    await expect(shop).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
    const look = () =>
      p.evaluate(() => {
        const w = window as any;
        const map = document.querySelector("canvas.town-shop-canvas")!.getBoundingClientRect();
        const chat = document.querySelector(".town-chat")!.getBoundingClientRect();
        const cam = w.__shopCam();
        return { x: map.left, y: map.top, w: map.width, h: map.height, framed: !!document.querySelector(".town-screen.in-frame"), chat: { right: chat.right - map.left, bottom: chat.bottom - map.top }, keeper: cam.keeper as { x0: number; x1: number; hy: number; y1: number }, low: cam.low as number, foot: w.__shopRide().foot[1] as number };
      });
    for (const [width, height] of WINDOWS) {
      const where = `${home}, ${width} x ${height}`;
      await p.setViewportSize({ width, height });
      await expect.poll(async () => { const a = await look(); return Math.abs(a.y + a.h - height) < 2 && a.w <= width; }, { message: where }).toBe(true);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const at = await look();
      expect(computerChatFoot(at.h, at.framed), `the room's idea of the box's foot (${where})`).toBeCloseTo(at.chat.bottom, 0);
      expect(at.chat.right, `and of its right edge (${where})`).toBeLessThanOrEqual(COMPUTER_CHAT_RIGHT);
      const middle = (at.keeper.x0 + at.keeper.x1) / 2;
      // (His tag's pill is 21 px tall over his head.)
      if (middle - 45 < at.chat.right) expect(at.keeper.hy - 21, `his tag's top is under the chat box (${where})`).toBeGreaterThanOrEqual(at.chat.bottom);
      else expect(at.low, `beside the box, the room is where it always was (${where})`).toBe(0);
      expect(at.foot, `your feet are above the bottom edge (${where})`).toBeLessThanOrEqual(at.h - 5);
    }
    await p.setViewportSize({ width: 1536, height: 730 });
    await expect.poll(async () => { const a = await look(); return Math.abs(a.y + a.h - 730) < 2 && a.w < 1100; }).toBe(true);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const b = await look();
    await p.mouse.click(b.x + (b.keeper.x0 + b.keeper.x1) / 2, b.y + (b.keeper.hy + b.keeper.y1) / 2);
    await expect(p.getByRole("dialog", { name: "Shopkeeper", exact: true }), `his card, in ${home}`).toBeVisible({ timeout: 15_000 });
    await expect(p.locator(".town-chat"), `typing never opened, in ${home}`).toHaveAttribute("data-typing", "0");
    expect((await look()).low, `the view is where it always was at the counter, in ${home}`).toBe(0);
  });
