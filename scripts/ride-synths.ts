/**
 * The rides' moving sounds made in code (Eric, Dec 2: "get sound bites for all the [riders] that don't have any yet"): one per ride
 * that had none, each from its look and its line (crates.ts), no samples, no licenses. Each is a pure function of the sample rate
 * (its noise seeded), so every device makes the same sound and a test can measure it.
 *
 * Two shapes, as ride-sound.ts plays them (RIDE_SOUND's `kind`):
 * - a `loop`: exactly 1 s that repeats with no seam, with 0.1 s of itself either side (the ride files' shape: loop 0.1 to 1.1 s). Built
 *   over four periods, every event and every noise the same in each, filtered as one, and cut from the middle, where the filters have
 *   settled: so its end runs into its start.
 * - `steps`: a few one-shots back to back, `lengthS` each; one plays on each square you step, cycling (the pogo's shape).
 *
 * Every sound ends softened (a 4th-order low-pass at 4.8 kHz: nothing harsh above about 6 kHz) and leveled at or under the Dozer's
 * (RMS -20 dBFS, its loudest 30 ms -15.3; `RIDE_LEVEL`), its peaks bent under -6 dBFS.
 */

const TAU = 2 * Math.PI;
type Buf = Float64Array;

/** Seeded uniform numbers in [-1, 1) (xorshift), the same on every device. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return (s / 0x100000000) * 2 - 1;
  };
}

// ---- Filters.

/** A biquad (the audio cookbook's): low-pass, high-pass or band-pass (0 dB at its center). */
function biquad(
  x: Buf,
  rate: number,
  type: "lp" | "hp" | "bp",
  f: number,
  q = Math.SQRT1_2,
): Buf {
  const w = (TAU * Math.min(f, rate * 0.45)) / rate;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  let b0: number, b1: number, b2: number;
  if (type === "lp") [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
  else if (type === "hp") [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  else [b0, b1, b2] = [al, 0, -al];
  const a1 = -2 * c;
  const a2 = 1 - al;
  const y = new Float64Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i]!;
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}
const lp = (x: Buf, r: number, f: number, q?: number) =>
  biquad(x, r, "lp", f, q);
const bp = (x: Buf, r: number, f: number, q: number) =>
  biquad(x, r, "bp", f, q);

/** A band-pass whose center moves with time (a state-variable filter): a swish, a whoosh. `low`: its low-pass output instead (a wah). */
function sweep(
  x: Buf,
  rate: number,
  centre: (t: number) => number,
  q: number,
  low_ = false,
): Buf {
  const y = new Float64Array(x.length);
  let low = 0,
    band = 0;
  for (let i = 0; i < x.length; i++) {
    const f =
      2 * Math.sin((Math.PI * Math.min(centre(i / rate), rate / 6)) / rate);
    const high = x[i]! - low - band / q;
    band += f * high;
    low += f * band;
    y[i] = low_ ? low : band;
  }
  return y;
}

/** The end of every sound: no rumble under 45 Hz, nothing harsh over 4.8 kHz (two low-passes: 4th order). */
const soften = (x: Buf, r: number) =>
  lp(lp(biquad(x, r, "hp", 45), r, 4800), r, 4800);

// ---- Pieces.

const n = (r: number, secs: number) => Math.max(1, Math.floor(secs * r));

/** White noise, `secs` long. */
const hiss = (r: number, secs: number, next: () => number): Buf =>
  Float64Array.from({ length: n(r, secs) }, () => next());

/** Shapes a sound: in over `a` s, then dying away by e every `d` s (its last 5 ms faded, so nothing clicks). */
function shape(x: Buf, r: number, a: number, d: number): Buf {
  const k = x.length;
  return x.map((v, i) => {
    const t = i / r;
    return (
      v *
      (t < a ? t / a : Math.exp(-(t - a) / d)) *
      Math.min(1, (k - 1 - i) / (0.005 * r))
    );
  });
}

/** A tone whose pitch follows `f(t)`, with overtones ([times the pitch, level]). */
function tone(
  r: number,
  secs: number,
  f: (t: number) => number,
  parts: readonly (readonly [number, number])[] = [[1, 1]],
): Buf {
  const out = new Float64Array(n(r, secs));
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    ph += (TAU * f(i / r)) / r;
    let v = 0;
    for (const [m, a] of parts) v += a * Math.sin(m * ph);
    out[i] = v;
  }
  return out;
}

/** A soft thump: a low tone dropping from `f0` to `f1` Hz as it dies (a foot, a hoof, a hop). */
const thud = (r: number, f0: number, f1: number, decay: number) =>
  shape(
    tone(r, decay * 6, (t) => f1 + (f0 - f1) * Math.exp(-t / 0.025), [
      [1, 1],
      [2, 0.5],
      [3, 0.25],
    ]),
    r,
    0.002,
    decay,
  );

/** Something struck that rings (a bell, wood): partials [times the pitch, level], dying over `decay`. */
const ring = (
  r: number,
  f: number,
  decay: number,
  parts: readonly (readonly [number, number])[],
) =>
  shape(
    tone(r, decay * 6, () => f, parts),
    r,
    0.001,
    decay,
  );

/** A burst of noise through a band (a tap, a tick, a scuff). */
const tick = (
  r: number,
  next: () => number,
  secs: number,
  centre: number,
  q: number,
  decay: number,
) => shape(bp(hiss(r, secs, next), r, centre, q), r, 0.001, decay);

/** Adds `w` into `out` at `at` s, times `g` (past the end: dropped). */
function lay(out: Buf, r: number, at: number, w: ArrayLike<number>, g = 1) {
  const i0 = Math.round(at * r);
  for (let i = 0; i < w.length; i++) {
    const j = i0 + i;
    if (j >= 0 && j < out.length) out[j]! += w[i]! * g;
  }
}

// ---- Loops and steps.

type Lay = (at: number, w: ArrayLike<number>, g?: number) => void;

/**
 * A loop: `draw` lays one period's sounds (times in [0, 1) s; a sound may run past 1 s into the next) with its noise from `next`;
 * it's drawn into four periods alike, softened as one, and the 1.2 s from 0.9 s cut out (loop 0.1 to 1.1 s of the cut).
 */
function loop(
  r: number,
  seed: number,
  draw: (lay: Lay, next: () => number) => void,
): Buf {
  const out = new Float64Array(4 * r);
  for (let k = 0; k < 4; k++)
    draw((at, w, g = 1) => lay(out, r, k + at, w, g), rng(seed));
  return soften(out, r).slice(
    Math.round(0.9 * r),
    Math.round(0.9 * r) + Math.round(1.2 * r),
  );
}

