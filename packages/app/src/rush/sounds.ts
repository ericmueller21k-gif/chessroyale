/**
 * Rush's sounds, made from nothing like Auto chess's (characters/synth.ts; no files, no licenses): each a pure function of the sample rate,
 * each quieter than a piece's move (test/rush-sounds.test.ts). A battle makes many at once, so each waits a moment before it plays again and
 * only a few play together: `playRush(name)` is safe to call for every event.
 *
 * - wind: one ratchet click as a notch goes in, a little higher for each notch; - send: the key let go, a quick whirr up;
 * - hop: a springy boing; - shove: two wooden bodies meeting; - stomp: a deep thud; - turn: a whirl that dips and comes back;
 * - burst: a round boom with a crackle; - zap: an electric snap; - frost: small ice bells; - gone: a soft pop and fall;
 * - stopped: two slow last ticks; - cross: two bright notes up; - lost: two notes down, when theirs gets across;
 * - points: a coin's ping; - card: a card flicked down; - draw: a card slid; - level: three notes up; - hero: a big landing;
 * - refused: a dull double knock; - win and lose: how it ended.
 */
import { bandpass, lowpass, noise, osc, sine, soft, soundCache, square, type Voice } from "../characters/synth.ts";
import { audioRunning, gameBus, isMuted, isPageHidden } from "../sound.ts";

export const RUSH_SOUNDS = ["wind", "send", "hop", "shove", "stomp", "turn", "burst", "zap", "frost", "gone", "stopped", "cross", "lost", "points", "card", "draw", "level", "hero", "refused", "win", "lose"] as const;
export type RushSound = (typeof RUSH_SOUNDS)[number];

/** A struck thing: up at once at `at`, then fading. */
const hit = (t: number, at: number, fade: number, up = 0.002) => (t < at ? 0 : Math.min(1, (t - at) / up) * Math.exp(-(t - at) / fade));
/** A note like a small bell or a marimba bar. */
const note = (rate: number, hz: number, over = 3.9): Voice => { const [a, b] = [osc(rate, () => hz, sine), osc(rate, () => hz * over, sine)]; return (t) => a(t) + 0.28 * b(t); };
/** Notes one after another: [from, Hz, level]. */
function tune(rate: number, notes: readonly (readonly [number, number, number])[], fade: number, over?: number): Voice {
  const all = notes.map(([at, hz, level]) => ({ at, level, v: note(rate, hz, over) }));
  return (t) => all.reduce((s, n) => s + n.level * hit(t, n.at, fade) * n.v(t), 0);
}
/** A knock on wood: a short low body and a click. */
const knock = (rate: number, hz: number, seed: number): ((t: number, at: number) => number) => {
  const body = osc(rate, () => hz, sine);
  const click = bandpass(rate, () => hz * 5, 2, noise(seed));
  return (t, at) => 0.9 * hit(t, at, 0.035) * body(t) + 0.35 * hit(t, at, 0.008) * click(t);
};

