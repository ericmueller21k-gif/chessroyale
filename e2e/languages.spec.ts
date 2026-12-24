import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Browser, type Page } from "@playwright/test";
import { KEY_SIZES } from "../packages/app/src/sizes/key-sizes.ts";
import { test } from "./helpers.ts";
import { MATCH_SCREENS, type Screen } from "./languages-match.ts";
import { SHOP_SCREENS } from "./languages-shop.ts";
import { longerKeys, LONGER_BY } from "../packages/app/src/i18n/longer.ts";

/**
 * A translation may run longer than its English, and nothing grows or moves out of place for it (Eric, Dec 18, a standing rule:
 * docs/rules/eric.md; docs/areas/languages.md). The translated screens are opened in each language (`?lang=<code>`, shown at once and not
 * remembered) and in English at every key size, and the two pages are measured element by element (they have the same elements in the same
 * order, as only the words change). No box (an element laid out as a block, a flex or grid item, a button, a row) is bigger than in
 * English: a longer text never grows its box, wraps onto a new line or pushes the page down. One exception: a box of words only, with
 * nothing drawn around them (a title), may grow into free room when nothing beside it moves or changes size. Smaller is fine (Eric, Dec 17: "if it's
 * shorter, that's fine"), and so is what a smaller box moves up or over. The words themselves (inline text, and a label made to run long,
 * components/Fit.tsx) may be wider than the English, but nothing reaches further out of the box it sits in than in English, and nothing
 * holds more than fits in it.
 */

const I18N = fileURLToPath(new URL("../packages/app/src/i18n/", import.meta.url));
/** Every area's folder (i18n/<area>/<code>.json), and the languages with a file in any of them; English is the measure. */
const AREAS = readdirSync(I18N, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const LANGS = [...new Set(AREAS.flatMap((a) => readdirSync(I18N + a)))].map((f) => f.replace(/\.json$/, "")).filter((l) => l !== "en").sort();
/** A language's words, all areas together. */
const wordsOf = (lang: string): Record<string, string> =>
  Object.assign({}, ...AREAS.map((a) => `${I18N}${a}/${lang}.json`).filter((f) => existsSync(f)).map((f) => JSON.parse(readFileSync(f, "utf8")) as Record<string, string>));
const EN = wordsOf("en");

/** The page opened again where Google, email and passwords are set up (none are locally). */
async function signInSetUp(page: Page, to: string) {
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { accounts: true, google: true, email: true, onlineNeedsSignIn: true, passwords: true, minAge: 13 } }));
  const lang = new URL(page.url()).searchParams.get("lang") ?? "en";
  await page.goto(`${to}?lang=${lang}`);
}
/** The front door's box at one of its forms, or a closed account's card over it. Found by its places, never its words. */
async function frontDoor(page: Page, form: "up" | "in" | "code" | "claim" | "closed" = "up") {
  await page.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/email/verify", (r) => r.fulfill({ json: { claim: true } }));
  await page.route("**/api/auth/password", (r) => r.fulfill({ status: 403, json: { message: "Closed.", closed: true } }));
  if (form === "closed") await page.context().addCookies([{ name: "hc_support", value: "ABCDE-FGHJK", url: page.url() }]);
  await signInSetUp(page, "/");
  const box = page.locator(".signin-box");
  await expect(box).toBeVisible();
  if (form === "up") return;
  await box.locator(".signin-other").click();
  if (form === "in") return;
  if (form === "closed") {
    await box.locator("input").nth(0).fill("Ann");
    await box.locator("input").nth(1).fill("a password of hers");
    await box.locator('button[type="submit"]').click();
    return expect(page.locator(".closed-card .support-code")).toBeVisible();
  }
  await box.locator(".signin-forgot button").click();
  await box.locator("input").first().fill("ann@example.com");
  await box.locator(".btn-secondary").click();
  await expect(box.locator("input").nth(1)).toBeEnabled();
  if (form === "code") return;
  await box.locator("input").nth(1).fill("123456");
  await box.locator('button[type="submit"]').click();
  await expect(box.locator(".signin-how")).toBeVisible();
}
/** Settings as a signed-in account's, with one of its sign-in cards open. */
async function accountCard(page: Page, row: "Password" | "Email", card: string) {
  await page.route(/\/api\/me(\?.*)?$/, async (r) => {
    const real = (await (await r.fetch()).json()) as { user: object };
    await r.fulfill({ json: { ...real, user: { ...real.user, signedIn: true, password: row === "Email" || undefined } } });
  });
  await signInSetUp(page, "/settings");
  await expect(page.locator(".fd-settings[data-settled]")).toBeAttached({ timeout: 15_000 });
  await page.locator(".settings-row > button").nth(row === "Password" ? 0 : 1).click();
  await expect(page.locator(card)).toBeVisible();
}

