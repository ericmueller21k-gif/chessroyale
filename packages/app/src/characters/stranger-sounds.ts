/**
 * The Stranger's sounds, synthesized (no files, no licenses), as the other bosses' are: his own, never another boss's. A swordsman
 * of fire and ice: steel ringing as both swords leave his back, a slide and a clack as they go home, two whooshes for his double slash
 * (one with a crackle of fire, one with a glassy tinkle of ice), a bright ping as his blades' tips touch, and his cast: a low roar of
 * fire under a rising shimmer of ice. Hurt, a low thump; beaten, a sword's clatter and his knee on the ground. His voice for his lines
 * is a low, calm "hm" (`voice`), his entrance a longer hum (`hum`), his block a clang of steel (`clang`). The board art's: a crackle of
 * ice forming (`freeze`), a burst of flame (`burn`) and the ice finisher's block shattering (`shatter`).
 * Gravity Well's (Eric, Dec 10, after hearing three tries: "The sound is terrible ... too goofy"; he picked a mix of two new sets): the
 * orb thrown (`wellOrb`), one dark synth note swelling up; forced into the board (`wellSink`), a deep boom and a low chord hit closing
 * down; each ripple (`wellRipple`), an electric surge (a bass hit through a closing filter, a crack, crackle and a roll of thunder); the
 * beams rising into the dome (`wellBeams`), a synth chord opening up as the last crackle thins out; each push of his hands
 * (`wellPulse`), a deep "wub"; the squeeze (`wellSqueeze`), a heavy hit, a chord stab and the bass falling away; and the dome going
 * (`wellFade`), the same chord darkening and tapering away. Its sketch: scripts/well-sound/sketch.py.
 * The Cyclone's (Eric, Dec 13: "a green lightning twister ... a poof sound like it was a fake"): his spin winding up into a twister
 * (`cycloneSpin`), wind through a band sweeping up, pulsing as it turns; its lightning (`cycloneCrackle`), a buzzing zap and a crackle
 * of snaps; the three pieces flung out of it (`cycloneSplit`), three quick zaps, each with its own whoosh; the twister winding down
 * (`cycloneWind`), the wind sweeping down and thinning; and a fake gone (`cyclonePoof`), a soft puff of air under a short, bright
 * rising sparkle (never a capture's knock).
 * Soul Blade's (Eric, Dec 13; the brief: "two stabs, a tear, an absorb hum, a charged blade, slashes, a shatter"): a blade driven into
 * his own piece (`bladeStab`), a quick thrust's whoosh into a dull, wooden knock with a short ring; the piece torn in two (`bladeTear`), a
 * rough rip of noise splitting into two falling tones; its halves taken into his blades (`bladeAbsorb`), his hum under a rising shimmer
 * of fire and ice; the blades blazing (`bladeCharge`), a roar of fire and a ringing of ice swelling over his chord; each quick hit of
 * his combo (`bladeHit`), a short whoosh into a hard knock with a spark; the heavy two-blade strike (`bladeHeavy`), both whooshes into a
 * deep boom; and your rook shattering (`bladeShatter`), a stony crack and a spray of chunks falling (lower and heavier than the ice's).
 *
 * Each is a pure function of the sample rate (its noise is seeded), so a test can measure it: every one stays quieter than a piece's
 * move (peak and loudness). Which cue plays which: STRANGER_SOUNDS (stranger-lines.ts's kit wiring, kits.ts ART_KITS).
 */
import { bandpass, lowpass, noise, osc, render, rng, saw, sine, soft, soundCache, type Voice } from "./synth.ts";

export type StrangerSound = "draw" | "sheathe" | "slash" | "tips" | "cast" | "hit" | "fall" | "kneel" | "hum" | "voice" | "freeze" | "burn" | "clang" | "shatter" | "wellOrb" | "wellSink" | "wellRipple" | "wellBeams" | "wellPulse" | "wellSqueeze" | "wellFade" | "cycloneSpin" | "cycloneCrackle" | "cycloneSplit" | "cycloneWind" | "cyclonePoof" | "bladeStab" | "bladeTear" | "bladeAbsorb" | "bladeCharge" | "bladeHit" | "bladeHeavy" | "bladeShatter";