/** Steps: each one-shot softened (with room for its filters' tails) and cut to `lengthS`, its last 6 ms faded, back to back. */
function steps(r: number, shots: Buf[], lengthS: number): Buf {
  const k = Math.round(lengthS * r);
  const out = new Float64Array(k * shots.length);
  shots.forEach((s, j) => {
    const padded = new Float64Array(k + Math.round(0.02 * r));
    padded.set(s.subarray(0, padded.length));
    const y = soften(padded, r);
    for (let i = 0; i < k; i++)
      out[j * k + i] = y[i]! * Math.min(1, (k - 1 - i) / (0.006 * r));
  });
  return out;
}

// ---- The rides.

/** A loop ride's sound, or a `steps` ride's one-shots and how long each is. */
export type RideSynth =
  | { kind: "loop"; make: (rate: number) => Buf }
  | {
      kind: "steps";
      lengthS: number;
      count: number;
      make: (rate: number) => Buf;
    };

/** Riding Chirp: a grasshopper; "goes one square per hop, and chirps about it the whole way". Each square a hop, every other one a chirp. */
function chirpRide(r: number): Buf {
  const next = rng(11);
  const hop = (f: number) => {
    const out = new Float64Array(n(r, 0.16));
    lay(out, r, 0, thud(r, f, f * 0.55, 0.025));
    lay(out, r, 0.003, tick(r, next, 0.02, 2000, 1.2, 0.004), 0.4);
    return out;
  };
  /** A chirp: `pulses` little scrapes of the legs, 26 ms apart, each a soft tone at `f` with its teeth (a 220 Hz flutter). */
  const chirp = (into: Buf, pulses: number, f: number, g: number) => {
    for (let p = 0; p < pulses; p++) {
      const w = tone(r, 0.018, (t) => f * (1.02 - t), [[1, 1]]).map(
        (v, i, a) =>
          v *
          Math.sin((Math.PI * i) / a.length) ** 2 *
          (0.65 + 0.35 * Math.sin(TAU * 220 * (i / r))),
      );
      lay(into, r, 0.03 + p * 0.026, w, g);
    }
    return into;
  };
  return steps(
    r,
    [
      chirp(hop(360), 3, 3500, 0.22),
      hop(330),
      chirp(hop(370), 2, 3700, 0.2),
      hop(340),
    ],
    0.16,
  );
}

/**
 * Moon's Ride (a sleepy puffy star now, with its fizz): its sparkle only (Eric, Dec 2: the hum under it "is so obnoxious. It should just
 * not be there. Just the sparkly is enough"): six soft twinkles a second on a pentatonic run (D6 to C7), each with a little shimmer.
 */
function moonRide(r: number): Buf {
  /** Each twinkle: when (s) and its note (Hz). */
  const twinkles = [
    [0.02, 1568],
    [0.18, 2093],
    [0.35, 1318.5],
    [0.52, 1760],
    [0.68, 1174.7],
    [0.85, 1568],
  ] as const;
  return loop(r, 21, (lay) => {
    for (const [at, f] of twinkles)
      lay(
        at,
        shape(
          tone(r, 0.5, (t) => f * (1 + 0.004 * Math.sin(TAU * 7 * t)), [
            [1, 1],
            [2, 0.12],
          ]),
          r,
          0.004,
          0.11,
        ),
        1,
      );
  });
}

/**
 * Hollow's Smog (Eric, Dec 2: the bulb is gone, "replaced with the Cloud"; PR #1055: a small dark cloud of his board smoke, bobbing,
 * its billows churning, its wisps curling, a few tiny glints). Its first take "sounds just like a TV static" (Eric, Dec 2), so nothing
 * here is hiss: a low, round rumble under 350 Hz (four poles: nothing bright left in it) that swells once a second like a slow breath,
 * a gust through it as its filter opens to 450 Hz and closes, and three faint glints (E minor: E6, G6, B6).
 */
function hollowSmog(r: number): Buf {
  return loop(r, 31, (lay, next) => {
    // (Every swell and gust is once a second: it repeats with no seam.)
    const swell = (t: number) => 0.5 - 0.5 * Math.cos(TAU * t);
    const round = (x: Buf, f: number) => lp(lp(x, r, f), r, f);
    lay(
      0,
      round(hiss(r, 1, next), 350).map(
        (v, i) => v * (0.55 + 0.45 * swell(i / r)),
      ),
      1,
    );
    // (The gust: a low-pass opening from 150 to 450 Hz and back (two poles, then two more at 450), its level with it.)
    let a = 0;
    let b = 0;
    const gust = hiss(r, 1, next).map((v, i) => {
      const t = i / r;
      const k = 1 - Math.exp((-TAU * (150 + 300 * swell(t + 0.25))) / r);
      a += k * (v - a);
      b += k * (a - b);
      return b * swell(t + 0.25);
    });
    lay(0, lp(lp(gust, r, 450), r, 450), 1.2);
    for (const [at, f] of [
      [0.21, 1318.5],
      [0.58, 1568],
      [0.86, 1975.5],
    ] as const)
      lay(
        at,
        ring(r, f, 0.09, [
          [1, 1],
          [2.01, 0.1],
        ]),
        0.05,
      );
  });
}

/**
 * Smudgy's Brush: it "won't stop signing its work in the air". Two strokes, one up and one back, one on each square (Eric, Dec 2: no
 * flick, "it can just go back and forth between the 2 strokes", at "the pace of you moving tile to tile"), the bristles' grain in each.
 */
function smudgyBrush(r: number): Buf {
  const next = rng(41);
  const stroke = (f0: number, f1: number) => {
    const secs = 0.09;
    // (The bristles: the noise's level held a few ms at a time, so it scratches a little.)
    let held = 1;
    const x = hiss(r, secs, next).map((v, i) => {
      if (i % Math.floor(0.006 * r) === 0)
        held = 0.55 + 0.45 * Math.abs(next());
      return v * held;
    });
    return sweep(x, r, (t) => f0 * (f1 / f0) ** (t / secs), 1.4).map(
      (v, i) => v * Math.sin((Math.PI * i) / x.length) ** 1.5,
    );
  };
  return steps(r, [stroke(800, 1600), stroke(1500, 800)], 0.09);
}

