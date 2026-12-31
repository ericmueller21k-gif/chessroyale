/**
 * Rush's sounds: a box of wind-up war toys (Eric, Dec 31: "mechanical, like clock turning sound … not these high pitched like dings"). Springs,
 * ratchets, gears, wood, iron and stone (`parts.ts`), and each piece's battle cry (`cries.ts`). Made in code, no files. Nothing rings, most of each
 * sits between 80 Hz and 1.5 kHz, and each is quieter than a piece's move (test/rush-sounds.test.ts measures all of it).
 * `hear.ts` says what the battle sounds like and `clockwork.ts` is the bed under it. This file makes, levels and plays.
 *
 * To hear or measure them: `npx tsx scripts/rush-sounds.ts <dir>` (one WAV with every sound in turn, and a list of the times).
 */
import type { PieceId } from "@chessroyale/chess/rush";
import { bandpass, lowpass, noise, osc, saw, soft, soundCache } from "../characters/synth.ts";
import { audioRunning, gameBus, isMuted, isPageHidden } from "../sound.ts";
import { CHAMPION_CUES, CHAMPIONS_HEARD, type ChampionCue } from "./champion-sounds.ts";
import { CRIES, type Take } from "./cries.ts";
import { arc, blow, blows, DRUM, grind, horn, IRON, line, mix, shaped, spring, STONE, teeth, times, TIN, TOOTH, WOOD } from "./parts.ts";

/** Winding and going out: a crank of two or three teeth and the spring let go, for a light piece and a heavy one. */
const crank = (count: number, hz: number, seed: number): Take => (r) => {
  const go = count * 0.036 + 0.01;
  return [go + 0.2, mix(
    blows(r, [...teeth(count, 0, () => 0.036, (i) => hz * (1 + i * 0.09)), ...teeth(count, 0.002, () => 0.036, () => hz * 0.42, () => 0.5), blow(WOOD, go, hz * 0.5, 0.8)], seed),
    times(0.55, spring(r, go, hz * 0.42, 0.055)),
  )];
};
/** The hand winding a friend: nine teeth climbing against a spring that groans, then the catch. */
const wound = (hz: number, seed: number): Take => (r) => {
  const all = teeth(9, 0, (i) => 0.058 - i * 0.0016, (i) => hz * (1 + i * 0.085), (i) => 0.65 + i * 0.045);
  const end = all.at(-1)!.at + 0.05;
  return [end + 0.13, mix(
    blows(r, [...all, ...all.map((b) => blow(WOOD, b.at + 0.002, b.hz * 0.5, 0.35)), blow(IRON, end, hz * 0.62, 0.7), blow(WOOD, end + 0.004, hz * 0.36, 0.7)], seed),
    shaped((t) => line(t, [[0, 0], [end, 0.16], [end + 0.01, 0]]), lowpass(r, 900, osc(r, (t) => 70 + 75 * (t / end), saw))),
  )];
};
/** Two bodies meeting: wood, then the iron on it. */
const clash = (wood: number, iron: number, seed: number): Take => (r) => [0.2, blows(r, [blow(WOOD, 0.001, wood), blow(IRON, 0.004, iron, 0.42), blow(WOOD, 0.03, wood * 1.3, 0.4)], seed)];
/** A toy comes apart: the crack, its spring out, and a cog rolling off. */
const broken = (hz: number, way: number, seed: number): Take => (r) => {
  const cog = Array.from({ length: 9 }, (_, i) => blow(TOOTH, 0.13 + way * i * (1 - i * 0.035) + (i % 3) * 0.006, 430 - i * 14, 0.5 * 0.83 ** i));
  return [0.62, mix(blows(r, [blow(WOOD, 0, hz), blow(IRON, 0.012, hz * 1.7, 0.5), ...cog, ...cog.map((c) => blow(WOOD, c.at + 0.001, 250, c.level * 0.5))], seed), times(0.4, spring(r, 0.025, hz * 0.85, 0.08)))];
};
/** The last clacks of a clockwork: further and further apart. */
const runDown = (hz: number, seed: number): Take => (r) => [0.62, blows(r, [0, 0.12, 0.29, 0.52].flatMap((at, i) => [blow(TOOTH, at, hz * (1 - i * 0.07), 0.9 - i * 0.16), blow(WOOD, at + 0.002, hz * 0.55 * (1 - i * 0.05), 0.5 - i * 0.06)]), seed)];
/** An engine taking the next gear: it pulls, the clutch drops, and it pulls again, lower and harder. */
const engine: Take = (r) => {
  const cough = noise(133);
  const turn = osc(r, (t) => (t < 0.26 ? 58 + 150 * t : 66 + 90 * (t - 0.3)), (p) => Math.tanh(3 * (1 - 2 * p)));
  const raw = (t: number) => turn(t) * (1 + 0.25 * cough(t));
  let now = 0;
  // (The block's own voice, over the beat of it: a phone plays that part.)
  const [beat, block] = [lowpass(r, 500, () => now), bandpass(r, () => 430, 1.6, () => now)];
  const pull = (t: number) => ((now = raw(t)), 0.5 * beat(t) + 0.8 * block(t));
  return [0.86, mix(
    shaped((t) => line(t, [[0, 0], [0.06, 0.55], [0.24, 0.75], [0.27, 0.08], [0.32, 0.08], [0.36, 1], [0.66, 0.8], [0.85, 0]]), pull),
    blows(r, [blow(IRON, 0.27, 210, 0.7), blow(WOOD, 0.3, 160, 0.8), blow(TOOTH, 0.325, 480, 0.4)], 134),
  )];
};

