import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { everyBossRules, stepIs, type MatchRunner, type ServerMessage } from "@chessroyale/chess";
import { kitBosses, quickSearches } from "../../chess/test/boss-kit-lib.ts";
import { TIMED_STEPS } from "../src/bosses/index.ts";
import { PARITY_SIDE_CAP, online, paritySides } from "./boss-kit-parity-lib.ts";

/**
 * The host answers a step of his battle with the sheet's own `answer` (answerStep; the boss architecture's phase 1, job B). So the
 * request must carry what that answer needs: in the parity test's battles online (every boss, his ultimate early; the sides of several),
 * each step the lobby asks the host for is the step the runner has due, with his sheet's ask and its pass guard, and none of his own
 * move's fields; his own move is asked only with no step due. (Before the host moved onto the sheets, this file compared net.ts's handler
 * with each sheet's answer for every request: the same picks, commit "the parity check".)
 */

type BossRequest = Extract<ServerMessage, { t: "bossRequest" }>;

const seen: Record<string, number> = {};
let undoSearches: () => void;
beforeAll(() => {
  undoSearches = quickSearches();
});
afterAll(() => undoSearches?.());

/** Each request of a battle against the runner as it stands. */
const check = (where: string) => async (m: BossRequest, runner: MatchRunner) => {
  const due = runner.nextStep();
  if (!m.step) return void expect(due?.kind ?? null, `${where}: his move asked with a step due`).toBeNull();
  expect(due, `${where}: ${m.step.kind} asked, none due`).not.toBeNull();
  expect(m.step, where).toEqual({ boss: due!.boss, kind: due!.kind, ask: runner.stepAsk(), ...(stepIs(due!.step.passGuard, due!.kind) ? { pass: true } : {}) });
  expect(m.step.ask, `${where}: ${m.step.kind} asked with nothing to ask`).not.toBeNull();
  expect(m.allowed ?? m.brain ?? m.land ?? m.race ?? m.lock ?? m.pull ?? m.beam ?? m.balloon ?? m.hoops ?? m.crease ?? m.storm, `${where}: ${m.step.kind}`).toBeUndefined();
  seen[due!.kind] = (seen[due!.kind] ?? 0) + 1;
};

describe("the boss request's step: the step due, as his sheet asks it", () => {
  it("every step asked in the parity battles, one boss and several", async () => {
    for (const def of kitBosses()) await online(def.id, def.powers!.ultimate, {}, undefined, check(def.id));
    for (const bosses of paritySides()) {
      const test = kitBosses().find((d) => d.id === bosses[0])!.powers!.ultimate;
      await online(bosses[0]!, test, { bossIds: bosses, bossNoStrikes: true, bossMaxMoves: PARITY_SIDE_CAP }, undefined, check(bosses.join("+")));
    }
    // (Every step the host answers but the hop, which these battles never ask the host for: one pawn to hop, nothing to weigh.)
    expect(Object.keys(seen).sort()).toEqual(expect.arrayContaining(["bounce", "carrots", "extra", "funhouse", "fuse", "queenlock", "repaint", "slam", "tusks", "water"]));
  }, 600_000);

  it("every timed step on a sheet starts from the server's list (bosses/index.ts); nothing else is on it", () => {
    const timed = [...everyBossRules()].flatMap((r) => (r.steps ?? []).filter((x) => x.timed).map((x) => x.kind));
    expect(Object.keys(TIMED_STEPS).sort()).toEqual([...new Set(timed)].sort());
  });
});
