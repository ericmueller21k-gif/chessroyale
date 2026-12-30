/**
 * The name tags over the people in the town square (Eric, Oct 28, after trying 50 bots): who shows one, how strongly, and in what color.
 * "The people are always visible but the name tags no": by default (`near`) a tag shows only while its figure is within
 * `TOWN_FEEL.nameRadius` squares of you, and fades in and out over the last `nameFadeSquares` as you or it walk (`nameAlpha`, from positions each frame,
 * nothing allocated; the drawn alpha eased toward it over about 150 ms, `easeTag`); "Everyone" in Town settings shows them all, exactly as before. Your own tag, a figure whose
 * card is open and one at a table with you (or walking to or from a game with you) always show. A boss's sidekick wears a blue tag
 * with white text (`TAG_STYLE`), a pawn a white one with dark text, you gold. Pure (the setting's memory aside: localStorage, in a
 * try/catch); the drawing is render.ts'. docs/areas/town-square.md, "Name tags".
 */
import { told } from "../i18n/index.ts";
import { TOWN_FEEL } from "./feel.ts";

/** The kinds of tag: yours, a pawn's (a bot) and a boss's sidekick's. A tag's picture is one a name and kind (render.ts, `tagPic`). */
export type TagKind = "you" | "bot" | "sidekick";

/**
 * Each kind's pill and its name's ink. White and gold are as they always were (the drawing is pixel for pixel the same: the cache's
 * #399 check). The sidekicks' blue is `#1d4ed8` at the pill's usual alpha: white text on it reads at 6.7:1 (more than the 4.5:1 of
 * WCAG AA), and it stands out from the day sky, the sand, the grass and the night sky (docs/decisions/2026-10-28-name-tags-near-you.md).
 */
/**
 * The picture service's key for a tag's picture (render.ts `tagPic`): its kind, the font size it's made at and its name. The kind is
 * part of it: a sidekick's blue tag, a pawn's white and yours gold are three pictures of the same name (Oct 28, #399: one cache
 * entry a name drew a sidekick's tag white).
 */
export const tagKey = (kind: TagKind, size: number, text: string): string => `tag|${kind}|${size}|${text}`;

/**
 * Of a label's pictures by size (`keys[from]` to `keys[from + n - 1]`: its key at each size, where it has one), the one that is made
 * (`get`: the picture service's, null until it is) and nearest size `S`; null: none is. What's drawn, scaled, for the few slices
 * until the one asked for is made (render.ts `nearPic`): a screen's pixel ratio crossing `picOneSizeFrom` makes every label's key a
 * new one, and until the review of phase 2 the tags and the homes' names blinked out meanwhile.
 */
export function nearestMade<T>(keys: readonly (string | undefined)[], from: number, n: number, S: number, get: (key: string) => T | null): T | null {
  let best: T | null = null;
  let gap = Infinity;
  for (let s = 0; s < n; s++) {
    const key = keys[from + s];
    const a = key && Math.abs(s - S) < gap ? get(key) : null;
    if (a) ((best = a), (gap = Math.abs(s - S)));
  }
  return best;
}

/**
 * A name's tag keys as render.ts keeps them (`tagPic`, by name): each kind's in a run of `TAG_KEY_SPAN`, one a font size it was asked
 * for at (a tag's sizes are all under 16).
 */
export const TAG_KINDS: readonly TagKind[] = ["you", "bot", "sidekick"];
export const TAG_KEY_SPAN = 16;

/**
 * A name's tag of a kind as made now, at the size nearest `S` (`nearestMade` over its keys: render.ts's, by name), asking the picture
 * service for nothing (`get`: its `get`). What the test hooks read (render.ts `tagList`, `__townTags`, `__townHere`): until Nov 29 they
 * asked, as a frame does, and a read in the gap between a leaver's tags being let go (`dropGoneTags`) and the next frame (which no
 * longer has her) made hers again, for good (main run 46218396278). A read never asks.
 */
