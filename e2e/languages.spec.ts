import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Browser, type Page } from "@playwright/test";
import { KEY_SIZES } from "../packages/app/src/sizes/key-sizes.ts";
import { test } from "./helpers.ts";

/**
 * Every language fits the English box (Eric, Dec 17, a standing rule: docs/rules/eric.md; docs/areas/languages.md). The translated
 * screens are opened in each language (`?lang=<code>`, shown at once and not remembered) and in English at every key size, and every
 * element with text of its own is measured: none may be wider or taller than its English twin (a taller one wrapped), or spill out of
 * its own box. The two pages have the same elements in the same order, as only the words change.
 */

const I18N = fileURLToPath(new URL("../packages/app/src/i18n/", import.meta.url));
/** The languages with a file (es.json, pt-BR.json, …); English is the measure. */
const LANGS = readdirSync(I18N)
  .filter((f) => /^[a-z]{2}(-[A-Z]{2})?\.json$/.test(f) && f !== "en.json")
  .map((f) => f.replace(/\.json$/, ""));

/** The screens moved to `t()` so far, each with what shows once it's drawn: Settings (the side menu beside it on a computer) and the Handbook. */
const SCREENS = [
  { path: "/settings", ready: ".fd-settings h1" },
  { path: "/handbook", ready: ".fd-faq .faq-toc" },
];

/** A pixel of rounding either way. */
const SLACK = 1;

interface Box {
  path: string;
  text: string;
  w: number;
  h: number;
  spills: boolean;
}

/** Every visible element with text of its own, in document order: its place, its text, its size, and whether its text spills out. */
function measure(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const out: Box[] = [];
    const where = (el: Element) => {
      const parts: string[] = [];
      for (let e: Element | null = el; e && e.id !== "app"; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:${Array.prototype.indexOf.call(e.parentElement?.children ?? [], e)}`);
      return parts.join(">");
    };
    for (const el of document.querySelectorAll("#app *")) {
      if (el instanceof HTMLOptionElement || el.closest("svg")) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").trim();
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const h = el as HTMLElement;
      const style = getComputedStyle(h);
      const clips = style.overflowX !== "visible" || style.textOverflow === "ellipsis";
      out.push({ path: where(el), text: own, w: r.width, h: r.height, spills: clips && (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1) });
    }
    return out;
  });
}

async function boxes(browser: Browser, size: (typeof KEY_SIZES)[number], { path, ready }: (typeof SCREENS)[number], lang: string): Promise<Box[]> {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1 });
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
    await page.goto(`${path}?lang=${lang}`);
    await expect(page.locator(ready)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    return await measure(page);
  } finally {
    await ctx.close();
  }
}

test("every language fits the English box, on every translated screen at every key size (Eric, Dec 17: docs/rules/eric.md) @phone-only", async ({ browser }) => {
  test.skip(LANGS.length === 0, "no language but English yet");
  test.setTimeout(60_000 + LANGS.length * SCREENS.length * KEY_SIZES.length * 8_000);
  // (One line per text that doesn't fit, with the sizes where it doesn't: a language's file is fixed text by text.)
  const misses = new Map<string, string[]>();
  const miss = (what: string, size: string) => misses.set(what, [...(misses.get(what) ?? []), size]);
  for (const screen of SCREENS) {
    for (const size of KEY_SIZES) {
      const english = await boxes(browser, size, screen, "en");
      for (const lang of LANGS) {
        const theirs = await boxes(browser, size, screen, lang);
        const where = `${lang} ${screen.path} ${size.name} (${size.width} × ${size.height})`;
        expect(theirs.map((b) => b.path), `${where}: the same elements as English`).toEqual(english.map((b) => b.path));
        theirs.forEach((b, i) => {
          const en = english[i]!;
          const text = `${lang} ${screen.path}: "${b.text}" (English "${en.text}")`;
          if (b.w > en.w + SLACK) miss(`${text} is wider`, `${size.name} ${Math.round(b.w)} > ${Math.round(en.w)} px`);
          if (b.h > en.h + SLACK) miss(`${text} is taller (it wrapped, or its font's lines are taller)`, `${size.name} ${Math.round(b.h)} > ${Math.round(en.h)} px`);
          if (b.spills && !en.spills) miss(`${text} spills out of its box`, size.name);
        });
      }
    }
  }
  expect([...misses].map(([what, sizes]) => `${what}: ${sizes.join(", ")}`), "a translation took more room than its English: reword it to fit (packages/app/src/i18n/README.md)").toEqual([]);
});