const CUES = {
  // (One tooth, as a piece was held to be wound: goes with the holding.)
  wind: [(r) => [0.06, blows(r, [blow(TOOTH, 0.001, 520), blow(WOOD, 0.003, 260, 0.5)], 3)]],
  send: [crank(2, 540, 5), crank(3, 500, 6), crank(2, 580, 7)],
  sendHeavy: [crank(3, 360, 8), crank(3, 330, 9)],
  crank: [wound(330, 10), wound(300, 13)],
  // A leaf spring slapped, and a rattle in the air.
  hop: [(r) => [0.26, mix(spring(r, 0, 190, 0.075), blows(r, [blow(WOOD, 0, 240, 0.7), blow(TOOTH, 0.09, 430, 0.25), blow(TOOTH, 0.13, 400, 0.18)], 14))]],
  shove: [clash(205, 290, 15), clash(185, 330, 16), clash(225, 265, 17)],
  // The scepter on the boards: a drum's weight, and everything near it jumping.
  stomp: [(r) => [0.42, blows(r, [blow(DRUM, 0, 78, 1), blow(STONE, 0.002, 310, 0.8), blow(WOOD, 0.004, 400, 0.6), ...[0.09, 0.13, 0.19, 0.24].map((at, i) => blow(WOOD, at, 300 + 40 * (i % 2), 0.26 - i * 0.05))], 18)]],
  // Gears thrown into reverse: they slow, bite, and run the other way.
  turn: [(r) => [0.36, mix(
    blows(r, [...teeth(4, 0, (i) => 0.022 + i * 0.012, (i) => 560 - i * 50, () => 0.6), blow(IRON, 0.15, 230, 0.9), ...teeth(6, 0.19, (i) => 0.036 - i * 0.004, (i) => 380 + i * 34, () => 0.5)], 19),
    times(0.5, shaped((t) => line(t, [[0.02, 0], [0.12, 1], [0.16, 0]]), grind(r, () => 520, 160, 20))),
  )]],
  // The clock goes up: a boom, then its works raining down.
  burst: [(r) => [0.85, mix(
    blows(r, [blow(DRUM, 0, 62, 1.1), blow(DRUM, 0.004, 150, 0.7), blow(WOOD, 0.004, 340, 0.8), blow(TIN, 0.01, 300, 0.5), ...[0.17, 0.24, 0.28, 0.37, 0.43, 0.52, 0.6].map((at, i) => blow(i % 3 ? TOOTH : TIN, at, 300 + ((i * 97) % 230), 0.34 - i * 0.035))], 21),
    shaped((t) => 0.9 * Math.min(1, t / 0.002) * Math.exp(-t / 0.13), lowpass(r, 900, noise(22))),
    times(0.3, spring(r, 0.1, 170, 0.12)),
  )]],
  // A short circuit: low, and spitting.
  zap: [96, 118].map((hz, i): Take => (r) => [0.27, mix(shaped((t) => line(t, [[0, 0], [0.004, 1.5], [0.05, 1], [0.15, 0.8], [0.26, 0]]), arc(r, hz, 29 + i)), blows(r, [blow(WOOD, 0, 300, 0.5)], 30))]),
  // Ice taking hold: it creaks and cracks.
  frost: [(r) => [0.42, mix(times(1.6, shaped((t) => line(t, [[0, 0], [0.04, 1], [0.25, 0.5], [0.4, 0]]), grind(r, (t) => 700 + 500 * Math.sin(t * 9), 90, 31))), blows(r, [0, 0.045, 0.13, 0.17, 0.26].map((at, i) => blow(STONE, at, 520 - i * 45, 0.6 - i * 0.08)), 32))]],
  gone: [broken(230, 0.05, 33), broken(205, 0.058, 34), broken(255, 0.045, 35)],
  stopped: [runDown(430, 37), runDown(390, 38)],
  // Over the edge: a slam, and one short blast of brass on a drum.
  cross: [(r) => [0.58, mix(
    blows(r, [blow(DRUM, 0, 88, 0.9), blow(WOOD, 0, 190, 0.9), blow(IRON, 0.006, 280, 0.35), blow(DRUM, 0.1, 120, 0.7)], 39),
    times(0.34, mix(horn(r, () => 220, (t) => line(t, [[0.09, 0], [0.12, 1], [0.24, 0.8], [0.5, 0]]), 40), horn(r, () => 330, (t) => line(t, [[0.09, 0], [0.12, 0.9], [0.24, 0.6], [0.46, 0]]), 41))),
  )]],
  // Theirs gets over: the slam, and the brass sagging.
  lost: [(r) => [0.6, mix(
    blows(r, [blow(DRUM, 0, 70, 1), blow(STONE, 0.002, 180, 0.8)], 42),
    times(0.34, horn(r, (t) => line(t, [[0.08, 156], [0.24, 147], [0.55, 104]]), (t) => line(t, [[0.06, 0], [0.11, 0.8], [0.3, 0.6], [0.58, 0]]), 43)),
  )]],
  // One number of a heavy counter falling over, and the last one locking.
  points: [(r) => [0.1, blows(r, [blow(TOOTH, 0, 420, 0.5), blow(WOOD, 0.016, 270), blow(IRON, 0.018, 340, 0.3)], 44)]],
  counted: [(r) => [0.2, blows(r, [blow(TOOTH, 0, 400, 0.6), blow(WOOD, 0.02, 190, 1.1), blow(IRON, 0.022, 250, 0.7), blow(DRUM, 0.02, 100, 0.5)], 45)]],
  // A stamp brought down on paper.
  card: [(r) => [0.2, mix(blows(r, [blow(WOOD, 0.03, 170), blow(DRUM, 0.03, 105, 0.45), blow(WOOD, 0.031, 350, 0.75), blow(WOOD, 0.09, 330, 0.2)], 47), shaped((t) => 0.35 * line(t, [[0, 0], [0.025, 0.4], [0.03, 1], [0.07, 0]]), lowpass(r, 1600, noise(48))))]],
  // A card pulled off the pile, onto wood.
  draw: [(r) => [0.13, mix(shaped((t) => Math.sin(Math.min(1, t / 0.08) * Math.PI), grind(r, (t) => 700 + 3500 * t, 1500, 53)), blows(r, [blow(WOOD, 0.08, 310, 0.35)], 54))]],
  level: [engine],
  // A champion can come: three cogs line up and the bolt drops.
  ready: [(r) => [0.42, blows(r, [0, 0.07, 0.14].flatMap((at, i) => [blow(TOOTH, at, 400 + i * 45, 0.7), blow(WOOD, at + 0.002, 230 + i * 20, 0.6)]).concat([blow(IRON, 0.23, 215, 1.1), blow(WOOD, 0.232, 330, 0.7), blow(DRUM, 0.23, 110, 0.6)]), 68)]],
  // He lands.
  hero: [(r) => [0.8, mix(blows(r, [blow(DRUM, 0, 58, 1.2), blow(DRUM, 0.003, 140, 0.7), blow(STONE, 0.003, 300, 1), blow(WOOD, 0.005, 420, 0.7), ...[0.12, 0.19, 0.25, 0.34, 0.42].map((at, i) => blow(i % 2 ? WOOD : STONE, at, 260 + i * 30, 0.3 - i * 0.045))], 59), shaped((t) => 0.7 * Math.min(1, t / 0.003) * Math.exp(-t / 0.1), lowpass(r, 700, noise(60))))]],
  // The ratchet won't take: a dull double clunk.
  refused: [(r) => [0.2, blows(r, [blow(WOOD, 0, 175, 0.8), blow(IRON, 0, 310, 0.5), blow(WOOD, 0.085, 150, 0.7), blow(IRON, 0.085, 275, 0.4)], 61)]],
  // Won: a drum's roll into one great blast. Lost: the big spring runs down and the works fall in.
  win: [(r) => {
    const roll = Array.from({ length: 9 }, (_, i) => blow(DRUM, i * 0.05, 130, 0.25 + i * 0.05));
    const blast = (hz: number, seed: number) => horn(r, () => hz, (t) => line(t, [[0.44, 0], [0.49, 1], [0.8, 0.85], [1.35, 0]]), seed);
    return [1.4, mix(blows(r, [...roll, blow(DRUM, 0.46, 82, 1.3), blow(IRON, 0.46, 240, 0.5), blow(DRUM, 0.72, 82, 0.9), blow(DRUM, 0.86, 82, 1)], 62), times(0.3, mix(blast(147, 63), blast(220, 64), blast(294, 65))))];
  }],
  lose: [(r) => [1.4, mix(
    blows(r, [...teeth(11, 0, (i) => 0.035 + i * 0.012, (i) => 520 - i * 24, () => 0.6), ...[0, 0.09, 0.15].map((d, i) => blow(i ? WOOD : DRUM, 1.02 + d, i ? 210 - i * 20 : 74, 1 - i * 0.25)), blow(TIN, 1.05, 280, 0.4)], 66),
    times(0.32, horn(r, (t) => 131 - 45 * Math.min(1, t), (t) => line(t, [[0, 0], [0.12, 0.7], [0.7, 0.5], [1.05, 0]]), 67)),
  )]],
} satisfies Record<string, readonly Take[]>;
/** The bed's own (`clockwork.ts`): an escapement's ticks, a heavy one's tread, and the whirr of the wheels, which goes round (`LOOP`). */
const tick = (hz: number, seed: number): Take => (r) => [0.07, blows(r, [blow(TOOTH, 0.001, hz), blow(WOOD, 0.002, hz * 0.52, 0.5)], seed)];
const tread = (hz: number, seed: number): Take => (r) => [0.3, blows(r, [blow(DRUM, 0, hz, 0.6), blow(WOOD, 0.002, hz * 3.6, 0.9), ...teeth(3, 0.09, () => 0.045, () => 380, () => 0.22)], seed)];
const LOOP = 0.3;
const BED = {
  tick: [tick(470, 71), tick(410, 72), tick(530, 73), tick(440, 74), tick(380, 75), tick(500, 76)],
  tread: [tread(88, 77), tread(80, 78), tread(96, 79)],
  whirr: [(r) => {
    const gears = grind(r, () => 430, 420, 80);
    const low = lowpass(r, 520, osc(r, () => 57, saw));
    return [2 + LOOP, (t) => (0.75 + 0.25 * Math.sin(2 * Math.PI * 9 * t)) * (gears(t) + 0.16 * low(t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 28 * t)))];
  }],
} satisfies Record<string, readonly Take[]>;

