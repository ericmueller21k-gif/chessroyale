/**
 * Chess Town's picture service (Nov 28, the town's structure, phase 2: DESIGN.md §2, docs/decisions/2026-11-28-town-picture-service.md):
 * the one door for every picture the device still makes (a name tag, a home's name, a speech bubble, a statue's quote, an outfit, a
 * ride's frames, the sky's sun and clouds). The build bakes what is the same for every player (baked.ts); what depends on who's here
 * is asked for here, ahead of need:
 *
 * - **Asked** by key (`ask`), from the frame or anywhere: nothing is made or uploaded there. The answer is the picture if it's ready,
 *   else null, and whoever draws leaves it out until it is.
 * - **Made and uploaded between frames** (`pump`, a slice of a few ms at a time: Town.tsx runs it after every frame that leaves it
 *   work; the loading screen runs it under its card until nothing waits). A picture goes to the painter through `keep` and `kept`,
 *   the only way one reaches the GPU: the painter uploads nothing as it draws (paint-gl.ts), so a picture that never came through this
 *   door is simply not drawn, and a new feature can't bring an upload back into a frame by accident. A job in steps (`make` returns
 *   null until its last) goes to the back of the queue after each, so it never holds up the others. One whose `make` throws fails
 *   alone: it's left out, said once (`onFail`), and the rest are made as ever. It's made again when its stamp changes; one that
 *   isn't held is also tried again `RETRY_TICKS` later, if it's still asked for (a phone short of canvas memory for a moment).
 * - **Ready** once the GPU holds it. A picture asked again with a new `stamp` (the device's pixel ratio changed, its font came) is made
 *   again while the old one goes on being drawn, and swapped when the new one is ready. Pictures made elsewhere, off the frame (a
 *   ride's frames, an outfit), are asked for the same way: their `make` only hands them over.
 * - **Let go** by whoever asked (`drop`: someone who leaves the town takes their tags and their outfit with them, render.ts
 *   `forget`, so the pages hold only who's here), or, for all but those asked for with `hold`, when their group's pages are full: the ones
 *   least lately asked for (never one asked for in this frame or the last) whose places would take the new picture (the painter's
 *   `fits`: a place keeps its shelf's height) make room, a round of up to `EVICT_MAX` a try, and are made again if they're asked
 *   for again. One that still has no room, or nothing to make it any, waits, and is tried again as room comes. No atlas page is
 *   ever started again.
 *
 * Groups (`PIC_GROUP`) are the painter's: each has atlas pages of its own, so the text never competes with the outfits for room.
 * Pure but for the painter it's given and the clock: tested without a canvas (test/town-picture-service.test.ts).
 */
import type { Painter } from "./paint.ts";
import { REC } from "./frame-report.ts";

/** The painter's groups of atlas pages: the town's own (the build's baked files), the text (tags, names, bubbles, quotes), the looks (pawns, outfits, rides, the sky). */
export const PIC_GROUP = { town: 0, text: 1, looks: 2 } as const;

/** A picture (or several made together: a ride's frames) as its maker hands it over. */
export type Art = { readonly cv: CanvasImageSource } | { readonly cvs: readonly CanvasImageSource[] };

const srcsOf = (a: Art): readonly CanvasImageSource[] => ("cvs" in a ? a.cvs : [a.cv]);

interface Making {
  stamp: number;
  /** Makes it: the picture, or null after one step of several (called again, after whatever else waits). */
  make: () => Art | null;
  /** Made (null: not yet). */
  art: Art | null;
  /** Handed to the painter (`send`), waiting for the GPU; false again once it found no room and was given back (`settle`). */
  sent: boolean;
  /** Others were let go to make it room, and it was handed over again: if it finds none this time either, it waits. */
  tried: boolean;
}

interface Slot {
  key: string;
  group: number;
  /** What's drawn now (null: nothing yet) and the stamp it was made with. */
  art: Art | null;
  stamp: number;
  /** The one on its way: it takes `art`'s place once the GPU holds it. */
  next: Making | null;
  /** The tick it was last asked for. */
  used: number;
  /** Never let go to make room (its owner drops it). */
  hold: boolean;
  /** The stamp its `make` threw at (NaN: none) and the tick it did: not made again until it's asked for with another stamp or, not held, `RETRY_TICKS` later. */
  bad: number;
  badAt: number;
  /** Its pictures found no room and nothing could make any: tried again at `retryAt` (a tick), or sooner when one of its group goes. */
  retryAt: number;
}

/** How many ticks a picture that found no room, or one not held whose `make` threw, waits before it's tried again (a second or so of frames). */
const RETRY_TICKS = 60;
/** How many of the least lately used are let go at once to make room for one. */
const EVICT_MAX = 4;