const MAKE: Record<RushSound, (rate: number) => readonly [seconds: number, voice: Voice]> = {
  wind: (r) => { const [a, n] = [osc(r, () => 1450, square), bandpass(r, () => 3200, 3, noise(3))]; const l = lowpass(r, 4200, (t) => 0.09 * hit(t, 0.004, 0.009) * a(t) + 0.3 * hit(t, 0.004, 0.006) * n(t) + 0.25 * hit(t, 0.03, 0.005) * n(t)); return [0.08, l]; },
  send: (r) => { const o = osc(r, (t) => 180 + 900 * Math.min(1, t / 0.22) + 30 * Math.sin(t * 260), square); const l = lowpass(r, 1700, o); const n = bandpass(r, (t) => 900 + 5000 * t, 1.6, noise(5)); return [0.28, (t) => Math.sin(Math.min(1, t / 0.26) * Math.PI) ** 0.7 * (0.1 * l(t) + 0.16 * n(t))]; },
  hop: (r) => { const o = osc(r, (t) => 210 + 420 * Math.sin(Math.min(1, t / 0.16) * 1.5) + 26 * Math.sin(t * 190) * Math.exp(-t * 9), sine); return [0.24, (t) => 0.24 * hit(t, 0, 0.09, 0.006) * o(t)]; },
  shove: (r) => { const [a, b] = [knock(r, 190, 7), knock(r, 260, 8)]; return [0.16, (t) => soft(0.32 * a(t, 0.002) + 0.2 * b(t, 0.03), 0.26)]; },
  stomp: (r) => { const o = osc(r, (t) => 48 + 95 * Math.exp(-t * 26), sine); const n = lowpass(r, 620, noise(11)); return [0.42, (t) => soft(0.42 * hit(t, 0, 0.12) * o(t) + 0.55 * hit(t, 0, 0.06) * n(t), 0.28)]; },
  turn: (r) => { const o = osc(r, (t) => 620 - 260 * Math.sin((t / 0.3) * Math.PI) + 40 * Math.sin(t * 90), sine); const n = bandpass(r, (t) => 1500 - 700 * Math.sin((t / 0.3) * Math.PI), 3, noise(13)); return [0.3, (t) => Math.sin(Math.min(1, t / 0.3) * Math.PI) * (0.12 * o(t) + 0.1 * n(t))]; },
  burst: (r) => { const o = osc(r, (t) => 42 + 130 * Math.exp(-t * 16), sine); const n = lowpass(r, 1500, noise(17)); const c = bandpass(r, () => 2600, 1.5, noise(19)); const g = noise(23); let gate = 0; return [0.75, (t) => { if (g(t) > 0.992) gate = 1; gate *= 0.995; return soft(0.4 * hit(t, 0, 0.17) * o(t) + 0.55 * hit(t, 0, 0.13) * n(t) + 0.16 * gate * Math.exp(-t * 5) * c(t), 0.29); }]; },
  zap: (r) => { const o = osc(r, (t) => 95 + 1300 * Math.exp(-t * 20), square); const l = lowpass(r, 3600, o); const n = bandpass(r, () => 4200, 2, noise(29)); return [0.22, (t) => 0.13 * hit(t, 0, 0.07) * l(t) * (Math.sin(t * 750) > -0.2 ? 1 : 0.2) + 0.13 * hit(t, 0, 0.05) * n(t)]; },
  frost: (r) => [0.5, tune(r, [[0, 2093, 0.08], [0.04, 2637, 0.07], [0.09, 3136, 0.06], [0.15, 3951, 0.05]], 0.1, 2.76)],
  gone: (r) => { const o = osc(r, (t) => 520 * Math.exp(-t * 7) + 90, sine); const n = lowpass(r, 1100, noise(31)); return [0.26, (t) => 0.2 * hit(t, 0, 0.07, 0.004) * o(t) + 0.14 * hit(t, 0.01, 0.06, 0.012) * n(t)]; },
  stopped: (r) => { const n = bandpass(r, () => 1500, 5, noise(37)); const k = knock(r, 420, 41); return [0.36, (t) => 0.32 * (hit(t, 0, 0.01) + 0.7 * hit(t, 0.2, 0.01)) * n(t) + 0.1 * k(t, 0) + 0.07 * k(t, 0.2)]; },
  cross: (r) => [0.5, tune(r, [[0, 784, 0.14], [0.085, 1175, 0.16]], 0.13)],
  lost: (r) => [0.5, tune(r, [[0, 392, 0.17], [0.11, 294, 0.17]], 0.13, 2)],
  points: (r) => [0.34, tune(r, [[0, 1568, 0.09], [0.05, 2349, 0.1]], 0.08, 2.4)],
  card: (r) => { const n = bandpass(r, (t) => 3400 - 9000 * t, 1.3, noise(43)); const k = knock(r, 240, 47); return [0.2, (t) => 0.24 * Math.sin(Math.min(1, t / 0.09) * Math.PI) * n(t) + 0.24 * k(t, 0.085)]; },
  draw: (r) => { const n = bandpass(r, (t) => 1700 + 11000 * t, 1.2, noise(53)); return [0.13, (t) => 0.2 * Math.sin(Math.min(1, t / 0.12) * Math.PI) * n(t)]; },
  level: (r) => [0.75, tune(r, [[0, 523, 0.12], [0.09, 659, 0.12], [0.18, 1047, 0.15]], 0.18)],
  hero: (r) => { const o = osc(r, (t) => 36 + 110 * Math.exp(-t * 13), sine); const n = lowpass(r, 900, noise(59)); const v = tune(r, [[0.05, 131, 0.1], [0.05, 196, 0.08]], 0.24, 2); return [0.85, (t) => soft(0.45 * hit(t, 0, 0.2) * o(t) + 0.55 * hit(t, 0, 0.1) * n(t) + v(t), 0.3)]; },
  refused: (r) => { const k = knock(r, 150, 61); return [0.2, (t) => 0.24 * k(t, 0) + 0.2 * k(t, 0.09)]; },
  win: (r) => [1.3, tune(r, [[0, 523, 0.1], [0.12, 659, 0.1], [0.24, 784, 0.1], [0.4, 1047, 0.13], [0.4, 784, 0.07]], 0.26)],
  lose: (r) => [1.2, tune(r, [[0, 392, 0.13], [0.18, 349, 0.13], [0.36, 262, 0.15]], 0.28, 2)],
};

