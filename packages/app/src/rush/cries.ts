/**
 * Each piece's battle cry as it goes out: 0.2 to 0.5 s, in a voice made of its own stuff, two or three takes of each. `sounds.ts` makes and
 * levels them, and `hear.ts` says when one is heard.
 */
import type { PieceId } from "@chessroyale/chess/rush";
import { lowpass, noise, type Voice } from "../characters/synth.ts";
import { between, blow, blows, DRUM, grind, horn, IRON, line, mix, MOUTH, shaped, spring, STONE, teeth, throat, times, TIN, TOOTH, WOOD } from "./parts.ts";

/** A sound's length in seconds and what makes it. */
export type Take = (rate: number) => readonly [seconds: number, voice: Voice];

/** A pawn's one word: "hup", "hah", "ho", each shut with a little wooden clack. */
const hup = (top: number, mouth: readonly [number, number], long: number, seed: number): Take => (r) => [
  long + 0.1,
  mix(
    throat(r, {
      hz: (t) => line(t, [[0, top * 0.75], [0.05, top], [long, top * 0.72]]),
      open: (t) => line(t, [[0, 0], [0.02, 0.35], [0.045, 1], [long * 0.75, 0.8], [long, 0]]),
      mouth: (t) => between(mouth, MOUTH.oo, (t - long * 0.6) / (long * 0.5)),
      breath: 0.3, rough: 0.35, seed,
    }),
    blows(r, [blow(WOOD, long + 0.005, 330, 0.16), blow(TOOTH, long + 0.03, 460, 0.1)], seed),
  ),
];
/** The passed pawn: a mainspring running away with it, and a yip. */
const zip = (top: number, seed: number): Take => (r) => [
  0.34,
  mix(
    times(0.3, blows(r, teeth(15, 0, (i) => 0.034 - i * 0.0014, (i) => 300 + i * 26, (i) => 0.5 + i * 0.03), seed)),
    throat(r, { hz: (t) => line(t, [[0.09, top * 0.6], [0.2, top], [0.27, top * 0.8]]), open: (t) => line(t, [[0.09, 0], [0.13, 0.9], [0.2, 1], [0.28, 0]]), mouth: (t) => between(MOUTH.eh, MOUTH.uh, (t - 0.12) / 0.12), rough: 0.25, breath: 0.35, seed }),
  ),
];
/** The knight: a neigh through an iron muzzle, shaking as it falls, and two hoofs. */
const neigh = (top: number, shake: number, seed: number): Take => (r) => [
  0.52,
  mix(
    throat(r, {
      hz: (t) => line(t, [[0, top * 0.7], [0.07, top], [0.2, top * 0.9], [0.4, top * 0.45]]) * (1 + 0.13 * Math.sin(2 * Math.PI * shake * t)),
      open: (t) => line(t, [[0, 0], [0.04, 1], [0.24, 0.9], [0.4, 0]]) * (0.72 + 0.28 * Math.sin(2 * Math.PI * shake * t)),
      mouth: (t) => between(MOUTH.eh, MOUTH.uh, t / 0.35), rough: 0.7, breath: 0.4, rattle: [47, 0.45], seed,
    }),
    blows(r, [blow(IRON, 0, 310, 0.1), blow(WOOD, 0.39, 250, 0.3), blow(WOOD, 0.455, 215, 0.24)], seed),
  ),
];
/** The bishop: two words of a chant from deep in a wooden chest, a fifth under each. */
const chant = (hz: number, second: number, seed: number): Take => (r) => {
  const word = (times: number, s: number) => throat(r, {
    hz: (t) => times * (t < 0.19 ? hz : hz * second),
    open: (t) => line(t, [[0, 0], [0.03, 1], [0.15, 0.7], [0.19, 0.15], [0.22, 1], [0.34, 0.8], [0.44, 0]]),
    mouth: (t) => (t < 0.19 ? between(MOUTH.oh, MOUTH.oo, t / 0.19) : between(MOUTH.ah, MOUTH.oh, (t - 0.2) / 0.2)),
    rough: 0.3, breath: 0.12, seed: s,
  });
  return [0.46, mix(word(1, seed), times(0.6, word(1.5, seed + 1)), blows(r, [blow(WOOD, 0.005, 210, 0.16)], seed))];
};
/** The rook: stone dragged over stone, a growl under it, and the block dropping into place. */
const growl = (hz: number, seed: number): Take => (r) => [
  0.52,
  mix(
    times(1.5, shaped((t) => line(t, [[0, 0], [0.05, 1], [0.3, 0.8], [0.38, 0]]), grind(r, (t) => 330 + 160 * Math.sin(t * 11), 130, seed))),
    throat(r, { hz: (t) => line(t, [[0, hz], [0.18, hz * 1.25], [0.38, hz * 0.8]]), open: (t) => line(t, [[0, 0], [0.06, 1], [0.28, 0.9], [0.38, 0]]), mouth: (t) => between(MOUTH.oh, MOUTH.uh, t / 0.3), rough: 1, breath: 0.6, seed }),
    blows(r, [blow(STONE, 0.37, 135, 0.6), blow(STONE, 0.375, 290, 0.35)], seed),
  ),
];
/** The queen: a war horn, scooped up into and blown hard. */
const warHorn = (from: number, to: number, turn: number, seed: number): Take => (r) => [
  0.56,
  times(0.3, mix(
    horn(r, (t) => (t < turn ? line(t, [[0, from * 0.9], [0.04, from]]) : line(t, [[turn, from], [turn + 0.03, to]])), (t) => line(t, [[0, 0], [0.05, 0.75], [turn, 0.55], [turn + 0.05, 1], [0.42, 0.85], [0.55, 0]]), seed),
    times(0.6, horn(r, (t) => (t < turn ? from : to) / 2, (t) => line(t, [[0, 0], [0.07, 0.8], [0.42, 0.9], [0.55, 0]]), seed + 1)),
  )),
];
/** The king: a roar from the belly, and his scepter brought down. */
const roar = (hz: number, seed: number): Take => (r) => [
  0.5,
  mix(
    throat(r, { hz: (t) => line(t, [[0, hz * 0.8], [0.08, hz * 1.35], [0.32, hz * 0.85]]), open: (t) => line(t, [[0, 0], [0.03, 0.5], [0.08, 1], [0.24, 0.85], [0.34, 0]]), mouth: (t) => between(MOUTH.uh, MOUTH.ah, t / 0.1), rough: 0.75, breath: 0.4, seed }),
    blows(r, [blow(DRUM, 0.33, 95, 0.4), blow(IRON, 0.33, 260, 0.2)], seed),
  ),
];
/** The jester: a cackle on a loose jaw, each laugh lower than the last. */
const cackle = (hz: number, laughs: number, seed: number): Take => (r) => {
  const each = 0.082;
  return [
    laughs * each + 0.08,
    mix(
      throat(r, {
        hz: (t) => hz * (1.2 - 0.09 * Math.floor(t / each)) * (1 + 0.25 * Math.sin(((t % each) / each) * Math.PI)),
        open: (t) => (t < laughs * each ? Math.sin(Math.min(1, (t % each) / (each * 0.72)) * Math.PI) ** 0.8 : 0),
        mouth: (t) => (Math.floor(t / each) % 2 ? MOUTH.ah : MOUTH.eh), rough: 0.5, breath: 0.4, seed,
      }),
      times(0.16, blows(r, Array.from({ length: laughs }, (_, i) => blow(WOOD, i * each + 0.055, 420 - i * 22)), seed)),
    ),
  ];
};
/** The clock: its hammer let loose on a cracked tin bell. */
const alarm = (hz: number, gap: number, seed: number): Take => (r) => {
  const count = Math.round(0.34 / gap);
  return [0.46, mix(
    blows(r, Array.from({ length: count }, (_, i) => blow(TIN, i * gap + (i % 3) * 0.002, hz * (i % 2 ? 1.12 : 1), 0.6 + 0.4 * Math.sin((i / count) * Math.PI))), seed),
    blows(r, teeth(3, 0.36, () => 0.03, () => 300, () => 0.7), seed + 1),
  )];
};
/** The hand: knuckles cracked, and a "hey-up" of someone about to lift something. */
const heave = (hz: number, seed: number): Take => (r) => [
  0.42,
  mix(
    blows(r, [blow(WOOD, 0, 380, 0.3), blow(WOOD, 0.035, 460, 0.24), blow(WOOD, 0.06, 340, 0.3)], seed),
    throat(r, { hz: (t) => line(t, [[0.1, hz], [0.2, hz * 0.85], [0.24, hz * 1.1], [0.34, hz * 1.35]]), open: (t) => line(t, [[0.1, 0], [0.13, 0.8], [0.2, 0.5], [0.22, 0.2], [0.25, 1], [0.33, 0.8], [0.36, 0]]), mouth: (t) => (t < 0.21 ? between(MOUTH.eh, MOUTH.mm, (t - 0.14) / 0.08) : MOUTH.uh), rough: 0.35, breath: 0.25, seed }),
  ),
];
/** The fork: its prongs thumbed, and the current catching between them. */
const buzz = (hz: number, prongs: number, catches: readonly (readonly [number, number])[], seed: number): Take => (r) => {
  const spit = noise(seed);
  let on = 1;
  const current = lowpass(r, 1500, (t) => ((t * hz) % 1 < 0.35 ? 1 : -0.5) + 0.35 * spit(t));
  return [0.4, mix(
    times(0.5, spring(r, 0, prongs, 0.09)),
    (t) => {
      if (spit(t) > 1 - 80 / r) on = on ? 0.15 : 1;
      return 0.4 * on * line(t, catches) * current(t);
    },
  )];
};
/** The pawnbroker: a low chuckle, and his cash drawer slammed. */
const chuckle = (hz: number, seed: number): Take => (r) => [
  0.52,
  mix(
    throat(r, { hz: (t) => hz * (t < 0.13 ? 1.15 : t < 0.25 ? 1 : 0.88), open: (t) => line(t, [[0, 0], [0.03, 1], [0.1, 0.5], [0.13, 0.05], [0.16, 1], [0.22, 0.4], [0.25, 0.05], [0.28, 0.9], [0.36, 0]]), mouth: (t) => between(MOUTH.eh, MOUTH.uh, t / 0.3), rough: 0.6, breath: 0.3, seed }),
    blows(r, [blow(WOOD, 0.38, 165, 0.5), blow(IRON, 0.385, 300, 0.24), blow(TOOTH, 0.41, 520, 0.14), blow(TOOTH, 0.44, 470, 0.1)], seed),
  ),
];