export function tagMade<T>(keys: ReadonlyMap<string, readonly (string | undefined)[]>, text: string, kind: TagKind, S: number, get: (key: string) => T | null): T | null {
  const ks = keys.get(text);
  return ks ? nearestMade(ks, TAG_KINDS.indexOf(kind) * TAG_KEY_SPAN, TAG_KEY_SPAN, S, get) : null;
}

/**
 * The tags nobody in the town wears now, let go (render.ts `forgetTags`, as the server's list is put in the town): every size made
 * of a name in a kind that no one here has (`keys`: render.ts's, a name's keys; `drop`: the picture service's), their keys forgotten,
 * and the name with its last. `here`: everyone in the town now, you and the bots among them, each with their tag's kind. So someone
 * who leaves takes their tags with them, unless another of their name and kind is still here (one picture a name and kind): a
 * player called "Player" as you are leaves their white tag's place free, and your gold one stays. A name someone changed goes too.
 */
export function dropGoneTags(keys: Map<string, (string | undefined)[]>, here: readonly { readonly name: string; readonly kind: TagKind }[], drop: (key: string) => void): void {
  const worn = new Set<string>();
  for (const p of here) worn.add(`${TAG_KINDS.indexOf(p.kind)}|${p.name}`);
  for (const [name, ks] of keys) {
    let any = false;
    for (let k = 0; k < TAG_KINDS.length; k++) {
      if (worn.has(`${k}|${name}`)) {
        any = true;
        continue;
      }
      for (let i = k * TAG_KEY_SPAN; i < (k + 1) * TAG_KEY_SPAN; i++) {
        const key = ks[i];
        if (!key) continue;
        drop(key);
        ks[i] = undefined;
      }
    }
    if (!any) keys.delete(name);
  }
}

export const TAG_STYLE: Readonly<Record<TagKind, { pill: string; ink: string }>> = {
  you: { pill: "rgba(255,215,106,.96)", ink: "#1f2530" },
  bot: { pill: "rgba(255,255,255,.92)", ink: "#1f2530" },
  sidekick: { pill: "rgba(29,78,216,.96)", ink: "#ffffff" },
};

/**
 * How strongly a tag shows from how far its figure is from you: `dist` squares, the larger of the two directions (|dc| and |dr|, so
 * about a 10 × 10 area round you for a radius of 5): 1 up to `radius − fade / 2` (4.5), then falling in a straight line to 0 at
 * `radius + fade / 2` (5.5). Squares from fractional positions, so a walk fades it smoothly.
 */
export function nameAlpha(dist: number, radius: number = TOWN_FEEL.nameRadius, fade: number = TOWN_FEEL.nameFadeSquares): number {
  const a = (radius + fade / 2 - dist) / fade;
  return a < 0 ? 0 : a > 1 ? 1 : a;
}

/**
 * A figure's tag alpha (before its fade in and out of the square): the smaller of the near rule's and today's far-distance fade
 * (`far`, 1 when it isn't far). "Everyone" and a figure that is `always` shown (its card is open, it's at a table with you or walking
 * to or from a game with you) take no near rule.
 */
export function tagAlpha(names: NamesMode, dist: number, always: boolean, far: number): number {
  const near = names === "everyone" || always ? 1 : nameAlpha(dist);
  return near < far ? near : far;
}

/**
 * A tag's drawn alpha `shown`, eased toward its target `to` after `dt` ms: a straight line from 0 to 1 in `ms` (150), but never more than
 * `step` (0.5) a frame, so even a slow frame shows a step between shown and gone. A frame that didn't draw the tag before starts at `to`.
 */
export function easeTag(shown: number, to: number, dt: number, ms: number = TOWN_FEEL.nameEaseMs, step: number = TOWN_FEEL.nameEaseStep): number {
  const d = dt > 0 ? Math.min(dt / ms, step) : 0;
  return shown < to ? Math.min(to, shown + d) : Math.max(to, shown - d);
}