export class PictureService {
  private readonly slots = new Map<string, Slot>();
  /** Waiting to be made, in order; made and handed to the painter, waiting for the GPU; waiting for room. */
  private readonly toMake: Slot[] = [];
  private readonly sent: Slot[] = [];
  private readonly stuck: Slot[] = [];
  /** How many pictures of the service's each source canvas is (two keys may share one): handed to the painter once, freed with the last. */
  private readonly refs = new Map<CanvasImageSource, number>();
  private tickNo = 0;
  /** (Tests, `?report`) Pictures made, let go to make room, and whose `make` threw, so far. */
  made = 0;
  evicted = 0;
  failed = 0;
  /**
   * Told of each picture whose `make` threw: its key, what was thrown, and whether it's held. The town reports it (Town.tsx). It may
   * throw in turn (the loading screen, for a picture its first frame needs): that goes on out of `pump`, the service's own books
   * already straight.
   */
  onFail: ((key: string, error: unknown, hold: boolean) => void) | null = null;

  constructor(
    private readonly painter: Pick<Painter, "keep" | "kept" | "holds" | "free" | "fits"> & { readonly lost?: boolean },
    private readonly now: () => number = () => performance.now(),
  ) {}

  /**
   * Picture `key` of `group`, asked for (ahead of need, and again every frame it's drawn): the picture if it's ready, else null (leave
   * it out). The first asking queues `make` to run between frames; a new `stamp` queues it again, the old picture drawn meanwhile.
   * `hold`: never let go to make room. `make` may return null after one step of a long job: it's called again. If it throws, the
   * picture is left out (what's drawn now stays) until it's asked for with another stamp, or, not held, asked for `RETRY_TICKS` later.
   */
  ask<T extends Art>(group: number, key: string, stamp: number, make: () => T | null, hold = false): T | null {
    let s = this.slots.get(key);
    if (!s) {
      s = { key, group, art: null, stamp: NaN, next: null, used: this.tickNo, hold, retryAt: 0, bad: NaN, badAt: 0 };
      this.slots.set(key, s);
    }
    // (Nothing of this stamp here or on its way: made. One on its way is what counts: it takes the other's place.)
    if (!this.asked(s, stamp)) {
      s.used = this.tickNo;
      this.queue(s, stamp, make);
    }
    return s.art as T | null;
  }

  /**
   * (Dec 6, the render pass) `ask` without a `make`, for the frame's many asks of what's already here: `key`'s picture (null: not
   * ready), marked used as `ask` marks it, when nothing would be made; undefined when `ask` would make one (then `ask`, with its `make`).
   * A frame's asks made a closure each, a few hundred a frame, for nothing once the picture was made.
   */
  touch<T extends Art>(key: string, stamp: number): T | null | undefined {
    const s = this.slots.get(key);
    return s && this.asked(s, stamp) ? (s.art as T | null) : undefined;
  }
  /** Whether nothing of `stamp` need be made for slot `s` (one here or on its way, or one that failed and isn't tried yet): marked used. */
  private asked(s: Slot, stamp: number): boolean {
    if ((s.next ? s.next.stamp : s.stamp) !== stamp && (s.bad !== stamp || (!s.hold && this.tickNo - s.badAt >= RETRY_TICKS))) return false;
    s.used = this.tickNo;
    return true;
  }

  /**
   * `key`'s `make` threw, nothing of it is drawn and it isn't on its way: there's no picture of it for now (one not held is tried
   * again `RETRY_TICKS` later). Whoever can do without it does: a boss gives that line up and says another (world.ts `lineBubble`).
   */
  failedNow(key: string): boolean {
    const s = this.slots.get(key);
    return !!s && !s.art && !s.next && !Number.isNaN(s.bad);
  }

  private queue(s: Slot, stamp: number, make: () => Art | null): void {
    // (One on its way with another stamp: this one in its place. What it had handed over is let go.)
    if (s.next?.sent) this.letGo(s.next.art!);
    for (const l of [this.sent, this.stuck]) {
      const i = l.indexOf(s);
      if (i >= 0) l.splice(i, 1);
    }
    s.next = { stamp, make, art: null, sent: false, tried: false };
    if (!this.toMake.includes(s)) this.toMake.push(s);
  }

  /** The ready picture of `key`, without asking for it (null: none, or not ready). */
  get<T extends Art>(key: string): T | null {
    return (this.slots.get(key)?.art as T | undefined) ?? null;
  }

