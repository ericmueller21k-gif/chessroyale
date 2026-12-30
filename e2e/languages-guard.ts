import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Browser, type Page } from "@playwright/test";
import { KEY_SIZES } from "../packages/app/src/sizes/key-sizes.ts";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { test } from "./helpers.ts";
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
const ALL_LANGS = [...new Set(AREAS.flatMap((a) => readdirSync(I18N + a)))].map((f) => f.replace(/\.json$/, "")).filter((l) => l !== "en").sort();
/** All of them, but on a pull request that changes nothing but some languages' own files: those (E2E_LANGS, "de fr": e2e/ci-select.mjs, `langsOf`). */
const ASKED = (process.env.E2E_LANGS ?? "").split(" ").filter(Boolean);
const LANGS = ASKED.length ? ALL_LANGS.filter((l) => ASKED.includes(l)) : ALL_LANGS;
/** A language's words, all areas together. */
const wordsOf = (lang: string): Record<string, string> =>
  Object.assign({}, ...AREAS.map((a) => `${I18N}${a}/${lang}.json`).filter((f) => existsSync(f)).map((f) => JSON.parse(readFileSync(f, "utf8")) as Record<string, string>));
const EN = wordsOf("en");

/** How many languages' pages are open at once (most of a visit is waiting for the page to settle: Dec 24). */
const AT_ONCE = 3;
/** A screen the languages guard measures (measureScreens). */
export interface Screen {
  path: string;
  ready: string;
  settled?: string;
  /** What this entry shows, where the path doesn't say it. */
  name?: string;
  /** The areas its texts are in: a language with no file in any of them isn't measured on it (it would show English against English). */
  areas?: readonly Area[];
  /** From `ready` to what's measured: a tab, a pop-up. */
  open?: (page: Page) => Promise<void>;
  /** A game being played, never the same twice: opened in English for the words it's missing, never measured against another language. */
  live?: boolean;
}

const NOW = new Date("2026-12-23T18:00:07Z");

/** A pixel of rounding either way. */
const SLACK = 1;