export const CRIES: Readonly<Record<PieceId | "tiny", readonly Take[]>> = {
  pawn: [hup(205, MOUTH.uh, 0.15, 3), hup(185, MOUTH.ah, 0.17, 4), hup(220, MOUTH.oh, 0.14, 5)],
  passer: [zip(330, 11), zip(290, 12)],
  knight: [neigh(430, 13, 21), neigh(380, 11, 22)],
  bishop: [chant(110, 1.19, 31), chant(123, 0.84, 32)],
  rook: [growl(62, 41), growl(70, 42)],
  queen: [warHorn(147, 196, 0.17, 51), warHorn(165, 220, 0.11, 52)],
  king: [roar(118, 61), roar(105, 62)],
  jester: [cackle(270, 4, 71), cackle(240, 5, 72)],
  clock: [alarm(330, 0.036, 81), alarm(295, 0.042, 82)],
  hand: [heave(155, 91), heave(140, 92)],
  fork: [buzz(98, 175, [[0.08, 0], [0.11, 1], [0.3, 0.8], [0.37, 0]], 101), buzz(112, 215, [[0.05, 0], [0.07, 1], [0.14, 0.9], [0.16, 0.05], [0.2, 0.05], [0.22, 1], [0.32, 0.7], [0.38, 0]], 102)],
  broker: [chuckle(112, 111), chuckle(100, 112)],
  tiny: [hup(300, MOUTH.uh, 0.09, 6), hup(330, MOUTH.oh, 0.08, 8)],
};