  /** Lets `key` go: its pictures leave the GPU, their room free for others; one on its way is never made. */
  drop(key: string): void {
    const s = this.slots.get(key);
    if (!s) return;
    this.remove(s);
    // (Room has come: whoever of its group waited for some is tried again.)
    for (const o of this.stuck) if (o.group === s.group) o.retryAt = 0;
  }

  /** (`drop`, `evict`) Takes a slot out: its pictures leave the GPU (what it had handed over; not what was given back already). */
  private remove(s: Slot): void {
    this.slots.delete(s.key);
    for (const l of [this.toMake, this.sent, this.stuck]) {
      const i = l.indexOf(s);
      if (i >= 0) l.splice(i, 1);
    }
    if (s.next?.sent) this.letGo(s.next.art!);
    if (s.art) this.letGo(s.art);
    s.next = null;
    s.art = null;
  }

  /** Lets go every key that starts with `prefix` (a pixel ratio's pictures, a person's). */
  dropAll(prefix: string): void {
    for (const k of [...this.slots.keys()]) if (k.startsWith(prefix)) this.drop(k);
  }

  /** A frame was drawn: what was asked for in it, or the one before, is in use. */
  tick(): void {
    this.tickNo++;
  }

  /** Something waits to be made or uploaded: `pump` has work. (One waiting for room counts only once its turn to be tried again comes.) */
  get busy(): boolean {
    return this.toMake.length > 0 || this.sent.length > 0 || this.stuck.some((s) => s.retryAt <= this.tickNo);
  }
  /** (The loading card's bar, Town.tsx `loadTown`) Pictures waiting to be made (not those made and waiting to go up). */
  get toMakeCount(): number {
    return this.toMake.length;
  }
  /** (Tests, the loading screen) Pictures asked for and not ready yet, those waiting for room among them. */
  get waiting(): number {
    return this.toMake.length + this.sent.length + this.stuck.length;
  }