/** Alfil's Howdah: a baby mammoth that plods: two soft heavy steps a second, the throne's wood creaking as it sways, a little bell. */
function alfilHowdah(r: number): Buf {
  return loop(r, 51, (lay, next) => {
    for (const [at, g] of [
      [0, 1],
      [0.5, 0.85],
    ] as const) {
      lay(at, thud(r, 280, 150, 0.07), 0.6 * g);
      lay(
        at,
        shape(lp(hiss(r, 0.14, next), r, 1200), r, 0.006, 0.045),
        0.6 * g,
      );
    }
    // (A creak: the wood sticking and slipping, 40 to 55 times a second, ringing at 750 and 1400 Hz.)
    for (const at of [0.22, 0.73]) {
      const secs = 0.22;
      const x = new Float64Array(n(r, secs));
      let ph = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / r;
        ph += (40 + 15 * (t / secs)) / r;
        if (ph >= 1) {
          ph -= 1;
          x[i] = 1;
        }
      }
      const w = bp(x, r, 750, 6);
      const w2 = bp(x, r, 1400, 6);
      lay(
        at,
        w.map(
          (v, i) => (v + 0.6 * w2[i]!) * Math.sin((Math.PI * i) / x.length),
        ),
        1.5,
      );
    }
    lay(
      0.03,
      ring(r, 1175, 0.22, [
        [1, 1],
        [2, 0.3],
        [2.76, 0.12],
      ]),
      0.12,
    );
    lay(
      0.53,
      ring(r, 1047, 0.22, [
        [1, 1],
        [2, 0.3],
        [2.76, 0.12],
      ]),
      0.1,
    );
  });
}

/** Balloon Pup: a balloon dog trotting: rubber squeaks as it bends, and its round paws' soft bonks. */
function balloonPup(r: number): Buf {
  /** A squeak: rubber rubbing on rubber, a buzzy wave sliding from `f0` to `f1` Hz with a shaky pitch and level. */
  const squeak = (secs: number, f0: number, f1: number, next: () => number) => {
    const x = new Float64Array(n(r, secs));
    let ph = 0;
    let jit = 0;
    for (let i = 0; i < x.length; i++) {
      const u = i / x.length;
      jit = 0.995 * jit + 0.004 * next();
      ph = (ph + ((f0 + (f1 - f0) * u) * (1 + jit)) / r) % 1;
      x[i] =
        (2 * ph - 1) *
        Math.sin(Math.PI * u) ** 1.2 *
        (0.75 + 0.25 * Math.sin(TAU * 23 * u * secs));
    }
    return lp(bp(x, r, 1100, 1.1), r, 2800);
  };
  return loop(r, 61, (lay, next) => {
    lay(0, squeak(0.17, 480, 620, next), 0.9);
    lay(0.33, squeak(0.14, 560, 500, next), 0.7);
    lay(0.62, squeak(0.2, 440, 600, next), 0.85);
    for (const at of [0.18, 0.5, 0.84]) {
      lay(at, thud(r, 320, 200, 0.012), 0.5);
      lay(
        at,
        ring(r, 260, 0.04, [
          [1, 1],
          [1.6, 0.3],
        ]),
        0.3,
      );
    }
  });
}

/** Big Boy's Buggy ("naptime on wheels": a baby buggy): its wheels rumbling over the cobbles, one squeaky wheel, a rattle on the hood. */
function bigboyBuggy(r: number): Buf {
  return loop(r, 71, (lay, next) => {
    lay(
      0,
      lp(hiss(r, 1, next), r, 450).map(
        (v, i) => v * (0.7 + 0.3 * Math.sin((TAU * 8 * i) / r)),
      ),
      1,
    );
    for (let j = 0; j < 8; j++)
      lay(j / 8 + 0.01 * next(), thud(r, 360, 240, 0.01), 0.4);
    lay(
      0.4,
      tone(r, 0.14, (t) => 950 + 200 * (t / 0.14), [
        [1, 1],
        [2, 0.15],
      ]).map((v, i, a) => v * Math.sin((Math.PI * i) / a.length) ** 2),
      0.12,
    );
    for (const [at, grains, g] of [
      [0.75, 7, 0.3],
      [0.25, 4, 0.18],
    ] as const)
      for (let j = 0; j < grains; j++)
        lay(at + 0.06 * (next() + 1), tick(r, next, 0.006, 2400, 3, 0.0015), g);
  });
}

/** Paper Crane: paper wings flapping three times a second: a soft whoosh, the fold's snap, the paper's crinkle. */
function folioCrane(r: number): Buf {
  return loop(r, 81, (lay, next) => {
    for (const [at, g] of [
      [0, 1],
      [1 / 3, 0.75],
      [2 / 3, 0.85],
    ] as const) {
      const x = hiss(r, 0.22, next);
      lay(
        at,
        sweep(x, r, (t) => 500 + 600 * (t / 0.22), 0.9).map(
          (v, i) => v * Math.sin((Math.PI * i) / x.length) ** 1.5,
        ),
        0.8 * g,
      );
      lay(at, tick(r, next, 0.02, 1500, 1, 0.005), 0.5 * g);
      for (let j = 0; j < 14; j++)
        lay(
          at + 0.09 * (next() + 1),
          tick(r, next, 0.004, 2800, 2, 0.001),
          (0.25 + 0.1 * next()) * g,
        );
    }
  });
}

/** Giraffe Gallop: long legs at a gallop (two strides a second, three hooves each), on soft ground (Eric, Dec 2: no flame, "just the gallop sound is fine"). */
function jeffersonGiraffe(r: number): Buf {
  return loop(r, 91, (lay, next) => {
    for (const s of [0, 0.5])
      for (const [late, g] of [
        [0, 0.7],
        [0.09, 0.8],
        [0.2, 1],
      ] as const) {
        lay(s + late, thud(r, 380, 220, 0.018), g);
        lay(s + late, tick(r, next, 0.03, 1000, 2, 0.008), 0.6 * g);
      }
  });
}

/** Rodeo Bull: bucking: a heavy stomp of both front hooves and a lighter one (Eric, Dec 2: no snort, no cowbell). */
function rodeoBull(r: number): Buf {
  return loop(r, 101, (lay, next) => {
    for (const [at, g] of [
      [0, 1],
      [0.42, 0.75],
    ] as const) {
      lay(at, thud(r, 260, 130, 0.06), 0.6 * g);
      lay(at + 0.03, thud(r, 260, 130, 0.05), 0.45 * g);
      lay(
        at,
        shape(lp(hiss(r, 0.16, next), r, 2200), r, 0.004, 0.045),
        0.6 * g,
      );
    }
  });
}