const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const lerp = (a: number, b: number, u: number) => a + (b - a) * clamp01(u);

/** Scaled to a loudness of 1 (its RMS), so each sound's LEVEL sets it. */
function unit(s: Float32Array): Float32Array {
  const loud = Math.sqrt(s.reduce((a, v) => a + v * v, 0) / Math.max(1, s.length)) || 1;
  return s.map((v) => v / loud);
}

/** Sums sounds, each starting at its own time (seconds), into one of `dur` seconds. */
function mix(rate: number, dur: number, parts: readonly (readonly [number, Float32Array, number?])[]): Float32Array {
  const out = new Float32Array(Math.ceil(rate * dur));
  for (const [at, w, gain = 1] of parts) {
    const start = Math.round(at * rate);
    for (let i = 0; i < w.length && start + i < out.length; i++) out[start + i]! += gain * w[i]!;
  }
  return out;
}

/** Steel ringing: a few inharmonic partials round `f` Hz, struck, decaying over `d` seconds. */
function ring(rate: number, f: number, d: number): Float32Array {
  const parts = [1, 1.51, 2.37, 3.1].map((m, i) => ({ o: osc(rate, () => f * m, sine), a: [1, 0.55, 0.35, 0.2][i]! }));
  return render(rate, d, (t) => Math.min(1, t / 0.002) * Math.exp(-t / (d * 0.35)) * parts.reduce((s, p) => s + p.a * p.o(t), 0));
}

/** A blade's whoosh: noise through a band sweeping from `f0` to `f1` Hz, swelling and gone in `d` seconds. */
function whoosh(rate: number, f0: number, f1: number, d: number, seed: number): Float32Array {
  const v = bandpass(rate, (t) => lerp(f0, f1, t / d), 2.2, noise(seed));
  return render(rate, d, (t) => Math.sin(Math.PI * clamp01(t / d)) ** 2 * v(t));
}

/** A crackle of fire: tiny bright snaps scattered over `d` seconds, over a low rumble. */
function crackle(rate: number, d: number, snaps: number, seed: number, rumble = 0.5): Float32Array {
  const r = rng(seed);
  const at = Array.from({ length: snaps }, () => ({ t: r() * d * 0.9, a: 0.4 + 0.6 * r() })).sort((a, b) => a.t - b.t);
  const snap = bandpass(rate, () => 3200, 1.4, noise(seed + 1));
  const low = lowpass(rate, 300, lowpass(rate, 300, noise(seed + 2)));
  return render(rate, d, (t) => {
    let v = 0;
    for (const c of at) if (t >= c.t && t < c.t + 0.012) v += c.a * Math.exp(-(t - c.t) / 0.003);
    return v * snap(t) * 3 + rumble * Math.sin(Math.PI * clamp01(t / d)) * low(t) * 4;
  });
}

/** Ice: a glassy tinkle, a run of short high pings rising (`up`) or scattered. */
function tinkle(rate: number, d: number, n: number, seed: number, up = true): Float32Array {
  const r = rng(seed);
  return mix(
    rate,
    d,
    Array.from({ length: n }, (_, i) => [((i + r() * 0.5) / n) * d * 0.8, ring(rate, (up ? 2400 + i * 260 : 2600 + r() * 1400), 0.12), 0.4 + 0.3 * r()] as const),
  );
}

/** A low thump: a sine dropping in pitch, quick. */
function thump(rate: number, f0: number, d: number): Float32Array {
  const o = osc(rate, (t) => lerp(f0, f0 * 0.5, t / d), sine);
  return render(rate, d, (t) => Math.exp(-t / (d * 0.3)) * o(t));
}