/**
 * The screens moved to `t()` so far, each with what shows once it's drawn: Settings (the side menu beside it on a computer), the
 * Handbook, your friends, home, Boss Battle, the ladder, your profile, the match's and the shop's screens, Chess Town, the dungeon and the
 * boss battles' and tower's end pages (not the Colosseum: each opening seats other bots). `settled`: what shows once its late parts are in,
 * where it has any (Settings' account, email and friends sections wait on the server): an element whose `data-settled` is "1" once all of
 * them came, "failed" if one didn't.
 */
const SCREENS: readonly Screen[] = [
  { path: "/settings", ready: ".fd-settings h1", settled: ".fd-settings[data-settled]" },
  { path: "/handbook", ready: ".fd-faq .faq-toc" },
  { path: "/friends", ready: "#fp-offline" },
  { path: "/?nolanding", ready: ".fd-home" },
  { path: "/boss?nolanding", ready: ".rd-options" },
  { path: "/ladder?nolanding", ready: ".ld-cols" },
  { path: "/profile", ready: ".fd-page .fd-seen" },
  // (Signing up and in, Dec 24: the front door as it is where sign-in is set up, each of its forms, then the cards over it.)
  { path: "/", name: "the front door: create your account", ready: "#app > *", areas: ["signin", "landing"], open: (page) => frontDoor(page) },
  { path: "/", name: "the front door: sign in", ready: "#app > *", areas: ["signin", "landing"], open: (page) => frontDoor(page, "in") },
  { path: "/", name: "the front door: sign in with a code", ready: "#app > *", areas: ["signin", "landing"], open: (page) => frontDoor(page, "code") },
  { path: "/", name: "the front door: get back in", ready: "#app > *", areas: ["signin", "landing"], open: (page) => frontDoor(page, "claim") },
  { path: "/", name: "a closed account's card", ready: "#app > *", areas: ["signin", "landing"], open: (page) => frontDoor(page, "closed") },
  { path: "/", name: "Set a password", ready: "#app > *", areas: ["signin"], open: (page) => accountCard(page, "Password", ".password-card") },
  { path: "/", name: "Confirm your email", ready: "#app > *", areas: ["signin"], open: (page) => accountCard(page, "Email", ".confirm-email") },
  { path: "/?scene=pick-name", name: "pick your username", ready: ".pick-name", areas: ["signin"] },
  { path: "/?scene=edit-name", name: "edit name & icon", ready: "#edit-name-line", areas: ["profile"] },
  ...MATCH_SCREENS,
  ...SHOP_SCREENS,
  { path: "/town", name: "Chess Town", ready: 'canvas[data-ready="1"]', areas: ["town"] },
  { path: "/dungeon-tokens", name: "the dungeon's floor", ready: ".dt-view:not(:has(.dt-loading))", areas: ["dungeon"] },
  { path: "/?scene=boss-win-stand", name: "a boss battle won", ready: ".boss-results .results-top", areas: ["boss", "results"] },
  { path: "/?scene=tower-floor", name: "a tower floor won", ready: ".tw-result", areas: ["tower", "results"] },
  { path: "/?scene=tower-climb-over", name: "a climb over", ready: ".tw-result", areas: ["tower", "results"] },
];

const NOW = new Date("2026-12-23T18:00:07Z");

/** A pixel of rounding either way. */
const SLACK = 1;

interface Box {
  path: string;
  /** Its own words, if any. */
  text: string;
  /** Words (inline text, or a Fit label), which may be wider than the English; every other element is a box, never bigger than the English. */
  words: boolean;
  /** A box of words only, with nothing drawn around them (no background or border, no elements inside: a title): it may grow when
   * nothing beside it moves or changes size for it. */
  plain: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  /** How far it reaches out of the box it sits in (0 when whole inside it). */
  out: number;
  /** What's in it doesn't fit: cut off where it clips, else spilling out of it (a wrapped line below a box of fixed height). */
  spills: boolean;
}