/** Cheetah Shoes: quick patter, a soft sneaker's tap on each square, left and right. */
function cheetahShoes(r: number): Buf {
  const next = rng(111);
  const pat = (f: number) => {
    const out = new Float64Array(n(r, 0.09));
    lay(out, r, 0, thud(r, f, f * 0.6, 0.012), 0.6);
    lay(out, r, 0, tick(r, next, 0.03, 1600, 1, 0.008), 0.9);
    return out;
  };
  return steps(r, [pat(420), pat(370), pat(440), pat(360)], 0.09);
}

/** The Log Roller: a hollow log rolling (its low rumble and wood, its branch stub knocking round), your feet keeping it moving. */
function logRoller(r: number): Buf {
  return loop(r, 121, (lay, next) => {
    lay(
      0,
      lp(hiss(r, 1, next), r, 300).map(
        (v, i) => v * (0.75 + 0.25 * Math.sin((TAU * 6 * i) / r)),
      ),
      1,
    );
    lay(0, bp(hiss(r, 1, next), r, 320, 4), 0.5);
    lay(0, bp(hiss(r, 1, next), r, 520, 3), 0.3);
    for (const at of [0.1, 0.6]) {
      lay(
        at,
        ring(r, 420, 0.05, [
          [1, 1],
          [1.6, 0.5],
          [2.7, 0.2],
        ]),
        0.7,
      );
      lay(at, thud(r, 240, 130, 0.03), 0.6);
    }
    for (let j = 0; j < 4; j++) {
      lay(0.18 + j / 4, thud(r, 400, 240, 0.012), 0.3);
      lay(0.18 + j / 4, tick(r, next, 0.02, 1100, 1, 0.005), 0.3);
    }
  });
}

/**
 * Pen Pony: a wooden knight from Wrangler's pens, in little hopping skips: a hollow wooden clip-clop on each square, as two coconut
 * shells knocked on wood make it (Eric, Dec 2: the first take "sounds nothing like a wooden clop"). A knock (a click and 2 ms of
 * noise) through the shell's hollow (its body, a mouth an octave under it, a little overtone), damped at once: a tock, never a ring.
 */
function penPony(r: number): Buf {
  const next = rng(131);
  const clop = (f: number) => {
    const hit = new Float64Array(n(r, 0.14));
    hit[0] = 1;
    for (let i = 1; i < n(r, 0.002); i++) hit[i] = 0.4 * next();
    const body = bp(hit, r, f, 9);
    const mouth = bp(hit, r, f / 2, 5);
    const over = bp(hit, r, f * 1.6, 7);
    return shape(
      body.map((v, i) => v + 0.7 * mouth[i]! + 0.3 * over[i]!),
      r,
      0.0005,
      0.016,
    );
  };
  return steps(r, [clop(820), clop(560), clop(780), clop(520)], 0.14);
}

// The crate riders (Dec 17, Eric: "every riding thing has a sound ... I'm in the grocery cart and there isn't one"): all loops.

/**
 * Shopping Cart ("one wheel has a mind of its own"): four little wheels rolling over the floor's tiles, a bump at each seam (front
 * wheels, then back), the wire basket rattling after each bump, and the wobbly wheel's flutter once a second.
 */
function shoppingCart(r: number): Buf {
  return loop(r, 141, (lay, next) => {
    lay(
      0,
      lp(hiss(r, 1, next), r, 380).map(
        (v, i) => v * (0.75 + 0.25 * Math.sin((TAU * 4 * i) / r)),
      ),
      0.9,
    );
    for (let j = 0; j < 4; j++) {
      const at = j / 4;
      lay(at, thud(r, 300, 200, 0.012), 0.45);
      lay(at + 0.07, thud(r, 280, 190, 0.012), 0.35);
      // (The basket: thin wire ringing a moment, a few times after each bump.)
      for (let k = 0; k < 5; k++)
        lay(
          at + 0.005 + 0.035 * (next() + 1),
          ring(r, 1700 + 250 * next(), 0.012, [
            [1, 1],
            [2.3, 0.4],
          ]),
          0.12,
        );
    }
    // (The wobbly wheel: a quick flutter of knocks, dying away.)
    for (let j = 0; j < 6; j++)
      lay(0.4 + j * 0.045, tick(r, next, 0.01, 900, 2, 0.004), 0.35 * (1 - j / 8));
  });
}

// ---- The crate riders' remakes (Eric, Dec 17, after hearing the first takes: "The skateboard, rocket, carpet, and vacuum all sound
// like shit"). Two takes of each, A and B, both kept (`ride-sounds.ts --variants`). Eric's picks, Dec 17: "vacuum and skateboard B,
// rocket A, Magic Carpet A."

/**
 * A steady sound 1 s long, filtered so it runs into itself with no tick at the wrap: `x` three times over through `filt` (so the filter
 * has settled), the last second kept. `filt` must be the same every second (its moving parts a whole number of times a second).
 */
function circ(x: Buf, filt: (x: Buf) => Buf): Buf {
  const three = new Float64Array(3 * x.length);
  for (let k = 0; k < 3; k++) three.set(x, k * x.length);
  return filt(three).slice(2 * x.length);
}

/** A steady bed of noise, 1 s, through `filt`, running into itself. */
const bed = (r: number, next: () => number, filt: (x: Buf) => Buf): Buf =>
  circ(hiss(r, 1, next), filt);

/** `x` times `env(t)` (t in s). */
const env = (x: Buf, r: number, f: (t: number) => number) =>
  x.map((v, i) => v * f(i / r));

/** A small bell or chime at `f` Hz, dying over `decay` s, a hair of shimmer in its pitch. */
const chime = (r: number, f: number, decay: number) =>
  shape(
    tone(r, decay * 6, (t) => f * (1 + 0.003 * Math.sin(TAU * 6 * t)), [
      [1, 1],
      [2, 0.12],
      [3, 0.04],
    ]),
    r,
    0.003,
    decay,
  );

/** A buzzy tone (a sawtooth's first `k` overtones, each its number's fraction): an engine's, a synth's. */
const saw = (r: number, f: (t: number) => number, k: number) =>
  tone(
    r,
    1,
    f,
    Array.from({ length: k }, (_, j) => [j + 1, 1 / (j + 1)] as const),
  );

/**
 * Robo Vac A (Eric: "quiet, how an actual vacuum sounds"): a steady, soft drone. The motor's low hum (150 Hz and its overtones), the
 * air rushing through it (soft noise from 200 Hz to 1.8 kHz, breathing a little once a second), and its fan's gentle whine (2.4 kHz).
 */
