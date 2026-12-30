import type { ComponentChildren, RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { inEnglish, lang, t, type Key, type Vars } from "../i18n/index.ts";

/**
 * A label whose words may run longer in another language than in English (Eric, Dec 18: "it can go longer as long as it doesn't throw
 * anything off ... or we just have to shrink the size of the text ... for the container"; docs/rules/eric.md, the languages rule). It
 * shows `t(k)` on one line. When those words would make its box bigger than the English words make it, or spill out of the box, the
 * words first take up to half of the box's padding (where the label is all it holds), then a smaller font until they fit, and the box keeps
 * the English's size and place. English is never touched.
 *
 * Measured once when the words change and once more after a window resize settles (never per frame), against an English twin put in
 * the label's place for a moment: the box's size with the English words is the size it keeps. Use it for a label in a box sized by its
 * words (a button) or a tight one (the side menu); a sentence in a paragraph needs none, as the guard (e2e/languages.spec.ts) measures it.
 * `en`: the English words, where `vars` holds words of ours that are translated too (a color's name). `hold`: the label keeps its own
 * English words' width both ways, whatever its box does (a column sized by several labels, a bar beside "Niv. 1/5"): longer words shrink to
 * it, shorter ones leave its room empty. `hold="least"`: only the shorter ones, where the box has room for longer words (a tab).
 * `room`: px it may take before and after it where something else is in the box too (a color's dot), in place of half the padding.
 */
type Hold = boolean | "least";
type Room = readonly [before: number, after: number];
export const Fit = ({ k, vars, en = inEnglish(k, vars), hold, room }: { k: Key; vars?: Vars; en?: string; hold?: Hold; room?: Room }) => <FitWords words={t(k, vars)} en={en} hold={hold} room={room} />;

/**
 * A Fit for words made of more than one key or by a function: `words` as shown, `en` the same in English (`asEnglish`). `drawn`: the words with a
 * mark in them (a star), drawn in their place; `en` has "\0" where the mark is.
 */
export function FitWords({ words: shown, en, hold = false, drawn, room }: { words: string; en: string; hold?: Hold; drawn?: ComponentChildren; room?: Room }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || lang() === "en" || shown === en) return;
    const go = () => fit(el, en, hold, room);
    go();
    fitting.set(el, go);
    // (A font that arrives after the first paint changes the words' width: once more when the fonts are in.)
    void document.fonts?.ready.then(() => fitting.has(el) && go());
    return () => {
      fitting.delete(el);
    };
  }, [shown, en, hold, room?.[0], room?.[1]]);
  return (
    <span class="fit" ref={ref}>
      {drawn ?? shown}
    </span>
  );
}

/**
 * One-line texts with a player's or a bot's name in them (each marked `data-fit` inside `root`): one too long for its box gets a smaller
 * font until it's whole, down to `min` px, and its box keeps its size (Eric: a smaller text before a bigger box). `data-fit="two"`: a name
 * still too long at `min` px takes two rows (class `fit-two`, whose styles the screen gives it; `--two`, for a name of one word: a width
 * that breaks it near its middle, never one letter alone). Measured before the first paint, all of
 * them in one layout a round (a list can hold 100), and again when the fonts are in and after a resize. `words`: what they say, so a
 * change measures them again. `gives`: what else sits in the row gives up room, only while a text is too long (`data-tight` on `root`;
 * the screen's styles say what goes): "1" before any text gets smaller, "2" when one is still cut at `min` px (`gives="all"`: "2" before any
 * gets smaller too).
 */
