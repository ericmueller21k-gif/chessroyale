import { devices, expect, request as apiRequest, type Browser, type Page, type Request } from "@playwright/test";
import { CHAT, tooSoonText } from "../packages/app/src/town/chat.ts";
import { NAME_COLORS } from "../packages/app/src/town/names.ts";
import { CHAT_MOD, TOWN_CHAT } from "@chessroyale/core";
import { asServerAdmin, asSignedIn, chatOnFor, test, townLetGo, readsProfile, expectSameBoxes, settled } from "./helpers.ts";

/**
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

/** This run's mark in the messages it sends (players in other tests share the room). */
const run = Date.now().toString(36).slice(-5);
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
/** The private "Sorry…" or refusal lines (gray system lines only you see). */
const hush = (p: Page) => p.locator(".tc-line.tc-system");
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
 * The other players' towns in this browser (Bo's, a guest's) are held while it loads, then let go: every page here shares one software
 * GPU, and two towns drawing every frame starve a third's loading uploads (Nov 16, #747's red: the guest's town took 20 to 26 s on a
 * quiet machine, on main as on the branch, and over 40 s on CI beside another worker's town; held, 6 s).
 * A bystander's town (`another`) stays held once it has loaded: nothing of it but its chat is looked at, and three towns drawing every
 * frame made every step of a three-player test take 2 s and a click up to 10 (main e293eae6, the name menu's test at its 180 s limit on
 * both tries, 2.9 min when it passed).
 */
async function open(page: Page, query = "", sky = "day") {
  const others = (page.context().browser()?.contexts() ?? []).flatMap((c) => c.pages()).filter((p) => p !== page && !p.isClosed());
  await Promise.all(others.map((p) => p.evaluate(() => (window as any).__townHold?.(true)).catch(() => undefined)));
  try {
    await page.goto(`/town?sky=${sky}&townroom=${room}${query}`);
    await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  } finally {
    await Promise.all(others.filter((p) => !bystanders.has(p)).map(townLetGo));
  }
  await page.waitForFunction(() => typeof (window as any).__townSay === "function");
  await page.evaluate(() => (window as any).__townChatter(false));
  if (bystanders.has(page)) await page.evaluate(() => (window as any).__townHold(true));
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

/** The pages `another` opened: other players there for the chat alone, whose towns `open` holds once loaded. */
const bystanders = new WeakSet<Page>();
/** Another player on a device like this project's (a phone or a computer): a bystander, its town held once open (`open`). */
async function another(browser: Browser, phone: boolean) {
  const ctx = await browser.newContext(phone ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  bystanders.add(p);
  return p;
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
/** The two chat bubbles' fills in the header's icon (top, bottom). */
const bubbleFills = (p: Page) => p.locator("button.tc-mode .tc-bub").evaluateAll((els) => els.map((e) => getComputedStyle(e).fill));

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

/** Holds the page's clock (installed before the page opened) a second from now; on a starved runner that second can pass before the call lands: again. */
async function holdClock(p: Page) {
  for (let n = 0; ; n++) {
    try {
      return await p.clock.pauseAt(await p.evaluate(() => Date.now() + 1000));
    } catch (e) {
      if (n >= 4 || !String(e).includes("to the past")) throw e;
    }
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

test("a tap on the box anywhere but a player's name opens typing: the blur behind the box and the typing line at its foot, nothing moves, the box doesn't change; Escape and a press on the map close it; a tap on a name opens its menu instead (on its text, typing); the map under the box gets no touch", async ({ page }) => {
  // (A guest: no players' lines come in to count and to shift the box's lines under the test; its typing line is greyed, which opens just the same.)
  await open(page);
  await say(page, "Hollow", "The park gets quiet after dark.");
  await say(page, "Sparky", "Ooh, sparkly!", "kid");
  await say(page, "Ann", "please check this line", "player");
  const lines = page.locator(".tc-line");
  await expect(lines).toHaveCount(3);
  const box = page.locator(".town-chat");
  const field = page.locator(".tc-form input");
  // (The lines' web font first: it swaps in when it has loaded, widening the lines, which isn't the typing line moving them. Nov 6, CI:
  // two lines 154 and 184 px wide before the tap, 162 and 191 after, in the same places.)
  await page.evaluate(async () => {
    document.body.getBoundingClientRect();
    await document.fonts.ready;
  });
  const b0 = await rectOf(page, ".town-chat");
  const rects = () => page.locator(".tc-line").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }));
  const before = await rects();
  const kidR = await rectOf(page, ".tc-kid");
  const mid = (r: Box) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const pointOf = (p: { x: number; y: number }) => page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y)!; return e.tagName === "CANVAS" ? "canvas" : e.closest(".town-chat") ? "the box" : e.className; }, p);
  // While the box shows it takes every touch on its own area, the empty part too (Eric's design): the map under it gets none.
  const lg = await rectOf(page, ".tc-log");
  expect(await pointOf(empty(lg)), "the empty box takes the pointer").toBe("the box");
  expect(await pointOf(mid(kidR))).toBe("the box");
  const start = await you(page);
  const dialogs = await page.getByRole("dialog").count();

  // Nothing to begin with: no blur, no typing line.
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect(field).toBeHidden();

  // A tap on the box's empty part: the blur and the typing line at the foot; no line moved, the box didn't change; no "Say something…".
  await tapAt(page, empty(lg).x, empty(lg).y);
  await expect(box).toHaveAttribute("data-typing", "1");
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect(field).toBeVisible();
  expect(await page.getByPlaceholder(/say something/i).count()).toBe(0);
  expect(await page.locator("body").innerText()).not.toMatch(/say something/i);
  const f = await rectOf(page, ".tc-form");
  expect(f.y + f.h, "the typing line is at the box's foot").toBeLessThanOrEqual(b0.y + b0.h + 1);
  expect(f.y).toBeGreaterThan(b0.y + b0.h / 2);
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the box keeps its place and size");
  expectSameBoxes(await rects(), before, "the typing line appearing moved no line");
  // The background is one rounded rectangle behind the whole box, the stream and the typing line together, with a slight blur and a faint light tint by day.
  // (The tint eases in over 160 ms: wait for it, then read it.)
  await expect(page.locator(".tc-back")).toHaveCSS("background-color", /^rgba\(255, 255, 255, 0\.(1\d*|2\d*|3\d*)\)$/);
  const back = await page.locator(".tc-back").evaluate((el) => { const c = getComputedStyle(el); const r = el.getBoundingClientRect(); return { bg: c.backgroundColor, blur: c.backdropFilter || (c as any).webkitBackdropFilter, radius: parseFloat(c.borderTopLeftRadius), rect: [r.left, r.top, r.width, r.height] }; });
  expect(back.blur, "a slight blur").toMatch(/^blur\((\d|\d\.\d+)px\)$/);
  expect(parseFloat(back.blur.slice(5)), "very slight").toBeLessThanOrEqual(4);
  expect(back.bg, "a faint light tint by day").toMatch(/^rgba\(255, 255, 255, 0\.(1\d*|2\d*|3\d*)\)$/);
  expect(back.radius, "rounded").toBeGreaterThanOrEqual(4);
  expectSameBoxes(back.rect, [b0.x, b0.y, b0.w, b0.h], "behind the whole box");
  // (The map under the box didn't see the tap: no walk, no card.)
  expect(await you(page)).toBe(start);
  expect(await page.getByRole("dialog").count()).toBe(dialogs);

  // Escape (a computer's way) closes it: the line hides, the blur goes.
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect(field).toBeHidden();
  await expect(log(page), "the box is still there (always on)").toHaveCSS("opacity", "1");
  // A tap on a kid's line opens it like anywhere on the box; a press on the map closes it (the phone's way).
  await tapAt(page, mid(kidR).x, mid(kidR).y);
  await expect(box).toHaveAttribute("data-typing", "1");
  const map = await rectOf(page, ".town-box");
  await page.mouse.click(map.x + map.w - 60, map.y + map.h - 120);
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(field).toBeHidden();
  await settle(page);
  const here = await you(page);
  // (That press walked you to the map's square, and may have opened a card, if a figure stood there: count the cards from here.)
  const cards = await page.getByRole("dialog").count();

  // A tap on a player's name is its menu's (listed by the test hook), not typing's; on its text, typing's.
  const mine = page.locator(".tc-player").last();
  await mine.locator(".tc-name").click();
  await expect.poll(() => page.evaluate(() => (window as any).__townTapped ?? [])).toEqual(["please check this line"]);
  await expect(box).toHaveAttribute("data-typing", "0");
  const mr = await rectOf(page, ".tc-player");
  await tapAt(page, mr.x + mr.w - 8, mr.y + 6); // (its text, away from the name)
  await expect(box).toHaveAttribute("data-typing", "1");
  expect(await page.evaluate(() => (window as any).__townTapped), "a tap on its text isn't a name's").toEqual(["please check this line"]);
  await page.waitForTimeout(700);
  expect(await you(page), "the map didn't see these").toBe(here);
  expect(await page.getByRole("dialog").count(), "no card opened by these taps").toBe(cards);
});

