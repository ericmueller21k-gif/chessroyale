/**
 * The Baboon's sounds (baboon.ts), made here from nothing: no files, no samples. One for each of the God King's cues (champion-voices.ts
 * `ChampionCue`), as long as his and as loud (PEAK below), so each fits the moment it plays in.
 *
 * They're his voice (`call`: ninja-sounds.ts's `cry`, a throat's buzz through a mouth that moves, here from a hoot's round "ooh" to a
 * scream's "aah" and a screech's "eee"), his fists on his chest (`chest`) and on the ground (`pound`), and the air as he swings.
 */
import { at, finish, leveled, type Made, mix } from "./champion-made.ts";
import type { ChampionCue, ChampionSounds } from "./champion-voices.ts";
import { echo, env } from "./god-king-made.ts";
import { cry, drum, puff, swish } from "./ninja-sounds.ts";
import { noise, type Voice } from "./synth.ts";

// ---- Building blocks. Each takes the time `t` and is called once per sample, in order. ----

const TAU = 2 * Math.PI;
/** Where a mouth's three resonances are, in Hz. */
const MOUTH = { ooh: [390, 830, 2400], aah: [930, 1480, 2900], eee: [560, 2700, 3700], hmm: [300, 760, 2100] } as const;
type Mouth = keyof typeof MOUTH;
/** One call from `t0` for `len`: its pitch through `hz`, its mouth from one shape to another, how rough and how breathy. */
function call(rate: number, t0: number, len: number, hz: readonly number[], from: Mouth, to: Mouth, seed: number, { rasp = 0.25, air = 0.1, tail = 0.35 } = {}): Voice {
  const x = (t: number) => Math.max(0, Math.min(1, (t - t0) / len));
  const f0 = (t: number) => {
    const at = x(t) * (hz.length - 1);
    const i = Math.min(hz.length - 2, Math.floor(at));
    return hz[i]! * (hz[i + 1]! / hz[i]!) ** (at - i);
  };
  const move = (n: 0 | 1 | 2) => (t: number) => MOUTH[from][n] + (MOUTH[to][n] - MOUTH[from][n]) * Math.min(1, x(t) * 2);
  const voice = cry(rate, f0, [move(0), move(1), move(2)], () => air, rasp, seed);
  return (t) => {
    if (t < t0 || t > t0 + len) return 0;
    const [a, z] = [(t - t0) / Math.min(0.018, len * 0.2), (t0 + len - t) / (len * tail)];
    const level = Math.min(1, a) * Math.min(1, z);
    return voice(t) * level * level * (3 - 2 * level);
  };
}
/** A fist on his hollow chest. */
const chest = (t0: number, hz = 150): Voice => mix(drum(t0, hz, 0.045), at(0.4, drum(t0, hz * 2.3, 0.02)));
/** Fists on the ground: a deep thud, the slap of it and the dirt thrown up. */
const pound = (rate: number, t0: number, seed: number, hz = 68): Voice => mix(drum(t0, hz, 0.12), at(3, puff(rate, t0, 0.1, 6000, seed)), at(1.4, puff(rate, t0 + 0.02, 0.3, 1800, seed + 1)));

// ---- The sounds ----