function robotVacuum(r: number): Buf {
  return loop(r, 151, (lay, next) => {
    lay(
      0,
      tone(r, 1, (t) => 150 + 0.5 * Math.sin(TAU * t), [
        [1, 0.5],
        [2, 0.35],
        [3, 0.2],
        [4, 0.12],
        [6, 0.05],
      ]),
      0.2,
    );
    lay(
      0,
      env(
        bed(r, next, (x) => lp(biquad(x, r, "hp", 200), r, 1800)),
        r,
        (t) => 0.92 + 0.08 * Math.sin(TAU * t),
      ),
      0.9,
    );
    lay(0, tone(r, 1, (t) => 2400 + 4 * Math.sin(TAU * 3 * t)), 0.02);
    lay(0, tone(r, 1, () => 3600), 0.007);
  });
}

/**
 * Robo Vac B: an airier, whinier take. The suction's rush up front (noise softened over 1.2 kHz, a little hiss from its vent), the
 * motor's whine (1.1 kHz) easing up and down once a second as it works, a faint hum under it and its side brush brushing twice a second.
 */
function robotVacuumB(r: number): Buf {
  return loop(r, 152, (lay, next) => {
    lay(
      0,
      bed(r, next, (x) => lp(lp(biquad(x, r, "hp", 150), r, 1200), r, 1600)),
      1.1,
    );
    lay(0, bed(r, next, (x) => bp(x, r, 2600, 1)), 0.08);
    lay(
      0,
      tone(r, 1, (t) => 1100 + 8 * Math.sin(TAU * t), [
        [1, 1],
        [2, 0.3],
      ]),
      0.035,
    );
    lay(
      0,
      tone(r, 1, () => 100, [
        [1, 0.5],
        [2, 0.4],
        [3, 0.2],
      ]),
      0.12,
    );
    for (const at of [0.2, 0.7]) {
      const x = hiss(r, 0.2, next);
      lay(
        at,
        sweep(x, r, () => 1500, 2).map(
          (v, i) => v * Math.sin((Math.PI * i) / x.length) ** 2,
        ),
        0.12,
      );
    }
  });
}

/**
 * Magic Carpet A (Eric: "should sound more like a sparkly thing"): a cloud of twinkles, twelve a second at scattered times on high
 * bells (A major pentatonic, A6 to A7), glitter dusting through them (tiny ticks around 4.2 kHz), over a soft airy pad (A, C sharp, E,
 * A, gently swelling once a second) and a breath of air.
 */
function magicCarpet(r: number): Buf {
  const notes = [1760, 1976, 2217, 2637, 2960, 3520];
  return loop(r, 161, (lay, next) => {
    for (const f of [440, 554, 659, 880])
      lay(
        0,
        tone(r, 1, (t) => f + 0.6 * Math.sin(TAU * t + f), [
          [1, 1],
          [2, 0.2],
        ]).map((v, i) => v * (0.8 + 0.2 * Math.sin((TAU * i) / r))),
        0.035,
      );
    lay(
      0,
      env(
        bed(r, next, (x) => bp(x, r, 3000, 0.7)),
        r,
        (t) => 0.6 + 0.4 * Math.sin(TAU * t),
      ),
      0.1,
    );
    for (let j = 0; j < 12; j++) {
      const f = notes[Math.floor(((next() + 1) / 2) * notes.length)]!;
      lay(
        (j + 0.4 * (next() + 1)) / 12,
        chime(r, f, 0.14 + 0.06 * next()),
        0.22 + 0.08 * next(),
      );
    }
    for (let j = 0; j < 40; j++)
      lay(
        (j + next() + 1) / 40,
        tick(r, next, 0.008, 4200, 3, 0.002),
        0.12,
      );
  });
}

/**
 * Magic Carpet B: glassy and swirling. A shimmer of high glass (E6, G sharp 6, B6, E7, each trembling fast at its own rate), and once a
 * second a chime-tree swish: ten quick bells running up E major pentatonic (E6 to C sharp 8), with a soft whoosh of air under it and
 * glitter after it.
 */
function magicCarpetB(r: number): Buf {
  const run = [1319, 1480, 1661, 1976, 2217, 2637, 2960, 3322, 3951, 4435];
  return loop(r, 162, (lay, next) => {
    for (const [f, rate] of [
      [1319, 11],
      [1661, 13],
      [1976, 17],
      [2637, 19],
    ] as const)
      lay(
        0,
        tone(r, 1, () => f).map(
          (v, i) => v * (0.5 + 0.5 * Math.sin((TAU * rate * i) / r)) ** 2,
        ),
        0.05,
      );
    lay(
      0,
      env(
        bed(r, next, (x) =>
          sweep(x, r, (t) => 1800 + 1000 * Math.sin(TAU * t), 1.5),
        ),
        r,
        (t) => 0.55 + 0.45 * Math.cos(TAU * (t - 0.2)),
      ),
      0.12,
    );
    run.forEach((f, j) =>
      lay(
        0.05 + j * 0.035,
        chime(r, f, 0.3),
        0.12 * Math.sin((Math.PI * (j + 1)) / (run.length + 1)) + 0.05,
      ),
    );
    for (let j = 0; j < 24; j++)
      lay(
        0.3 + (j + next() + 1) * 0.025,
        tick(r, next, 0.008, 4300, 3, 0.002),
        0.1 * (1 - j / 26),
      );
  });
}

/**
 * Skateboard A (Eric: "almost like ball bearings, more like a wheel spinning"): rolling on smooth pavement. Urethane wheels' soft low
 * roll, their spin humming through the bearings (two narrow bands, 2.2 and 3.3 kHz, pulsing with the wheels' turn, 24 times a second),
 * a faint ring of the bearings themselves and the grit of their balls; no cracks.
 */
function skateboard(r: number): Buf {
  const spin = (t: number) => 0.7 + 0.3 * Math.sin(TAU * 24 * t);
  return loop(r, 171, (lay, next) => {
    lay(
      0,
      env(
        bed(r, next, (x) => lp(lp(x, r, 260), r, 260)),
        r,
        (t) => 0.9 + 0.1 * Math.sin(TAU * 8 * t),
      ),
      0.8,
    );
    lay(0, bed(r, next, (x) => bp(x, r, 800, 0.7)), 0.3);
    lay(0, env(bed(r, next, (x) => bp(x, r, 2200, 6)), r, spin), 0.5);
    lay(0, env(bed(r, next, (x) => bp(x, r, 3300, 6)), r, spin), 0.28);
    lay(
      0,
      tone(
        r,
        1,
        (t) => 1400 + 6 * Math.sin(TAU * 3 * t) + 3 * Math.sin(TAU * 7 * t),
      ),
      0.012,
    );
    for (let j = 0; j < 150; j++)
      lay(
        (j + next() + 1) / 150,
        tick(r, next, 0.004, 3500, 2, 0.001),
        0.05,
      );
  });
}