interface Box {
  path: string;
  /** Its own words, if any, and how wide they are. */
  text: string;
  own: number;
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
      const range = document.createRange();
      const wide = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).reduce((w, n) => (range.selectNodeContents(n), w + range.getBoundingClientRect().width), 0);
      out.push({ path: where(el), text: own, own: wide, words, plain, x: r.left, y: r.top, w: r.width, h: r.height, out: reach, spills: h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1 });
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
    // (Chess Town's bosses and kids say a line in its chat every 20 to 45 s, in English everywhere: a page slower to be measured had one line
    // more than the others. They're kept quiet from the first second. Dec 30.)
    if (!live) await page.addInitScript(() => void setInterval(() => (window as unknown as { __townChatter?: (on: boolean) => void }).__townChatter?.(false), 1000));
    // (A text drawn before its area's words were loaded shows its key: i18n/index.ts says so.)
    const wordless: string[] = [];
    page.on("console", (m) => m.text().startsWith("i18n:") && wordless.push(m.text()));
    // (One moment for every measurement, so home's live window shows the same position and words in each language.)
    if (!live) await page.clock.setFixedTime(NOW);
    // (Two answers of the server's, held still. The Weekly Cup's countdown runs on the server's clock, so its answer says the same moment:
    // else the card read "3d 0h" until the next second and "2d 12h" after it, and a page measured between the two failed. And home's live
    // window shows a real match while one is on, another test's: never here. Dec 24.)
    const held = { events: { now: NOW.getTime() }, live: { featured: null } };
    if (!live)
      for (const [name, still] of Object.entries(held))
        await page.route(new RegExp(`/api/${name}(\\?|$)`), async (route) => {
          try {
            const res = await route.fetch();
            await route.fulfill({ response: res, json: { ...((await res.json()) as object), ...still } });
          } catch {
            // (No answer, not JSON, or the page has closed.)
            await route.abort().catch(() => undefined);
          }
        });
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
    // (Dec 30: and the account itself first, on every screen. Past the splash's 4 s a page is drawn without it, and the chat column's "Turn on
    // chat", a line of home's and most of Settings came with its answer, after three quiet reads.)
    await expect(page.locator("html[data-account-in]"), `${lang} ${path} ${size.name}: the account answered`).toBeAttached({ timeout: 15_000 });
    if (settled) {
      await expect(page.locator(settled)).toBeAttached({ timeout: 15_000 });
      await expect(page.locator(settled), `${lang} ${path} ${size.name}: the account and friends list loaded`).toHaveAttribute("data-settled", "1");
    }
    let last = -1;
    let same = 0;
    await expect
      .poll(
        async () => {
          // (And no loading view, home's live window drawn, whose recording is a file of its own, and nothing short still coming in, as the
          // queue's seats pop in one by one: Dec 24. Nor a boss token still without its picture, a file of its own: TokenArt.tsx, Dec 30.)
          const [n, moving] = await page.evaluate(() => [
            document.getElementsByTagName("*").length,
            !!document.querySelector(".page-loading, .fd-livewin.empty, .token-art:not([data-drawn])") || document.getAnimations().some((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().endTime ?? 0) < 5000),
          ] as const);
          same = n === last && !moving ? same + 1 : 0;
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

/**
 * A test a screen, so no single one runs for ten minutes, a miss names its screen and CI's shards share them. Five spec files call it, each
 * with its screens, because CI hands out whole files (Dec 24: in five languages one file was about an hour): languages.spec.ts (the front
 * door), languages-match.spec.ts, languages-shop.spec.ts, languages-coins.spec.ts and languages-places.spec.ts. A screen no language is translated for yet, or a
 * game being played, is opened in English at one size, for a text whose area isn't loaded with its screen.
 */
export function measureScreens(screens: readonly Screen[]) {
  // (The screens share a shard's two workers: each test makes its own accounts and pages.)
  test.describe.configure({ mode: "parallel" });
  for (const screen of screens) test(`a translation may run longer, but no box grows and the words stay inside their box, on every translated screen at every key size (Eric, Dec 18: docs/rules/eric.md): ${screen.name ?? screen.path} @phone-only`, async ({ browser }) => {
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
      const measured = new Map<string, Box[]>();
      const all = ["en", ...langs];
      while (all.length) await Promise.all(all.splice(0, AT_ONCE).map(async (l) => void measured.set(l, await boxes(browser, size, screen, l))));
      const english = measured.get("en")!;
      for (const lang of langs) {
        const theirs = measured.get(lang)!;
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
}

/** The other measured elements with the same parent as element `i` (its neighbors). */
function siblings(all: Box[], i: number): number[] {
  const parent = all[i]!.path.replace(/>[^>]+$/, "");
  return all.flatMap((b, j) => (j !== i && b.path.replace(/>[^>]+$/, "") === parent ? [j] : []));
}

/**
 * It's not where it was in English, or not the same size. A box with words of its own is as wide as they are, and they differ in every
 * language: it hasn't moved when it's on the same line, as tall, and starts, is centered or ends at the same place (a value at a row's
 * end), unless it got narrower than its words did (squeezed).
 */
function moved(b: Box, en: Box): boolean {
  const off = (...by: number[]) => Math.max(...by.map(Math.abs)) > SLACK;
  const left = b.x - en.x;
  const wider = b.w - en.w;
  if (!b.text || !en.text) return off(left, wider, b.y - en.y, b.h - en.h);
  const squeezed = wider < Math.min(0, b.own - en.own) - SLACK;
  return off(b.y - en.y, b.h - en.h) || squeezed || (off(left) && off(left + wider / 2) && off(left + wider));
}

/** The first words in or after box `i` (to name a box that has none of its own). */
function firstWords(all: Box[], i: number): string {
  const inside = all.slice(i).find((b) => b.text && b.path.startsWith(all[i]!.path));
  return inside?.text ?? "";
}
