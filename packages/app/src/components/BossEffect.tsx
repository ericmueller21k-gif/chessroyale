import { useLayoutEffect, useRef } from "preact/hooks";
import { bossKit } from "../characters/kits.ts";
import { drawings } from "../characters/drawn.ts";
import { SQUARE } from "../characters/effects.ts";
import { EFFECTS, animLength, type EffectName } from "../characters/power-art.ts";
import { partSteps, renderFrame, type Anim, type Character, type Frame } from "../characters/sprite.ts";
import { play, type SoundName } from "../sound.ts";
import { cueHaptic } from "../haptics.ts";

/**
 * A boss power's pixel art on screen: an effect sprite on the board (the ice over a frozen piece, a pie, the
 * blizzard; characters/effects.ts) or a boss's power moment played somewhere other than his usual spot (Boingo's
 * funhouse, on the board). The canvas fills its box (size the box to the square, or the board), never takes a tap,
 * and plays the art's sounds from its frames' cues, once each, through the mute switch.
 *
 * `since` is when the animation started (Date.now() time; online, from the shared state, so everyone is on the same
 * frame). A one-shot plays once and then hands over to `then` (a loop, run by the clock), or holds its last frame.
 *
 * Kept cheap however many play at once (.claude/LESSONS.md, "Lag that grows with the match"): every sprite on the page
 * shares one animation-frame loop, each frame's pixels are made once, and a canvas is only redrawn when its frame
 * changes. For many square effects at once (a dozen burning tiles), <BoardEffects> draws them all on one canvas.
 */

/** One animation-frame loop for every sprite on the page (a dozen effects cost one callback a frame, not a dozen). */
const ticks = new Set<() => void>();
let loopId = 0;
/** Whether this frame has had its slice of drawing ahead. */
let sliced = false;
function tick() {
  loopId = 0;
  sliced = false;
  for (const t of ticks) t();
  if (ticks.size) loopId = requestAnimationFrame(tick);
  else sliced = false;
}
export function onEachFrame(fn: () => void): () => void {
  ticks.add(fn);
  if (!loopId) loopId = requestAnimationFrame(tick);
  return () => {
    ticks.delete(fn);
    if (!ticks.size && loopId) {
      cancelAnimationFrame(loopId);
      loopId = 0;
      sliced = false;
    }
  };
}

/**
 * As onEachFrame, for drawing ahead: one job's slice a frame, the first that asked (four at once stalled Bramble's catch on a slow phone, Dec 29).
 * Returns a cancel.
 */
export const sliceEachFrame = (fn: () => void): (() => void) =>
  onEachFrame(() => {
    if (sliced) return;
    sliced = true;
    fn();
  });

/** What shows at `now`: `anim` once from `since`, then `then` by the clock (or `anim`'s last frame held). */
export function spriteFrameAt(ch: Character, anim: string, then: string | undefined, now: number, since: number): Shown {
  const a = ch.anims[anim];
  if (!a) throw new Error(`${ch.id}: no animation "${anim}"`);
  const at = (frames: readonly Frame[], t: number) => {
    let acc = 0;
    for (let i = 0; i < frames.length; i++) if (t < (acc += frames[i]!.ms)) return i;
    return frames.length - 1;
  };
  const len = animLength(a);
  if (a.loop) {
    const cycle = Math.floor(Math.max(0, now - since) / len);
    return { anim, frame: at(a.frames, now - since - cycle * len), tag: `${anim}:${since}:${cycle}`, start: since + cycle * len };
  }
  const loop = then ? ch.anims[then] : undefined;
  if (now - since < len || !loop) return { anim, frame: at(a.frames, Math.max(0, now - since)), tag: `${anim}:${since}`, start: since };
  const total = animLength(loop);
  const cycle = Math.floor(now / total);
  return { anim: then!, frame: at(loop.frames, now - cycle * total), tag: `${then}:${cycle}`, start: cycle * total };
}

/**
 * Each frame's pixels, made once per look (Hollow's bulbs out) and per recolor from the battle (Hollow's lights:
 * `ch.swap`); a new battle's lights replace the last one's.
 */