/** A calm hummed "hm": a round voiced tone through a closed vowel's formant, gliding from `p0` to `p1` Hz. */
function hm(rate: number, d: number, p0: number, p1: number): Float32Array {
  const src = osc(rate, (t) => lerp(p0, p1, t / d), (ph) => Math.sin(2 * Math.PI * ph) + 0.3 * Math.sin(4 * Math.PI * ph) + 0.12 * Math.sin(6 * Math.PI * ph));
  const f = lowpass(rate, 700, src);
  return render(rate, d, (t) => Math.min(1, t / 0.03) * Math.min(1, (d - t) / 0.08) * f(t));
}

/** A one-pole low-pass whose cutoff follows `cut(t)` Hz, run twice for a steeper slope. */
function sweep(rate: number, cut: (t: number) => number, v: Voice): Voice {
  let y1 = 0;
  let y2 = 0;
  return (t) => {
    const a = 1 - Math.exp((-2 * Math.PI * Math.max(30, cut(t))) / rate);
    y1 += a * (v(t) - y1);
    return (y2 += a * (y1 - y2));
  };
}

/** A big synth chord: `voices` saws a note, spread a little apart in pitch, from seeded phases. */
function supersaw(rate: number, notes: readonly number[], seed: number, voices = 7, spread = 0.012): Voice {
  const r = rng(seed);
  const saws = notes.flatMap((f) =>
    Array.from({ length: voices }, (_, v) => {
      const off = r();
      return osc(rate, () => f * (1 + (spread * (v - (voices - 1) / 2)) / ((voices - 1) / 2)), (p) => 2 * ((p + off) % 1) - 1);
    }),
  );
  const scale = 2.2 / saws.length;
  return () => saws.reduce((s, o) => s + o(0), 0) * scale;
}

/** Glides exponentially from `a` to `b` over `d` seconds. */
const expGlide = (a: number, b: number, d: number) => (t: number) => a * (b / a) ** clamp01(t / d);

const A2 = 110;
const C3 = 130.81;
const E3 = 164.81;
const A3 = 220;
const C4 = 261.63;
/** His chord (A minor): the beams rising, the squeeze's stab and the dome going. */
const CHORD = [A2, E3, A3, C4] as const;