export type Crier = PieceId | "tiny";
export type RushSound = keyof typeof CUES | keyof typeof BED | `cry:${Crier}` | ChampionCue;
/** Every battle's, made before it starts. */
const EVERY = { ...CUES, ...BED, ...Object.fromEntries(Object.entries(CRIES).map(([who, takes]) => [`cry:${who}`, takes])) } as unknown as Readonly<Record<RushSound, readonly Take[]>>;
export const RUSH_SOUNDS = Object.keys(EVERY) as RushSound[];
/** (And the champions', only for those in the two decks.) */
const MAKE = { ...EVERY, ...Object.fromEntries(CHAMPION_CUES.map((cue) => [cue, [CHAMPIONS_HEARD[cue.split(":")[0] as keyof typeof CHAMPIONS_HEARD][cue.split(":")[1] as "enter" | "ult"]]])) } as Readonly<Record<RushSound, readonly Take[]>>;
export const takesOf = (name: RushSound): number => MAKE[name].length;

/**
 * How loud each is: the level of its loudest 40 ms, dBFS. The bed is played far under this (`clockwork.ts`). `TOP`: no peak goes past it, half
 * a piece's move (synth.ts MOVE_PEAK).
 */
const LOUD: Partial<Record<RushSound, number>> = { wind: -23, send: -22, sendHeavy: -20.5, crank: -20, points: -22, counted: -19.5, draw: -27, card: -19.5, stopped: -23, refused: -22, turn: -21, shove: -20, hop: -20.5, gone: -20, zap: -21, frost: -22, cross: -17.5, lost: -18, hero: -17.5, burst: -17.5, stomp: -18.5, win: -18, lose: -19, level: -20.5, ready: -20, whirr: -20, tick: -20, tread: -18, "cry:queen": -20.5 };
const CRY = -20;
const CHAMPION = -20;
const TOP = 0.31;