const images = drawings<Frame, Map<string, ImageData>>();
export function frameImage(ch: Character, frame: Frame, look = ""): ImageData {
  const swap = ch.swap?.() ?? null;
  let byLook = images.get(frame);
  if (!byLook) images.set(frame, (byLook = new Map()));
  const key = `${swap?.id ?? ""}|${look}`;
  let img = byLook.get(key);
  if (!img) {
    // (A boss's figure is drawn without its ground shadow, as everywhere: sprite.ts `Character.boss`. Effects keep what they draw.)
    const r = renderFrame(ch, frame, { look: look || undefined, swap });
    img = new ImageData(new Uint8ClampedArray(r.data), r.w, r.h);
    if (swap) for (const k of [...byLook.keys()]) if (!k.startsWith("|") && !k.startsWith(`${swap.id}|`)) byLook.delete(k);
    byLook.set(key, img);
  }
  return img;
}
/** A frame as a little canvas of its own (made once, and again for a new battle's lights), for drawImage. */
const canvases = drawings<Frame, { id: string; canvas: HTMLCanvasElement }>();
function frameCanvas(ch: Character, frame: Frame): HTMLCanvasElement {
  const id = ch.swap?.()?.id ?? "";
  let c = canvases.get(frame);
  if (!c || c.id !== id) {
    const canvas = document.createElement("canvas");
    canvas.width = ch.w;
    canvas.height = ch.h;
    canvas.getContext("2d")?.putImageData(frameImage(ch, frame), 0, 0);
    canvases.set(frame, (c = { id, canvas }));
  }
  return c.canvas;
}
/**
 * Draws an effect's frames ahead of time, a slice each animation frame on the shared loop (about 4 ms of work a frame),
 * so a big effect's first showing doesn't stall: Hollow's night has 256 tiles, and its last smash would otherwise draw
 * 32 of them in one frame. `frames` in the order they'll be needed ([animation, frame index]). Returns a cancel.
 */
export function prewarm(name: EffectName, frames: readonly (readonly [string, number])[]): () => void {
  const ch = EFFECTS[name].ch;
  let i = 0;
  let stop = () => {};
  stop = sliceEachFrame(() => {
    const t0 = performance.now();
    do {
      const f = frames[i] && ch.anims[frames[i]![0]]?.frames[frames[i]![1]];
      if (f) frameCanvas(ch, f);
      i++;
    } while (i < frames.length && performance.now() - t0 < 4);
    if (i >= frames.length) stop();
  });
  return () => stop();
}

/**
 * A warm-up step: an animation to make (its frames' poses, made the first time they're read: sprite.ts lazyAnim), or work to do,
 * which may hand back steps of its own to do next (`artSteps`: an animation made, then one step for each part it draws).
 */
export type WarmStep = Anim | (() => void | readonly WarmStep[]);

/**
 * Warm-up steps (characters' animations made ahead, their parts painted) done about 4 ms of work at a time with a pause between
 * (a step longer than that is done whole: frames still draw between them), then `done`. So a boss's battle builds his moves while
 * it loads, not in one stall the first time one shows. Returns a cancel.
 */
export function prewarmAnims(anims: readonly WarmStep[], done?: () => void): () => void {
  const queue = [...anims];
  let i = 0;
  let timer = 0;
  const slice = () => {
    // (A frame's slice goes first: never two jobs in one frame.)
    if (sliced) return void (timer = window.setTimeout(slice, 50));
    const t0 = performance.now();
    do {
      const a = queue[i++];
      if (typeof a === "function") {
        const more = a();
        if (more) queue.splice(i, 0, ...more);
      } else void a?.frames;
    } while (i < queue.length && performance.now() - t0 < 4);
    if (i < queue.length) timer = window.setTimeout(slice, 50);
    else done?.();
  };
  timer = window.setTimeout(slice, 50);
  return () => clearTimeout(timer);
}

/**
 * Each of these characters' animations, as warm-up steps: one to make it, then one for each part its frames draw that's new for
 * that character (sprite.ts partSteps), so no step paints more than a part.
 */
export const artSteps = (chs: readonly Character[]): WarmStep[] =>
  chs.flatMap((ch) => {
    const seen = new Set<string>();
    return Object.values(ch.anims).map((a) => () => partSteps(ch, a, seen));
  });