const SOUNDS: Record<StrangerSound, (rate: number) => Float32Array> = {
  // Both swords out: a slide off his back, then two rings, warm and cold.
  draw: (rate) => unit(mix(rate, 0.7, [[0, whoosh(rate, 1800, 5200, 0.16, 11), 0.8], [0.1, ring(rate, 1180, 0.55)], [0.13, ring(rate, 1560, 0.55), 0.8]])),
  // Home again: a slide down and a double clack.
  sheathe: (rate) => unit(mix(rate, 0.4, [[0, whoosh(rate, 4200, 1600, 0.16, 12), 0.7], [0.15, thump(rate, 240, 0.06)], [0.15, ring(rate, 900, 0.12), 0.5], [0.2, ring(rate, 1100, 0.12), 0.5]])),
  // The double slash: fire's whoosh with a crackle, then ice's with a tinkle, crossing.
  slash: (rate) =>
    unit(
      mix(rate, 0.6, [
        [0, whoosh(rate, 900, 3200, 0.2, 13)],
        [0.03, crackle(rate, 0.25, 14, 14, 0.2), 0.5],
        [0.08, whoosh(rate, 1400, 4400, 0.2, 15)],
        [0.12, tinkle(rate, 0.3, 5, 16, false), 0.4],
      ]),
    ),
  // The tips touching: a bright ping, two close tones beating.
  tips: (rate) => unit(mix(rate, 0.6, [[0, ring(rate, 2620, 0.55)], [0, ring(rate, 2665, 0.55), 0.9]])),
  // The cast: a low roar of fire under a rising shimmer of ice, swelling and let go.
  cast: (rate) => unit(mix(rate, 0.9, [[0, crackle(rate, 0.8, 22, 17, 1.2), 0.8], [0.05, tinkle(rate, 0.7, 8, 18, true), 0.6], [0.55, thump(rate, 110, 0.3), 0.8]])),
  hit: (rate) => unit(mix(rate, 0.3, [[0, thump(rate, 140, 0.18)], [0, whoosh(rate, 2400, 900, 0.1, 19), 0.4]])),
  // Beaten: a sword's clatter on the ground.
  fall: (rate) => unit(mix(rate, 0.6, [[0, ring(rate, 980, 0.3), 0.7], [0.09, ring(rate, 1240, 0.25), 0.5], [0.16, ring(rate, 860, 0.3), 0.4]])),
  kneel: (rate) => unit(mix(rate, 0.3, [[0, thump(rate, 110, 0.22)], [0, whoosh(rate, 600, 300, 0.08, 21), 0.4]])),
  hum: (rate) => unit(mix(rate, 0.7, [[0, hm(rate, 0.6, 120, 104)]])),
  voice: (rate) => unit(hm(rate, 0.22, 128, 116)),
  // The board's: ice forming (a crackle, high), and flame bursting up.
  freeze: (rate) => unit(mix(rate, 0.5, [[0, tinkle(rate, 0.35, 7, 22, false), 0.8], [0, whoosh(rate, 6000, 3000, 0.3, 23), 0.5]])),
  burn: (rate) => unit(mix(rate, 0.6, [[0, whoosh(rate, 300, 1400, 0.3, 24)], [0.05, crackle(rate, 0.5, 18, 25, 0.8), 0.8]])),
  // His block: steel on steel, a hard clang (two blades' rings, struck together) over a thump.
  clang: (rate) => unit(mix(rate, 0.6, [[0, ring(rate, 1320, 0.5)], [0, ring(rate, 1710, 0.45), 0.8], [0, thump(rate, 180, 0.12), 0.9], [0.01, whoosh(rate, 5200, 2600, 0.06, 26), 0.6]])),
  // The ice finisher's block shattering: a crack, then a burst of glassy shards scattering.
  shatter: (rate) => unit(mix(rate, 0.6, [[0, thump(rate, 260, 0.06), 0.7], [0, whoosh(rate, 7000, 3000, 0.12, 27), 0.6], [0.02, tinkle(rate, 0.45, 9, 28, false), 0.9]])),
  // Gravity Well. The orb thrown: one dark synth note swelling up as it leaves his hand.
  wellOrb: (rate) => {
    const d = 0.55;
    const note = sweep(rate, expGlide(300, 1600, d), supersaw(rate, [A3, A2], 41, 5, 0.01));
    const air = bandpass(rate, () => 1200, 0.8, noise(42));
    return unit(render(rate, d, (t) => clamp01(t / d) ** 1.5 * clamp01((d - t) / 0.12) * (note(t) + 0.35 * clamp01(t / d) * air(t))));
  },
  // Forced into the board: a deep boom and a low chord hit closing down.
  wellSink: (rate) => {
    const d = 0.6;
    const hit = sweep(rate, expGlide(1400, 120, d), supersaw(rate, [A2 / 2, A2, E3], 43));
    return unit(mix(rate, 0.75, [[0, thump(rate, 65, 0.7)], [0, render(rate, d, (t) => Math.exp((-3 * t) / d) * hit(t)), 0.45]]));
  },
  // A ripple: an electric surge, a bass hit through a closing filter, a crack, crackle and a roll of thunder.
  wellRipple: (rate) => {
    const d = 0.55;
    const bass = sweep(rate, expGlide(1800, 120, d), osc(rate, expGlide(48, 40, d), saw));
    const crack = bandpass(rate, () => 3000, 0.7, noise(44));
    const thunder = lowpass(rate, 180, lowpass(rate, 180, noise(45)));
    const surge = render(rate, d, (t) => 0.6 * Math.exp((-3 * t) / d) * bass(t) + 0.55 * Math.exp(-t / 0.006) * crack(t) + 6 * Math.min(1, t / 0.05) * Math.exp((-3 * t) / d) * thunder(t));
    return unit(mix(rate, d, [[0, surge], [0, crackle(rate, 0.35, 16, 46, 0), 0.6]]));
  },
  // The beams out of the board and the dome swelling: his chord opening up, air rising, the last crackle thinning out.
  wellBeams: (rate) => {
    const d = 1.25;
    const chord = sweep(rate, expGlide(180, 3800, d), supersaw(rate, CHORD, 47));
    const air = bandpass(rate, expGlide(2000, 6000, d), 0.7, noise(48));
    const rise = render(rate, d, (t) => clamp01(t / d) ** 1.4 * chord(t) + 0.12 * clamp01(t / d) ** 2.5 * air(t));
    const sparks = crackle(rate, 1.2, 24, 49, 0).map((v, i) => v * Math.exp((-3 * i) / rate));
    return unit(mix(rate, d, [[0, rise], [0, sparks, 0.5]]));
  },
  // A push of his hands: a deep "wub", a bass whose filter opens and shuts, over a soft kick.
  wellPulse: (rate) => {
    const d = 0.62;
    const f = expGlide(A2 / 2, (A2 / 2) * 0.94, d);
    const sub = osc(rate, f, sine);
    const buzz = osc(rate, f, saw);
    const src: Voice = (t) => sub(t) + 0.6 * buzz(t);
    const wub = sweep(rate, (t) => 120 + 1050 * Math.sin(Math.PI * clamp01(t / d)) ** 1.5, src);
    const w = render(rate, d, (t) => Math.min(1, t / 0.01) * Math.exp((-2.2 * t) / d) * wub(t));
    return unit(mix(rate, d, [[0, w], [0, thump(rate, 110, 0.25), 0.6]]));
  },
  // The squeeze: a heavy hit, a chord stab snapping shut and the bass falling away.
  wellSqueeze: (rate) => {
    const d = 1.2;
    const dust = lowpass(rate, 2500, noise(50));
    const stab = sweep(rate, expGlide(5000, 200, 0.7), supersaw(rate, [A2, C3, E3, A3], 51));
    const drop = osc(rate, expGlide(70, 28, d), sine);
    return unit(
      mix(rate, d, [
        [0, thump(rate, 120, 0.35), 1.1],
        [0, render(rate, 0.25, (t) => Math.exp(-t / 0.05) * dust(t)), 0.6],
        [0, render(rate, 0.7, (t) => Math.exp(-t / 0.23) * stab(t)), 0.75],
        [0, render(rate, d, (t) => Math.min(1, t / 0.005) * Math.exp((-2.5 * t) / d) * drop(t)), 0.9],
      ]),
    );
  },
  // The dome going: his chord darkening and tapering away.
  wellFade: (rate) => {
    const d = 1.25;
    const chord = sweep(rate, expGlide(900, 150, d), supersaw(rate, CHORD, 52));
    return unit(render(rate, d, (t) => Math.min(1, t / 0.05) * Math.exp((-2.5 * t) / d) * chord(t)));
  },
  // The Cyclone. His spin winding up: wind through a band sweeping up, pulsing faster as it turns.
  cycloneSpin: (rate) => {
    const d = 0.95;
    const wind = bandpass(rate, expGlide(300, 2600, d), 1.6, noise(61));
    const low = lowpass(rate, 220, noise(62));
    let ph = 0;
    return unit(
      render(rate, d, (t) => {
        ph += lerp(3, 14, t / d) / rate;
        const pulse = 0.55 + 0.45 * Math.sin(2 * Math.PI * ph);
        return clamp01(t / 0.25) * clamp01((d - t) / 0.15) * (pulse * wind(t) + 1.5 * clamp01(t / d) * low(t));
      }),
    );
  },
  // Its lightning: a buzzing zap (a saw falling through a closing filter) and a crackle of snaps.
  cycloneCrackle: (rate) => {
    const d = 0.6;
    const zap = sweep(rate, expGlide(4200, 500, 0.25), osc(rate, expGlide(180, 90, 0.25), saw));
    return unit(mix(rate, d, [[0, render(rate, 0.25, (t) => Math.exp(-t / 0.06) * zap(t)), 0.7], [0.02, crackle(rate, 0.55, 20, 63, 0.15), 0.9]]));
  },
  // The three pieces flung out: three quick zaps, each with its own short whoosh.
  cycloneSplit: (rate) => {
    const zap = (seed: number, f: number) => {
      const z = sweep(rate, expGlide(5000, 900, 0.14), osc(rate, expGlide(f, f * 0.6, 0.14), saw));
      return mix(rate, 0.24, [[0, render(rate, 0.14, (t) => Math.exp(-t / 0.04) * z(t)), 0.6], [0, whoosh(rate, 900, 3800, 0.22, seed)]]);
    };
    return unit(mix(rate, 0.6, [[0, zap(64, 260)], [0.11, zap(65, 300)], [0.22, zap(66, 340)]]));
  },
  // The twister winding down: the wind sweeping down and thinning out.
  cycloneWind: (rate) => {
    const d = 0.8;
    const wind = bandpass(rate, expGlide(2200, 260, d), 1.4, noise(67));
    return unit(render(rate, d, (t) => Math.min(1, t / 0.04) * (1 - clamp01(t / d)) ** 1.6 * wind(t)));
  },
  // Soul Blade. A blade into his piece: a thrust's quick whoosh, a dull wooden knock, a short ring of the blade.
  bladeStab: (rate) => {
    const wood = bandpass(rate, () => 900, 1.2, noise(72));
    const knock = render(rate, 0.05, (t) => Math.exp(-t / 0.012) * wood(t));
    return unit(mix(rate, 0.45, [[0, whoosh(rate, 1200, 5200, 0.1, 71), 0.6], [0.07, thump(rate, 210, 0.09), 1.1], [0.07, knock, 0.7], [0.08, ring(rate, 1480, 0.3), 0.45]]));
  },
  // The piece torn in two: a rough rip of noise, then two tones falling apart.
  bladeTear: (rate) => {
    const d = 0.5;
    const rip = bandpass(rate, expGlide(700, 2600, 0.22), 1.1, noise(73));
    const r = rng(74);
    const grain = Array.from({ length: 40 }, () => r());
    const ripping = render(rate, 0.24, (t) => clamp01(t / 0.02) * clamp01((0.24 - t) / 0.05) * (0.5 + grain[Math.floor(t * 160) % grain.length]!) * rip(t));
    const lo = osc(rate, expGlide(330, 220, 0.3), sine);
    const hi = osc(rate, expGlide(420, 620, 0.3), sine);
    const apart = render(rate, 0.3, (t) => Math.exp(-t / 0.1) * (lo(t) + 0.8 * hi(t)));
    return unit(mix(rate, d, [[0, ripping, 1.2], [0.16, apart, 0.5]]));
  },
  // Its halves taken into his blades: his hum under a rising shimmer of fire and ice.
  bladeAbsorb: (rate) => {
    const d = 1.0;
    const shimmer = sweep(rate, expGlide(400, 4200, d), supersaw(rate, [A3, E3 * 2, A3 * 2], 75, 5, 0.008));
    const rise = render(rate, d, (t) => clamp01(t / d) ** 1.2 * clamp01((d - t) / 0.12) * shimmer(t));
    return unit(mix(rate, d, [[0, hm(rate, 0.9, 110, 124), 0.9], [0.05, rise, 0.55], [0.25, tinkle(rate, 0.6, 6, 76, true), 0.3]]));
  },
  // The blades blazing: a roar of fire and a ringing of ice swelling over his chord, then held.
  bladeCharge: (rate) => {
    const d = 1.1;
    const chord = sweep(rate, expGlide(300, 3000, 0.5), supersaw(rate, CHORD, 77));
    const swell = render(rate, d, (t) => Math.min(1, t / 0.35) * Math.exp((-1.6 * Math.max(0, t - 0.35)) / d) * chord(t));
    return unit(mix(rate, d, [[0, crackle(rate, 1.0, 26, 78, 1.1), 0.7], [0, swell, 0.6], [0.05, ring(rate, 2620, 0.8), 0.5], [0.08, ring(rate, 1960, 0.8), 0.4]]));
  },
  // A quick hit of his combo: a short whoosh, a hard knock and a spark.
  bladeHit: (rate) => unit(mix(rate, 0.32, [[0, whoosh(rate, 1400, 4800, 0.11, 79), 0.8], [0.08, thump(rate, 190, 0.1), 1.1], [0.08, ring(rate, 1720, 0.2), 0.4], [0.09, crackle(rate, 0.12, 6, 80, 0), 0.5]])),
  // The heavy two-blade strike: both whooshes together into a deep boom.
  bladeHeavy: (rate) => {
    const dust = lowpass(rate, 2200, noise(81));
    return unit(
      mix(rate, 0.8, [
        [0, whoosh(rate, 700, 3600, 0.18, 82), 0.8],
        [0.02, whoosh(rate, 1000, 4400, 0.18, 83), 0.7],
        [0.16, thump(rate, 90, 0.45), 1.3],
        [0.16, render(rate, 0.3, (t) => Math.exp(-t / 0.06) * dust(t)), 0.6],
        [0.16, ring(rate, 1180, 0.5), 0.4],
        [0.17, ring(rate, 1560, 0.5), 0.35],
      ]),
    );
  },
  // Your rook shattering: a stony crack, then chunks scattering and falling (lower and heavier than the ice's).
  bladeShatter: (rate) => {
    const r = rng(84);
    const chunk = (f: number, seed: number) => {
      const v = bandpass(rate, () => f, 2, noise(seed));
      return render(rate, 0.08, (t) => Math.exp(-t / 0.018) * v(t));
    };
    const chunks = Array.from({ length: 9 }, (_, i) => [0.05 + r() * 0.5, chunk(500 + r() * 1400, 85 + i), 0.4 + 0.5 * r()] as const);
    return unit(mix(rate, 0.7, [[0, thump(rate, 150, 0.12), 1.0], [0, whoosh(rate, 5200, 1800, 0.1, 95), 0.7], ...chunks]));
  },
  // A fake gone: a soft puff of air under a short, bright rising sparkle.
  cyclonePoof: (rate) => {
    const puff = lowpass(rate, 900, noise(68));
    const air = render(rate, 0.35, (t) => Math.min(1, t / 0.008) * Math.exp(-t / 0.09) * puff(t));
    return unit(mix(rate, 0.5, [[0, air, 1.4], [0.03, tinkle(rate, 0.3, 4, 69, true), 0.45]]));
  },
};