export function useFitLines(root: RefObject<HTMLElement>, words: string, min = 11, gives: boolean | "all" = false) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const go = () => {
      const lines = [...el.querySelectorAll<HTMLElement>("[data-fit]")];
      delete el.dataset.tight;
      for (const line of lines) line.style.fontSize = "";
      if (gives && tooLong(lines)) el.dataset.tight = "1";
      if (gives === "all" && tooLong(lines)) el.dataset.tight = "2";
      fitLines(lines, min);
      if (!gives || !tooLong(lines)) return;
      el.dataset.tight = "2";
      fitLines(lines, min);
    };
    go();
    fitting.set(el, go);
    void document.fonts?.ready.then(() => fitting.has(el) && go());
    return () => {
      fitting.delete(el);
    };
  }, [words, min, gives]);
}

/**
 * Names side by side in `root`, each centered at its own place (the odds' gems; each marked `data-name`): two that would come closer than
 * `gap` px both get smaller, and so does one wider than its box. Names with room keep their size. English is never touched.
 */
export function useFitRow(root: RefObject<HTMLElement>, words: string, gap = 4) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || lang() === "en") return;
    const go = () => {
      const names = [...el.querySelectorAll<HTMLElement>("[data-name]")];
      for (const n of names) Object.assign(n.style, { fontSize: "", lineHeight: "" });
      const was = names.map((n) => ({ px: parseFloat(getComputedStyle(n).fontSize), line: getComputedStyle(n).lineHeight }));
      const share = names.map(() => 1);
      // (A few rounds, as a font's width doesn't scale exactly with its size; all of them in one layout a round.)
      for (let round = 0; round < 3; round++) {
        const at = names.map((n) => n.getBoundingClientRect());
        const by = names.map((n, i) => Math.min(1, n.parentElement!.getBoundingClientRect().width / at[i]!.width));
        at.forEach((a, i) => {
          const b = at[i + 1];
          // (The next row's first name.)
          if (!b || b.left < a.left) return;
          const fits = ((b.left + b.right - a.left - a.right) / 2 - gap) / ((a.width + b.width) / 2);
          by[i] = Math.min(by[i]!, fits);
          by[i + 1] = Math.min(by[i + 1]!, fits);
        });
        if (by.every((x) => x > 0.995)) return;
        names.forEach((n, i) => {
          if (by[i]! > 0.995) return;
          share[i] = Math.max(SMALLEST, share[i]! * by[i]!);
          Object.assign(n.style, { fontSize: `${was[i]!.px * share[i]!}px`, lineHeight: was[i]!.line });
        });
      }
    };
    go();
    fitting.set(el, go);
    void document.fonts?.ready.then(() => fitting.has(el) && go());
    return () => {
      fitting.delete(el);
    };
  }, [words, gap]);
}

/**
 * Short lines under each other in `root`, each block marked `data-rows`, over the English lines in its parent's `::before` (not drawn, they give the
 * room): a block that takes more rows than the English, or is too wide, has its lines run on as one text (class `run`), then gets smaller,
 * down to `min` px (its rows closer under 9 px, where three may take the room of two). All of them in one layout a round (a list can hold 100). `words`: what they say.
 */
export function useFitRows(root: RefObject<HTMLElement>, words: string, min = 8) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || lang() === "en") return;
    const go = () => {
      let left = [...el.querySelectorAll<HTMLElement>("[data-en] > [data-rows]")];
      for (const b of left) {
        b.classList.remove("run");
        Object.assign(b.style, { fontSize: "", lineHeight: "" });
      }
      const size = left[0] ? parseFloat(getComputedStyle(left[0]).fontSize) : 0;
      for (const b of left) b.style.display = "none";
      const room = new Map(left.map((b) => [b, b.parentElement!.offsetHeight]));
      for (const b of left) b.style.display = "";
      for (let px = size + 0.25; left.length && px >= min; px -= 0.25) {
        left = left.filter((b) => b.offsetHeight > room.get(b)! || wordsWidth(b) > b.getBoundingClientRect().width + 0.02);
        for (const b of left)
          if (px > size) b.classList.add("run");
          else Object.assign(b.style, { fontSize: `${px}px`, lineHeight: px < 9 ? "1" : "" });
      }
    };
    go();
    fitting.set(el, go);
    void document.fonts?.ready.then(() => fitting.has(el) && go());
    return () => {
      fitting.delete(el);
    };
  }, [words, min]);
}