/**
 * A character's frames drawn ahead the same way (a boss's power moment played away from his spot, which SpriteAnim
 * draws: Big Boy's bounce), in the given look. Returns a cancel.
 */
export function prewarmSprite(ch: Character, frames: readonly Frame[], look?: string, done?: () => void): () => void {
  let i = 0;
  let stop = () => {};
  stop = sliceEachFrame(() => {
    const t0 = performance.now();
    do {
      const f = frames[i];
      if (f) frameImage(ch, f, look);
      i++;
    } while (i < frames.length && performance.now() - t0 < 4);
    if (i >= frames.length) {
      stop();
      // (What's to be drawn ahead next, so that one slice a frame is ever at work: the Hidden Boss's.)
      done?.();
    }
  });
  return () => stop();
}

/** Sounds already played (a frame shown twice, or a new screen, never plays one twice). */
const played = new Set<string>();

export interface SpriteAnimProps {
  ch: Character;
  anim: string;
  since: number;
  then?: string;
  /** Frame cues to sounds. */
  sounds?: Record<string, SoundName>;
  /** Tells apart two of the same effect at once (two frozen pieces): the square, say. */
  id?: string;
  class?: string;
  style?: Record<string, string | number>;
  /** One of the character's looks (Hollow's bulbs: `bulbs0` to `bulbs3`). */
  look?: string;
  /** Told each frame as it's drawn (the Hidden Boss's transformation: his eyes' glow follows his head). Read when the animation starts. */
  onFrame?: (frame: Frame) => void;
  /** Drawn once, at its first frame, and never again (reduced motion: a still). */
  still?: boolean;
  /**
   * The animation to show, read as each frame is drawn, else `anim` (a Battle Tower card's figure: Moo's powered idle from his Full Moon's
   * `swap`); or a run of its own: its animation from its own start, with its cues' sounds (a Battle Tower figure's cast in place).
   */
  pick?: (now: number) => string | { anim: string; since: number; sounds?: Record<string, SoundName> };
}

/** A frame of a sprite's animation as shown (spriteFrameAt): which animation, which frame, its run's tag and when that run began. */
export type Shown = { anim: string; frame: number; tag: string; start: number };

/** Into `out`: frames `from` to `to` (not included) of `name`'s run begun at `start`, those begun at `oldest` or later. */
function passedFrames(out: Shown[], ch: Character, name: string, tag: string, start: number, from: number, to: number, oldest: number): void {
  const frames = ch.anims[name]!.frames;
  let t = start;
  for (let i = 0; i < to; i++) {
    if (i >= from && t >= oldest) out.push({ anim: name, frame: i, tag, start });
    t += frames[i]!.ms;
  }
}

/**
 * The frames whose sounds are due now `s` shows (at `at.now`; `at.since`: the one-shot `anim`'s start), `prev` having shown last
 * (null: the first drawn): `s`, after any passed over since in the same run, or in the one-shot `anim` before its loop took over,
 * or since the one-shot began (the first drawing). A slow frame on a busy phone jumps past a short one (Wrangler's 60 ms "tug"),
 * and its sound would never play. Their sounds come a moment late instead, those begun at most LATE_CUE_MS ago: a tab back from
 * the background (no frames drawn meanwhile) plays none of what it missed (Dec 15).
 */
export function framesSince(ch: Character, anim: string, prev: Shown | null, s: Shown, at: { now: number; since: number }): Shown[] {
  const out: Shown[] = [];
  const oldest = at.now - LATE_CUE_MS;
  if (prev && prev.tag === s.tag) passedFrames(out, ch, s.anim, s.tag, s.start, prev.frame + 1, s.frame, oldest);
  else if (prev && prev.anim === anim && s.anim !== anim) passedFrames(out, ch, anim, prev.tag, prev.start, prev.frame + 1, ch.anims[anim]!.frames.length, oldest);
  else if (!prev && !ch.anims[anim]!.loop) {
    // (A seed's plop drawn 100 ms late on a busy page skipped its 55 ms first frame, and its plip with it.)
    const tag = `${anim}:${at.since}`;
    passedFrames(out, ch, anim, tag, at.since, 0, s.tag === tag ? s.frame : ch.anims[anim]!.frames.length, oldest);
  }
  out.push(s);
  return out;
}
/**
 * How late a passed-over cue's sound may come (a busy page's stall, a sprite first drawn after its frame): later than this (a reload, a
 * screen opened mid-animation, a tab back from the background) it isn't played. A copy drawn again (the match's screens are rebuilt every phase) never plays a cue twice: each
 * is played once, by its tag.
 */