test("a tap on the box opens a focused typing line for a signed-in player: no placeholder; your words stay when Escape or a press on the map closes it; Enter sends and closes it (the blur and the keyboard go)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(90_000);
  await openSignedIn(page);
  const box = page.locator(".town-chat");
  const field = page.locator(".tc-form input");
  const b0 = await rectOf(page, ".town-chat");
  await expect(field).toBeHidden();
  await expect(field).not.toHaveAttribute("placeholder", /./);
  await openTyping(page);
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect(field).toBeVisible();
  await expect(field).toBeEnabled();
  await expect(field, "focused: the keyboard opens on a phone, the cursor goes in on a computer").toBeFocused();
  await expect(field, "no \"Say something…\", no placeholder at all").not.toHaveAttribute("placeholder", /./);
  expect(await page.getByPlaceholder(/say something/i).count()).toBe(0);
  // Words stay when it closes: Escape closes it (the line hides, the keyboard and the blur go); the next tap has them back.
  await page.keyboard.type("half a thought");
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect(field).toBeHidden();
  await expect(field).not.toBeFocused();
  await openTyping(page);
  await expect(field).toHaveValue("half a thought");
  await expect(field).toBeFocused();
  // A press on the map closes it too (the phone's way): the keyboard goes, the words stay.
  const map = await rectOf(page, ".town-box");
  await page.mouse.click(map.x + map.w - 60, map.y + map.h - 120);
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(field).not.toBeFocused();
  await openTyping(page);
  await expect(field).toHaveValue("half a thought");
  // Enter sends: your line comes back in the log as a player's, the field empties, typing closes (the line hides, the keyboard and the blur go).
  await field.fill(`typed with a tap ${run}`);
  await field.press("Enter");
  await expect(lineOf(page, `typed with a tap ${run}`)).toHaveCount(1, { timeout: 15_000 });
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect(field).toHaveValue("");
  await expect(field).toBeHidden();
  await expect(field).not.toBeFocused();
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the box didn't change");
});

test("new messages: the same box as always on that fades: the lines show when a message comes and fade after the wait; a faded box takes no taps (the map's) and keeps its place and size; the next message brings back only the new ones; a tap while the lines show opens typing and is \"high text\" (every line, no fade, scrollable) until you finish, and the icon stays one bubble green", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  // (A guest: no players' lines come in to count among the test's own, and its typing line is greyed, which is enough to see it open.)
  await open(page);
  const box = page.locator(".town-chat");
  const b0 = await rectOf(page, ".town-chat");
  const lg0 = await rectOf(page, ".tc-log");
  const bubbles0 = await bubbleFills(page); // (always on: both bubbles green)
  await goMode(page, "new");
  const bubblesNew = await bubbleFills(page);
  expect(bubblesNew[0], "new messages: the top bubble green").toBe(bubbles0[0]);
  expect(bubblesNew[1], "new messages: the bottom bubble gray").not.toBe(bubbles0[1]);
  // Nothing said yet: nothing shows, and it takes no touches (the map's); the box is where it was.
  await expect(log(page)).toHaveCSS("opacity", "0");
  await expect(box).toHaveAttribute("data-on", "0");
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the same place and size, faded");
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, { x: lg0.x + lg0.w - 14, y: lg0.y + lg0.h - 12 }), "a faded box takes no taps: the map's").toBe("CANVAS");

  await say(page, "Hollow", "first thing said", "boss");
  await say(page, "Glim", "second thing said", "kid");
  const said = Date.now();
  await expect(log(page)).toHaveCSS("opacity", "1");
  await expect(box).toHaveAttribute("data-on", "1");
  // The stream is the one always on has (same place, same size: new messages differs only in that it fades), the typing line not showing.
  expectSameBoxes(await rectOf(page, ".tc-log"), lg0, "the same stream as always on's");
  await expect(page.locator(".tc-form input")).toBeHidden();
  // It fades `fadeAfterMs` after the last message, not before (its lines are still kept). (2.5 s before it fades, counted from the
  // message: the checks above take longer on a slow page.)
  await page.waitForTimeout(Math.max(0, CHAT.fadeAfterMs - 2500 - (Date.now() - said)));
  await expect(log(page)).toHaveCSS("opacity", "1");
  await expect(log(page)).toHaveCSS("opacity", "0", { timeout: 15_000 });
  expect(Date.now() - said, "not before the wait").toBeGreaterThanOrEqual(CHAT.fadeAfterMs);
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the same place and size, faded");
  const gone = await rectOf(page, ".tc-line");
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, { x: gone.x + 20, y: gone.y + gone.h / 2 }), "a faded line takes no taps: the map's").toBe("CANVAS");

  // The next message brings the box back with only what's new; the faded lines wait.
  await say(page, "Sparky", "something new now", "kid");
  await expect(log(page)).toHaveCSS("opacity", "1");
  await expect(page.locator(".tc-line")).toHaveCount(1);
  await expect(page.locator(".tc-line")).toHaveText(/Sparky: something new now$/);
  expectSameBoxes(await rectOf(page, ".town-chat"), b0);

  // A tap while the lines show opens typing, and the box is "high text" until you finish: every line of the last 5 minutes comes back (the
  // faded ones too), nothing fades (not after the wait), it scrolls; the icon doesn't change (one bubble green: it's a temporary thing).
  const only = await rectOf(page, ".tc-line");
  await tapAt(page, only.x + only.w - 8, only.y + 6);
  await expect(box).toHaveAttribute("data-typing", "1");
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect(page.locator(".tc-form input")).toBeVisible();
  await expect(page.locator(".tc-line")).toHaveCount(3);
  await expect(page.locator(".tc-line").first()).toHaveText(/Hollow: first thing said$/);
  await expect(page.locator(".tc-line").last()).toHaveText(/Sparky: something new now$/);
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the box doesn't change");
  expect(await bubbleFills(page), "the icon stays as it was: one bubble green").toEqual(bubblesNew);
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.new);
  await page.evaluate(() => { for (let i = 1; i <= 20; i++) (window as any).__townSay("Tex", `more ${i}`, "kid"); });
  await expect(page.locator(".tc-line")).toHaveCount(23);
  expect((await scrollOf(page)).room, "scrollable").toBeGreaterThan(50);
  await page.waitForTimeout(CHAT.fadeAfterMs + 2500);
  await expect(log(page), "no fade while you're typing").toHaveCSS("opacity", "1");
  await expect(box).toHaveAttribute("data-on", "1");
  await expect(page.locator(".tc-line")).toHaveCount(23);
  // Finished (Escape): back to new messages: it fades after the wait, as usual (the lines stay in it as it fades: nothing jumps).
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect(log(page)).toHaveCSS("opacity", "0", { timeout: CHAT.fadeAfterMs + 6000 });
  await expect(page.locator(".tc-line")).toHaveCount(23);
  expect(await bubbleFills(page)).toEqual(bubblesNew);
  // The next message after the fade shows only itself again.
  await say(page, "Chip", "after the fade", "kid");
  await expect(page.locator(".tc-line")).toHaveCount(1);
  await expect(log(page)).toHaveCSS("opacity", "1");
  // A tap on a player's name is the menu's (listed by the hook), not typing: the older lines stay faded and typing stays shut.
  await say(page, "Ann", "check this line", "player");
  await page.locator(".tc-player .tc-name").click();
  await expect.poll(() => page.evaluate(() => (window as any).__townTapped ?? [])).toEqual(["check this line"]);
  await expect(page.locator(".tc-line")).toHaveCount(2);
  await expect(box).toHaveAttribute("data-typing", "0");
});