/**
 * Skateboard B: the bearings up front, like one spun in the hand. A bright metal whir (its balls rolling: tiny rings at 2.6 to 4 kHz,
 * a few hundred a second, swelling with each turn, 12 a second) over a lighter roll of the wheels, and a very faint seam in the
 * sidewalk once a second (front wheels, then back).
 */
function skateboardB(r: number): Buf {
  return loop(r, 172, (lay, next) => {
    lay(0, bed(r, next, (x) => lp(lp(x, r, 320), r, 320)), 0.45);
    lay(
      0,
      env(
        bed(r, next, (x) => bp(x, r, 1700, 3)),
        r,
        (t) => 0.75 + 0.25 * Math.sin(TAU * 12 * t),
      ),
      0.25,
    );
    for (let j = 0; j < 360; j++) {
      const at = (j + 0.8 * (next() + 1)) / 360;
      lay(
        at,
        ring(r, 3300 + 700 * next(), 0.003, [
          [1, 1],
          [1.5, 0.3],
        ]),
        0.06 * (0.75 + 0.25 * Math.sin(TAU * 12 * at)),
      );
    }
    for (const at of [0.3, 0.38]) {
      lay(at, thud(r, 220, 140, 0.015), 0.12);
      lay(at, tick(r, next, 0.012, 1200, 1.5, 0.004), 0.06);
    }
  });
}

/**
 * Rocket A (Eric: "an outer space kind of repetitive thing"): a retro spaceship's engine. A deep buzzy drone (55 Hz) through a resonant
 * filter opening and closing twice a second, "wow, wow", a slow beat in its hum under it and a thin sci-fi warble over it that swells
 * with each throb.
 */
function rocketRide(r: number): Buf {
  const throb = (t: number) => 0.5 - 0.5 * Math.cos(TAU * 2 * t);
  return loop(r, 181, (lay) => {
    lay(
      0,
      circ(saw(r, () => 55, 80), (x) =>
        biquad(
          sweep(x, r, (t) => 340 + 1100 * throb(t) ** 1.5, 3, true),
          r,
          "hp",
          140,
        ),
      ),
      0.5,
    );
    lay(0, tone(r, 1, () => 110), 0.07);
    lay(0, tone(r, 1, () => 111), 0.07);
    lay(
      0,
      tone(r, 1, (t) => 1760 + 25 * Math.sin(TAU * 6 * t)).map(
        (v, i) => v * (0.3 + 0.7 * throb(i / r)),
      ),
      0.04,
    );
  });
}

/**
 * Rocket B: drifting through space. A smooth, low hum (D and A: three soft buzzy tones, two a hair apart so it sways once a second,
 * pulsing gently four times a second) and a sonar ping once a second (D6) with its echoes trailing off a quarter-second apart.
 */
function rocketB(r: number): Buf {
  return loop(r, 182, (lay) => {
    const hum = new Float64Array(r);
    for (const [f, g] of [
      [73, 1],
      [74, 1],
      [110, 0.6],
    ] as const) {
      const x = saw(r, () => f, 40);
      for (let i = 0; i < r; i++) hum[i]! += x[i]! * g;
    }
    lay(
      0,
      circ(hum, (x) => biquad(lp(lp(x, r, 1100), r, 1100), r, "hp", 180)).map(
        (v, i) => v * (0.85 + 0.15 * Math.cos((TAU * 4 * i) / r)),
      ),
      0.3,
    );
    lay(0, tone(r, 1, () => 73), 0.08);
    const ping = shape(
      tone(r, 0.9, (t) => 1175 * (1 - 0.01 * Math.min(1, t / 0.3)), [
        [1, 1],
        [2, 0.08],
      ]),
      r,
      0.012,
      0.12,
    );
    for (const [late, g] of [
      [0, 1],
      [0.25, 0.45],
      [0.5, 0.2],
      [0.75, 0.09],
    ] as const)
      lay(0.05 + late, ping, 0.4 * g);
  });
}

// ---- Bramble's two rides (Eric, Dec 30): the Honey Wand's own sound, three takes, and the unicycle's, two. Mock-ups until Eric picks:
// in TAKES only, so `--game` writes none of them.

/** A bubble opening in something thick (his `goo`, characters/bramble-sounds.ts): a round note rising as it opens, `d` s long. */
const glub = (r: number, f: number, d: number, rise = 1.1): Buf =>
  tone(r, d, (t) => f * (1 + rise * (t / d) ** 2), [
    [1, 1],
    [2, 0.12],
  ]).map((v, i) => v * Math.sin((Math.PI * i) / (d * r)) ** 1.4);

/** A small bubble's pop: a quick wet lip, and a round note jumping up under it. */
function pop(r: number, next: () => number, f: number): Buf {
  const out = shape(
    tone(r, 0.11, (t) => f * (1 + 1.7 * Math.min(1, t / 0.045))),
    r,
    0.002,
    0.022,
  );
  lay(out, r, 0, tick(r, next, 0.03, 1500, 1.2, 0.006), 0.5);
  return out;
}

/** Honey stretching (his `strand`): sticky little catches from `a` s to `b` s, closer together as it thins, their note climbing. */
function strand(r: number, next: () => number, add: Lay, a: number, b: number, f0: number, f1: number, g: number) {
  for (let t = a; t < b; ) {
    const u = (t - a) / (b - a);
    const f = (f0 + (f1 - f0) * u) * (1 + 0.1 * next());
    add(t, shape(tone(r, 0.05, (x) => f * (1 + 4 * x)), r, 0.004, 0.011), g * (0.8 + 0.2 * next()) * Math.sin(Math.PI * (0.12 + 0.8 * u)));
    add(t, tick(r, next, 0.02, f * 2.4, 2, 0.005), g * 0.35);
    t += (0.05 - 0.026 * u) * (1 + 0.3 * next());
  }
}

/** The wet film honey makes as it moves: soft noise whose color slides `f(t)`, as loud as `g(t)`; the same every second. */
const film = (r: number, next: () => number, f: (t: number) => number, g: (t: number) => number, q = 1.6): Buf =>
  env(bed(r, next, (x) => lp(sweep(x, r, f, q), r, 2200)), r, g);