/**
 * Every sound is made at this rate, whatever the device's: nothing in them is higher than it holds, it's half the work of 48,000, and a phone
 * plays the very samples the test measures.
 */
export const RATE = 24_000;
const made = soundCache("rush");
/** Sounds being made: their samples so far, some at a time. */
const making = new Map<string, { out: Float32Array; at: number; voice: (t: number) => number }>();
const EDGE = 0.003;

/** Brings a whole sound to its level, softens what would go over the top, and closes its ends (a loop's end runs into its start). */
function finish(out: Float32Array, name: RushSound): Float32Array {
  const part = Math.floor(RATE * 0.04);
  let most = 1e-9;
  let sum = 0;
  out.forEach((v, i) => {
    sum += v * v - (i >= part ? out[i - part]! ** 2 : 0);
    if (sum > most) most = sum;
  });
  const by = 10 ** ((LOUD[name] ?? (name.startsWith("cry:") ? CRY : CHAMPION)) / 20) / Math.sqrt(most / part);
  const [n, edge] = [out.length, Math.floor(RATE * EDGE)];
  if (name === "whirr") {
    const [over, whole] = [LOOP * RATE, n - LOOP * RATE];
    return Float32Array.from({ length: whole }, (_, i) => soft(by * (i < over ? out[i]! * Math.sqrt(i / over) + out[whole + i]! * Math.sqrt(1 - i / over) : out[i]!), TOP));
  }
  // (The start's edge is a tenth as long: a blow has to stay a blow.)
  return out.map((v, i) => soft(by * v, TOP) * Math.min(1, (10 * i) / edge, (n - 1 - i) / edge));
}
const keyOf = (name: RushSound, take: number) => `${name}${take}@${RATE}`;
/** Makes up to `most` more of a sound's samples; the sound once it's whole. */
export function makeSome(name: RushSound, take: number, most: number): Float32Array | null {
  const key = keyOf(name, take);
  const had = made.get(key);
  if (had) return had;
  let m = making.get(key);
  if (!m) {
    const [seconds, voice] = MAKE[name][take]!(RATE);
    making.set(key, (m = { out: new Float32Array(Math.ceil(RATE * seconds)), at: 0, voice }));
  }
  const to = Math.min(m.out.length, m.at + most);
  for (let i = m.at; i < to; i++) m.out[i] = m.voice(i / RATE);
  m.at = to;
  if (to < m.out.length) return null;
  making.delete(key);
  const whole = finish(m.out, name);
  made.set(key, whole);
  return whole;
}
/** A sound's samples, made once. */
export const rushSound = (name: RushSound, take = 0): Float32Array => makeSome(name, take, Infinity)!;