/** Each sound's level: every one under a move's loudness; a soft ceiling keeps the peaks well under. */
const LEVEL: Record<StrangerSound, number> = {
  draw: 0.045,
  sheathe: 0.04,
  slash: 0.05,
  tips: 0.035,
  cast: 0.05,
  hit: 0.05,
  fall: 0.04,
  kneel: 0.05,
  hum: 0.045,
  voice: 0.045,
  freeze: 0.04,
  burn: 0.045,
  clang: 0.045,
  shatter: 0.04,
  wellOrb: 0.04,
  wellSink: 0.05,
  wellRipple: 0.035,
  wellBeams: 0.045,
  wellPulse: 0.05,
  wellSqueeze: 0.05,
  wellFade: 0.04,
  cycloneSpin: 0.04,
  cycloneCrackle: 0.04,
  cycloneSplit: 0.04,
  cycloneWind: 0.035,
  cyclonePoof: 0.045,
  bladeStab: 0.05,
  bladeTear: 0.045,
  bladeAbsorb: 0.04,
  bladeCharge: 0.045,
  bladeHit: 0.05,
  bladeHeavy: 0.05,
  bladeShatter: 0.045,
};

const cache = soundCache("stranger");
/** The samples for one of his sounds at a sample rate (made once, then reused). */
export function strangerSound(name: StrangerSound, rate: number): Float32Array {
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    s = SOUNDS[name](rate).map((v) => soft(v * LEVEL[name]));
    cache.set(key, s);
  }
  return s;
}

export const STRANGER_SOUND_NAMES = Object.keys(SOUNDS) as StrangerSound[];
