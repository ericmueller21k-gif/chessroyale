import { useLayoutEffect, type MutableRef } from "preact/hooks";
import type { ComponentChild, ComponentChildren } from "preact";
import { placeWord } from "../boss-words.ts";
import { shorter } from "../dock-lines.ts";
import { t, type Key, type Vars } from "../i18n/index.ts";

/**
 * The words in the boss dock's status box, one line on every screen (Eric, Oct 25), whole at every width (Dec 22): what doesn't fit first
 * says it in fewer words, then in smaller letters (never under 11 px), and only then leaves out what matters least. The box never grows.
 *
 * A line marks its own words:
 * - `Long`: left out first, or replaced by the `Short` beside it;
 * - `Extra` (or a whole `.dock-line.dk-extra`): left out when the short words don't fit either;
 * - `.dk-crowd`: the crowd's move beside a line about you: left out before any of yours is (you see it played on the board);
 * - a second `.dock-line`: left out last of all, unless it holds a button.
 */
export const Long = ({ children }: { children: ComponentChildren }) => <span class="dk-long">{children}</span>;
/** (Written by its attribute, so the line's own text stays the full sentence.) */
export const Short = ({ children }: { children: string }) => <span class="dk-short" data-s={children} />;
export const Extra = ({ children }: { children: ComponentChildren }) => <span class="dk-extra">{children}</span>;

/**
 * A text of the dock's that marks its own words (i18n/README.md, "Words that may go"), so each language says which of its words can:
 * `[the boss]` is `Long`, `[the blow|it]` a `Long` with the `Short` said in its place, `[+ picked]` is `Extra`, and `[+|Chances ]` an `Extra`
 * said only among the short words. `parts`: the elements drawn at their `{name}`, as `rich` has them.
 */
export function marked(key: Key, vars?: Vars, parts: Record<string, ComponentChild> = {}): ComponentChild[] {
  const drawn = (words: string) =>
    words
      .split(/(\{\w+\})/)
      .filter(Boolean)
      .map((bit) => parts[bit.slice(1, -1)] ?? bit);
  return t(key, vars)
    .split(/(\[[^\]]*\])/)
    .filter(Boolean)
    .flatMap((bit) => {
      if (!bit.startsWith("[")) return drawn(bit);
      const extra = bit[1] === "+";
      const [long, short] = bit.slice(extra ? 2 : 1, -1).split("|");
      const words = [long && (extra ? drawn(long) : <Long>{drawn(long)}</Long>), short && <Short>{short}</Short>];
      return extra ? <Extra>{words}</Extra> : words;
    });
}

/** A power's line, with its shorter form where it has one. */
export function Say({ children: line }: { children: string }) {
  const short = shorter(line);
  return short ? (
    <>
      <Long>{line}</Long>
      <Short>{short}</Short>
    </>
  ) : (
    <>{line}</>
  );
}

/**
 * Fits the words in `el` (.dk-text) into its width: the first of the tries below that is whole. Fewer words come before smaller letters. Every try is
 * one class (styles.css, "The status box's words"), so what Preact drew is never changed.
 */
export function fitWords(el: HTMLElement): void {
  const lead = ["fit-lead", "fit-lead fit-short", "fit-lead fit-short fit-tight"];
  const groups = el.querySelector(".dk-crowd") ? [["", "fit-crowd", ...lead]] : [["", "fit-short", "fit-short fit-tight"], lead];
  const tries = groups.flatMap((words) =>
    ["", "fit-12", "fit-11"].flatMap((size) => words.map((w) => `dk-text ${w} ${size}`.replace(/\s+/g, " ").trim()),
    ),
  );
  // (The very last: without the boss's face before his ":" line.)
  tries.push(`${tries[tries.length - 1]!} fit-bare`);
  const room = el.getBoundingClientRect().width;
  if (!room) return;
  // (A pair's narrow box beside its board, two-boards.css: its words wrap, so they fit by their rows' height.)
  const wraps = getComputedStyle(el).whiteSpace === "normal";
  for (const t of tries) {
    el.className = `${t} fitting`;
    if (wraps) {
      if (el.offsetHeight <= el.parentElement!.clientHeight && el.scrollWidth <= el.clientWidth) {
        el.className = t;
        return;
      }
      continue;
    }
    let [left, right] = [Infinity, -Infinity];
    for (const c of el.children) {
      const r = c.getBoundingClientRect();
      if (!r.width) continue;
      left = Math.min(left, r.left);
      right = Math.max(right, r.right);
    }
    if (right - left <= room) {
      el.className = t;
      return;
    }
  }
  // (Too long even so, a player's long name: cut at its end, "…", as before.)
  el.className = tries[tries.length - 1]!;
}

/** Keeps the words fitted: before the paint when they change, and when their room does (the window, the clock beside them). */
export function useFitWords(ref: MutableRef<HTMLDivElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const now = `${el.querySelectorAll("*").length}:${el.textContent}:${[...el.querySelectorAll<HTMLElement>(".dk-short")].map((x) => x.dataset.s).join()}`;
    if (fitted.get(el) === now) return;
    fitted.set(el, now);
    fitWords(el);
  });
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !on) {
      // (Words that fit themselves, Lights out's rounds: not in the size the line before them took.)
      el.className = "dk-text";
      fitted.delete(el);
    }
    if (!el || !on) return;
    let was = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === was) return;
      was = el.clientWidth;
      fitWords(el);
    });
    ro.observe(el);
    let live = true;
    void document.fonts?.ready.then(() => live && fitWords(el));
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [on]);
}
/** You're struck: "You played worst. You finish 12th."; the first sentence alone while your place isn't known (online it comes with the results). */
export const struckWords = (place: number | null | undefined, ending: (n: number) => string | undefined): ComponentChild =>
  place ? <><Long>{t("boss.youPlayedWorst")} </Long>{t("boss.youFinish", { place: placeWord(place, ending(place) ?? "th") })}</> : t("boss.youPlayedWorst");

const fitted = new WeakMap<HTMLElement, string>();