const made = soundCache("rush");
/** The bigger ones held under a piece's move. */
const LEVEL: Partial<Record<RushSound, number>> = { send: 0.8, hop: 0.75, shove: 0.8, stomp: 0.65, burst: 0.75, hero: 0.65, win: 0.9 };
/** Sounds being made: their samples so far, as synth.ts's `render` makes them, but some at a time. */
const making = new Map<string, { out: Float32Array; at: number; voice: Voice }>();
const EDGE = 0.004;
/** Makes up to `most` more of a sound's samples; the sound once it's whole. */
export function makeSome(name: RushSound, rate: number, most: number): Float32Array | null {
  const key = `${name}@${rate}`;
  const had = made.get(key);
  if (had) return had;
  let m = making.get(key);
  if (!m) {
    const [seconds, voice] = MAKE[name](rate);
    making.set(key, (m = { out: new Float32Array(Math.ceil(rate * seconds)), at: 0, voice }));
  }
  const { out, voice } = m;
  const [n, fade, level] = [out.length, Math.floor(rate * EDGE), LEVEL[name] ?? 1];
  const to = Math.min(n, m.at + most);
  for (let i = m.at; i < to; i++) out[i] = voice(i / rate) * level * Math.min(1, i / fade, (n - 1 - i) / fade);
  m.at = to;
  if (to < n) return null;
  making.delete(key);
  made.set(key, out);
  return out;
}
/** A sound's samples, made once a rate. */
export const rushSound = (name: RushSound, rate: number): Float32Array => makeSome(name, rate, Infinity)!;

/** ms before the same sound plays again, and how many play at once. */
const GAP: Partial<Record<RushSound, number>> = { wind: 30, shove: 140, stopped: 200, zap: 90, burst: 80, points: 60 };
const AT_ONCE = 8;
const last = new Map<RushSound, number>();
let playing = 0;
const buffers = new Map<string, AudioBuffer>();
function bufferOf(ctx: AudioContext, name: RushSound): AudioBuffer {
  const key = `${name}@${ctx.sampleRate}`;
  let b = buffers.get(key);
  if (!b) {
    const s = rushSound(name, ctx.sampleRate);
    b = ctx.createBuffer(1, s.length, ctx.sampleRate);
    b.getChannelData(0).set(s);
    buffers.set(key, b);
  }
  return b;
}

/** Plays a sound now. `notch`: half steps higher (how many are in, so winding climbs) or lower (a rook's blow). `level`: quieter for theirs (0 to 1). */
export function playRush(name: RushSound, { notch = 0, level = 1 }: { notch?: number; level?: number } = {}): void {
  // Tests read this log (window.__soundLog = []), as sound.ts's play.
  (globalThis as { __soundLog?: string[] }).__soundLog?.push(`rush:${name}`);
  const bus = gameBus();
  if (!bus || isMuted() || isPageHidden() || !audioRunning()) return;
  const now = performance.now();
  if (now - (last.get(name) ?? -1e9) < (GAP[name] ?? 50) || playing >= AT_ONCE) return;
  last.set(name, now);
  const src = bus.ctx.createBufferSource();
  src.buffer = bufferOf(bus.ctx, name);
  src.playbackRate.value = 2 ** (Math.min(12, notch) / 12);
  const g = bus.ctx.createGain();
  g.gain.value = level;
  src.connect(g).connect(bus.out);
  playing++;
  src.onended = () => void playing--;
  src.start();
}

/** How many samples a step makes: a few ms on a slow phone. */
const SOME = 4096;
/** Makes every sound ahead, a piece of one a step, behind the loading screen (nothing before the first tap: there's no sound yet). */
export const rushSoundSteps = (): (() => void)[] =>
  RUSH_SOUNDS.flatMap((name) => {
    const rate = gameBus()?.ctx.sampleRate ?? 48_000;
    const steps = Math.ceil((MAKE[name](rate)[0] * rate) / SOME);
    return Array.from({ length: steps }, () => () => { const bus = gameBus(); if (bus && makeSome(name, bus.ctx.sampleRate, SOME)) bufferOf(bus.ctx, name); });
  });
