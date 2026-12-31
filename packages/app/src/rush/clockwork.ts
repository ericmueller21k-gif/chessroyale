/**
 * The clockwork under a battle: one bed for the whole board, however many walk (never a loop a piece). An escapement ticks, faster and thicker the
 * more pieces walk; the big ones add a slower tread; wheels whirr under both. It slows as they run down and is silent when nothing walks.
 * `Escapement` is the pure part (which tick, when, how loud), and `clockwork` plays it. It sits far under everything else, and settles lower
 * still when it goes on for long, so it doesn't tire.
 */
import type { Battle, Unit } from "@chessroyale/chess/rush";
import { rng } from "../characters/synth.ts";
import { audioRunning, gameBus, isMuted, isPageHidden } from "../sound.ts";
import { bufferOf, takesOf, type RushSound } from "./sounds.ts";

/** What walks: how many small pieces, how many big ones, and how wound they are together (0: about to stop, 1: at least `WOUND` steps each). */
export interface Load { light: number; heavy: number; wound: number }
const WOUND = 50;
const BIG: ReadonlySet<string> = new Set(["rook", "queen", "king"]);
export const isBig = (kind: string): boolean => BIG.has(kind) || kind.startsWith("hero:");
const walks = (u: Unit): boolean => u.wind > 0 && !u.resting && !u.on.some((o) => o.effect === "frozen" || o.effect === "stuck");
export function loadOf(b: Pick<Battle, "units">): Load {
  const load = { light: 0, heavy: 0, wound: 0 };
  for (const u of b.units) {
    if (!walks(u)) continue;
    load[isBig(u.kind) ? "heavy" : "light"]++;
    load.wound += Math.min(1, u.wind / WOUND);
  }
  const all = load.light + load.heavy;
  return { ...load, wound: all ? load.wound / all : 0 };
}

/** The bed's level beside every other sound (they're made to about the same loudness), and what's left of it once it has gone on for `LONG` s. */
export const BED = 0.2;
const LONG = 25;
const SETTLED = 0.7;
/** Pieces it takes to be as thick as it gets. */
const FULL = 14;

export interface Beat { at: number; name: RushSound; take: number; level: number; rate: number }
/** How full a bed so many pieces make, 0 to 1: the first few count the most. */
const fill = (n: number): number => Math.min(1, Math.log2(1 + n) / Math.log2(1 + FULL));
/** The whirr: its level and its speed. */
export const whirrOf = (l: Load): { level: number; rate: number } => ({ level: l.light + l.heavy ? 0.25 + 0.6 * fill(l.light + 2 * l.heavy) : 0, rate: 0.62 + 0.4 * l.wound });

