/**
 * What a champion does, as the shop shows it (the Champions tab's display and preview): his battle animations (champions.ts) put
 * together into short moves with their sounds, without the battle's waits for its banners and effects. Pure: the frames and the times.
 */
import { LAST_STAND } from "@chessroyale/chess";
import type { Key } from "../i18n/index.ts";
import type { ChampionFx } from "../characters/champion-fx.tsx";
import type { Anim, Character, Frame } from "../characters/sprite.ts";
import type { SoundName } from "../sound.ts";

export type MoveId = "strike" | "play" | "lastStand" | "blows" | "fall" | "rise";
/** The preview's buttons, in their order, each with its words' key. */
export const MOVES: readonly { id: MoveId; name: Key }[] = [
  { id: "strike", name: "champions.moveStrike" },
  { id: "play", name: "champions.movePlay" },
  { id: "lastStand", name: "champions.moveLastStand" },
  { id: "blows", name: "champions.moveBlows" },
  { id: "fall", name: "champions.moveFall" },
  { id: "rise", name: "champions.moveRise" },
];

export interface Beat {
  frame: Frame;
  ms: number;
}
export interface Clip {
  beats: readonly Beat[];
  ms: number;
  sounds: readonly { name: SoundName; at: number }[];
  /** What loops once it's over: how he stands, or lying where he fell. */
  then: "idle" | "fallen";
  /** His leap: off the ground until `until` ms, `up(t)` art pixels high. */
  leap?: { until: number; up: (t: number) => number };
  /** His own effect on the board (effects.tsx): which, and when each of its hits lands. */
  fx?: { what: keyof ChampionFx; at: readonly number[] };
}

export const msOf = (beats: readonly { ms: number }[]): number => beats.reduce((t, b) => t + b.ms, 0);
/** Which of the beats shows at `t`, and for how much longer (the last one holds). */
export function beatAt(beats: readonly Beat[], t: number): { beat: Beat; left: number } {
  let end = 0;
  for (const beat of beats) if (t < (end += beat.ms)) return { beat, left: end - t };
  return { beat: beats.at(-1)!, left: Infinity };
}

const beatsOf = (a: Anim): Beat[] => a.frames.map((frame) => ({ frame, ms: frame.ms }));
/** The first `ms` of an animation, looped to fill it. */
function forMs(a: Anim, ms: number): Beat[] {
  const out: Beat[] = [];
  for (let left = ms, i = 0; left > 0; i++) {
    const frame = a.frames[i % a.frames.length]!;
    out.push({ frame, ms: Math.min(left, frame.ms) });
    left -= frame.ms;
  }
  return out;
}
/** The Last Stand from one cue to another (its start and its end if left out). */
function part(a: Anim, from?: string, to?: string): Beat[] {
  const at = (cue: string) => a.frames.findIndex((f) => f.cue === cue);
  return beatsOf({ ...a, frames: a.frames.slice(from ? at(from) : 0, to ? at(to) : undefined) });
}

/** How long he holds his guard after he lands his Last Stand, and how long he lies there before the lying loop. */
const GUARD_MS = 1500;
const LIE_MS = 300;
/** How high his Last Stand leaps, in his pixels. */
const LEAP_UP = 9;
/** How far over the top of his frame the highest of them reaches in it, what he holds too (Reina's scepter): the stage keeps that much free. */
export const HEADROOM = 6;

/** The sounds each cue in a move plays: the battle's own (GodKing.tsx, LastStand.tsx); `n`: which time the cue comes. */
const SOUNDS: Readonly<Record<string, (n: number) => readonly SoundName[]>> = {
  raise: () => ["gkHyuah"],
  bolt: () => ["gkBolt"],
  slash: (n) => (n < 2 ? ["gkSlash"] : ["gkHit", "gkSlash"]),
  leap: () => ["gkLastLeap"],
  crash: () => ["gkLastCrash"],
  blows: () => ["gkLastSlashes"],
  collapse: () => ["gkLastGroan"],
  rise: () => ["gkAppear"],
};
/** His grunts under the blows, by the blow they come on. */
const GRUNTS: readonly (readonly [SoundName, number])[] = [["gkLastGrunt1", 1], ["gkLastGrunt2", 10], ["gkLastGrunt1", 19]];