/** Honey Wand A, "the stretch": one slow, sticky pull a second, its note climbing over a wet film, let go with a small bubble's pop. */
function honeyWandA(r: number): Buf {
  return loop(r, 181, (lay, next) => {
    lay(0, film(r, next, (t) => 520 + 330 * Math.sin(Math.PI * t) ** 2, (t) => 0.35 + 0.65 * Math.sin(Math.PI * t) ** 2), 0.55);
    strand(r, next, lay, 0.04, 0.68, 330, 640, 0.75);
    // (The pull itself: a soft, round note bending up with it.)
    lay(0.02, tone(r, 0.72, (t) => 210 + 170 * (t / 0.72) ** 1.6, [[1, 1], [2, 0.35], [3, 0.1]]).map((v, i) => v * Math.sin((Math.PI * i) / (0.72 * r)) ** 1.6), 0.15);
    lay(0.76, pop(r, next, 430), 0.75);
    lay(0.87, glub(r, 300, 0.09), 0.4);
  });
}

/** Honey Wand B, "the jar": slow round bubbles opening in thick honey, seven a second at uneven times, high ones and low ones, one of them popping. */
function honeyWandB(r: number): Buf {
  const bubbles: readonly (readonly [number, number, number, number])[] = [
    [0, 300, 0.11, 0.8], [0.17, 420, 0.08, 0.5], [0.27, 350, 0.09, 0.6], [0.45, 270, 0.12, 0.8], [0.66, 470, 0.07, 0.45], [0.75, 380, 0.09, 0.6], [0.88, 330, 0.09, 0.5],
  ];
  return loop(r, 182, (lay, next) => {
    lay(0, film(r, next, (t) => 480 + 90 * Math.sin(TAU * t), (t) => 0.7 + 0.3 * Math.sin(TAU * (t - 0.1))), 0.42);
    for (const [at, f, d, g] of bubbles) lay(at, glub(r, f, d), g);
    strand(r, next, lay, 0.3, 0.52, 420, 560, 0.14);
    lay(0.57, pop(r, next, 520), 0.6);
  });
}

/** Honey Wand C, "the drip": the wand's soft, sweet hum (a glass rubbed: G and D), a wet squish twice a second under it, and drops falling with a plip. */
function honeyWandC(r: number): Buf {
  return loop(r, 183, (lay, next) => {
    for (const [f, g] of [[392, 1], [588, 0.6], [784, 0.25]] as const)
      lay(0, tone(r, 1, (t) => f + 1.5 * Math.sin(TAU * 2 * t)).map((v, i) => v * (0.75 + 0.25 * Math.sin((TAU * i) / r))), 0.055 * g);
    lay(0, film(r, next, (t) => 620 - 260 * Math.cos(TAU * 2 * t), (t) => 0.25 + 0.75 * Math.sin(TAU * t) ** 2, 2.4), 0.34);
    for (const [at, f] of [[0.12, 260], [0.62, 290]] as const) lay(at, glub(r, f, 0.16, 0.6), 0.5);
    lay(0.36, pop(r, next, 560), 0.55);
    lay(0.86, glub(r, 640, 0.05, 1.6), 0.4);
    lay(0.94, glub(r, 480, 0.05, 1.6), 0.22);
  });
}

/** The unicycle's wheel on the paving: a soft, low roll that swells as it goes round, its spokes flicking by (`flicks` a second). */
function rollingWheel(r: number, next: () => number, lay: Lay, turns: number, flicks: number) {
  lay(0, env(bed(r, next, (x) => lp(lp(biquad(x, r, "hp", 140), r, 520), r, 900)), r, (t) => 0.75 + 0.25 * Math.sin(TAU * turns * t)), 0.95);
  for (let j = 0; j < flicks; j++) lay(j / flicks, tick(r, next, 0.012, 1500, 2, 0.0035), 0.2 * (j % 2 ? 0.6 : 1));
}

/** Its dry axle: a light squeak sliding from `f0` to `f1` Hz, a little shaky. */
const squeak = (r: number, secs: number, f0: number, f1: number): Buf =>
  tone(r, secs, (t) => (f0 + (f1 - f0) * (t / secs)) * (1 + 0.012 * Math.sin(TAU * 38 * t)), [[1, 1], [2, 0.3], [3, 0.12]]).map((v, i) => v * Math.sin((Math.PI * i) / (secs * r)) ** 1.3);

/** A bicycle bell's ding: two close partials and one over them, so it shimmers. */
const bell = (r: number, f: number, decay: number) => ring(r, f, decay, [[1, 1], [1.006, 0.7], [2.76, 0.22]]);

/** Unicycle A, "the bell": the wheel rolling, an "eek-ook" from its axle twice a second, and a clown bike's bell jingling four notes. */
function unicycleA(r: number): Buf {
  return loop(r, 191, (lay, next) => {
    rollingWheel(r, next, lay, 2, 12);
    for (const at of [0.06, 0.56]) {
      lay(at, squeak(r, 0.09, 1050, 1290), 0.13);
      lay(at + 0.2, squeak(r, 0.08, 930, 820), 0.09);
    }
    [[0, 1568], [0.125, 1976], [0.25, 2349], [0.5, 1976]].forEach(([at, f]) => lay(at!, bell(r, f!, 0.12), 0.17));
  });
}

/**
 * Unicycle B, "the circus organ": the wheel rolling with one light squeak a second, and a toy steam organ playing one bar of our own
 * round and round: a low note and a chord by turns ("oom-pah"), a run that climbs by half steps and comes back over it.
 */
function unicycleB(r: number): Buf {
  /** A small pipe, a breath at its start, trembling a little. */
  const pipe = (f: number, secs: number) =>
    tone(r, secs, (t) => f * (1 + 0.006 * Math.sin(TAU * 7 * t)), [[1, 1], [2, 0.28], [3, 0.16]]).map((v, i) => v * Math.min(1, i / (0.012 * r)) * Math.min(1, (secs * r - i) / (0.03 * r)));
  const G = 392;
  const run = [4, 3, 4, 7, 12, 9, 7, 2];
  return loop(r, 192, (lay, next) => {
    rollingWheel(r, next, lay, 2, 12);
    lay(0.7, squeak(r, 0.09, 1050, 1290), 0.1);
    run.forEach((half, j) => lay(j / 8, pipe(2 * G * 2 ** (half / 12), 0.105), 0.12));
    for (const [at, bass] of [[0, 0], [0.5, -5]] as const) {
      lay(at, pipe(G * 2 ** (bass / 12), 0.15), 0.2);
      for (const half of bass ? [2, 5, 11] : [4, 7, 12]) lay(at + 0.25, pipe(G * 2 ** (half / 12), 0.09), 0.07);
    }
  });
}

