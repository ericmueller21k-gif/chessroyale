/** What a sound measures, for Rush's sounds (rush-sounds.test.ts, scripts/rush-sounds.ts): nobody here can hear them. */

/** (Worked out once: a sound takes hundreds of these.) */
const turns = new Map<number, { cos: Float64Array; sin: Float64Array }>();
function turnsOf(size: number) {
  let t = turns.get(size);
  if (!t) {
    const of = (f: (a: number) => number) => Float64Array.from({ length: size }, (_, i) => f((2 * Math.PI * i) / size));
    turns.set(size, (t = { cos: of(Math.cos), sin: of(Math.sin) }));
  }
  return t;
}
/** Power at each of `size / 2` frequencies (rate / size Hz apart), of `size` samples from `at`, through a Hann window. */
export function power(s: Float32Array, at: number, size: number): Float64Array {
  const [re, im] = [new Float64Array(size), new Float64Array(size)];
  const { cos, sin } = turnsOf(size);
  for (let i = 0; i < size; i++) re[i] = (s[at + i] ?? 0) * (0.5 - 0.5 * cos[i]!);
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const v = re[i]!;
      re[i] = re[j]!;
      re[j] = v;
    }
  }
  for (let len = 2; len <= size; len <<= 1)
    for (let i = 0; i < size; i += len)
      for (let k = 0; k < len / 2; k++) {
        const n = (k * size) / len;
        const c = cos[n]!, d = -sin[n]!, x = i + k, y = x + len / 2;
        const r = re[y]! * c - im[y]! * d, m = re[y]! * d + im[y]! * c;
        re[y] = re[x]! - r;
        im[y] = im[x]! - m;
        re[x]! += r;
        im[x]! += m;
      }
  return Float64Array.from({ length: size / 2 }, (_, i) => re[i]! ** 2 + im[i]! ** 2);
}

export interface Measured {
  /** s, its peak, its mean level (dBFS), and the share of its energy from 80 Hz to 1.5 kHz and from 250 to 800 Hz (what a phone's speaker plays of a low sound). */
  seconds: number;
  peak: number;
  mean: number;
  middle: number;
  phone: number;
  /** The share over 250 Hz: what a phone plays of any sound. */
  small: number;
  /** The frequency half its energy is under, Hz. */
  center: number;
  /** The longest a clear note above 1.2 kHz lasts, s: a ding. */
  rings: number;
}
const SIZE = 1024;
export function measureSound(s: Float32Array, rate: number): Measured {
  let [peak, sum] = [0, 0];
  for (const v of s) (peak = Math.max(peak, Math.abs(v))), (sum += v * v);
  const hz = rate / SIZE;
  const all = new Float64Array(SIZE / 2);
  const hop = Math.round(rate * 0.005);
  let [rings, run, note, loudest] = [0, 0, -9, 0];
  const frames: Float64Array[] = [];
  for (let at = -SIZE / 2; at < s.length; at += hop) {
    const p = power(at < 0 ? Float32Array.from({ length: SIZE }, (_, i) => s[at + i] ?? 0) : s, Math.max(0, at), SIZE);
    p.forEach((v, i) => (all[i]! += v));
    loudest = Math.max(loudest, ...p);
    frames.push(p);
  }
  for (const p of frames) {
    let top = Math.ceil(1200 / hz);
    for (let i = top; i < p.length; i++) if (p[i]! > p[top]!) top = i;
    // (A note stands well over what's around it, and is loud enough to notice beside the sound's loudest.)
    const near = [...p.slice(Math.max(0, top - 14), top - 3), ...p.slice(top + 4, top + 15)].sort((a, b) => a - b);
    const clear = p[top]! > 20 * near[near.length >> 1]! && p[top]! > loudest / 1000;
    run = clear && Math.abs(top - note) <= 2 ? run + 1 : clear ? 1 : 0;
    note = clear ? top : -9;
    rings = Math.max(rings, run * 0.005);
  }
  const share = (from: number, to: number) => all.reduce((n, v, i) => n + (i * hz >= from && i * hz < to ? v : 0), 0) / all.reduce((n, v) => n + v, 0);
  let [half, center] = [0, 0];
  const total = all.reduce((n, v) => n + v, 0);
  while (half < total / 2) half += all[center++]!;
  return { seconds: s.length / rate, peak, mean: 10 * Math.log10(sum / s.length), middle: share(80, 1500), phone: share(250, 800), small: share(250, 1e6), center: center * hz, rings };
}