/** Whether one of them is cut as it stands. */
function tooLong(els: readonly HTMLElement[]): boolean {
  return els.some((el) => wordsWidth(el) > el.getBoundingClientRect().width + 0.02);
}

/** How wide its words are drawn, past its box too. */
function wordsWidth(el: HTMLElement): number {
  const words = document.createRange();
  words.selectNodeContents(el);
  return words.getBoundingClientRect().width;
}

function fitLines(els: readonly HTMLElement[], min: number): void {
  for (const el of els) {
    el.style.fontSize = "";
    el.style.lineHeight = "";
    el.classList.remove("fit-two");
  }
  let left = els.map((el) => {
    const box = el.getBoundingClientRect();
    return { el, room: box.width, line: box.height, px: parseFloat(getComputedStyle(el).fontSize), width: 0 };
  });
  for (let round = 0; round < 4 && left.length; round++) {
    // (The words' own width: their box as wide as they are, not shrunk by a row it's in, for the moment of the measure.)
    for (const t of left) Object.assign(t.el.style, { width: "max-content", flexShrink: "0" });
    for (const t of left) t.width = t.el.getBoundingClientRect().width;
    for (const t of left) Object.assign(t.el.style, { width: "", flexShrink: "" });
    left = left.filter((t) => t.width > t.room);
    for (const t of left) {
      if (t.px <= min) {
        if (t.el.dataset.fit !== "two") continue;
        t.el.classList.add("fit-two");
        t.el.style.setProperty("--two", /\s/.test(t.el.textContent!.trim()) ? "" : `${Math.ceil(t.width / 2 + min)}px`);
        t.el.style.lineHeight = "";
        continue;
      }
      t.px = Math.max(min, (t.px * (t.room - 0.5)) / t.width);
      t.el.style.fontSize = `${t.px}px`;
      // (The line keeps its height, so nothing under it moves up.)
      t.el.style.lineHeight = `${t.line}px`;
    }
    left = left.filter((t) => !t.el.classList.contains("fit-two"));
  }
}

let measurer: CanvasRenderingContext2D | null | undefined;
/** A text's width in ems, in `face` (a canvas: no layout); a rough width where there's no canvas (unit tests). */
export function ems(text: string, weight: string, spacing: number, face: string): number {
  measurer ??= typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!measurer) return text.length * (0.72 + spacing);
  measurer.font = `${weight} 100px ${face}`;
  return measurer.measureText(text).width / 100 + text.length * spacing;
}

const names = new Map<string, number>();
let pageFace = "";
/** A bold name's width in ems, in the page's font, measured once a name: a list of 100 sizes its names in CSS from it (RaceTower). */
export function nameEms(name: string): number {
  let w = names.get(name);
  if (w === undefined) {
    if (typeof document !== "undefined") pageFace ||= getComputedStyle(document.body).fontFamily;
    names.set(name, (w = ems(name, "700", 0, pageFace)));
  }
  return w;
}

/** The labels being fitted, each with its fit: all fitted again once a resize settles (a phone turned, a window dragged). */
const fitting = new Map<HTMLElement, () => void>();
let settle = 0;
if (typeof window !== "undefined") {
  window.addEventListener("resize", () => {
    clearTimeout(settle);
    settle = window.setTimeout(() => fitting.forEach((go) => go()), 200);
  });
}

/** The smallest the words get, as a share of their font: below it they'd be hard to read, and the guard shows the miss instead. */
const SMALLEST = 0.6;

/** How far the label, or what sits beside it, reaches past the box's padding (a centered label spills both ways, a pushed one at the end). */
function spill(box: HTMLElement): number {
  const b = box.getBoundingClientRect();
  const cs = getComputedStyle(box);
  const left = b.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
  const right = b.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
  let pastLeft = 0;
  let pastRight = 0;
  for (const child of box.children) {
    const r = child.getBoundingClientRect();
    if (r.width === 0) continue;
    pastLeft = Math.max(pastLeft, left - r.left);
    pastRight = Math.max(pastRight, r.right - right);
  }
  return pastLeft + pastRight;
}

