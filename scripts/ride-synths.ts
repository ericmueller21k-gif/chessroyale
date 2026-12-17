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

/** A band-pass whose center moves with time (a state-variable filter): a swish, a whoosh. */
function sweep(
  x: Buf,
  rate: number,
  centre: (t: number) => number,
  q: number,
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
    y[i] = band;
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

/** Robo Vac: its little motor's hum, the suction's soft rush and its side brush sweeping twice a second. */
function robotVacuum(r: number): Buf {
  return loop(r, 151, (lay, next) => {
    // (220 Hz, wavering twice a second: whole cycles in 1 s, so it loops with no seam.)
    lay(
      0,
      tone(r, 1, (t) => 220 + 3 * Math.sin(TAU * 2 * t), [
        [1, 0.5],
        [2, 0.3],
        [3, 0.15],
        [5, 0.06],
      ]),
      0.25,
    );
    lay(0, bp(hiss(r, 1, next), r, 900, 0.8), 0.6);
    for (const at of [0.1, 0.6]) {
      const x = hiss(r, 0.18, next);
      lay(
        at,
        sweep(x, r, (t) => 1200 + 600 * (t / 0.18), 1.2).map(
          (v, i) => v * Math.sin((Math.PI * i) / x.length) ** 2,
        ),
        0.4,
      );
    }
  });
}

/** Magic Carpet: the air under it, swelling twice a second as it bobs, its tassels fluttering, and a faint chime. */
function magicCarpet(r: number): Buf {
  const swell = (t: number) => 0.5 - 0.5 * Math.cos(TAU * 2 * t);
  return loop(r, 161, (lay, next) => {
    lay(
      0,
      sweep(hiss(r, 1, next), r, (t) => 500 + 350 * swell(t), 1.2).map(
        (v, i) => v * (0.5 + 0.5 * swell(i / r)),
      ),
      0.8,
    );
    lay(
      0,
      bp(hiss(r, 1, next), r, 1300, 1.5).map(
        (v, i) => v * (0.5 + 0.5 * Math.sin((TAU * 16 * i) / r)) ** 2,
      ),
      0.35,
    );
    lay(0.05, ring(r, 880, 0.18, [[1, 1], [2, 0.15]]), 0.06);
    lay(0.55, ring(r, 1318.5, 0.18, [[1, 1], [2, 0.15]]), 0.05);
  });
}

/** Skateboard: the wheels' steady roll on concrete, and the sidewalk's cracks twice a second (front trucks, then back: "ta-tak"). */
function skateboard(r: number): Buf {
  return loop(r, 171, (lay, next) => {
    lay(0, lp(hiss(r, 1, next), r, 600), 0.9);
    lay(0, bp(hiss(r, 1, next), r, 180, 2), 0.6);
    for (const at of [0.2, 0.7])
      for (const [late, g] of [
        [0, 1],
        [0.07, 0.8],
      ] as const) {
        lay(at + late, thud(r, 260, 150, 0.02), 0.6 * g);
        lay(at + late, tick(r, next, 0.02, 1400, 1.5, 0.006), 0.5 * g);
        // (The deck's hollow knock.)
        lay(at + late, ring(r, 620, 0.03, [[1, 1], [2.4, 0.3]]), 0.15 * g);
      }
  });
}

/** Rocket: a deep, soft roar of thrust flickering ten times a second, the exhaust's rush and its little crackles. */
function rocketRide(r: number): Buf {
  return loop(r, 181, (lay, next) => {
    lay(
      0,
      lp(lp(hiss(r, 1, next), r, 220), r, 220).map(
        (v, i) => v * (0.8 + 0.2 * Math.sin((TAU * 10 * i) / r)),
      ),
      1.4,
    );
    lay(0, bp(hiss(r, 1, next), r, 700, 0.9), 0.35);
    for (let j = 0; j < 14; j++)
      lay(
        (j + 0.5 * (next() + 1)) / 14,
        tick(r, next, 0.004, 1800, 2, 0.0012),
        0.25 + 0.1 * next(),
      );
  });
}

/** The rides made here, by item id. */
const MAKERS: Record<
  string,
  {
    kind: "loop" | "steps";
    lengthS?: number;
    count?: number;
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
  "robot-vacuum": { kind: "loop", make: robotVacuum },
  "magic-carpet": { kind: "loop", make: magicCarpet },
  skateboard: { kind: "loop", make: skateboard },
  rocket: { kind: "loop", make: rocketRide },
};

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
): {
  kind: "loop" | "steps";
  lengthS: number;
  offsets: number[];
  samples: Float32Array;
} | null {
  const m = MAKERS[id];
  if (!m) return null;
  const raw = m.make(rate);
  const lengthS = m.lengthS ?? 1.2;
  // (Leveled by what's heard: a loop's 1 s, or a walk of 12 squares.)
  const heard =
    m.kind === "loop"
      ? raw.subarray(Math.round(0.1 * rate), Math.round(1.1 * rate))
      : walk(raw, rate, lengthS, 12, stepS, m.count);
  const now = measure(heard, rate);
  const g =
    10 **
    (Math.min(
      RIDE_LEVEL.rmsDb - now.rmsDb,
      RIDE_LEVEL.loud30Db - now.loud30Db,
      RIDE_LEVEL.phoneDb - now.phoneDb,
    ) /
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