export const LATE_CUE_MS = 1_000;

export function SpriteAnim({ ch, anim, since, then, sounds = {}, id = "", class: cls = "", style, look, onFrame, still = false, pick }: SpriteAnimProps) {
  const cv = useRef<HTMLCanvasElement>(null);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  // Drawn before the paint (no empty first frame), then on every animation frame that changes the picture.
  useLayoutEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g) return;
    let last = "";
    // The run and frame drawn last: a frame skipped since (a slow frame on a busy phone jumps past a 60 ms one) still
    // plays its sound, a moment late rather than never (framesSince).
    let prev: Shown | null = null;
    const draw = () => {
      const now = Date.now();
      const picked = pickRef.current?.(now) ?? anim;
      const run = typeof picked === "string" ? null : picked;
      const a = run ? run.anim : (picked as string);
      const from = run ? run.since : since;
      const cues = run?.sounds ?? sounds;
      const s = spriteFrameAt(ch, a, run ? undefined : then, now, from);
      const shown = `${s.anim}:${s.frame}`;
      // (Drawn again for a new battle's lights too.)
      const key = `${shown}:${ch.swap?.()?.id ?? ""}`;
      if (key !== last) {
        last = key;
        const frame = ch.anims[s.anim]!.frames[s.frame]!;
        g.clearRect(0, 0, ch.w, ch.h);
        g.putImageData(frameImage(ch, frame, look), 0, 0);
        onFrame?.(frame);
        cv.current?.setAttribute("data-frame", shown);
        for (const f of framesSince(ch, a, prev, s, { now, since: from })) {
          const fr = ch.anims[f.anim]!.frames[f.frame]!;
          const sound = fr.cue ? cues[fr.cue] : undefined;
          const tag = `${ch.id}:${id}:${f.tag}:${f.frame}`;
          if (sound && !played.has(tag)) {
            played.add(tag);
            play(sound);
            cueHaptic(ch.id, f.anim, fr.cue!);
          }
        }
        prev = s;
      }
    };
    draw();
    return still ? undefined : onEachFrame(draw);
  }, [ch, anim, then, since, id, look, still]);
  return <canvas ref={cv} class={`fx-sprite ${cls}`} width={ch.w} height={ch.h} aria-hidden="true" style={style} data-fx={ch.id} />;
}

/** An effect sprite (power-art.ts EFFECTS) playing `anim` (default: its start, else its loop), then `then`. */
export function BossEffect({ name, anim, since, then, id, class: cls, style, quiet = false }: { name: EffectName; anim?: string; since: number; then?: string; id?: string; class?: string; style?: Record<string, string | number>; /** Plays none of its cues' sounds (the boss's own cue at the same instant is the sound). */ quiet?: boolean }) {
  const fx = EFFECTS[name];
  const a = anim ?? fx.start ?? fx.loop!;
  return <SpriteAnim ch={fx.ch} anim={a} since={since} then={then ?? (a === fx.start ? fx.loop : undefined)} sounds={quiet ? {} : fx.sounds} id={id} class={cls} style={style} />;
}

/**
 * A boss's own animation (a power moment) somewhere other than his usual spot: Boingo's funhouse on the board. Marked `boss-moment`:
 * while a moment draws him elsewhere, his figure where he stands hides (styles.css).
 */
export function BossMoment({ boss, anim, since, then, class: cls, style, look }: { boss: string; anim: string; since: number; then?: string; class?: string; style?: Record<string, string | number>; look?: string }) {
  const kit = bossKit(boss);
  if (!kit) return null;
  return <SpriteAnim ch={kit.ch} anim={anim} since={since} then={then} sounds={kit.sounds} id="moment" class={`boss-moment${cls ? ` ${cls}` : ""}`} style={style} look={look} />;
}

