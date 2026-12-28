/**
 * The champion's finisher on a Boss Battle's end page (Eric, Dec 28; docs/decisions/2026-12-28-champion-finisher.md): what your champion
 * does there and when, put together from his battle animations (champion-tab/moves.ts). Pure: the frames and the times; components/Finisher.tsx
 * draws it. `test/finisher.test.ts` walks it for every champion.
 */
import { FINISHER as F } from "@chessroyale/core";
import { clipOf, msOf, type Beat } from "./champion-tab/moves.ts";
import type { Character } from "./characters/sprite.ts";
import type { SoundName } from "./sound.ts";

/** What he comes for: a boss still standing (`win`), one who fell before the page came (`fallen`: no hits, only his cheer), or your loss. */
export type FinisherKind = "win" | "fallen" | "loss";

export interface FinisherPlan {
  beats: readonly Beat[];
  ms: number;
  /** When he lands, and when he starts to go. */
  land: number;
  leave: number;
  /** When each of his hits lands on the boss. */
  hits: readonly number[];
  /** A loss: he's turned to your pawn from here to here, and when it's back on its feet. */
  turned: { from: number; to: number } | null;
  up: number | null;
  sounds: readonly { name: SoundName; at: number }[];
  /** How far over the top of the screen he is: 0 on the ground, 1 out of sight. */
  high: (t: number) => number;
  alpha: (t: number) => number;
}

/** The beats that fill `ms` of a list, its last one held. */
function fill(beats: readonly Beat[], ms: number): Beat[] {
  const out: Beat[] = [];
  let left = ms;
  for (const b of beats) {
    if (left <= 0) break;
    out.push({ frame: b.frame, ms: Math.min(b.ms, left) });
    left -= b.ms;
  }
  if (left > 0) out.push({ frame: beats.at(-1)!.frame, ms: left });
  return out;
}
/** A list from `ms` on. */
function after(beats: readonly Beat[], ms: number): Beat[] {
  let at = 0;
  return beats.flatMap((b) => {
    const from = Math.max(0, ms - at);
    at += b.ms;
    return b.ms > from ? [{ frame: b.frame, ms: b.ms - from }] : [];
  });
}

export function finisherPlan(ch: Character, kind: FinisherKind, still = false): FinisherPlan {
  const of = (name: string): Beat[] => ch.anims[name]!.frames.map((frame) => ({ frame, ms: frame.ms }));
  const stand = ch.anims.lastStand!.frames;
  const cue = (name: string) => stand.findIndex((f) => f.cue === name);
  const part = (from: number, to: number) => stand.slice(from, to).map((frame) => ({ frame, ms: frame.ms }));
  const strike = clipOf(ch, "strike");
  const hits = strike.fx!.at;
  const raise = [...of("raise"), ...of("raised")];
  if (still) {
    // (Reduced motion: no drop and no leap. He fades in with his weapon up, one hit on a win, and fades out.)
    const strikes = kind === "win";
    const slash = of("slash");
    const lead = msOf(slash.slice(0, slash.findIndex((b) => b.frame.cue === "slash")));
    const beats = [...fill(of("raised"), F.fadeMs + F.stillMs), ...(strikes ? slash : []), { frame: ch.anims.raised!.frames[0]!, ms: F.stillMs + F.fadeMs }];
    const ms = msOf(beats);
    const hit = F.fadeMs + F.stillMs + lead;
    return {
      beats,
      ms,
      land: 0,
      leave: ms - F.fadeMs,
      hits: strikes ? [hit] : [],
      turned: null,
      up: null,
      sounds: strikes ? [{ name: "gkSlash", at: hit }] : [],
      high: () => 0,
      alpha: (t) => Math.max(0, Math.min(1, t / F.fadeMs, (ms - t) / F.fadeMs)),
    };
  }
  const beats: Beat[] = [];
  const sounds: { name: SoundName; at: number }[] = [];
  /** Adds what he does next; when it began. */
  const then = (next: readonly Beat[]) => {
    const at = msOf(beats);
    beats.push(...next);
    return at;
  };
  then(fill(part(0, cue("crash")), F.dropMs));
  const land = then(fill(part(cue("crash"), cue("blows")), F.landMs));
  sounds.push({ name: "gkLastCrash", at: land });
  let struck: number[] = [];
  let turned: FinisherPlan["turned"] = null;
  if (kind === "win") {
    const cut = Math.max(0, hits[0]! - F.windUpMs);
    const at = then(after(strike.beats, cut));
    struck = hits.map((h) => at + h - cut);
    // (The third hit's own thud is left to the boss's fall, whose sounds start with it.)
    for (const s of strike.sounds) if (s.at >= cut && !(s.name === "gkHit" && s.at >= hits.at(-1)!)) sounds.push({ name: s.name, at: at + s.at - cut });
  }
  if (kind === "loss") {
    // (Down on one knee and up again beside your pawn: how he appears on a battle's board.)
    const from = then(fill(of("appear"), F.helpMs));
    const to = then(fill(raise, F.fistMs));
    turned = { from, to };
    sounds.push({ name: "gkHyuah", at: to });
    then(of("lower"));
    then(fill(raise, F.fistMs));
  } else then(fill(raise, F.cheerMs));
  const leave = then(fill(of("leap"), F.offMs));
  sounds.push({ name: "gkLastLeap", at: leave });
  return {
    beats,
    ms: msOf(beats),
    land,
    leave,
    hits: struck,
    turned,
    up: turned && turned.from + F.upAt,
    sounds: sounds.sort((a, b) => a.at - b.at),
    high: (t) => (t < land ? 1 - Math.max(0, t / land) ** 2 : t < leave ? 0 : Math.max(0, Math.min(1, ((t - leave) / F.offMs - 0.2) / 0.8)) ** 1.6),
    alpha: () => 1,
  };
}

/** His scale: the boss's, but never less tall or taller than FINISHER.least and most of your pawn's heights. `pawn`: your pawn's drawing's height, `body`: his own body's in his pixels. */
export const championScale = (boss: number, pawn: number, body: number): number => Math.max((F.least * pawn) / body, Math.min((F.most * pawn) / body, boss));

/** How far your pawn is tipped over, clockwise. */
export const LAID_DEG = 84;
/**
 * Your pawn knocked over: it turns by LAID_DEG about the lowest right corner of all it has on (`drawn`: its drawing's box from the foot of its
 * art box, right and down positive), so it lies on the line it stood on whatever it wears or holds, and slides this far left (px) as it turns:
 * under the place it stood, and ending before `edge`.
 */
export function laidDown(drawn: { left: number; right: number; top: number; bottom: number }, edge: number): number {
  const [sin, cos] = [Math.sin((LAID_DEG * Math.PI) / 180), Math.cos((LAID_DEG * Math.PI) / 180)];
  const tall = drawn.bottom - drawn.top;
  const far = drawn.right + tall * sin;
  return Math.min(drawn.right * cos - drawn.top * sin - 0.34 * tall, edge) - far;
}

/** The battles drawn on this page, and those whose end page has had its finisher. */
const fought = new WeakSet<object>();
const finished = new WeakSet<object>();
/** Said by the boss's figure as a battle draws him (BossCharacter.tsx). */
export const foughtHere = (match: object) => void fought.add(match);
/** Whether this battle's end page has a finisher to play: once, and only on the page the battle was fought on (never a reload's or one opened later). */
export function takeFinisher(match: object): boolean {
  if (!fought.has(match) || finished.has(match)) return false;
  finished.add(match);
  return true;
}
