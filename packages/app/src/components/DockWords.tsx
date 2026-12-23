import { useLayoutEffect, type MutableRef } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { championWords } from "../champion-on.ts";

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

/** The lines whose first sentence isn't a good short form of them ("{He}": the champion in play, he or she). */
const SHORTER: readonly (readonly [RegExp, string])[] = [
  [/^Watch his pieces: .*$/, "Watch his pieces."],
  [/^Out of time: a (safe|random) move was played for you$/, "Out of time: $1 move"],
  [/^Out of time: a (safe|random) move was played \((.*)\)$/, "Missed: a $1 pick ($2)"],
  [/^His blocks: nothing moves .*$/, "His blocks stop moves."],
  [/^(\w+) pieces are stunned\.$/, "$1 pieces stunned."],
  [/^Your pieces land on new squares\.$/, "Your pieces get moved."],
  [/^Lock-on Shot: your queen fell\.$/, "Your queen fell."],
  [/^Lock-on Shot: your (\w+) took it\.$/, "Your $1 was hit."],
  [/^Lock-on Shot: the shot was stopped\.$/, "The shot was stopped."],
  [/^Land on his dough to squash it\.$/, "Land on it to squash it."],
  [/^The fire spared the piece there\.$/, "The piece was spared."],
  [/^Alfil spent his move on the fusion\.$/, "He fused two pieces."],
  [/^Chub & Chirp spent their turn planting carrots\.$/, "They planted carrots."],
  [/^\w+ spent his turn (water|repaint)ing\.$/, "He $1ed this turn."],
  [/^.+ took that move back\.$/, "{He} took that move back."],
  [/^That move isn't allowed this turn\.$/, "That move isn't allowed."],
  [/^No result: the Hidden Boss couldn't connect\.$/, "He couldn't connect."],
  // (Why a move was refused, refused.ts: at most about 21 letters, whole in the narrowest box, one board of two at 900 px: 134 px.)
  [/^The board saw blocks that move\.$/, "The saw blocks it."],
  [/^The saw cut blocks that move\.$/, "The saw cut blocks it."],
  [/^A burning hoop is in the way\.$/, "A hoop is in the way."],
  [/^The crease stops your pieces\.$/, "The crease stops you."],
  [/^Pawns can't take a gold piece\.$/, "Pawns can't take gold."],
  [/^Moonlight holds that piece\.$/, "Moonlight holds it."],
  [/^The beam blocks that move\.$/, "The beam blocks it."],
  [/^A shield guards that piece\.$/, "A shield guards it."],
  [/^Take the naughty pawn first\.$/, "Naughty pawn first."],
  [/^A painted piece stops that move\.$/, "Paint stops that move."],
  [/^Scatter shot blocks that square\.$/, "Scatter shot blocks it."],
  [/^His only move: (.+)$/, "Only $1"],
  [/^Vote where your king stands$/, "Vote: your king's spot"],
  [/^Remember where his pieces are\.$/, "Remember his pieces."],
  [/^He stole time off your clock$/, "He stole your time"],
  [/^Fire burns only your pieces\.$/, "Only your pieces burn."],
  [/^(.+ burnt), .+ charred$/, "$1!"],
  [/^Charred! One more burns (it|them)$/, "One more burns $1"],
  [/^.+ isn't done yet\.$/, "Not done yet."],
  [/^Your move on the (\w+) board\.$/, "Your move: $1 board."],
  [/^Tap the board \w+ (plays on|strikes)\.$/, "Tap a board."],
  [/^Both bosses are thinking…$/, "They're thinking…"],
  [/^(.+) is thinking…$/, "$1…"],
  [/^The boards are getting ready…$/, "Getting ready…"],
  [/^No quiet move for him: your move\..*$/, "Your move."],
];
/** A line in fewer words: its own short form above, else its first sentence; null when it has neither. */
export function shorter(line: string): string | null {
  for (const [full, short] of SHORTER) if (full.test(line)) return line.replace(full, short.replace("{He}", championWords().He));
  return line.match(/^[^.!?]+[.!?](?=\s)/)?.[0] ?? null;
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
const fitted = new WeakMap<HTMLElement, string>();