/** Every visible element, in document order: its place, its size, its own words, and whether its words fit. */
function measure(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const out: Box[] = [];
    const where = (el: Element) => {
      const parts: string[] = [];
      for (let e: Element | null = el; e && e.id !== "app"; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:${Array.prototype.indexOf.call(e.parentElement?.children ?? [], e)}`);
      return parts.join(">");
    };
    const isWords = (el: Element) => el.classList.contains("fit") || getComputedStyle(el).display === "inline";
    for (const el of document.querySelectorAll("#app *")) {
      if (el instanceof HTMLOptionElement || el.closest("svg")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").trim();
      const words = isWords(el);
      let reach = 0;
      let box = el.parentElement;
      while (box && box.id !== "app" && isWords(box)) box = box.parentElement;
      if (box) {
        const b = box.getBoundingClientRect();
        reach = Math.max(0, b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom);
      }
      const h = el as HTMLElement;
      const cs = getComputedStyle(el);
      const drawn = cs.backgroundImage !== "none" || !/^rgba\(.*, 0\)$|^transparent$/.test(cs.backgroundColor) || ["Top", "Right", "Bottom", "Left"].some((s) => parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`)) > 0);
      const plain = !!own && el.children.length === 0 && !drawn;
      out.push({ path: where(el), text: own, words, plain, x: r.left, y: r.top, w: r.width, h: r.height, out: reach, spills: h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1 });
    }
    return out;
  });
}

async function boxes(browser: Browser, size: (typeof KEY_SIZES)[number], { path, ready, settled, open, live }: Screen, lang: string): Promise<Box[]> {
  // (Reduced motion holds every loop on its first frame, so English and the translation are measured at the same frame: the rank emblems'
  // loops step along their row, and a strip one 48 px frame further on read as a box reaching out by 240 px against English's 192. Dec 19.)
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hunchess.tutorial.dismissed", "1");
      localStorage.setItem("hunchess.events.quiet", "1");
      localStorage.setItem("hunchess.gamesFinished", "99");
    } catch {
      /* no storage */
    }
  });
  try {
    const page = await ctx.newPage();
    // (A text drawn before its area's words were loaded shows its key: i18n/index.ts says so.)
    const wordless: string[] = [];
    page.on("console", (m) => m.text().startsWith("i18n:") && wordless.push(m.text()));
    // (One moment for every measurement, so home's live window shows the same position and words in each language.)
    if (!live) await page.clock.setFixedTime(NOW);
    // (The guest account is made before the page opens: a page making it as it asks for the ladder showed another row of your own.)
    await ctx.request.get("/api/me");
    await page.goto(`${path}${path.includes("?") ? "&" : "?"}lang=${lang}`);
    // (As long as town.spec.ts gives it: Chess Town's map takes more than 5 s to be drawn on a busy machine.)
    await expect(page.locator(ready)).toBeVisible({ timeout: 40_000 });
    await open?.(page);
    await page.evaluate(() => document.fonts.ready);
    // The screen's late parts are in before measuring (Dec 18: Settings' account and email sections wait on the server's answers, and a
    // capture taken before them failed "the same elements as English" now and then). Where the screen marks them in (`settled`, Dec 19),
    // that mark: a quiet count could settle before a slow answer came (main ee2671c7). Then, as before, the same element count three reads
    // in a row.
    // (Dec 19, main ffeb4d3c: the friends section came after the account's mark, so the mark waits for the friends list too. A page whose
    // account or friends list failed to load is missing sections, so it's never compared: that fails here, naming why.)
    if (settled) {
      await expect(page.locator(settled)).toBeAttached({ timeout: 15_000 });
      await expect(page.locator(settled), `${lang} ${path} ${size.name}: the account and friends list loaded`).toHaveAttribute("data-settled", "1");
    }
    let last = -1;
    let same = 0;
    await expect
      .poll(
        async () => {
          const n = await page.evaluate(() => document.getElementsByTagName("*").length);
          same = n === last ? same + 1 : 0;
          last = n;
          return same >= 2;
        },
        { intervals: [300], timeout: 15_000 },
      )
      .toBe(true);
    expect(wordless, `${lang} ${path}: every text's words are loaded with its screen (lazy.tsx)`).toEqual([]);
    return await measure(page);
  } finally {
    await ctx.close();
  }
}

/** The languages a screen is measured in: those with words in one of its areas. */
const langsOf = ({ areas }: Screen): string[] => LANGS.filter((l) => !areas || areas.some((a) => existsSync(`${I18N}${a}/${l}.json`)));