  /**
   * Between frames: makes what's waiting, in order, and hands it to the painter; then (`upload`) has the painter upload, all within
   * `budgetMs` (one step is always made, so a slow device still gets there); then what the GPU holds is ready. The loading screen
   * passes `upload` false (its own loop runs the painter's `kept`, with everything else it keeps) and calls `settle` after it.
   * A job in steps takes one and goes to the back of the queue; one that throws fails alone (`fail`). True: there's more to do.
   * `files`: the painter has a file going up too (a district's page, Town.tsx): its `kept` runs with nothing sent as well, once, so
   * the slice takes one strip at least past its budget, not one a call (Nov 29's review: two).
   */
  pump(budgetMs: number, upload = true, files = false): boolean {
    const t0 = this.now();
    // (Those that waited for room and whose turn has come: handed over again.)
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i]!;
      if (s.retryAt > this.tickNo) continue;
      this.stuck.splice(i, 1);
      this.send(s);
    }
    let n = 0;
    let ran = false;
    while (this.toMake.length) {
      const s = this.toMake.shift()!;
      const m = s.next;
      if (!m) continue;
      ran = true;
      let art: Art | null = null;
      let threw = false;
      try {
        art = m.make();
      } catch (e) {
        threw = true;
        this.fail(s, e);
      }
      if (art) {
        m.art = art;
        this.made++;
        n++;
        this.send(s);
      }
      // (One step of several: its next after whatever else waits. A statue's close-up, 55 steps, held a newcomer's tag up for a second.)
      else if (!threw) this.toMake.push(s);
      if (this.now() - t0 >= budgetMs) break;
    }
    // (`?report`: every slice that made anything, a step of a long job too, in "Between frames".)
    if (ran && REC) REC.made(n, this.now() - t0);
    if (!upload) return this.toMake.length > 0;
    // (The context lost: nothing can go up, and nothing is held. Once it's back the town puts everything on the GPU again under its
    // loading card, and `settle` follows.)
    if (this.painter.lost) return this.busy;
    if (this.sent.length || files) {
      const done = this.painter.kept?.(Math.max(0, budgetMs - (this.now() - t0))) ?? 1;
      if (this.sent.length) this.settle(done >= 1);
    }
    return this.busy;
  }

  /**
   * A picture whose `make` threw (a 2D context the browser wouldn't give, on a phone out of canvas memory): it's off the queue, what
   * it draws now (nothing, or its last stamp's picture) stays, and it isn't made again until it's asked for with another stamp or,
   * not held, `RETRY_TICKS` later (`ask`: until Nov 28 never, so a tag or a bubble that threw once was missing for the whole visit,
   * long after the memory was back). A held one is the town's own: under the loading card its failure is the Retry card (Town.tsx).
   * Said once a key and stamp (`onFail`), however often it's tried. Until the review of phase 2 the throw came out of `pump` with
   * the slot still first in line: every later slice threw at it again, and nothing else was ever made.
   */
  private fail(s: Slot, error: unknown): void {
    const stamp = s.next!.stamp;
    const again = s.bad === stamp;
    s.bad = stamp;
    s.badAt = this.tickNo;
    s.next = null;
    this.failed++;
    if (!again) this.onFail?.(s.key, error, s.hold);
  }

  /** Hands a made picture's canvases to the painter (each once, however many keys share it). */
  private send(s: Slot): void {
    for (const cv of srcsOf(s.next!.art!)) {
      const n = this.refs.get(cv) ?? 0;
      this.refs.set(cv, n + 1);
      if (n === 0) this.painter.keep?.(cv, s.group);
    }
    s.next!.sent = true;
    this.sent.push(s);
  }

  /** Lets a made picture's canvases go (each freed with its last key). */
  private letGo(art: Art): void {
    for (const cv of srcsOf(art)) {
      const n = (this.refs.get(cv) ?? 1) - 1;
      if (n > 0) this.refs.set(cv, n);
      else {
        this.refs.delete(cv);
        this.painter.free?.(cv);
      }
    }
  }

  /**
   * What the GPU holds of the pictures handed over is ready: it takes its key's place (the one it replaces let go). `all`: the
   * painter has been through everything it was handed, so one not held found no room. Then, once a try: the least lately asked for
   * of its group that may go (not one asked for in this frame or the last) and whose places would take it (`evict`) make room, up to
   * `EVICT_MAX`, and it's handed over again. If that made no room either, or none may go, it waits (`RETRY_TICKS`, or until one of
   * its group is dropped): never round after round until its whole group is gone (the review of phase 2).
   */
  settle(all: boolean): void {
    /** Those handed over again, room made: uploaded by the next slice, settled after it. */
    const again: Slot[] = [];
    for (let i = 0; i < this.sent.length; i++) {
      const s = this.sent[i]!;
      const m = s.next!;
      const cvs = srcsOf(m.art!);
      // (An empty picture has nothing to hold.)
      const held = cvs.every((cv) => (this.painter.holds?.(cv) ?? true) || !(cv as { width?: number }).width);
      if (!held && !all) continue;
      this.sent.splice(i--, 1);
      if (held) {
        const old = s.art;
        s.art = m.art;
        s.stamp = m.stamp;
        s.next = null;
        if (old) this.letGo(old);
        continue;
      }
      // No room: what it did get is given back; room is made if any can be (one round a try) and it's handed over again.
      this.letGo(m.art!);
      m.sent = false;
      let room = 0;
      if (!m.tried) while (room < EVICT_MAX && this.evict(s)) room++;
      m.tried = room > 0;
      if (room) again.push(s);
      else {
        s.retryAt = this.tickNo + RETRY_TICKS;
        this.stuck.push(s);
      }
    }
    for (const s of again) this.send(s);
  }

  /**
   * Lets go the least lately asked for picture of `for_`'s group that may go (not held, ready, not asked for in this frame or the
   * last) and whose going could make `for_` room: one of its places would take one of `for_`'s pictures (the painter's `fits`: a
   * freed place keeps its shelf's height, so a picture on a shelf of another height makes none by going). Those waiting for room
   * aren't woken (`drop` does that): each has its own try.
   */
  private evict(for_: Slot): boolean {
    const want = srcsOf(for_.next!.art!);
    const fits = this.painter.fits;
    let old: Slot | null = null;
    for (const s of this.slots.values()) {
      if (s === for_ || s.group !== for_.group || s.hold || !s.art || s.next || s.used >= this.tickNo - 1) continue;
      if (old && s.used >= old.used) continue;
      if (fits && !srcsOf(s.art).some((cv) => want.some((w) => this.painter.fits!(w, cv)))) continue;
      old = s;
    }
    if (!old) return false;
    this.evicted++;
    this.remove(old);
    return true;
  }

  /** (Tests, `__townPaint`) How many pictures are held, by group, how many wait, how many were made, let go to make room, and failed. */
  stats(): { ready: number[]; waiting: number; stuck: number; made: number; evicted: number; failed: number } {
    const ready: number[] = [];
    for (const s of this.slots.values()) if (s.art) ready[s.group] = (ready[s.group] ?? 0) + 1;
    for (let g = 0; g < ready.length; g++) ready[g] ??= 0;
    return { ready, waiting: this.waiting, stuck: this.stuck.length, made: this.made, evicted: this.evicted, failed: this.failed };
  }
}