test("new messages: sending from it works while the lines show (the tap opens typing, Enter sends, and finishing by sending puts it back to fading)", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  await openSignedIn(page);
  await goMode(page, "new");
  // (Signed in: other tests' players' lines may come in too, so only this test's own line is counted.)
  await say(page, "Hollow", "something to show the box", "boss");
  const box = page.locator(".town-chat");
  await expect(box).toHaveAttribute("data-on", "1");
  await send(page, `from new messages ${run}`);
  await expect(lineOf(page, `from new messages ${run}`)).toHaveCount(1, { timeout: 15_000 });
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(box).toHaveAttribute("data-blur", "0");
  await expect(page.locator(".tc-form input")).toBeHidden();
  await expect(log(page)).toHaveCSS("opacity", "0", { timeout: CHAT.fadeAfterMs + 20_000 });
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.new);
});

test("the header's chat icon cycles always on, new messages only, off (both bubbles green, then just the top one, then both gray) and the gear's sheet sets the mode; off shows no box and no field, and the lines that came meanwhile show when it's on again; the mode is remembered; the icons never cover the back button", async ({ page }) => {
  await open(page);
  const ic = await rectOf(page, "button.tc-mode");
  const gear = await rectOf(page, 'button[aria-label="Town settings"]');
  expect(gear.x, "the gear is the last").toBeGreaterThan(ic.x);
  if (test.info().project.name === "phone") {
    // On the bar's line, right of the back button, the gear at the right end (since Nov 22 the title is for screen readers only, and
    // home's Quests, Shop & crates and Friends sit between the chat icon and the gear).
    const back = await rectOf(page, ".town-back");
    const bar = await rectOf(page, ".town-bar");
    expect(meets(ic, back) || meets(gear, back), "the icons don't cover the back button").toBe(false);
    expect(ic.x, "right of the back button").toBeGreaterThan(back.x + back.w);
    expect(gear.x + gear.w, "at the right end").toBeGreaterThan(bar.x + bar.w - 24);
    for (const r of [ic, gear]) expect(Math.abs(r.y + r.h / 2 - (back.y + back.h / 2)), "on the back button's line").toBeLessThan(6);
  } else {
    // A computer (Nov 7, no bar): under "TOWN" in the right column's top slot, on one line, never over it.
    const town = await rectOf(page, ".rc-slot .rc-h");
    for (const r of [ic, gear]) expect(r.y, "under TOWN").toBeGreaterThanOrEqual(town.y + town.h);
    expect(Math.abs(ic.y + ic.h / 2 - (gear.y + gear.h / 2)), "on one line").toBeLessThan(1);
  }

  // Its two bubbles' colors, by mode (the green is the game's "good").
  const probe = page.locator("body");
  const green = await probe.evaluate(() => { const d = document.createElement("i"); d.style.color = "var(--good)"; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  const bubbles = () => page.locator("button.tc-mode .tc-bub").evaluateAll((els) => els.map((e) => getComputedStyle(e).fill));
  const tops = async () => { const [t, b] = await bubbles(); return { top: t === green ? "green" : "gray", bottom: b === green ? "green" : "gray", same: t === b }; };
  // (Eric, Oct 28: "make both icons green for the always on chat option, then just one for the middle option".)
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.always);
  expect(await tops(), "always on: both bubbles green").toMatchObject({ top: "green", bottom: "green", same: true });
  await icon(page).click();
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.new);
  expect(await tops(), "new messages: the top bubble green, the bottom gray").toMatchObject({ top: "green", bottom: "gray", same: false });
  await icon(page).click();
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.off);
  expect(await tops(), "off: both gray").toMatchObject({ top: "gray", bottom: "gray", same: true });
  // Off: no box, no field. The lines still arrive.
  await expect(page.locator(".town-chat")).toBeHidden();
  await expect(page.locator(".tc-form input")).toBeHidden();
  await expect(page.locator(".tc-line")).toHaveCount(0);
  await say(page, "Hollow", "said while the chat was off", "boss");
  await say(page, "Sparky", "and this too", "kid");
  await expect(page.locator(".town-chat")).toBeHidden();
  // A tap round again: always on, with the lines that came meanwhile (the last minute).
  await icon(page).click();
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.always);
  await expect(page.locator(".tc-line")).toHaveCount(2);
  await expect(page.locator(".tc-line").first()).toContainText("said while the chat was off");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-on", "1");

  // The gear: "Town settings", the chat's mode as three choices, and under them "Chat background" (v4), a switch.
  await page.getByRole("button", { name: "Town settings" }).click();
  const sheet = page.getByRole("dialog", { name: "Town settings" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Town settings" })).toBeVisible();
  const radios = sheet.getByRole("radiogroup", { name: "Chat" }).getByRole("radio");
  await expect(radios).toHaveText(["Always on", "New messages", "Off"]);
  await expect(sheet.getByRole("button")).toHaveCount(1); // (its X)
  // "Chat background", under the chat's three choices (Eric approved the name, Oct 28): a switch, off by default, with its line.
  const sw = sheet.getByRole("switch", { name: "Chat background" });
  await expect(sw).toBeVisible();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(sw).toContainText("Off");
  await expect(sheet.getByText("A soft tint behind the chat, always on while the chat shows.")).toBeVisible();
  const lastRadio = (await radios.nth(2).boundingBox())!;
  expect((await sw.boundingBox())!.y, "under the three choices").toBeGreaterThan(lastRadio.y + lastRadio.height - 1);
  await expect(radios.nth(0)).toHaveAttribute("aria-checked", "true");
  await radios.nth(1).click();
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.new);
  await expect(radios.nth(1)).toHaveAttribute("aria-checked", "true");
  await expect(radios.nth(0)).toHaveAttribute("aria-checked", "false");
  await radios.nth(2).click();
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.off);
  await expect(page.locator(".town-chat")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  // The X, and a tap outside the sheet, close it too.
  await page.getByRole("button", { name: "Town settings" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "Town settings" }).click();
  await page.mouse.click(4, 400);
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "Town settings" }).click();
  await sheet.getByRole("radio", { name: "New messages" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();

  // Remembered on this device: a reload comes back in the same mode (a stored value only this device sees).
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.new);
  expect(await page.evaluate((k) => localStorage.getItem(k), CHAT.modeKey)).toBe("new");
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.new);
  await expect(log(page)).toHaveCSS("opacity", "0");
  await page.evaluate((k) => localStorage.setItem(k, "off"), CHAT.modeKey);
  await page.reload();
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(icon(page)).toHaveAttribute("aria-label", LABEL.off);
  await expect(page.locator(".town-chat")).toBeHidden();
});