/** The label's own width in CSS px, as its styles count it (a page zoomed for a tablet draws it bigger). */
const ownWidth = (el: HTMLElement): number => parseFloat(getComputedStyle(el).width) || 0;

/** The label's own width and its box's with the English words, and how far they spill out of it. */
function english(el: HTMLElement, box: HTMLElement, en: string): { label: number; box: number; spills: number } {
  // (The English twin: a copy of the label with the English words at the label's own font, in its place for a moment. The label
  // itself is only hidden, never changed, as Preact keeps its words.)
  const twin = el.cloneNode(true) as HTMLElement;
  twin.style.fontSize = "";
  twin.style.lineHeight = "";
  twin.style.minWidth = "";
  twin.style.marginInline = "";
  const said = en.split("\0").filter(Boolean);
  for (const n of [...twin.childNodes]) if (n instanceof Text) n.data = said.shift() ?? "";
  el.style.display = "none";
  box.insertBefore(twin, el);
  const was = { label: ownWidth(twin), box: box.getBoundingClientRect().width, spills: spill(box) };
  twin.remove();
  el.style.display = "";
  return was;
}

/** How much of its box's padding the words may take on each side, in CSS px: half of it, where nothing else is in the box. */
function sides(box: HTMLElement): Room {
  if (box.childNodes.length !== 1) return [0, 0];
  const cs = getComputedStyle(box);
  const half = Math.min(parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)) / 2 || 0;
  return [half, half];
}

/** How much bigger the label's box is with these words than with the English: wider, or spilling out further (than `took`, given to it). */
function growth(el: HTMLElement, box: HTMLElement, en: string, took = 0): number {
  const now = box.getBoundingClientRect().width;
  const spills = spill(box);
  const was = english(el, box, en);
  return Math.max(now - was.box, spills - was.spills - took, 0);
}

function fit(el: HTMLElement, en: string, hold: Hold, room?: Room): void {
  const box = el.parentElement;
  if (!box) return;
  el.style.fontSize = "";
  el.style.lineHeight = "";
  el.style.minWidth = "";
  el.style.marginInline = "";
  const own = hold ? english(el, box, en).label : 0;
  const style = getComputedStyle(el);
  const size = parseFloat(style.fontSize);
  // (The line keeps its height when the font gets smaller, so nothing under it moves up.)
  const line = parseFloat(style.height);
  // (Drawn px a CSS px: a page zoomed for a tablet.)
  const zoom = el.getBoundingClientRect().width / ownWidth(el) || 1;
  const over = (took: number) => (hold === true ? ownWidth(el) - own - took : growth(el, box, en, took * zoom) / zoom);
  let took = 0;
  let px = size;
  // (A few rounds, as a font's width doesn't scale exactly with its size.)
  for (let round = 0; round < 4; round++) {
    let more = over(took);
    if (more < 0.5) break;
    if (round === 0) {
      const [before, after] = room ?? sides(box);
      took = Math.min(more, before + after);
      if (took > 0) el.style.marginInline = [before, after].map((x) => `${(-took * x) / (before + after)}px`).join(" ");
      more = over(took);
      if (more < 0.5) break;
    }
    const width = ownWidth(el);
    if (width <= 0) break;
    px = Math.max(size * SMALLEST, (px * (width - more - 0.5)) / width);
    el.style.fontSize = `${px}px`;
    el.style.lineHeight = `${line}px`;
    if (px <= size * SMALLEST) break;
  }
  // (And what it took of the padding, which its margins give back: else its box ends up a px narrower than the English. Dec 28.)
  if (hold) el.style.minWidth = `${own + took}px`;
}
