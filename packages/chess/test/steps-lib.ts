/**
 * A boss's steps in the rules' own tests, reached the way a match reaches them (Nov 30, docs/decisions/2026-11-30-boss-aliases.md):
 * through the runner's step API (nextStep, playStep, applyStep, startStep): his sheet's order, the boss in focus's (asBoss), each
 * landed through stepDone, and only when due. Each helper names the kind the test means: another kind due first fails the test,
 * never plays instead of it.
 */
import { expect } from "vitest";
import type { BoingoStackDone, BounceResult, CarrotPatch, DodgeResult, LightsOutTest, RepaintResult, RideResult, WaterResult } from "@chessroyale/core";
import type { AlfilStep, EngineLike, HopperStep, MatchRunner, StepAnswer, StepDone, StepWhen } from "../src/index.ts";
import type { hopperBattle } from "../src/bosses/hopper.ts";

/** What each step's landing returns (its sheet's `apply`), by the kind due. */
export interface StepResults {
  /** Lights out's verdict: what each player missed. */
  lightsout: Record<string, number>;
  /** His extra move (Hollow's, Dash's after a failed Rush, Chub & Chirp's Double hop), or null: none. */
  extra: string | null;
  rush: { correct: Record<string, number>; mean: number; held: boolean };
  dodge: DodgeResult | null;
  queenlock: string | null;
  funhouse: string;
  /** Boingo's tower's verdict (null: none was due). */
  stack: BoingoStackDone | null;
  bounce: BounceResult;
  /** Santa's Sleigh Ride: who rode where. */
  sleigh: RideResult;
  slam: AlfilStep | null;
  fuse: AlfilStep | null;
  tusks: AlfilStep | null;
  hop: HopperStep | null;
  carrots: CarrotPatch | null;
  repaint: RepaintResult | null;
  water: WaterResult | null;
  dark: string;
}
export type StepKind = keyof StepResults;

/** The kind of the step due now (nextStep: `when` by default where the battle is), or null: none. */
export const dueKind = (r: MatchRunner, when?: StepWhen): string | null => r.nextStep(when)?.kind ?? null;

/** Plays the step due now (playStep, on these engines; the runner's own by default), which must be `kind`: what came of it. */
export async function playDue<K extends StepKind>(r: MatchRunner, kind: K, engines?: readonly EngineLike[], when?: StepWhen): Promise<StepResults[K]> {
  return resultOf(await r.playStep(engines, when), kind);
}

/** Lands the step due now with an answer (applyStep: the host's online, or a timed step's inputs), which must be `kind`: what came of it. */
export function landDue<K extends StepKind>(r: MatchRunner, kind: K, answer: StepAnswer | null, only?: string, when?: StepWhen): StepResults[K] {
  return resultOf(r.applyStep(answer, kind, when, only), kind);
}

/** Lights out begins (startStep: the clocks stopped), due now: its rounds. */
export function startLightsOut(r: MatchRunner): LightsOutTest {
  expect(dueKind(r), "the step due").toBe("lightsout");
  return r.startStep() as LightsOutTest;
}

/** The moment a step just played shows as (its sheet's `moment`: Hollow's "extra", Dash's "rushExtra", the Double hop's "doubleHop"), or null. */
export const momentOf = (done: StepDone | null): string | null => (done ? (done.step.moment?.(done.result, done.kind) ?? null) : null);

function resultOf<K extends StepKind>(done: StepDone | null, kind: K): StepResults[K] {
  expect(done?.kind, "the step due").toBe(kind);
  return done!.result as StepResults[K];
}

/**
 * The runner's battle, for a check on a boss's own rule below the runner's due check (a late or second answer a lobby could relay;
 * the review of #1107): `hopperBattle.due(battleOf(r))`, `dashBattle.finishRush(battleOf(r), …)`.
 */
export const battleOf = (r: MatchRunner): Parameters<typeof hopperBattle.due>[0] => (r as unknown as { battle: Parameters<typeof hopperBattle.due>[0] }).battle;

/**
 * `fn` with boss `i` of the side (the order dealt) in focus for a moment, then the focus back as it was (the runner's asBoss): a check
 * on a boss's own rule (battleOf) when another boss is in focus, as the runner asks it (Hollow's dark's move on a floor of two).
 */
export const asBossOf = <T>(r: MatchRunner, i: number, fn: () => T): T => (r as unknown as { asBoss(i: number, fn: () => T): T }).asBoss(i, fn);