const buffers = new Map<string, AudioBuffer>();
export function bufferOf(ctx: AudioContext, name: RushSound, take: number): AudioBuffer {
  const key = keyOf(name, take);
  let b = buffers.get(key);
  if (!b) {
    const s = rushSound(name, take);
    b = ctx.createBuffer(1, s.length, RATE);
    b.getChannelData(0).set(s);
    buffers.set(key, b);
  }
  return b;
}

/** ms before the same sound plays again. */
const GAP: Partial<Record<RushSound, number>> = { wind: 30, send: 60, sendHeavy: 60, shove: 130, stopped: 260, zap: 110, burst: 90, points: 40, crank: 160, gone: 70, turn: 90 };
/** At most this many at once; past the first number only those worth hearing over the rest. */
const AT_ONCE = 7;
const ALWAYS = 11;
const FIRST: ReadonlySet<string> = new Set<RushSound>([...CHAMPION_CUES, "ready", "cross", "lost", "points", "counted", "level", "hero", "win", "lose", "send", "sendHeavy", "crank"]);
const last = new Map<RushSound, number>();
const takes = new Map<RushSound, number>();
/** When each one playing ends (ms). By the clock and not by the sounds' own word: one whose audio was made anew under it never says it ended. */
let ends: number[] = [];

export interface Played {
  /** Half steps higher or lower. */
  notch?: number;
  /** Quieter (0 to 1). */
  level?: number;
  /** ms from now. */
  after?: number;
}
/** Plays a sound, never the same take twice running and each time a hair faster or slower. Safe to call for every event: it says no when there's too much. */
export function playRush(name: RushSound, { notch = 0, level = 1, after = 0 }: Played = {}): boolean {
  // Tests read this log (window.__soundLog = []), as sound.ts's play.
  (globalThis as { __soundLog?: string[] }).__soundLog?.push(`rush:${name}`);
  const bus = gameBus();
  if (!bus || isMuted() || isPageHidden() || !audioRunning()) return false;
  const now = performance.now();
  const at = now + after;
  ends = ends.filter((end) => end > now);
  if (Math.abs(at - (last.get(name) ?? -1e9)) < (GAP[name] ?? 50) || ends.length >= (FIRST.has(name) ? ALWAYS : AT_ONCE)) return false;
  last.set(name, at);
  const take = ((takes.get(name) ?? Math.floor(Math.random() * takesOf(name))) + 1) % takesOf(name);
  takes.set(name, take);
  const src = bus.ctx.createBufferSource();
  src.buffer = bufferOf(bus.ctx, name, take);
  const rate = 2 ** ((notch + (Math.random() - 0.5) * 0.9) / 12);
  src.playbackRate.value = rate;
  const g = bus.ctx.createGain();
  g.gain.value = level;
  src.connect(g).connect(bus.out);
  ends.push(at + (src.buffer.duration / rate) * 1000);
  src.start(after ? bus.ctx.currentTime + after / 1000 : 0);
  return true;
}

/** How many samples a step makes: a few ms on a slow phone. */
const SOME = 2048;
/** These champions' sounds made ahead, a part of one a step (his pack's own part of the work comes with its first). */
export const championSoundSteps = (ids: readonly string[]): (() => void)[] =>
  CHAMPION_CUES.filter((cue) => ids.includes(cue.split(":")[0]!)).flatMap((cue) => Array.from({ length: Math.ceil((1.1 * RATE) / SOME) }, () => () => void makeSome(cue, 0, SOME)));
/** Makes every sound ahead, a piece of one a step, behind the loading screen. */
export const rushSoundSteps = (): (() => void)[] =>
  RUSH_SOUNDS.flatMap((name) => MAKE[name].flatMap((take, n) => Array.from({ length: Math.ceil((take(RATE)[0] * RATE) / SOME) }, () => () => void makeSome(name, n, SOME))));
