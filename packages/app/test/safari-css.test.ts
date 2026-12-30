import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const src = join(import.meta.dirname, "../src");
const sheets = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".css"))
  .map((f) => ({ f, css: readFileSync(join(src, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "") }));

/** Safari knows `user-select` only as `-webkit-user-select` (the page itself is unselectable), so words to copy need both names. */
test("words a player can select are selectable in Safari too", () => {
  const missing = sheets.flatMap(({ f, css }) =>
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => /(^|[;\s])user-select: (text|all)/.test(body!) && !/-webkit-user-select: (text|all)/.test(body!))
      .map(([, selector]) => `${f}: ${selector!.trim()}`));
  expect(missing).toEqual([]);
});

/** Safari gives 0 for a `vw`, `dvh` or `cqw` inside `atan2()` (Dec 24): each goes through a registered length (styles.css, `--len-a`). */
test("a length divided with tan(atan2()) comes through --len-a or --len-b", () => {
  const uses = sheets.flatMap(({ f, css }) => [...css.matchAll(/atan2\(([^,]{0,40})/g)].map(([, a]) => `${f}: ${a}`));
  expect(uses.length).toBeGreaterThan(8);
  expect(uses.filter((u) => !/: var\(--len-[ab]\)/.test(u))).toEqual([]);
});

/** Inside a CSS zoom Safari hands a `--len-a` over times the zoom (Dec 25: a raid's boss 193 px tall for 235), so a `--len-b: 1px` cancels it. */
test("a scale worked out inside a zoom has the zoom cancelled", () => {
  const all = sheets.map((s) => s.css).join("");
  expect(all.match(/zoom: tan\(atan2\(var\(--len-a\), 1px\)\)/g) ?? []).toEqual([]);
  expect(all).toMatch(/\.es-screen \.results-duo \{[^}]*--len-b: 1px;\s*--len-a: calc\(100cqw \/ tan\(atan2\(var\(--len-b\), 1px\)\)\)/);
  // (The 1 v 1's panel alone takes it bare: its container is outside the zoom.)
  expect([...all.matchAll(/([^{}]+)\{[^{}]*--len-a: 100cqw/g)].map(([, s]) => s!.trim())).toEqual([".dv-side > .dv-box"]);
});

/** Inside a CSS zoom Safari leaves `100dvh` as it is and other browsers multiply it (Dec 24): the window's size comes in px (`--win-h`). */
test("a zoomed page's height and column are measured from --win-h and --win-w", () => {
  const all = sheets.map((s) => s.css).join("");
  expect(all).toMatch(/var\(--win-h\)[^;]*\/ var\(--tz\)/);
  expect(all.match(/100(dvh|vw)[^;]*\/ var\(--(tz|dv-k)[^;]*/g) ?? []).toEqual([]);
});

/** Safari has no `ascent-override`: Russian lines were 8% taller there (Dec 24). A font's height goes in its file (build-cyrillic-font.py). */
test("no font's line height comes from the styles", () => {
  expect(sheets.filter(({ css }) => /(ascent|descent|line-gap)-override|[^-]size-adjust:/.test(css)).map(({ f }) => f)).toEqual([]);
});

/** Safari kept the height a flex row had stretched the board to: a window made smaller left the board tall and narrow (Dec 24). */
test("the board isn't stretched by its row, so it gets smaller with the window", () => {
  expect(sheets.map((s) => s.css).join("")).toMatch(/\.board-row > \.board-wrap \{\s*align-self: flex-start;\s*\}/);
});

/** Safari on a Mac draws its own menu for a `select`, 22 px tall whatever height it's given (Dec 30): a player's menus draw their own look. */
test("a menu a player picks from has its look and height from us", () => {
  const all = sheets.map((s) => s.css).join("");
  for (const menu of [".fd-country select", ".coin-born select"]) {
    const own = [...all.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s!.split(",").some((one) => one.trim() === menu)).map(([, , body]) => body).join("");
    expect(own, menu).toMatch(/[^-]appearance: none/);
    expect(own, menu).toMatch(/min-height: 44px/);
  }
});
