/** The narrator's babble, made from the line's own letters: each syllable has the word's first sound and vowel, said in one breath. */
type V3 = readonly [number, number, number];
/** A grown voice's three resonances (Hz) for each vowel; `head` makes them small. */
const VOWEL: Record<string, V3> = { a: [760, 1300, 2600], e: [520, 1850, 2600], i: [300, 2300, 3000], o: [500, 900, 2500], u: [330, 950, 2350] };
/** How a syllable starts: the resonances it comes from, how loud its hum is, its puff of noise (level, center Hz) and how long (s). */
const START: Record<string, { from: V3; hum: number; puff?: [number, number]; len: number; gap?: number }> = {
  m: { from: [270, 1000, 2300], hum: 0.5, len: 0.045 }, n: { from: [270, 1600, 2600], hum: 0.5, len: 0.04 },
  b: { from: [250, 800, 2200], hum: 0.12, puff: [0.25, 900], len: 0.03, gap: 1 }, d: { from: [260, 1750, 2700], hum: 0.1, puff: [0.22, 3200], len: 0.028, gap: 1 },
  g: { from: [260, 2000, 2400], hum: 0.1, puff: [0.22, 2000], len: 0.03, gap: 1 },
  w: { from: [300, 650, 2200], hum: 0.6, len: 0.05 }, y: { from: [280, 2300, 3000], hum: 0.6, len: 0.045 }, l: { from: [360, 1200, 2700], hum: 0.6, len: 0.04 },
  s: { from: [300, 1700, 2600], hum: 0.05, puff: [0.16, 5200], len: 0.05 }, h: { from: [500, 1500, 2500], hum: 0.1, puff: [0.14, 1700], len: 0.035 },
  "": { from: [450, 1300, 2500], hum: 0.3, len: 0.02 },
};
const CLASS: Record<string, string> = { m: "m", n: "n", b: "b", p: "b", v: "b", f: "h", t: "d", d: "d", k: "g", g: "g", c: "g", q: "g", x: "g", j: "d", w: "w", y: "y", l: "l", r: "l", s: "s", z: "s", h: "h" };

export interface Voice {
  /** Its middle pitch (Hz), its head's size (resonances times this). */
  hz: number; head: number;
  /** A syllable's usual length (s); letters a syllable; the rest between words and after a sentence (s). */
  len: number; every: number; rest: number; stop: number;
  /** In semitones: a leaned-on word's rise, the tune's wander from syllable to syllable, the fall over a sentence. */
  lean: number; hop: number; fall: number;
  /** How much of each syllable is sounded (1: runs into the next), how strongly it starts, breath, a wobble (semitones). */
  hold: number; bite: number; breath: number; wobble: number;
  /** 0 to 1: the mouth, half closed to wide open. */
  open: number;
}
interface Syl { t: number; len: number; on: string; v: string; hi: number; lo: number; loud: number; joined: boolean }