export class Escapement {
  private chance = rng(97);
  private tickAt = 0;
  private treadAt = 0;
  private n = 0;
  private since = 0;
  private quietAt = -1e9;
  /** The ticks from `from` to `to` (s), given what walks now. Called with one stretch after another. */
  beats(l: Load, from: number, to: number): Beat[] {
    const out: Beat[] = [];
    const all = l.light + l.heavy;
    if (!all) {
      this.quietAt = to;
      return out;
    }
    // (Quiet a moment, it starts afresh.)
    if (this.quietAt >= from - 0.01 && this.quietAt - this.since > 0) this.since = from;
    const pace = 0.45 + 0.55 * l.wound;
    // (Its own slow breathing, or it's a metronome.)
    const drift = 1 + 0.07 * Math.sin(from / 1.9) + 0.04 * Math.sin(from / 0.71);
    const long = 1 - (1 - SETTLED) * Math.min(1, (from - this.since) / LONG);
    const c = this.chance;
    this.tickAt = Math.max(this.tickAt, from);
    this.treadAt = Math.max(this.treadAt, from);
    const small = Math.max(l.light, l.heavy ? 1 : 0);
    while (this.tickAt < to) {
      const gap = 1 / ((3.4 + 3.8 * Math.min(1, small / FULL)) * pace * drift);
      const strong = this.n++ % 2 === 0;
      const level = BED * long * (0.5 + 0.5 * fill(small)) * (strong ? 1 : 0.68) * (0.8 + 0.35 * c());
      if (c() > 0.06) out.push({ at: this.tickAt, name: "tick", take: Math.floor(c() * takesOf("tick")), level, rate: (strong ? 0.94 : 1.06) * (0.96 + 0.08 * c()) });
      // (More of them: more wheels between the ticks.)
      for (const part of [0.5, 0.27, 0.77])
        if (c() < Math.min(part === 0.5 ? 0.9 : 0.45, (small - (part === 0.5 ? 2 : 6)) / FULL)) out.push({ at: this.tickAt + gap * (part + 0.06 * (c() - 0.5)), name: "tick", take: Math.floor(c() * takesOf("tick")), level: level * 0.55, rate: 0.85 + 0.25 * c() });
      this.tickAt += gap * (0.985 + 0.03 * c());
    }
    while (l.heavy && this.treadAt < to) {
      const gap = 0.62 / (pace * drift) / Math.min(1.6, 0.85 + 0.15 * l.heavy);
      out.push({ at: this.treadAt, name: "tread", take: Math.floor(c() * takesOf("tread")), level: BED * long * Math.min(1.5, 1.05 + 0.15 * l.heavy) * (0.85 + 0.3 * c()), rate: 0.94 + 0.1 * c() });
      this.treadAt += gap * (0.97 + 0.06 * c());
    }
    return out.sort((x, y) => x.at - y.at);
  }
}

/** How far ahead ticks are laid on the audio's clock, and how often what walks is looked at, s. */
const AHEAD = 0.16;
const LOOK = 0.08;
let bed: { ctx: AudioContext; esc: Escapement; to: number; src: AudioBufferSourceNode; whirr: GainNode; all: GainNode } | null = null;

function start(ctx: AudioContext, out: AudioNode): NonNullable<typeof bed> {
  const [src, whirr, all] = [ctx.createBufferSource(), ctx.createGain(), ctx.createGain()];
  src.buffer = bufferOf(ctx, "whirr", 0);
  src.loop = true;
  whirr.gain.value = 0;
  src.connect(whirr).connect(all).connect(out);
  src.start();
  return { ctx, esc: new Escapement(), to: 0, src, whirr, all };
}

/**
 * Called on every frame of a battle under way, and with null when it isn't (a pause, the end, the screen gone). Left uncalled, it dies away by
 * itself in half a second. `under`: a battle song plays, so it sits lower still.
 */
export function clockwork(b: Pick<Battle, "units"> | null, under = false): void {
  const bus = gameBus();
  if (!b || !bus || isMuted() || isPageHidden() || !audioRunning()) {
    if (!bed) return;
    const { ctx, src, all } = bed;
    bed = null;
    if (ctx.state === "closed") return;
    all.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    src.stop(ctx.currentTime + 0.3);
    return;
  }
  // (The page made its audio anew: so does the bed.)
  if (bed && bed.ctx !== bus.ctx) bed = null;
  bed ??= start(bus.ctx, bus.out);
  const { ctx, esc, whirr, all, src } = bed;
  const now = ctx.currentTime;
  const to = now + AHEAD;
  if (bed.to - now > AHEAD - LOOK) return;
  const from = Math.max(now, bed.to);
  bed.to = to;
  const load = loadOf(b);
  const { level, rate } = whirrOf(load);
  all.gain.setTargetAtTime(under ? 0.6 : 1, now, 0.1);
  whirr.gain.cancelScheduledValues(now);
  whirr.gain.setTargetAtTime(level * BED, now, level ? 0.15 : 0.08);
  whirr.gain.setTargetAtTime(0, now + 0.5, 0.1);
  src.playbackRate.setTargetAtTime(rate, now, 0.2);
  for (const beat of esc.beats(load, from, to)) {
    const s = ctx.createBufferSource();
    s.buffer = bufferOf(ctx, beat.name, beat.take);
    s.playbackRate.value = beat.rate;
    const g = ctx.createGain();
    g.gain.value = beat.level;
    s.connect(g).connect(all);
    s.start(beat.at);
  }
}