/** One effect on a square of the board, for <BoardEffects>. */
export interface BoardItem {
  /** The square, "e4". */
  square: string;
  name: EffectName;
  /** Default: its start, else its loop. */
  anim?: string;
  /** Default: its loop, after its start. */
  then?: string;
  since: number;
  /** No sounds (a dozen tiles catching at once: one sound is enough). */
  quiet?: boolean;
  /**
   * First drawn late (a busy page's stall), it plays whole from that first drawing, if at most this late (ms, at most LATE_CUE_MS),
   * instead of from its clock: what's left after it of whatever waits on it (Smudgy's rook-taken drip: his thinking's hold, Dec 15).
   * Only for an effect on this device's own clock; never for one the board's changes are timed under (his splash hides the swap).
   */
  whole?: number;
}

/** Where each `whole` item's run started as drawn (its clock's start, or its first drawing): a screen drawn again carries on. */
const wholeStarts = new Map<string, number>();
/** A `whole` item's start as drawn: its own, or (first drawn at most `late` ms late, and LATE_CUE_MS) its first drawing's. */
function wholeStart(run: string, since: number, now: number, late: number): number {
  let at = wholeStarts.get(run);
  if (at === undefined) {
    wholeStarts.set(run, (at = now > since && now - since <= Math.min(late, LATE_CUE_MS) ? now : since));
    if (wholeStarts.size > 50) wholeStarts.delete(wholeStarts.keys().next().value!);
  }
  return at;
}

/** A board item's run (its square, effect, animation and start), for the frame it showed last. */
type RunKey = string;
/** A cue's sound due on the board. */
export interface BoardCue {
  ch: Character;
  frame: Frame;
  sound: SoundName;
  anim: string;
  /** Played once, by this. */
  tag: string;
}

/** No cues due (a frame that plays none allocates none). */
const NO_CUES: readonly BoardCue[] = Object.freeze([]);

/**
 * What the board's effects show at `now`, square by square (the frames drawn there and a key that changes with them; null: no item's
 * frame changed since `last`, nothing to draw), the cue sounds due (every frame each item showed or passed over since `last`, its runs'
 * frames as last drawn: framesSince, as a sprite's), and each run's frame now (into `seen`, emptied first), for the next call. A slow
 * frame on a busy page that jumps past a short cue frame (Smudgy's 70 ms drip, Dec 15), or an item first drawn after its start (at
 * most LATE_CUE_MS), still plays its sound, a moment late.
 */
export function boardFrames(items: readonly BoardItem[], last: ReadonlyMap<RunKey, Shown>, now: number, seen = new Map<RunKey, Shown>()): { want: Map<string, { key: string; frames: { ch: Character; frame: Frame }[] }> | null; cues: readonly BoardCue[]; seen: Map<RunKey, Shown> } {
  seen.clear();
  // (Each item's frame now, and whether any changed: the same items on the same frames, nothing more to do.)
  let changed = items.length !== last.size;
  for (const it of items) {
    const fx = EFFECTS[it.name];
    const a = it.anim ?? fx.start ?? fx.loop!;
    const run = `${it.square}:${it.name}:${a}:${it.since}`;
    const since = it.whole !== undefined ? wholeStart(run, it.since, now, it.whole) : it.since;
    const s = spriteFrameAt(fx.ch, a, it.then ?? (a === fx.start ? fx.loop : undefined), now, since);
    const prev = last.get(run);
    if (!prev || prev.tag !== s.tag || prev.frame !== s.frame) changed = true;
    seen.set(run, s);
  }
  if (!changed) return { want: null, cues: NO_CUES, seen };
  const want = new Map<string, { key: string; frames: { ch: Character; frame: Frame }[] }>();
  let cues: BoardCue[] | null = null;
  for (const it of items) {
    const fx = EFFECTS[it.name];
    const a = it.anim ?? fx.start ?? fx.loop!;
    const run = `${it.square}:${it.name}:${a}:${it.since}`;
    const s = seen.get(run)!;
    const since = it.whole !== undefined ? wholeStart(run, it.since, now, it.whole) : it.since;
    const w = want.get(it.square) ?? { key: "", frames: [] };
    w.key += `${it.name}:${s.anim}:${s.frame};`;
    w.frames.push({ ch: fx.ch, frame: fx.ch.anims[s.anim]!.frames[s.frame]! });
    want.set(it.square, w);
    const prev = last.get(run) ?? null;
    if (it.quiet || (prev && prev.tag === s.tag && prev.frame === s.frame)) continue;
    for (const f of framesSince(fx.ch, a, prev, s, { now, since })) {
      const fr = fx.ch.anims[f.anim]!.frames[f.frame]!;
      const sound = fr.cue ? fx.sounds[fr.cue] : undefined;
      if (sound) (cues ??= []).push({ ch: fx.ch, frame: fr, sound, anim: f.anim, tag: `${fx.ch.id}:${it.square}:${f.tag}:${f.frame}` });
    }
  }
  return { want, cues: cues ?? NO_CUES, seen };
}

