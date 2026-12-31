/**
 * Each champion's two sounds: walking on, and his ult. They're taken from his own pack as a boss (characters/), laid together and cut to about a
 * second, since four ults can sound at once. Made here only where his pack rings like a bell (Don Dough's gold, Santa) or has nothing for it (the
 * Stranger's entrance). `sounds.ts` levels and plays them; `hear.ts` `champion` is the call.
 */
import { makeBossSound, type BossSound } from "../characters/boss-sounds.ts";
import { lowpass, noise, osc, saw } from "../characters/synth.ts";
import type { Take } from "./cries.ts";
import { blow, blows, DRUM, grind, IRON, line, mix, shaped, STONE, teeth, throat, times, TIN, WOOD, MOUTH } from "./parts.ts";

/** One of his pack's sounds. `at`: when it starts, s. `long`: cut to this, s. `rate`: slower and lower, or faster. */
interface Part { of: BossSound; at?: number; level?: number; rate?: number; long?: number }
/** Softened over the second, as some packs are bright and Rush isn't, and thinned under the first, or a phone plays nothing of the deep ones. */
const THIN_UNDER = 190;
const SOFT_OVER = 2600;
const CUT = 0.12;

/** Sounds of his pack laid together. */
const pack = (...parts: Part[]): Take => (r) => {
  const laid = parts.map(({ of, at = 0, level = 1, rate = 1, long = 9 }) => {
    const s = makeBossSound(of, r);
    return { s, at, level, rate, long: Math.min(long, s.length / r / rate) };
  });
  const seconds = Math.max(...laid.map((p) => p.at + p.long));
  let v = 0;
  const deep = lowpass(r, THIN_UNDER, () => v);
  return [seconds, lowpass(r, SOFT_OVER, (t) => {
    v = 0;
    for (const { s, at, level, rate, long } of laid) {
      const d = t - at;
      if (d < 0 || d >= long) continue;
      const k = d * rate * r;
      const i = Math.floor(k);
      v += level * Math.min(1, (long - d) / CUT) * ((s[i] ?? 0) * (1 - (k - i)) + (s[i + 1] ?? 0) * (k - i));
    }
    return v - deep(t);
  })];
};
/** Duller still. */
const dull = (take: Take): Take => (r) => {
  const [seconds, v] = take(r);
  return [seconds, lowpass(r, 900, lowpass(r, 1400, v))];
};
const again = (of: BossSound, starts: readonly number[], more: Partial<Part> = {}): Part[] => starts.map((at, i) => ({ of, at, ...more, rate: (more.rate ?? 1) * (1 + 0.05 * ((i * 2) % 3) - 0.05) }));