/** One of a champion's moves, from his own animations. */
export function clipOf(ch: Character, move: MoveId): Clip {
  const a = (name: string) => ch.anims[name]!;
  const stand = a("lastStand");
  const leapMs = msOf(a("leap").frames);
  const beats: Beat[] = {
    // (The three cuts 450 ms apart, as in a battle.)
    strike: () => [...beatsOf(a("raise")), ...forMs(a("raised"), 400), ...[0, 1, 2].flatMap(() => [...beatsOf(a("slash")), ...forMs(a("raised"), 80)]), ...beatsOf(a("lower"))],
    play: () => [...beatsOf(a("raise")), ...forMs(a("raised"), 500), ...beatsOf(a("point")), ...forMs(a("raised"), 200), ...beatsOf(a("lower"))],
    lastStand: () => {
      const dive = part(stand, undefined, "crash");
      const guard = part(stand, "crash", "blows");
      let ms = 0;
      return [...beatsOf(a("leap")), ...dive, ...guard.filter((b) => (ms += b.ms) <= GUARD_MS), ...beatsOf(a("lower"))];
    },
    blows: () => part(stand, "blows", "stagger"),
    fall: () => {
      const down = part(stand, "stagger");
      return [...down.slice(0, -1), { ...down.at(-1)!, ms: LIE_MS }];
    },
    rise: () => [...beatsOf(a("rise")), ...forMs(a("raised"), 400), ...beatsOf(a("lower"))],
  }[move]();
  const seen: Record<string, number> = {};
  const sounds: { name: SoundName; at: number }[] = [];
  let at = 0;
  for (const { frame, ms } of beats) {
    if (frame.cue) for (const name of SOUNDS[frame.cue]?.((seen[frame.cue] = (seen[frame.cue] ?? -1) + 1)) ?? []) sounds.push({ name, at });
    at += ms;
  }
  if (move === "blows") sounds.push(...GRUNTS.map(([name, blow]) => ({ name, at: blow * LAST_STAND.slashEveryMs })));
  const clip: Clip = { beats, ms: at, sounds: sounds.sort((x, y) => x.at - y.at), then: move === "fall" ? "fallen" : "idle" };
  if (move === "strike" || move === "play") {
    const cue = move === "strike" ? "slash" : "bolt";
    return { ...clip, fx: { what: move === "strike" ? "strike" : "move", at: beats.flatMap(({ frame }, i) => (frame.cue === cue ? [msOf(beats.slice(0, i))] : [])) } };
  }
  if (move !== "lastStand") return clip;
  // (He crouches for the leap's first 100 ms, is highest as it ends, and comes down through the dive.)
  const land = leapMs + msOf(part(stand, undefined, "crash"));
  const up = (t: number) => (t < 100 ? 0 : t < leapMs ? LEAP_UP * Math.sin(((t - 100) / (leapMs - 100)) * (Math.PI / 2)) : LEAP_UP * (1 - ((t - leapMs) / (land - leapMs)) ** 2));
  return { ...clip, leap: { until: land, up } };
}

/** Every frame a list of moves shows, and how he stands (and lies, after a fall): what to draw ahead. */
export function framesOf(ch: Character, moves: readonly MoveId[]): Frame[] {
  const frames = new Set<Frame>(ch.anims.idle!.frames);
  for (const m of moves) {
    for (const b of clipOf(ch, m).beats) frames.add(b.frame);
    if (m === "fall") for (const f of ch.anims.fallen!.frames) frames.add(f);
  }
  return [...frames];
}