const MADE: Record<ChampionCue, Made> = {
  // No charges left: two low grumbles, the second lower, his mouth shut.
  cant: { length: 0.26, make: (rate, len) => finish(rate, len, mix(call(rate, 0, 0.11, [235, 215], "hmm", "hmm", 1, { rasp: 0.4 }), at(0.9, call(rate, 0.13, 0.13, [185, 150], "hmm", "hmm", 2, { rasp: 0.45, tail: 0.6 })))) },
  // The Last Stand's warning: "eek eek eek EEK!", closer and higher each time.
  warn: {
    length: 0.43,
    make: (rate, len) => finish(rate, len, mix(...([[0, 0.085, 900], [0.105, 0.085, 960], [0.205, 0.075, 1060], [0.295, 0.135, 1240]] as const).map(([t0, l, hz], i) => at(0.7 + 0.1 * i, call(rate, t0, l, [hz * 0.8, hz, hz * 0.85], "eee", "eee", 10 + i, { rasp: 0.4 }))), at(0.5, drum(0, 95, 0.09)))),
  },
  // He's called: hoots that come faster and higher over his fists on his chest, up to a scream.
  summon: {
    length: 1.668,
    make: (rate, len) => {
      const parts: Voice[] = [];
      let [t0, gap, i] = [0, 0.3, 0];
      while (t0 < 1.22) {
        const k = t0 / 1.22;
        parts.push(at(0.45 + 0.4 * k, call(rate, t0, gap * 0.72, [250 + 210 * k, 330 + 300 * k, 290 + 260 * k], "ooh", "ooh", 20 + i, { air: 0.2 - 0.1 * k })));
        parts.push(at(0.55 + 0.25 * k, chest(t0 + gap * 0.5, 130 + 30 * k)));
        t0 += gap;
        gap = Math.max(0.1, gap * 0.85);
        i++;
      }
      parts.push(call(rate, t0, len - t0 - 0.02, [520, 900, 980, 760], "ooh", "aah", 40, { rasp: 0.5, tail: 0.4 }));
      return finish(rate, len, mix(...parts));
    },
  },
  // He's there: he lands on both fists, "hoo-HAA!".
  appear: { drive: 2, length: 0.516, make: (rate, len) => finish(rate, len, mix(pound(rate, 0, 50, 75), at(0.8, call(rate, 0.12, 0.1, [330, 420], "ooh", "ooh", 52)), call(rate, 0.25, 0.25, [480, 640, 460], "ooh", "aah", 53, { rasp: 0.4, tail: 0.5 }))) },
  // "Ooh-ooh-AAH!", fast and rising.
  shout: {
    length: 0.32,
    make: (rate, len) => finish(rate, len, mix(at(0.7, call(rate, 0, 0.07, [380, 450], "ooh", "ooh", 61)), at(0.8, call(rate, 0.08, 0.07, [450, 540], "ooh", "ooh", 62)), call(rate, 0.16, 0.16, [620, 880, 740], "ooh", "aah", 63, { rasp: 0.45, tail: 0.5 }))),
  },
  // His banana: a yelp as he hurls it, the air as it turns end over end, and a wet splat where it lands (baboon-fx.tsx, 200 ms after it leaves).
  bolt: {
    drive: 3,
    length: 0.325,
    make: (rate, len) =>
      finish(rate, len, mix(at(0.7, call(rate, 0, 0.12, [900, 1150, 820], "aah", "eee", 74, { rasp: 0.5, tail: 0.6 })), ...[0.01, 0.07, 0.13].map((t0, i) => at(0.8, swish(rate, t0, 0.07, 1500 + 500 * i, 3200 + 500 * i, 71 + i, 0.5))), at(3.2, puff(rate, 0.19, 0.09, 2600, 76)), drum(0.19, 210, 0.03), at(1.4, swish(rate, 0.2, 0.1, 1800, 500, 77, 0.15)))),
  },
  // The boss is hurt: a fist landing flat.
  hit: { drive: 12, length: 0.114, make: (rate, len) => finish(rate, len, mix(drum(0, 120, 0.035), at(3.4, puff(rate, 0, 0.09, 6500, 81)), at(0.4, drum(0, 310, 0.015)))) },
  // One blow of a strike: both his fists on the ground as one lands on the boss's king, a snarl with it, the ground still shaking after.
  slash: { drive: 5, length: 0.408, make: (rate, len) => finish(rate, len, mix(at(1.3, pound(rate, 0.018, 94, 74)), at(0.7, call(rate, 0, 0.2, [700, 560, 380], "aah", "ooh", 93, { rasp: 0.65, tail: 0.5 })), at(0.45, drum(0.15, 52, 0.12)))) },
  // His banner: two thumps on his chest and a scream over them.
  cutIn: { drive: 1.5, length: 0.47, make: (rate, len) => finish(rate, len, mix(chest(0, 140), chest(0.085, 160), at(0.7, chest(0.17, 175)), call(rate, 0.1, 0.36, [560, 980, 1080, 820], "ooh", "aah", 101, { rasp: 0.5, tail: 0.45 }))) },
  // He's gone: hoots going away, each lower and further.
  leave: {
    length: 0.912,
    make: (rate, len) => echo(rate, finish(rate, len, mix(at(1.6, puff(rate, 0, 0.35, 3200, 111)), ...[0, 0.17, 0.35, 0.54].map((t0, i) => at(0.9 * 0.62 ** i, call(rate, t0, 0.13, [470 - 45 * i, 520 - 50 * i, 400 - 45 * i], "ooh", "ooh", 112 + i, { air: 0.15 + 0.1 * i }))))), [[0.09, 0.25]]),
  },
  // The Last Stand's leap: off the ground with a whoop that climbs with him, the air beating as he turns over.
  lastLeap: {
    drive: 2,
    length: 0.75,
    make: (rate, len) => finish(rate, len, mix(at(0.8, pound(rate, 0.08, 121, 90)), call(rate, 0.1, 0.42, [360, 620, 1050, 1250], "ooh", "eee", 123, { rasp: 0.3, tail: 0.35 }), ...[0.3, 0.41, 0.52].map((t0, i) => at(0.8, swish(rate, t0, 0.13, 1000 + 300 * i, 2300 + 400 * i, 124 + i, 0.4))), at(0.5, swish(rate, 0.6, 0.14, 3200, 1300, 127, 0.2)))),
  },
  // He lands on the square: both fists at once, and a roar.
  lastCrash: { drive: 14, length: 0.565, make: (rate, len) => finish(rate, len, mix(at(1.3, pound(rate, 0, 131, 62)), at(0.5, pound(rate, 0.13, 133, 80)), at(0.55, call(rate, 0.05, 0.42, [300, 390, 260], "aah", "aah", 135, { rasp: 0.7, air: 0.25, tail: 0.6 })))) },
  // The 25 blows, one every 80 ms: each a thump on his hide, a screech out of him at every third.
  lastSlashes: {
    drive: 2,
    length: 2.079,
    make: (rate, len) => {
      const slap = noise(140);
      const blow = (t: number) => {
        const s = slap(0);
        const k = Math.min(24, Math.floor((t - 0.004) / 0.08));
        if (k < 0) return 0;
        const a = t - 0.004 - k * 0.08;
        const hz = 118 + 26 * (((k * 7) % 5) - 2) * 0.4;
        return Math.min(1, a / 0.001) * (Math.sin(TAU * hz * (a + 0.02 * (1 - Math.exp(-a / 0.02)))) * Math.exp(-a / 0.026) + 0.55 * s * Math.exp(-a / 0.006));
      };
      const yelps = [0, 3, 6, 9, 12, 15, 18, 21, 23].map((k, i) => {
        const hz = 760 + ((i * 5) % 7) * 75;
        return at(0.62, call(rate, 0.02 + k * 0.08, k === 23 ? 0.13 : 0.2, [hz, hz * 1.3, hz * 0.8], i % 2 ? "aah" : "eee", i % 2 ? "eee" : "aah", 141 + i, { rasp: 0.5, tail: 0.5 }));
      });
      const level = env([[0, 0], [1.95, 0], [len, -36]]);
      const all = mix(blow, ...yelps);
      return finish(rate, len, (t) => level(t) * all(t));
    },
  },
  // Hurt under the blows: "eek!".
  lastGrunt1: { length: 0.241, make: (rate, len) => finish(rate, len, call(rate, 0, 0.235, [820, 1180, 900, 620], "eee", "aah", 151, { rasp: 0.5, tail: 0.6 })) },
  // Hurt worse: a screech that sinks to a groan.
  lastGrunt2: { length: 0.538, make: (rate, len) => finish(rate, len, call(rate, 0, 0.53, [760, 1020, 700, 430, 260], "eee", "aah", 161, { rasp: 0.6, air: 0.18, tail: 0.6 })) },
  // He falls: a long hoot running down, the thud of him, and one small hoot more.
  lastGroan: {
    length: 1.766,
    make: (rate, len) => echo(rate, finish(rate, len, mix(call(rate, 0, 0.85, [560, 520, 400, 270, 170], "aah", "ooh", 171, { rasp: 0.4, air: 0.2, tail: 0.6 }), at(0.7, pound(rate, 0.8, 172, 62)), at(0.35, call(rate, 1.15, 0.2, [230, 250, 180], "ooh", "ooh", 174, { air: 0.35, tail: 0.7 })))), [[0.13, 0.22], [0.27, 0.12]]),
  },
};

/** Each one's peak as a share of a move's, set by measuring as the Ninja's are (ninja-sounds.ts PEAK): as loud to the ear as the God King's. */
const PEAK: Record<ChampionCue, number> = {
  cant: 0.144, warn: 0.172, summon: 0.304, appear: 0.362, shout: 0.318, bolt: 0.582, hit: 0.861, slash: 0.843, cutIn: 0.548, leave: 0.569,
  lastLeap: 0.45, lastCrash: 0.918, lastSlashes: 0.799, lastGrunt1: 0.328, lastGrunt2: 0.313, lastGroan: 0.872,
};

export const BABOON_SOUNDS = Object.fromEntries((Object.keys(MADE) as ChampionCue[]).map((cue) => [cue, (rate: number) => leveled(cue, MADE[cue], PEAK[cue], rate)])) as ChampionSounds;