test("typing works wherever the box shows: always on, and new messages while its lines show (a tap opens it); off shows no box, so nothing to type in (Off stays off); the faint hint shows on the foot line while the box shows and you aren't typing, and is gone while you type and when the box is gone; the box keeps its place and size throughout", async ({ page }, info) => {
  // (Eric, Oct 28, v4: replaces v3's "the field is in always on only": "while lines are showing you can tap and it will open the chat still".
  // Eric, Nov 12: the hint, "in very faint, like gray… tap the box to type… it will disappear when the text box disappears as well",
  // replaces Oct 28's "no 'Say something…' anywhere": the field itself still has no placeholder.)
  await openSignedIn(page);
  const b0 = await rectOf(page, ".town-chat");
  const box = page.locator(".town-chat");
  const field = page.locator(".tc-form input");
  const hint = page.locator(".tc-hint");
  const words = info.project.name === "phone" ? "Tap here to type" : "Click here to type";
  const hintShows = async (where: string) => {
    await expect(hint, where).toBeVisible();
    await expect(hint, where).toHaveText(words);
  };
  // Always on, not typing: the hint on the foot line.
  await hintShows("always on, not typing");
  // Always on: a tap opens the typing line: enabled, focused, no placeholder; the hint gone.
  await openTyping(page);
  await expect(field).toBeVisible();
  await expect(field).toBeEnabled();
  await expect(field).toBeFocused();
  await expect(field).not.toHaveAttribute("placeholder", /./);
  await expect(hint, "always on, typing: the field takes its place").toBeHidden();
  await field.fill("half a thought");
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("data-typing", "0");
  await hintShows("always on, typing closed: back");
  // New messages: with the lines showing, a tap opens it (your words are there); faded, there is nothing to tap (the map's).
  await goMode(page, "new");
  await say(page, "Hollow", "The park gets quiet after dark.");
  await expect(box).toHaveAttribute("data-on", "1");
  await hintShows("new messages, its lines showing");
  await openTyping(page);
  await expect(field).toBeVisible();
  await expect(field).toBeEnabled();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("half a thought");
  await expect(field).not.toHaveAttribute("placeholder", /./);
  await expect(hint, "new messages, typing").toBeHidden();
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the same place and size in new messages");
  // The chat turned off while typing closes it: off stays off: no box, nothing to type in or focus, no hint.
  await goMode(page, "off");
  await expect(box).toBeHidden();
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(field).toBeHidden();
  await expect(field).not.toBeFocused();
  await expect(hint, "off: gone with the box").toBeHidden();
  // Back in always on: the same box, in the same place and size, with nothing typing, the hint back.
  await goMode(page, "always");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(field).toBeHidden();
  await hintShows("always on again");
  expectSameBoxes(await rectOf(page, ".town-chat"), b0, "the box has the same place and size");
  // New messages, faded: the hint goes with the lines.
  await goMode(page, "new");
  await expect(box).toHaveAttribute("data-on", "0", { timeout: CHAT.fadeAfterMs + 15_000 });
  await expect(hint, "new messages, faded: gone with the box").toBeHidden({ timeout: CHAT.fadeMs + 2_000 });
});