// (A test a screen, so no single one runs for ten minutes, a miss names its screen and CI's shards share them. A screen no language is
// translated for yet, or a game being played, is opened in English at one size, for a text whose area isn't loaded with its screen.)
for (const screen of SCREENS) test(`a translation may run longer, but no box grows and the words stay inside their box, on every translated screen at every key size (Eric, Dec 18: docs/rules/eric.md): ${screen.name ?? screen.path} @phone-only`, async ({ browser }) => {
  const langs = screen.live ? [] : langsOf(screen);
  test.setTimeout(60_000 + (langs.length + 1) * KEY_SIZES.length * 8_000);
  if (!langs.length) return void (await boxes(browser, KEY_SIZES[0]!, screen, "en"));
  const at = screen.name ?? screen.path;
  // (One line per miss, with the sizes where it happens: a language's file is fixed text by text, or the label is made a Fit.)
  const misses = new Map<string, string[]>();
  const miss = (what: string, size: string) => misses.set(what, [...(misses.get(what) ?? []), size]);
  /** Each language's words seen on a measured screen, for the list of the ones that run long (Eric's "extra check"). */
  const seen = new Map<string, Set<string>>(langs.map((l) => [l, new Set()]));
  const px = (n: number) => Math.round(n);
  for (const size of KEY_SIZES) {
    const english = await boxes(browser, size, screen, "en");
    for (const lang of langs) {
      const theirs = await boxes(browser, size, screen, lang);
      const where = `${lang} ${at} ${size.name} (${size.width} × ${size.height})`;
      expect(theirs.map((b) => b.path), `${where}: the same elements as English`).toEqual(english.map((b) => b.path));
      theirs.forEach((b, i) => {
        const en = english[i]!;
        if (b.text) seen.get(lang)!.add(b.text);
        const name = b.text ? `"${b.text}" (English "${en.text}")` : `the box around "${firstWords(theirs, i)}"`;
        const what = `${lang} ${at}: ${name} (${b.path})`;
        if (!b.words && (b.w > en.w + SLACK || b.h > en.h + SLACK)) {
          const was = `${size.name} ${px(b.w)} × ${px(b.h)}, English ${px(en.w)} × ${px(en.h)} px`;
          // (A plain box of words, a title, may grow into free room: what's beside it keeps its English size and place.)
          const pushed = b.plain ? siblings(theirs, i).find((j) => moved(theirs[j]!, english[j]!)) : undefined;
          if (!b.plain) miss(`${what} is bigger (a longer text grew it or wrapped)`, was);
          else if (pushed !== undefined) miss(`${what} grew and pushed ${theirs[pushed]!.text ? `"${theirs[pushed]!.text}"` : theirs[pushed]!.path}`, was);
        }
        if (b.out > en.out + SLACK) miss(`${what} reaches out of its box`, `${size.name} by ${px(b.out)} px, English ${px(en.out)}`);
        if (b.spills && !en.spills) miss(`${what}: what's in it doesn't fit (cut off, or spilling out)`, size.name);
      });
    }
  }
  // (Eric's "extra check": each text well past its English that this screen showed is listed. Nothing fails here; `i18n.test.ts` lists them all.)
  for (const lang of langs) {
    const theirs = wordsOf(lang);
    const lines = longerKeys(EN, theirs).flatMap((l) => {
      const shown = new RegExp(`^${l.theirs.trim().replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+(\\\|[^{}]*)?\}/g, ".+")}$`);
      const on = [...seen.get(lang)!].some((t) => shown.test(t));
      return on ? [`  ${l.key}: "${l.theirs}" (English "${l.english}")`] : [];
    });
    if (!lines.length) continue;
    const note = `${lang}: more than ${LONGER_BY * 100}% longer than the English, on ${at}:\n${lines.join("\n")}`;
    test.info().annotations.push({ type: "longer", description: note });
    console.info(note);
  }
  expect([...misses].map(([what, sizes]) => `${what}: ${sizes.join(", ")}`), "a translation grew a box or reaches out of one: reword it, or make the label a Fit (packages/app/src/i18n/README.md)").toEqual([]);
});

/** The other measured elements with the same parent as element `i` (its neighbors). */
function siblings(all: Box[], i: number): number[] {
  const parent = all[i]!.path.replace(/>[^>]+$/, "");
  return all.flatMap((b, j) => (j !== i && b.path.replace(/>[^>]+$/, "") === parent ? [j] : []));
}

/** It's not where it was in English, or not the same size. */
function moved(b: Box, en: Box): boolean {
  return Math.max(Math.abs(b.x - en.x), Math.abs(b.y - en.y), Math.abs(b.w - en.w), Math.abs(b.h - en.h)) > SLACK;
}

/** The first words in or after box `i` (to name a box that has none of its own). */
function firstWords(all: Box[], i: number): string {
  const inside = all.slice(i).find((b) => b.text && b.path.startsWith(all[i]!.path));
  return inside?.text ?? "";
}