/**
 * Many square effects at once on one canvas over the whole board (a dozen fire tiles, a piece burning on one, a
 * fireball landing): one canvas, one shared loop, and only the squares whose frame changed are redrawn. Size its box
 * to the board. Items on the same square draw in order (a piece's burn over its tile). Sounds from the frames' cues,
 * once each, through the mute switch, a passed-over cue's a moment late (boardFrames).
 */
export function BoardEffects({ items, orientation, class: cls = "", style }: { items: readonly BoardItem[]; orientation: "white" | "black"; class?: string; style?: Record<string, string | number> }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const live = useRef(items);
  live.current = items;
  useLayoutEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 8 * SQUARE, 8 * SQUARE);
    // What each square shows now (the frames drawn there), so an unchanged square is left alone.
    const shown = new Map<string, string>();
    // (The runs' frames as last drawn, and a second map the next frame fills: the two swap, so a frame allocates no map of its own.)
    let last = new Map<RunKey, Shown>();
    let spare = new Map<RunKey, Shown>();
    const paint = (sq: string, frames: readonly { ch: Character; frame: Frame }[]) => {
      const f = sq.charCodeAt(0) - 97;
      const r = Number(sq[1]) - 1;
      const x = (orientation === "white" ? f : 7 - f) * SQUARE;
      const y = (orientation === "white" ? 7 - r : r) * SQUARE;
      g.clearRect(x, y, SQUARE, SQUARE);
      for (const fr of frames) g.drawImage(frameCanvas(fr.ch, fr.frame), x, y);
    };
    const draw = () => {
      const { want, cues, seen } = boardFrames(live.current, last, Date.now(), spare);
      spare = last;
      last = seen;
      // (No item's frame changed: nothing to draw or play.)
      if (!want) return;
      let changed = false;
      for (const sq of shown.keys())
        if (!want.has(sq)) {
          paint(sq, []);
          shown.delete(sq);
          changed = true;
        }
      for (const [sq, w] of want) {
        if (w.key === shown.get(sq)) continue;
        paint(sq, w.frames);
        shown.set(sq, w.key);
        changed = true;
      }
      // (What it shows, square by square, for the tests: `e4=paintDrip:drip:2;`.)
      if (changed) cv.current?.setAttribute("data-shown", [...shown].map(([sq, k]) => `${sq}=${k}`).join(" "));
      // (One sound of a kind a frame, however many squares cue it at once: Big Boy's ten blocks popping together played ten copies of his
      // pop on the same instant, ten times as loud (Eric, Dec 11: "with 10, it gets quite loud because of the way the sound stacks ... it
      // should probably just sound like whatever when like 1 pops"). Each square's cue still counts as played.)
      const heard = cues.length ? new Set<SoundName>() : null;
      for (const c of cues) {
        if (played.has(c.tag)) continue;
        played.add(c.tag);
        if (heard!.has(c.sound)) continue;
        heard!.add(c.sound);
        play(c.sound);
        cueHaptic(c.ch.id, c.anim, c.frame.cue!);
      }
    };
    draw();
    return onEachFrame(draw);
  }, [orientation]);
  return <canvas ref={cv} class={`fx-sprite fx-board ${cls}`} width={8 * SQUARE} height={8 * SQUARE} aria-hidden="true" style={style} data-fx="board" />;
}