/** A name tag on the screen this frame: the middle of its foot and its size (px), how far its figure is, and whether it's covered. */
export interface TagBox {
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  /** Its alpha by the near rule and the far fade: one mostly gone covers nothing. */
  alpha: number;
  /** Never fades for being covered: yours, one whose card is open, one at your table; everyone's with "Everyone". */
  keep: boolean;
  /** Mostly covered by nearer tags, so it fades (`coverTags`): the last frame's answer in, this frame's out. */
  covered: boolean;
}

/**
 * Which of the first `n` tags are mostly covered by nearer ones (Dec 30: in a crowd long names lay in a pile and hid the pawns behind).
 * The nearest first: one that's covered hides nothing behind it. Covered from `hide` of it under others, and again free only under
 * `back`, so nobody's tag blinks as people walk. `order`: the caller's scratch (nothing made a frame).
 */
export function coverTags(tags: readonly TagBox[], n: number, order: number[], hide: number = TOWN_FEEL.tagCoverHide, back: number = TOWN_FEEL.tagCoverBack): void {
  for (let i = 0; i < n; i++) {
    let j = i;
    while (j > 0 && tags[order[j - 1]!]!.depth > tags[i]!.depth) (order[j] = order[j - 1]!), j--;
    order[j] = i;
  }
  for (let i = 0; i < n; i++) {
    const t = tags[order[i]!]!;
    let under = 0;
    for (let j = 0; j < i && !t.keep; j++) {
      const o = tags[order[j]!]!;
      if (o.covered || o.alpha < 0.5) continue;
      const w = Math.min(t.x + t.w / 2, o.x + o.w / 2) - Math.max(t.x - t.w / 2, o.x - o.w / 2);
      const h = Math.min(t.y, o.y) - Math.max(t.y - t.h, o.y - o.h);
      if (w > 0 && h > 0) under += w * h;
    }
    t.covered = !t.keep && under > (t.covered ? back : hide) * t.w * t.h;
  }
}

/** The names setting's two choices (Town settings, under Chat): "Near you" (the default) and "Everyone" (every tag, as before). */
export type NamesMode = "near" | "everyone";
export const NAMES_MODES: readonly NamesMode[] = ["near", "everyone"];
/** What each choice is called in the settings sheet, the sheet's heading for them, and the line under them. */
export const NAMES_CHOICE: Readonly<Record<NamesMode, string>> = { near: "Near you", everyone: "Everyone" };
export const NAMES_LABEL = "Names";
export const namesNote = (radius: number = TOWN_FEEL.nameRadius): string => told("town", `Near you: names show within ${radius} squares of you.`);
/** Where the choice is remembered on this device. */
export const NAMES_KEY = "brc.townNames";

/** The choice now: the one remembered on this device (the first time it's asked), else "near". */
let mode: NamesMode | null = null;
const seen = new Set<() => void>();
export function namesMode(): NamesMode {
  return (mode ??= loadNamesMode());
}
/** Sets it, remembers it on this device, and tells everyone showing it (the settings sheet). The renderer reads `namesMode()` as it draws. */
export function setNamesMode(m: NamesMode): void {
  if (m === mode) return;
  mode = m;
  saveNamesMode(m);
  for (const f of seen) f();
}
export function onNamesMode(fn: () => void): () => void {
  seen.add(fn);
  return () => void seen.delete(fn);
}

/** The choice remembered on this device, or "near" (nothing stored, something else stored, or a storage that won't answer). */
export function loadNamesMode(): NamesMode {
  try {
    const v = localStorage.getItem(NAMES_KEY);
    return NAMES_MODES.find((m) => m === v) ?? "near";
  } catch {
    return "near";
  }
}

export function saveNamesMode(m: NamesMode): void {
  try {
    localStorage.setItem(NAMES_KEY, m);
  } catch {
    // (private mode, storage full: it lasts until a reload)
  }
}