export function plan(text: string, v: Voice): { syls: Syl[]; end: number } {
  let seed = 2166136261;
  const rand = (c: string) => { for (let i = 0; i < c.length; i++) seed = Math.imul(seed ^ c.charCodeAt(i), 16777619) >>> 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
  const plain = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const syls: Syl[] = []; let t = 0.02;
  for (const sent of plain.match(/[^.!?…]+[.!?…]*/g) ?? []) {
    const words = [...sent.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)];
    if (!words.length) continue;
    const from = syls.length;
    words.forEach((m) => {
      const w = m[0].replace(/\d/g, "o").replace(/['’]/g, "");
      const parts = [...w.replace(/([^aeiouy])e$/, "$1").matchAll(/([^aeiouy]*)([aeiouy]+)/g)];
      const all = parts.length ? parts.map((p) => [p[1]!, p[2]!] as const) : [[w, "u"] as const];
      const n = Math.max(1, Math.min(all.length, Math.round(w.length / v.every)));
      const long = w.length > 3;
      for (let i = 0; i < n; i++) {
        const [c, vow] = all[Math.floor((i * all.length) / n)]!;
        const on = CLASS[c.at(-1) === "h" && c.length > 1 ? c.at(-2)! : c.at(-1) ?? ""] ?? "";
        const first = i === 0 && long;
        const len = v.len * (first ? 1.18 : long ? 0.95 : 0.8) * (0.92 + 0.16 * rand(w));
        const up = (first ? v.lean : 0) + (rand(w + i) - 0.5) * 2 * v.hop;
        syls.push({ t, len, on, v: vow[0] === "y" ? "i" : vow[0]!, hi: up + 0.8, lo: up - 0.8, loud: first ? 1 : long ? 0.85 : 0.72, joined: i > 0 });
        t += len;
      }
      t += v.rest + (/[,;:]/.test(sent[m.index + m[0].length] ?? "") ? v.stop * 0.5 : 0);
    });
    const mine = syls.slice(from), last = mine.at(-1)!;
    mine.forEach((s, i) => { const d = v.fall * (0.5 - i / Math.max(1, mine.length - 1)); s.hi += d; s.lo += d; });
    const more = last.len * 0.55; last.len += more; t += more;
    if (sent.includes("?")) { last.hi += 1; last.lo += 7; } else if (sent.includes("!")) { last.hi += 4; last.lo += 1; } else { last.lo -= 3.5; }
    t += v.stop;
  }
  return { syls, end: t };
}

export function speak(text: string, v: Voice, rate: number): Float32Array {
  const { syls, end } = plan(text, v);
  const n = Math.ceil((end + 0.05) * rate), out = new Float32Array(n);
  // Tracks, one value a block, then smoothed so the mouth glides.
  const B = Math.round(rate / 500), N = Math.ceil(n / B) + 1;
  const f = [0, 1, 2].map(() => new Float32Array(N)), hz = new Float32Array(N), amp = new Float32Array(N), puff = new Float32Array(N), puffHz = new Float32Array(N).fill(2000);
  let k = 0;
  for (let b = 0; b < N; b++) {
    const t = (b * B) / rate;
    while (k < syls.length - 1 && t >= syls[k + 1]!.t) k++;
    const s = syls[k]!, st = START[s.on]!, x = Math.max(0, t - s.t), into = Math.min(st.len, s.len * 0.4);
    const vow = VOWEL[s.v]!, half = VOWEL.u!;
    const m = Math.min(1, x / (into + 0.03)); const e = m * m * (3 - 2 * m);
    for (let i = 0; i < 3; i++) { const target = vow[i]! * v.open + (half[i]! * 0.5 + vow[i]! * 0.5) * (1 - v.open); f[i]![b] = (st.from[i]! + (target - st.from[i]!) * e) * v.head; }
    const p = Math.min(1, x / s.len), up = s.hi * (1 - p) + s.lo * p + Math.sin(Math.PI * Math.min(1, p * 1.4)) * 0.8;
    hz[b] = v.hz * 2 ** ((up + v.wobble * Math.sin(2 * Math.PI * 6.3 * t)) / 12);
    const sounded = s.len * v.hold, tail = Math.max(0.03, sounded * 0.45);
    const body = x < into ? st.hum + (1 - st.hum) * Math.max(0, (x - into * 0.6) / (into * 0.4)) * 0.6 : Math.min(1, 0.6 + (x - into) / 0.03);
    const off = x > sounded ? 0 : Math.min(1, (sounded - x) / tail);
    amp[b] = t < s.t ? 0 : s.loud * body * off ** 0.8;
    if (st.puff) { const c = st.gap ? into * 0.75 : into * 0.45, w = st.gap ? 0.007 : into * 0.4; puff[b] = v.bite * st.puff[0] * Math.exp(-(((x - c) / w) ** 2)); puffHz[b] = st.puff[1] * Math.min(1.35, v.head); }
  }
  const smooth = (a: Float32Array, ms: number) => { const c = Math.exp(-2 / ms); let y = a[0]!; for (let i = 0; i < N; i++) a[i] = y = a[i]! + (y - a[i]!) * c; y = a[N - 1]!; for (let i = N - 1; i >= 0; i--) a[i] = y = a[i]! + (y - a[i]!) * c; };
  f.forEach((a) => smooth(a, 7)); smooth(hz, 12); smooth(amp, 4);
  // A buzz through three resonances, with a little breath and the puffs.
  const res = () => { let y1 = 0, y2 = 0; return (x: number, hz: number, bw: number) => { const w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate, r = Math.exp((-Math.PI * bw) / rate), c = 2 * r * Math.cos(w); const y = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r) * x + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; }; };
  const R = [res(), res(), res()], P = res(); let ph = 0, lp = 0, lp2 = 0, sd = 1, hp = 0;
  for (let i = 0; i < n; i++) {
    const b = Math.floor(i / B), q = (i % B) / B, g = (a: Float32Array) => a[b]! + ((a[b + 1] ?? a[b]!) - a[b]!) * q;
    const h = g(hz), d = h / rate; ph += d; if (ph >= 1) ph -= 1;
    const blep = ph < d ? 2 * (ph / d) - (ph / d) ** 2 - 1 : ph > 1 - d ? ((ph - 1) / d) ** 2 + 2 * ((ph - 1) / d) + 1 : 0;
    const saw = 2 * ph - 1 - blep;
    lp += (saw - lp) * Math.min(1, (2 * Math.PI * 2600) / rate); lp2 += (lp - lp2) * 0.6;
    sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; const noise = sd / 0x40000000 - 1;
    const a = g(amp), src = (lp2 + noise * v.breath * (0.4 + 0.6 * Math.max(0, lp))) * a;
    const f1 = Math.max(g(f[0]!), h * 0.95);
    const s = R[0]!(src, f1, 110 * v.head) * 0.9 + R[1]!(src, g(f[1]!), 150 * v.head) * 1.3 + R[2]!(src, g(f[2]!), 260 * v.head) * 1.0 + src * 0.05;
    const y = s + P(noise * g(puff), g(puffHz), 1400) * 1.2;
    hp += (y - hp) * ((2 * Math.PI * 120) / rate); out[i] = Math.tanh((y - hp) * 0.9);
  }
  return out;
}