test("Eric, Nov 12: a player entering the town shows \"Name has entered the town.\" to everyone there, a quiet server line (no name menu); the faint hint sits on the foot line in line with the timestamps' \"[\" and hides while typing; a computer's box about 1.5 times its old height (120 to 190 px: 4 more lines), a phone's unchanged", async ({ page, browser }, info) => {
  test.setTimeout(150_000);
  const phone = info.project.name === "phone";
  await openSignedIn(page);
  // Your own arrival, from the server: a gray upright line, no name in bold, nothing behind it.
  const arrivals = page.locator(".tc-line.tc-arrival");
  await expect(arrivals.first()).toHaveText(/^\[\d{1,2}:\d\d\] .+ has entered the town\.$/, { timeout: 20_000 });
  await expect(arrivals.first().locator("b.tc-name")).toHaveCount(0);
  expect(await colorOf(page, ".tc-line.tc-arrival"), "the system lines' gray").toBe(GRAY.day);
  expect(await arrivals.first().evaluate((el) => getComputedStyle(el).fontStyle), "upright: a line only you see is the italic one").toBe("normal");
  // A second player enters: the first sees it within a few seconds.
  const bo = await another(browser, phone);
  await openSignedIn(bo);
  const boName = ((await (await bo.request.get("/api/me")).json()) as { user: { name: string } }).user.name;
  // (e2e accounts may share a name: yours, then Bo's, two lines.)
  await expect(arrivals).toHaveCount(2, { timeout: 20_000 });
  await expect(arrivals.last()).toHaveText(new RegExp(`\\] ${boName} has entered the town\\.$`));
  // A tap on it is the box's: typing opens, no menu.
  await arrivals.last().click();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "1");
  await expect(page.locator(".tc-menu")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");
  await bo.context().close();

  // The hint: on the foot line, its first letter within 2 px of the timestamps' "[", faint (thin, the system gray at under 3/4).
  const hint = page.locator(".tc-hint");
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText(phone ? "Tap here to type" : "Click here to type");
  const left = (sel: string) => page.locator(sel).first().evaluate((el) => {
    const r = document.createRange();
    const t = el.firstChild!.nodeType === Node.TEXT_NODE ? el.firstChild! : el.querySelector(".tc-time")!.firstChild!;
    r.setStart(t, 0);
    r.setEnd(t, 1);
    return r.getBoundingClientRect().left;
  });
  expect(Math.abs((await left(".tc-hint")) - (await left(".tc-line"))), "in line with the \"[\"").toBeLessThanOrEqual(2);
  const strip = await rectOf(page, ".tc-hint");
  const chat = await rectOf(page, ".town-chat");
  expect(Math.abs(strip.y + strip.h - (chat.y + chat.h)), "on the foot line").toBeLessThanOrEqual(1);
  const look = await hint.evaluate((el) => ({ weight: Number(getComputedStyle(el).fontWeight), color: getComputedStyle(el).color, shadow: getComputedStyle(el).textShadow, bg: getComputedStyle(el).backgroundColor }));
  expect(look.weight, "thin").toBeLessThan(400);
  expect(look.color, "faint gray").toBe("rgba(79, 85, 97, 0.72)");
  expect([look.shadow, alphaOf(look.bg)], "nothing behind or round it").toEqual(["none", 0]);
  await openTyping(page);
  await expect(hint, "hidden while typing").toBeHidden();
  expectSameBoxes(await rectOf(page, ".town-chat"), chat, "nothing moves");
  await page.keyboard.press("Escape");
  await expect(hint).toBeVisible();

  // The box's height: a computer's about 1.5 times its old 120 px (190: 4 more lines); a phone's as before (about 5 lines: no room for more over the map).
  const h = (await rectOf(page, ".town-chat")).h;
  if (phone) expect(h, "the phone's: unchanged").toBeLessThanOrEqual(230);
  else expect(h, "the computer's: 190 px, about 1.5 times 120").toBe(190);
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
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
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
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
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

test("the typing line (a signed-in player's): no placeholder, 80 characters, a count near the end shown whole, one message per 15 seconds: a try inside the wait gets a gray line only you see and nothing goes to the server, no \"Wait N s\"; your line in the log as a player in a palette color", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  await openSignedIn(page);
  const field = page.locator(".tc-form input");
  await expect(field, "shows only while you're typing").toBeHidden();
  await openTyping(page);
  await expect(field).toBeVisible();
  await expect(field, "no placeholder: no \"Say something…\" any more").not.toHaveAttribute("placeholder", /./);
  await expect(field).toHaveAttribute("enterkeyhint", "send");
  expect(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), "16 px or more: iPhone Safari doesn't zoom in").toBeGreaterThanOrEqual(16);
  await expect(page.locator(".tc-form button"), "no send button in the box").toHaveCount(0);
  // Inside the box, at its foot, in the strip the stream keeps free, so the box is the same size with or without it.
  const b = await rectOf(page, ".town-chat");
  const f = await rectOf(page, ".tc-form");
  expect(f.y + f.h).toBeLessThanOrEqual(b.y + b.h + 1);
  expect(f.y).toBeGreaterThan(b.y + b.h / 2);
  // Nothing behind or round the field, enabled or focused: no box, no bar, no background, no shadow (the placeholder neither).
  await expectBare(page, ".tc-form input");

  await field.click();
  await expect(field).toBeFocused();
  await expectBare(page, ".tc-form input");
  await page.keyboard.type("a".repeat(69));
  await expect(page.locator(".tc-left"), "no count until near the end").toHaveCount(0);
  await page.keyboard.type("bcdef");
  await expect(page.locator(".tc-left")).toHaveText("6 left");
  // The count shows whole (not clipped by the field, the strip or the box) and has no shadow or backing.
  const count = await page.locator(".tc-left").evaluate((el) => { const r = el.getBoundingClientRect(); const p = el.closest(".tc-form")!.getBoundingClientRect(); const box = el.closest(".town-chat")!.getBoundingClientRect(); return { r: [r.left, r.top, r.right, r.bottom], p: [p.left, p.top, p.right, p.bottom], box: [box.left, box.top, box.right, box.bottom], clipped: el.scrollWidth > el.clientWidth + 1 }; });
  expect(count.r[0]).toBeGreaterThanOrEqual(count.p[0]!);
  expect(count.r[2]).toBeLessThanOrEqual(count.p[2]! + 0.5);
  expect(count.r[1]).toBeGreaterThanOrEqual(count.p[1]!);
  expect(count.r[3]).toBeLessThanOrEqual(count.p[3]!);
  expect(count.r[2]).toBeLessThanOrEqual(count.box[2]!);
  expect(count.clipped, "the count isn't cut off").toBe(false);
  await expectBare(page, ".tc-left");
  await page.keyboard.type("x".repeat(30)); // (the field stops at 80)
  await expect(field).toHaveValue(/^a{69}bcdefxxxxxx$/);
  await expect(page.locator(".tc-left")).toHaveText("0 left");
  const asked: string[] = [];
  page.on("request", (r: Request) => void (r.method() === "POST" && r.url().includes("/api/town/chat") && asked.push(r.url())));
  await field.fill(`hello town ${run}`);
  // The wait ends 15 s after the server's answer comes (it says `waitMs`: 15 s), on the page's clock (town/chat-net.ts' `townSendWaitMs`).
  // That clock is the test's from just before the send: its time stands at `held` until the test moves it, so the checks below may take
  // their time (on a busy runner they took 11 to 14 s, and over 15 on 3 of 6 of GitHub's: a "too soon" try went; Dec 2). Only the date
  // stands: the page's timers run, so its live line keeps asking (the local server forgets a room nobody asks about for about 10 s).
  // The server's own wait runs on real time: it ends by `seenAt` + 15 s.
  const held = Date.now();
  await page.clock.setFixedTime(held);
  await page.keyboard.press("Enter");
  const mine = page.locator(".tc-player").filter({ hasText: `hello town ${run}` });
  await expect(mine).toHaveCount(1);
  const seenAt = Date.now();
  // It went: the field empties and lets go, typing closes (the line hides, the blur goes; no "Wait N s" any more).
  await expect(field).toHaveValue("");
  await expect(field).toBeEnabled();
  await expect(field).not.toBeFocused();
  await expect(page.locator(".town-chat")).toHaveAttribute("data-typing", "0");
  await expect(field).toBeHidden();
  expectSameBoxes(await rectOf(page, ".town-chat"), b, "the box didn't change");

  // Two tries inside the 15 s: a gray line in the stream that only you see, "Sorry, you can't send another message for N seconds." (N
  // rounded up: the wait left as you try), with this device's time; your words stay; nothing goes to the server.
  const sorry = hush(page);
  const nOf = async () => Number((await sorry.textContent())!.match(/for (\d+) second/)![1]);
  await openTyping(page);
  await field.fill(`too soon ${run}`);
  await field.press("Enter");
  await expect(sorry).toHaveCount(1);
  const firstId = (await sorry.getAttribute("data-id"))!;
  expect(await nOf(), "the first try, as the answer came: the whole 15 s left").toBe(15);
  // Another try 3.5 s on replaces it (one at a time): a new line in its place (not the same line's text changed), with the wait left then.
  await page.clock.setFixedTime(held + 3500);
  await field.press("Enter");
  await expect(sorry, "the line replaced: a new line in its place").not.toHaveAttribute("data-id", firstId);
  await expect(sorry, "one at a time").toHaveCount(1);
  expect(asked, "nothing went to the server inside the wait").toHaveLength(1);
  const n2 = await nOf();
  expect(n2, "11.5 s left, rounded up").toBe(12);
  const sorryText = /^\[(1[0-2]|[1-9]):[0-5]\d\] Sorry, you can't send another message for (1[0-5]|[1-9]) seconds?\.$/;
  await expect(sorry).toHaveText(sorryText);
  expect((await sorry.textContent())!.replace(/^\[[^\]]*\] /, ""), "the words, with N rounded up").toBe(tooSoonText(n2 * 1000));
  expect(await colorOf(page, ".tc-line.tc-system"), "gray, by day a darker one").toBe(GRAY.day);
  expect(await sorry.evaluate((el) => getComputedStyle(el).fontStyle)).toBe("italic");
  await expectBare(page, ".tc-line.tc-system");
  await expect(sorry.locator(".tc-name"), "no one behind it").toHaveCount(0);
  await expect(field, "your words stay").toHaveValue(`too soon ${run}`);
  await expect(field).toBeEnabled();
  await expect(page.locator(".town-chat"), "a refused try keeps typing open").toHaveAttribute("data-typing", "1");
  // The stream is scrolled to it.
  expect((await scrollOf(page)).fromFoot, "at the foot, in view").toBeLessThanOrEqual(2);
  expectSameBoxes(await rectOf(page, ".town-chat"), b, "the box didn't change");

  // Your line, back from the server: your name, kind "player", bold, in a palette color. (Only this test's lines are counted: other
  // tests' players, in the same room, may be talking too.)
  await expect(mine).toHaveText(new RegExp(`^\\[\\d{1,2}:\\d{2}\\] .+: hello town ${run}$`));
  await expect(mine.locator("b.tc-name")).not.toHaveText("");
  const c1 = Number(await mine.locator("b.tc-name").getAttribute("data-c"));
  expect(await mine.locator("b.tc-name").evaluate((el) => getComputedStyle(el).color), "a palette color (the day shade)").toBe(rgb(NAME_COLORS[c1]!.day));
  expect(asked, "one message went").toHaveLength(1);
  // A tap on it is no one's menu (it's a tap on the box: typing stays open).
  await sorry.click();
  await page.waitForTimeout(300);
  await expect(page.locator(".tc-menu")).toHaveCount(0);
  await expect(field).toBeFocused();

  // Just before the 15 s are up, still too soon (and nothing goes); at 15 s the same words go, and the line you got goes after the next
  // one comes (or its minute). (The server's wait is real time's, over by `seenAt` + 15 s: waited for first.)
  await page.waitForTimeout(Math.max(0, seenAt + 15_500 - Date.now()));
  await page.clock.setFixedTime(held + 14_999);
  await field.press("Enter");
  await expect(sorry).toHaveText(/ for 1 second\.$/);
  expect(asked, "nothing went a moment before the wait was up").toHaveLength(1);
  await page.clock.setFixedTime(held + 15_000);
  await field.press("Enter");
  await expect(lineOf(page, `too soon ${run}`)).toHaveCount(1);
  expect(asked, "the second message went once the wait was up").toHaveLength(2);
  await expect(field).toHaveValue("");
  // Both lines are this player's: the same color for the whole visit.
  const both = page.locator(".tc-player").filter({ hasText: new RegExp(`(hello town|too soon) ${run}`) });
  await expect(both).toHaveCount(2);
  expect(await both.nth(1).locator("b.tc-name").getAttribute("data-c"), "the same color all session").toBe(String(c1));
});