/** Iron plates hammered on, one after another, and the last one bolted. */
const plated: Take = (r) => [0.78, blows(r, [0, 0.17, 0.34].flatMap((at, i) => [blow(IRON, at, 235 + i * 45), blow(WOOD, at + 0.002, 170, 0.6), blow(TIN, at + 0.05, 360, 0.25)]).concat(teeth(4, 0.46, () => 0.032, (i) => 420 + i * 20, () => 0.5), [blow(IRON, 0.6, 210, 1.2), blow(DRUM, 0.6, 100, 0.6)]), 201)];
/** A full sack let down on the boards, and what's in it settling. */
const sack: Take = (r) => [0.7, mix(
  blows(r, [blow(DRUM, 0, 72, 1), blow(WOOD, 0.004, 260, 0.7), ...[0.09, 0.14, 0.2, 0.29, 0.4].map((at, i) => blow(i % 2 ? WOOD : STONE, at, 290 + ((i * 71) % 130), 0.34 - i * 0.05))], 203),
  shaped((t) => line(t, [[0, 0], [0.01, 0.9], [0.1, 0.35], [0.35, 0]]), grind(r, () => 480, 500, 204)),
  times(0.5, throat(r, { hz: (t) => 82 - 14 * t, open: (t) => line(t, [[0.18, 0], [0.26, 0.8], [0.45, 0.6], [0.62, 0]]), mouth: () => MOUTH.oh, rough: 0.6, breath: 0.4, seed: 205 })),
)];
/** Hoofs at a gallop and iron runners over snow. */
const sleigh: Take = (r) => {
  const beats = [0, 0.09, 0.17, 0.3, 0.39, 0.47, 0.6, 0.69, 0.77];
  return [0.95, mix(
    blows(r, beats.map((at, i) => blow(WOOD, at, [250, 215, 285][i % 3]!, 0.55 + 0.45 * Math.sin(((at + 0.1) / 0.95) * Math.PI))), 206),
    shaped((t) => 1.4 * line(t, [[0, 0], [0.4, 1], [0.95, 0]]), grind(r, (t) => 420 + 260 * Math.sin((t / 0.95) * Math.PI), 380, 207)),
  )];
};
/** Both of his swords drawn slowly: one drags fire after it, one ice, over his hum, and he sets his foot down. */
const twoSwords: Take = (r) => {
  const hum = makeBossSound(["stranger", "hum"], r);
  const flame = noise(211);
  const blade = (at: number, hz: number, seed: number) => shaped((t) => line(t, [[at, 0], [at + 0.05, 1], [at + 0.24, 0.8], [at + 0.3, 0]]), grind(r, (t) => hz + 900 * (t - at), 900, seed));
  return [1, mix(
    (t) => 2.2 * (hum[Math.floor(t * r)] ?? 0),
    times(1.1, blade(0.04, 520, 208)), times(1.1, blade(0.34, 640, 209)),
    shaped((t) => line(t, [[0.06, 0], [0.2, 0.55], [0.5, 0]]), lowpass(r, 480, (t) => flame(t) * (1 + 0.6 * Math.sin(2 * Math.PI * 19 * t)))),
    blows(r, [blow(IRON, 0.32, 260, 0.2), ...[0.4, 0.46, 0.55].map((at, i) => blow(STONE, at, 560 - i * 50, 0.28)), blow(DRUM, 0.68, 66, 1), blow(STONE, 0.682, 250, 0.6), blow(IRON, 0.684, 230, 0.3)], 210),
    shaped((t) => line(t, [[0, 0], [0.3, 0.05], [0.68, 0.1], [0.95, 0]]), lowpass(r, 600, osc(r, () => 73, saw))),
  )];
};

