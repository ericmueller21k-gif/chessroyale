/**
 * The champions as the shop draws them (ChampionsTab.tsx): their pictures made ahead, and one loop that moves every figure on show. The
 * loop sleeps until the next picture is due, draws only the figures on screen, and stops with the page hidden or no figure to move.
 */
import type { ChampionColors, ChromaId } from "@chessroyale/core";
import { chromaLook } from "../characters/champion-chromas.ts";
import type { ChampionId } from "../characters/champion-voices.ts";
import { renderFrame, type Character, type Frame } from "../characters/sprite.ts";
import { playChampion } from "../sound.ts";
import { beatAt, clipOf, msOf, type Beat, type Clip, type MoveId } from "./moves.ts";

/** A look of his, as his drawing names it (`looks`): his original colors or a chroma, in either coloring; undefined as he's drawn. */
export type Look = string | undefined;
export const lookOf = (chroma: ChromaId | null, colors: ChampionColors): Look => (chroma ? chromaLook(chroma, colors) : colors === "secondary" ? "black" : undefined);

/** Each picture drawn once per look, kept while the tab is open or until `keep` drops its look. */
export class Pictures {
  private made = new Map<Character, Map<Look, Map<Frame, ImageData>>>();
  of(ch: Character, frame: Frame, look: Look): ImageData {
    let looks = this.made.get(ch);
    if (!looks) this.made.set(ch, (looks = new Map()));
    let made = looks.get(look);
    if (!made) looks.set(look, (made = new Map()));
    let img = made.get(frame);
    if (!img) {
      const r = renderFrame(ch, frame, { look });
      made.set(frame, (img = new ImageData(new Uint8ClampedArray(r.data), r.w, r.h)));
    }
    return img;
  }
  /** Drops the pictures of every look `wanted` says no to. */
  keep(wanted: (ch: Character, look: Look) => boolean) {
    for (const [ch, looks] of this.made) for (const look of [...looks.keys()]) if (!wanted(ch, look)) looks.delete(look);
  }
}

/** Runs `jobs` a slice an animation frame, `sliceMs` of work each, so the page never stalls. Returns a cancel. */
export function inSlices(jobs: readonly (() => void)[], sliceMs: number, done?: () => void): () => void {
  let i = 0;
  let raf = 0;
  const step = () => {
    const t0 = performance.now();
    while (i < jobs.length && performance.now() - t0 < sliceMs) jobs[i++]!();
    if (i < jobs.length) raf = requestAnimationFrame(step);
    else done?.();
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

export class Figure {
  look: Look = undefined;
  /** On screen (the display's cells scroll). */
  shown = true;
  private clip: Clip | null = null;
  private since = 0;
  private sounded = 0;
  private rest: "idle" | "fallen" = "idle";
  private last: ImageData | null = null;
  private high = 0;
  private readonly g: CanvasRenderingContext2D | null;
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly pictures: Pictures,
    private readonly id: ChampionId,
    private readonly ch: Character,
    /** How far into his standing loop he starts, so a row of them doesn't breathe as one. */
    private readonly offset = 0,
    /** With sounds (the preview). */
    private readonly loud = false,
    /** Reduced motion: he stands still between moves. */
    private readonly still = false,
    private readonly onEnd?: () => void,
    /** Draws his own effect at `t` of a move that has one, every frame of it, then once with no move, to clear it (the preview). */
    private readonly effect?: (look: Look, clip: Clip | null, t: number) => void,
  ) {
    this.g = canvas.getContext("2d");
  }
  play(move: MoveId, now: number): Clip {
    this.since = now;
    this.sounded = 0;
    // (For the tests: the move he's in.)
    this.canvas.dataset.move = move;
    return (this.clip = clipOf(this.ch, move));
  }
  /** Draws him as he is at `now`; how long until he changes (ms). */
  draw(now: number): number {
    let t = now - this.since;
    if (this.clip && t >= this.clip.ms) {
      this.rest = this.clip.then;
      this.clip = null;
      this.canvas.dataset.move = "";
      this.effect?.(this.look, null, 0);
      this.onEnd?.();
    }
    const clip = this.clip;
    let at: { beat: Beat; left: number };
    if (clip) {
      at = beatAt(clip.beats, t);
      for (; this.sounded < clip.sounds.length && clip.sounds[this.sounded]!.at <= t; this.sounded++) {
        const s = clip.sounds[this.sounded]!;
        // (One long past, the page back from hidden: silent.)
        if (this.loud && t - s.at < 300) playChampion(this.id, s.name);
      }
    } else {
      const loop = this.ch.anims[this.rest]!.frames;
      if (this.still) at = { beat: { frame: loop[0]!, ms: 0 }, left: Infinity };
      else {
        const beats = loop.map((frame) => ({ frame, ms: frame.ms }));
        const all = msOf(beats);
        t = (now + this.offset) % all;
        at = beatAt(beats, t);
      }
    }
    const img = this.pictures.of(this.ch, at.beat.frame, this.look);
    if (img !== this.last) this.g?.putImageData((this.last = img), 0, 0);
    const leaping = clip?.leap && t < clip.leap.until ? clip.leap : null;
    const high = leaping ? leaping.up(t) : 0;
    if (high !== this.high) this.canvas.style.translate = `0 ${(-100 * (this.high = high)) / this.ch.h}%`;
    if (clip) this.effect?.(this.look, clip, t);
    return leaping || (clip?.fx && this.effect) ? 0 : Math.min(at.left, clip?.sounds[this.sounded] ? clip.sounds[this.sounded]!.at - t : Infinity);
  }
}

/** The one loop over the figures on show. `each`: asked every time it wakes, how long until it wants to be asked again (ms). */
export class Loop {
  private raf = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  readonly figures = new Set<Figure>();
  constructor(private readonly each?: (now: number) => number) {}
  /** Draws now and goes on from there: on opening, and when something changed (a move tapped, colors swapped, a cell scrolled in). */
  wake = () => {
    this.stop();
    const now = performance.now();
    let wait = this.each?.(now) ?? Infinity;
    for (const f of this.figures) if (f.shown) wait = Math.min(wait, f.draw(now));
    // (Woken a screen frame early, then on the frame itself, so the change lands on its paint. A hidden page gives no frame: it rests.)
    if (wait === Infinity) return;
    if (wait <= 20) this.raf = requestAnimationFrame(this.wake);
    else this.timer = setTimeout(() => (this.raf = requestAnimationFrame(this.wake)), wait - 16);
  };
  stop() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
  }
}