test("a guest taps the box and gets the typing line greyed, saying how to chat (nothing hidden); the box and the blur are the same; without the test switches no hooks either", { tag: "@phone-only" }, async ({ page }) => {
  await page.route("**/api/auth/config", (route) => route.fulfill({ json: { accounts: false, google: false, email: false } }));
  await page.goto(`/town?sky=day&townroom=${room}`);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(page.locator(".town-chat")).toHaveCount(1);
  const box = page.locator(".town-chat");
  const field = page.locator(".tc-form input");
  const b0 = await rectOf(page, ".town-chat");
  // Not typing: the line isn't there; on a tap it is, greyed, with the reason (and nothing to focus), and the blur behind the box.
  await expect(field).toBeHidden();
  await openTyping(page);
  await expect(box).toHaveAttribute("data-blur", "1");
  await expect(field).toBeVisible();
  await expect(field).toBeDisabled();
  await expect(field).toHaveAttribute("placeholder", "Make a free account to chat.");
  expect(await colorOf(page, ".tc-form input", "::placeholder"), "greyed: the softer ink").toMatch(/^rgba\(29, 31, 36, 0\.6\d*\)$/);
  await page.evaluate(() => (window as any).__townSay?.("Hollow", "hello", "boss"));
  await page.waitForTimeout(400);
  await expect(page.locator(".tc-line"), "the hooks are off too").toHaveCount(0);
  // Escape closes it, as it does for a player.
  await page.keyboard.press("Escape");
  await expect(box).toHaveAttribute("data-typing", "0");
  await expect(field).toBeHidden();
  // The box is the same size with or without the typing line's strip.
  expectSameBoxes(await rectOf(page, ".town-chat"), b0);
  expect(b0.h).toBeGreaterThan(100);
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

// ---- Players' messages (the server: docs/decisions/2026-10-28-town-chat-typing.md).

/** A swear word, written ROT13 as in the server's list (no swearing spelled out in the tests either). */
const rot13 = (t: string) => t.replace(/[a-z]/gi, (c) => String.fromCharCode(((c.charCodeAt(0) - (c <= "Z" ? 65 : 97) + 13) % 26) + (c <= "Z" ? 65 : 97)));
const lineOf = (p: Page, text: string) => p.locator(".tc-player").filter({ hasText: text });

test("two signed-in players see each other's lines within a few seconds; a guest reads them too (Eric, on #542), its typing line greyed with the way to an account", { tag: "@phone-only" }, async ({ page, browser }, info) => {
  test.setTimeout(150_000);
  const phone = info.project.name === "phone";
  await openSignedIn(page);
  const bo = await another(browser, phone);
  await openSignedIn(bo);
  const guest = await another(browser, phone);
  // (The guest's chat on, on its device: players' lines are read once chat is on, Dec 3.)
  await guest.addInitScript(() => localStorage.setItem("brc.chatOn", "1"));
  const asked: string[] = [];
  guest.on("request", (r: Request) => void (r.url().includes("town=") && asked.push(r.url())));
  await open(guest);
  await openTyping(guest);
  await expect(guest.locator(".tc-form input"), "a guest's typing line: greyed, saying how").toBeDisabled();
  await expect(guest.locator(".tc-form input")).toHaveAttribute("placeholder", "Make a free account to chat.");

  await send(page, `hello from Ann ${run}`);
  // Mine, from the server's answer at once; Bo's within a few seconds (the live poll every 5 s).
  await expect(lineOf(page, `hello from Ann ${run}`)).toHaveCount(1);
  const t0 = Date.now();
  await expect(lineOf(bo, `hello from Ann ${run}`)).toHaveCount(1, { timeout: 10_000 });
  expect(Date.now() - t0, "within a few seconds").toBeLessThan(10_000);
  await send(bo, `hi back from Bo ${run}`);
  await expect(lineOf(page, `hi back from Bo ${run}`)).toHaveCount(1, { timeout: 10_000 });
  // A line from the server is a player's: the name bold, and it takes a tap.
  await expect(lineOf(page, `hi back from Bo ${run}`).locator("b.tc-name")).not.toHaveText("");
  // Names: bold, in a palette color, the same color on both screens (Eric, Oct 28: "random color from a palette each time you join",
  // "name can be bolded"): Ann's on her own screen and on Bo's, Bo's on his and on hers. Each is the palette's day shade for its place.
  const look = async (p: Page, text: string) => {
    const name = lineOf(p, text).locator("b.tc-name");
    const c = Number(await name.getAttribute("data-c"));
    return { c, color: await name.evaluate((el) => getComputedStyle(el).color), weight: Number(await name.evaluate((el) => getComputedStyle(el).fontWeight)) };
  };
  const annOnAnn = await look(page, `hello from Ann ${run}`);
  const annOnBo = await look(bo, `hello from Ann ${run}`);
  const boOnBo = await look(bo, `hi back from Bo ${run}`);
  const boOnAnn = await look(page, `hi back from Bo ${run}`);
  for (const l of [annOnAnn, annOnBo, boOnBo, boOnAnn]) {
    expect(l.c).toBeGreaterThanOrEqual(0);
    expect(l.c).toBeLessThan(NAME_COLORS.length);
    expect(l.weight, "bold").toBeGreaterThanOrEqual(700);
    expect(l.color, "the palette's day shade").toBe(rgb(NAME_COLORS[l.c]!.day));
  }
  expect(annOnBo, "Ann looks the same on Bo's screen").toEqual(annOnAnn);
  expect(boOnAnn, "Bo looks the same on Ann's screen").toEqual(boOnBo);

  // The guest reads both lines (Eric, on #542: "They should be able to see the chat. They just can't type in it").
  await expect(lineOf(guest, `hello from Ann ${run}`)).toHaveCount(1, { timeout: 10_000 });
  await expect(lineOf(guest, `hi back from Bo ${run}`)).toHaveCount(1, { timeout: 10_000 });
  expect(asked.length, "a guest asks for players' lines").toBeGreaterThan(0);
  await guest.evaluate(() => (window as any).__townSay("Hollow", "The park gets quiet after dark.", "boss"));
  await expect(guest.locator(".tc-boss")).toHaveCount(1);
});

test("signing in a page whose own first /api/me answers after the town shows: the email goes on the page's account, not a second guest (main 356dc03's red: Bo greyed)", { tag: "@phone-only" }, async ({ page, baseURL }) => {
  // (The page's first /api/me, which makes its guest, held 1.5 s and answered from outside its cookies: it lands after the helper
  // has asked. asSignedIn waits for the page's own session first: e2e/helpers.ts pageAccountId.)
  const api = await apiRequest.newContext({ baseURL });
  let first = true;
  await page.route("**/api/me*", async (route) => {
    if (!first || !readsProfile(route.request())) return route.continue();
    first = false;
    await new Promise((ok) => setTimeout(ok, 1500));
    return route.fulfill({ response: await api.get("/api/me") });
  });
  // (The town first, as a guest's: its first /api/me is the one held. Then the email, and the town again, signed in: openSignedIn's steps
  // before Nov 16, kept whole here as this race is this test's subject.)
  await open(page);
  // (With chat on: the town honors it since Dec 3, so "Bo greyed" here means the email went astray, not chat off.)
  await chatOnFor(page, await asSignedIn(page, "town"));
  await open(page);
  await expect(page.locator(".tc-form input")).toBeEnabled();
  await api.dispose();
});

test("chat off (Dec 3, the town audit's S3): a signed-in account that hasn't turned chat on reads no players' lines, only the server's and the bosses'; its typing line is greyed \"Turn on chat to type.\", and a tap on it turns chat on (the notice once), when the lines come", { tag: "@phone-only" }, async ({ page, browser }, info) => {
  test.setTimeout(150_000);
  await openSignedIn(page);
  // Bo: signed in, chat never turned on.
  const bo = await another(browser, info.project.name === "phone");
  await asSignedIn(bo, "town");
  await open(bo);
  const asked: string[] = [];
  bo.on("request", (r: Request) => void (r.url().includes("town=") && asked.push(r.url())));
  await send(page, `chat off test ${run}`);
  await expect(lineOf(page, `chat off test ${run}`)).toHaveCount(1);
  // Two of Bo's live polls (every 5 s) after Ann's line: still none of it; a boss's line shows.
  await expect.poll(() => asked.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  await expect(lineOf(bo, `chat off test ${run}`)).toHaveCount(0);
  await bo.evaluate(() => (window as any).__townSay("Hollow", "The park gets quiet after dark.", "boss"));
  await expect(bo.locator(".tc-boss")).toHaveCount(1);
  // The typing line: greyed with why; a tap on it is the notice, then chat on and the lines.
  await openTyping(bo);
  await expect(bo.locator(".tc-form input")).toBeDisabled();
  await expect(bo.locator(".tc-form input")).toHaveAttribute("placeholder", "Turn on chat to type.");
  await bo.getByRole("button", { name: "Turn on chat to type.", exact: true }).click();
  await bo.getByRole("dialog", { name: "Turn on chat?" }).getByRole("button", { name: "Turn on chat", exact: true }).click();
  await expect(lineOf(bo, `chat off test ${run}`)).toHaveCount(1, { timeout: 12_000 });
  await expect(bo.locator(".tc-form input")).toBeEnabled();
});

test("the server decides: a refused message says why in a gray line only you see, in the stream (one at a time) and keeps your words; 80 characters; the 15 s wait is the server's too", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  await openSignedIn(page);
  const field = page.locator(".tc-form input");
  const note = hush(page);
  const b = await rectOf(page, ".town-chat");
  const asked: string[] = [];
  page.on("request", (r: Request) => void (r.method() === "POST" && r.url().includes("/api/town/chat") && asked.push(r.url())));
  await send(page, `oh ${rot13("shpx")} this`);
  await expect(note).toHaveText(/^\[\d{1,2}:\d{2}\] That message isn't allowed\.$/);
  await expect(page.locator(".tc-note"), "nothing over the typing line any more").toHaveCount(0);
  await expect(field, "your words stay, to change them").toHaveValue(`oh ${rot13("shpx")} this`);
  await expect(field).toBeEnabled();
  expect(asked.length, "this one did go to the server, which refused it").toBe(1);
  await expect(page.locator(".tc-player").filter({ hasText: rot13("shpx") })).toHaveCount(0);
  expect(await colorOf(page, ".tc-line.tc-system"), "gray").toBe(GRAY.day);
  await send(page, "find me at example.com");
  await expect(note).toHaveCount(1);
  await expect(note).toHaveText(/No links or contact details in chat\.$/);
  await send(page, "call me 555 123 4567");
  await expect(note).toHaveCount(1);
  await expect(note).toHaveText(/No links or contact details in chat\.$/);
  expectSameBoxes(await rectOf(page, ".town-chat"), b, "the box didn't change");
  // 80 characters, counted as the server counts them (an emoji is one): the field stops there, and the server refuses more
  // from anyone who gets past it.
  await field.fill("x".repeat(90));
  await expect(field).toHaveValue("x".repeat(80));
  await field.fill("😀".repeat(85));
  await expect(field).toHaveValue("😀".repeat(80));
  await field.fill("");
  const long = await page.request.post("/api/town/chat", { data: { text: "x".repeat(81) } });
  expect(long.status()).toBe(400);
  expect(((await long.json()) as { message: string }).message).toBe("Messages are at most 80 characters.");
  // A message goes; then, inside the wait, the app says so itself and the server keeps it whatever the app does.
  await send(page, `all good ${run}`);
  await expect(lineOf(page, `all good ${run}`)).toHaveCount(1);
  await expect(field).toBeEnabled();
  await expect(field).not.toHaveAttribute("placeholder", /./);
  const again = await page.request.post("/api/town/chat", { data: { text: "and again", townroom: room } });
  expect(again.status()).toBe(429);
  expect(((await again.json()) as { message: string }).message).toBe("One message every 15 s.");
});

test("a tap on a player's name: Profile, Mute and Report (a moderator also Remove); Report reaches fair play with the line; Remove takes it from everyone's log; Mute hides the player", { tag: "@phone-only" }, async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  // The moderator (a chat admin's address), and two players.
  await openSignedIn(page, true);
  const bo = await another(browser, phone);
  const boId = await openSignedIn(bo);
  const cy = await another(browser, phone);
  await openSignedIn(cy);
  // Kid: a signed-in account on a device answered too young, with chat on. It reads the town's lines (Dec 3).
  const kid = await another(browser, phone);
  await kid.context().addCookies([{ name: "hc_age", value: "under", url: info.project.use.baseURL! }]);
  await kid.addInitScript(() => localStorage.setItem("brc.tooYoung", "1"));
  await chatOnFor(kid, await asSignedIn(kid, "town"));
  await open(kid);
  await send(bo, `Bo says something rude ${run}`);
  await send(cy, `Cy says hello ${run}`);
  const cySaidAt = Date.now();
  const boLine = lineOf(page, `Bo says something rude ${run}`);
  const cyLine = lineOf(page, `Cy says hello ${run}`);
  await expect(boLine).toHaveCount(1, { timeout: 10_000 });
  await expect(cyLine).toHaveCount(1, { timeout: 10_000 });

  // A too-young device's menu: Report greyed with why under it (nothing hidden; it reads chat and reports none of it: the review of
  // #1228, S3). It still mutes.
  await expect(lineOf(kid, `Bo says something rude ${run}`)).toHaveCount(1, { timeout: 10_000 });
  await lineOf(kid, `Bo says something rude ${run}`).locator(".tc-name").click();
  const kids = kid.locator(".tc-menu");
  await expect(kids.getByRole("button", { name: "Report" })).toBeDisabled();
  await expect(kids.locator(".tc-menu-why")).toHaveText("You can't report chat on this device.");
  await expect(kids.getByRole("button", { name: "Mute" })).toBeEnabled();
  await kid.keyboard.press("Escape");
  await expect(kids).toHaveCount(0);
  await kid.context().close();

  // A player's own menu: Mute and Report greyed (nothing hidden), no Remove.
  await expect(lineOf(cy, `Cy says hello ${run}`)).toHaveCount(1);
  await lineOf(cy, `Cy says hello ${run}`).locator(".tc-name").click();
  const own = cy.locator(".tc-menu");
  await expect(own.locator("strong")).toHaveText("You");
  await expect(own.getByRole("button", { name: "Profile" })).toBeEnabled();
  await expect(own.getByRole("button", { name: "Mute" })).toBeDisabled();
  await expect(own.getByRole("button", { name: "Report" })).toBeDisabled();
  await expect(own.getByRole("button", { name: "Remove" })).toHaveCount(0);
  await cy.keyboard.press("Escape");
  await expect(own).toHaveCount(0);
  // Escape the moment the menu is in the page (before it's painted): it closes too. (Its listener waited for a paint, so an Escape
  // pressed as it opened was lost: this test on CI, Nov 11. docs/decisions/2026-11-11-flaky-batch.md)
  await cy.evaluate(() => {
    const w = window as unknown as { __menuEsc?: boolean };
    w.__menuEsc = false;
    const obs = new MutationObserver(() => {
      if (!document.querySelector(".tc-menu")) return;
      obs.disconnect();
      w.__menuEsc = true;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
  await lineOf(cy, `Cy says hello ${run}`).locator(".tc-name").click();
  await expect.poll(() => cy.evaluate(() => (window as unknown as { __menuEsc?: boolean }).__menuEsc)).toBe(true);
  await expect(own).toHaveCount(0);

  // Report: fair play's report with the line; the answer in the menu, which closes.
  await boLine.locator(".tc-name").click();
  const menu = page.locator(".tc-menu");
  await expect(menu).toBeVisible();
  for (const b of ["Profile", "Mute", "Report", "Remove"]) await expect(menu.getByRole("button", { name: b })).toBeEnabled();
  await menu.getByRole("button", { name: "Report" }).click();
  await expect(menu.locator(".tc-menu-said")).toHaveText(/Thanks|already/);
  await expect(menu).toHaveCount(0, { timeout: 5000 });
  const casePage = await (await page.request.get(`/admin/fairplay/case/${boId}`)).text();
  expect(casePage).toContain("Offensive chat");
  expect(casePage).toContain(`Bo says something rude ${run}`);

  // Remove (a moderator's): the line leaves this log at once, and Bo's and Cy's within a few seconds.
  await boLine.locator(".tc-name").click();
  await menu.getByRole("button", { name: "Remove" }).click();
  await expect(boLine).toHaveCount(0);
  await expect(lineOf(cy, `Bo says something rude ${run}`)).toHaveCount(0, { timeout: 10_000 });
  await expect(lineOf(bo, `Bo says something rude ${run}`)).toHaveCount(0, { timeout: 10_000 });
  await expect(menu).toHaveCount(0, { timeout: 5000 });

  // Profile: Cy's, over the town; Back, and the town is as it was.
  const cyName = (await cyLine.locator("b.tc-name").textContent())!;
  await cyLine.locator(".tc-name").click();
  await menu.getByRole("button", { name: "Profile" }).click();
  await expect(page.locator(".fd-overlay")).toBeVisible();
  await expect(page.locator(".fd-overlay")).toContainText(cyName);
  await page.locator(".fd-overlay").getByRole("button", { name: "Back" }).first().click();
  await expect(page.locator(".fd-overlay")).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute("data-ready", "1", { timeout: 40_000 });

  // Mute: Cy's lines leave this log, and a new one never shows.
  await cyLine.locator(".tc-name").click();
  await menu.getByRole("button", { name: "Mute" }).click();
  await expect(cyLine).toHaveCount(0);
  // (Cy's next line once the server's one-a-player gap since his first has passed: what's left of it, not the whole of it again.)
  await cy.waitForTimeout(Math.max(0, cySaidAt + TOWN_CHAT.gapMs + 500 - Date.now()));
  await send(cy, `Cy again ${run}`);
  await expect(lineOf(bo, `Cy again ${run}`), "others still see Cy").toHaveCount(1, { timeout: 10_000 });
  await expect(lineOf(page, `Cy again ${run}`), "muted here").toHaveCount(0);
});

test("the switch off (PAUSE_TOWN_CHAT): the typing line, greyed on a tap, says \"Chat is paused.\" and can't send; the bosses' chatter goes on", { tag: "@phone-only" }, async ({ page }) => {
  await openSignedIn(page);
  // (The Worker's variable can't change under a running test: the server's answers say it's off, as they would.)
  await page.route("**/api/status", (route) => route.fulfill({ json: { paused: ["town-chat"], banner: null } }));
  await page.route("**/api/town/chat", (route) => route.fulfill({ status: 503, json: { message: "Chat is paused.", paused: "town-chat" } }));
  await open(page);
  const field = page.locator(".tc-form input");
  await openTyping(page);
  await expect(field).toBeVisible();
  await expect(field).toBeDisabled();
  await expect(field).toHaveAttribute("placeholder", "Chat is paused.");
  await say(page, "Hollow", "The park gets quiet after dark.");
  await expect(page.locator(".tc-boss")).toHaveCount(1);
  await expect(log(page)).toHaveCSS("opacity", "1");
});

test("the privacy page and the terms say what the town square's chat is: filtered, reportable, not stored", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/privacy");
  const privacy = page.locator("main, .legal, body").first();
  // (Dec 1 copy sweep: the policy says what's kept by category, without the minutes a message is held in memory.)
  await expect(privacy).toContainText("Messages and names the filter refuses aren't kept.");
  await expect(privacy).toContainText("town square messages aren't stored.");
  await expect(privacy).not.toContainText("60 seconds");
  await expect(privacy).toContainText(`If someone reports your chat, the report keeps your recent messages and when you sent them for ${CHAT_MOD.keepDecisionsDays} days, so a moderator can read them.`);
  await expect(privacy).toContainText("A chat report you made is in it without the other player's words.");
  await page.goto("/terms");
  await expect(page.locator("body")).toContainText("No slurs, hate, swearing, links or contact details in any chat.");
});