export const CHAMPIONS_HEARD = {
  dash: { enter: pack({ of: ["dash", "hello"] }), ult: pack({ of: ["dash", "whirr"] }, { of: ["dash", "slam"], at: 0.46 }) },
  hopper: { enter: pack({ of: ["hopper", "cheer"] }), ult: pack(...again(["hopper", "thunk"], [0, 0.15, 0.3]), ...again(["hopper", "pop"], [0.02, 0.17, 0.32], { level: 1.2 })) },
  gingerbread: { enter: pack({ of: ["ginger", "thump"] }, { of: ["ginger", "clack"], rate: 0.8 }, { of: ["ginger", "crackle"], at: 0.1, rate: 0.6, level: 0.3 }), ult: pack({ of: ["ginger", "gust"], rate: 0.75 }) },
  smudgy: { enter: pack({ of: ["smudgy", "giggle"] }), ult: pack({ of: ["smudgy", "splash"] }, { of: ["smudgy", "splat"], at: 0.14, level: 0.7 }) },
  grex: { enter: pack({ of: ["grex", "shout"] }), ult: pack(...again(["grex", "pop"], [0, 0.13, 0.26, 0.39, 0.52], { rate: 1.5 }), { of: ["grex", "crackle"], at: 0.08, level: 0.35 }) },
  clown: { enter: pack({ of: ["clown", "laugh"] }), ult: dull(pack({ of: ["clown", "flip"] }, { of: ["clown", "boing"], at: 0.05 })) },
  timber: { enter: pack({ of: ["timber", "chitter"] }), ult: pack({ of: ["timber", "clatter"] }) },
  gardener: { enter: pack({ of: ["gardener", "cheer"] }), ult: pack({ of: ["gardener", "swell"], rate: 0.8, level: 0.6 }, ...again(["gardener", "pop"], [0.4, 0.52, 0.64], { rate: 0.7 })) },
  bramble: { enter: pack({ of: ["bramble", "growl"] }), ult: pack({ of: ["bramble", "comb"], long: 0.85 }, { of: ["bramble", "splat"], at: 0.02 }) },
  sawyer: { enter: pack({ of: ["sawyer", "rev"] }), ult: pack({ of: ["sawyer", "bigsaw"], long: 0.9 }) },
  pig: { enter: pack({ of: ["pig", "laugh"] }), ult: pack({ of: ["pig", "draw"], long: 1 }) },
  moo: { enter: pack({ of: ["moo", "mooHappy"] }), ult: pack({ of: ["moo", "mooBig"], long: 1 }) },
  tiger: { enter: pack({ of: ["tiger", "cheer"] }), ult: pack({ of: ["tiger", "flame"], rate: 0.8 }, { of: ["tiger", "flame"], at: 0.28, rate: 0.7 }) },
  zebra: { enter: pack({ of: ["zebra", "laugh"] }), ult: plated },
  hollow: { enter: pack({ of: ["hollow", "cast"] }, { of: ["hollow", "whisper"], at: 0.1, level: 1.4 }, { of: ["hollow", "star"], at: 0.3 }), ult: pack({ of: ["hollow", "smash"], level: 1.6 }, { of: ["hollow", "gutter"], at: 0.15 }, { of: ["hollow", "blackout"], at: 0.12, long: 0.85, rate: 1.4 }) },
  folio: { enter: pack({ of: ["folio", "voice"] }, { of: ["folio", "flap"], at: 0.12, level: 0.5 }), ult: dull(pack({ of: ["folio", "fold"], rate: 0.5 }, { of: ["folio", "land"], at: 0.36, rate: 0.5 })) },
  bigboy: { enter: pack({ of: ["bigBoy", "giggle"] }), ult: pack(...again(["bigBoy", "clack"], [0, 0.12, 0.24, 0.36], { rate: 0.85 }), { of: ["bigBoy", "stomp"], at: 0.5, level: 1.3 }) },
  chandy: { enter: dull(pack({ of: ["chandy", "unsling"] })), ult: pack(...again(["chandy", "zaps"], [0, 0.24, 0.48], { rate: 0.85 })) },
  birdie: { enter: pack({ of: ["birdie", "whistleTootToot"] }), ult: pack({ of: ["birdie", "trainMedium"] }) },
  alfil: { enter: pack({ of: ["alfil", "trumpet"], rate: 0.85, long: 0.34 }, { of: ["alfil", "snort"], at: 0.27 }), ult: pack({ of: ["alfil", "thud"] }, { of: ["alfil", "crunch"], at: 0.01 }, { of: ["alfil", "clatter"], at: 0.12, level: 0.6 }) },
  santa: { enter: sack, ult: sleigh },
  stranger: { enter: twoSwords, ult: pack({ of: ["stranger", "cast"] }, { of: ["stranger", "burn"], at: 0.1, level: 0.5, rate: 0.7 }) },
} satisfies Record<string, { enter: Take; ult: Take }>;

export type Heard = keyof typeof CHAMPIONS_HEARD;
export type ChampionMoment = "enter" | "ult";
export type ChampionCue = `${Heard}:${ChampionMoment}`;
export const CHAMPION_CUES = (Object.keys(CHAMPIONS_HEARD) as Heard[]).flatMap((id): ChampionCue[] => [`${id}:enter`, `${id}:ult`]);