/** The rides made here, by item id. */
const MAKERS: Record<
  string,
  {
    kind: "loop" | "steps";
    lengthS?: number;
    count?: number;
    /** Under the usual level by this much (dB): a ride that should be quiet. */
    trimDb?: number;
    make: (r: number) => Buf;
  }
> = {
  "riding-chirp": { kind: "steps", lengthS: 0.16, count: 4, make: chirpRide },
  "moon-ride": { kind: "loop", make: moonRide },
  "hollow-bulb": { kind: "loop", make: hollowSmog },
  "smudgy-brush": { kind: "steps", lengthS: 0.09, count: 2, make: smudgyBrush },
  "alfil-howdah": { kind: "loop", make: alfilHowdah },
  "balloon-pup": { kind: "loop", make: balloonPup },
  "bigboy-buggy": { kind: "loop", make: bigboyBuggy },
  "folio-crane": { kind: "loop", make: folioCrane },
  "jefferson-giraffe": { kind: "loop", make: jeffersonGiraffe },
  "rodeo-bull": { kind: "loop", make: rodeoBull },
  "cheetah-shoes": {
    kind: "steps",
    lengthS: 0.09,
    count: 4,
    make: cheetahShoes,
  },
  "log-roller": { kind: "loop", make: logRoller },
  "pen-pony": { kind: "steps", lengthS: 0.14, count: 4, make: penPony },
  "shopping-cart": { kind: "loop", make: shoppingCart },
  "robot-vacuum": { kind: "loop", trimDb: 4, make: robotVacuumB },
  "magic-carpet": { kind: "loop", make: magicCarpet },
  skateboard: { kind: "loop", make: skateboardB },
  rocket: { kind: "loop", make: rocketRide },
};

/** Both takes of the Dec 17 remakes (the game plays the one MAKERS names: B for the vacuum and the skateboard, A for the others). */
type Take = "A" | "B" | "C";
const TAKES: Record<string, Partial<Record<Take, (r: number) => Buf>>> = {
  "robot-vacuum": { A: robotVacuum, B: robotVacuumB },
  "magic-carpet": { A: magicCarpet, B: magicCarpetB },
  skateboard: { A: skateboard, B: skateboardB },
  rocket: { A: rocketRide, B: rocketB },
  // (Bramble's, Dec 30: waiting for Eric's pick, so in no MAKERS yet.)
  "honey-wand": { A: honeyWandA, B: honeyWandB, C: honeyWandC },
  unicycle: { A: unicycleA, B: unicycleB },
};
/** Each ride with more than one take, and its takes. */
export const RIDE_TAKES: readonly (readonly [string, readonly Take[]])[] = Object.entries(TAKES).map(([id, t]) => [id, Object.keys(t) as Take[]]);

// ---- Level.

/** At or under the Dozer's: its RMS (dBFS) and its loudest 30 ms; peaks bent under `ceiling`. */
export const RIDE_LEVEL = {
  rmsDb: -21.5,
  loud30Db: -16,
  phoneDb: -24.5,
  ceiling: 0.5,
} as const;

const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-9));
export function measure(x: ArrayLike<number>, r: number) {
  let ms = 0;
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    ms += x[i]! * x[i]!;
    peak = Math.max(peak, Math.abs(x[i]!));
  }
  const win = Math.round(0.03 * r);
  let loud = 0;
  for (let i = 0; i + win <= x.length; i += win >> 1) {
    let s = 0;
    for (let j = i; j < i + win; j++) s += x[j]! * x[j]!;
    loud = Math.max(loud, s / win);
  }
  // (What a phone's speaker plays: over about 300 Hz.)
  const ph = biquad(biquad(Float64Array.from(x), r, "hp", 300), r, "hp", 300);
  let pms = 0;
  for (const v of ph) pms += v * v;
  return {
    rmsDb: db(Math.sqrt(ms / x.length)),
    peakDb: db(peak),
    loud30Db: db(Math.sqrt(loud)),
    phoneDb: db(Math.sqrt(pms / x.length)),
  };
}

/** A walk on a `steps` ride: `count` squares at `stepS` each, cycling through its one-shots (what's heard, for its level and its sample). */
export function walk(
  file: ArrayLike<number>,
  r: number,
  lengthS: number,
  count: number,
  stepS = 0.09,
  shots = 4,
): Float64Array {
  const k = Math.round(lengthS * r);
  const out = new Float64Array(Math.round((count * stepS + lengthS) * r));
  for (let s = 0; s < count; s++) {
    const j = s % shots;
    lay(
      out,
      r,
      s * stepS,
      Array.prototype.slice.call(file, j * k, (j + 1) * k) as number[],
    );
  }
  return out;
}

/**
 * A ride's sound at this rate, leveled: a loop's 1.2 s, or a `steps` ride's one-shots back to back (leveled on a walk at `stepS` a square:
 * its ride's pace). Null: not one made here.
 */
export function rideSynth(
  id: string,
  rate: number,
  stepS = 0.09,
  take?: Take,
): {
  kind: "loop" | "steps";
  lengthS: number;
  offsets: number[];
  samples: Float32Array;
} | null {
  const made = take && TAKES[id]?.[take];
  const m = MAKERS[id] ?? (made && { kind: "loop" as const, make: made });
  if (!m) return null;
  const raw = (made || m.make)(rate);
  const lengthS = m.lengthS ?? 1.2;
  // (Leveled by what's heard: a loop's 1 s, or a walk of 12 squares.)
  const heard =
    m.kind === "loop"
      ? raw.subarray(Math.round(0.1 * rate), Math.round(1.1 * rate))
      : walk(raw, rate, lengthS, 12, stepS, m.count);
  const now = measure(heard, rate);
  const g =
    10 **
    ((Math.min(
      RIDE_LEVEL.rmsDb - now.rmsDb,
      RIDE_LEVEL.loud30Db - now.loud30Db,
      RIDE_LEVEL.phoneDb - now.phoneDb,
    ) -
      (m.trimDb ?? 0)) /
      20);
  const c = RIDE_LEVEL.ceiling;
  const samples = Float32Array.from(raw, (v) => c * Math.tanh((v * g) / c));
  const offsets =
    m.kind === "steps"
      ? Array.from({ length: m.count! }, (_, j) => +(j * lengthS).toFixed(4))
      : [];
  return { kind: m.kind, lengthS, offsets, samples };
}

export const SYNTH_RIDES = Object.keys(MAKERS);
