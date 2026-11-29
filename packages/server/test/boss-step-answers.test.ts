import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMove, bossRules, legalMoves, type MatchRunner, type ServerMessage } from "@chessroyale/chess";
import { legacyStepAnswer } from "../../app/src/host-steps.ts";
import { fakeEngine, kitBosses, quickSearches } from "../../chess/test/boss-kit-lib.ts";
import { PARITY_SIDE_CAP, online, paritySides } from "./boss-kit-parity-lib.ts";

/**
 * Before the host answers a step of his battle with the sheet's own `answer` (the boss architecture's phase 1, job B): in the parity
 * test's battles online (every boss, his ultimate early; the sides of several), each step the lobby asks the host for is the step the
 * runner has due, and net.ts's handler for the request (host-steps.ts, moved there unchanged) picks what that step's `answer` picks
 * on the step's ask, on the same engine.
 */

type BossRequest = Extract<ServerMessage, { t: "bossRequest" }>;

/** The step a request asks for, by the field the lobby names it with (the fusion and the cast share `fuse`: `pass` tells them apart). */
const requested = (m: BossRequest): string | null =>
  m.extra ? "extra" : m.bounce ? "bounce" : m.fuse ? (m.pass ? "fuse" : "tusks") : m.slam ? "slam" : m.hop ? "hop" : m.repaint ? "repaint" : m.water ? "water" : m.pass ? "pass" : m.funhouse ? "funhouse" : null;

const seen: Record<string, number> = {};
let undoSearches: () => void;
beforeAll(() => {
  undoSearches = quickSearches();
});
afterAll(() => undoSearches?.());

/** Each request of a battle: net.ts's pick against the sheet's, on the step due. */
const check = (where: string) => async (m: BossRequest, runner: MatchRunner, focus: string | undefined) => {
  const host = legacyStepAnswer(m, focus);
  if (!host) return;
  const due = runner.nextStep();
  const asked = requested(m)!;
  expect(due, `${where}: ${asked} asked, none due`).not.toBeNull();
  // (The carrots' cast and the queen lock: `pass` alone.)
  expect(asked === "pass" ? ["carrots", "queenlock"] : [asked], `${where}: the step asked`).toContain(due!.kind);
  const ask = runner.stepAsk();
  expect(ask, `${where}: ${due!.kind} asked of the host with nothing to ask`).not.toBeNull();
  const sheet = await due!.step.answer!([fakeEngine()], m.fen, ask, due!.kind);
  expect((await host([fakeEngine()])) ?? "", `${where}: ${due!.kind} at ${m.fen}`).toBe(sheet);
  seen[due!.kind] = (seen[due!.kind] ?? 0) + 1;
};

describe("the host's step answers: net.ts's handler against each sheet's answer", () => {
  it("every step asked in the parity battles, one boss and several, picks the same", async () => {
    for (const def of kitBosses()) await online(def.id, def.powers!.ultimate, {}, undefined, check(def.id));
    for (const bosses of paritySides()) {
      const test = kitBosses().find((d) => d.id === bosses[0])!.powers!.ultimate;
      await online(bosses[0]!, test, { bossIds: bosses, bossNoStrikes: true, bossMaxMoves: PARITY_SIDE_CAP }, undefined, check(bosses.join("+")));
    }
    // (Every step the host answers but the hop (one pawn to hop: no engine asked) and Double hop, which these battles don't ask for:
    // below. The watering's ask is its roll, here only.)
    expect(Object.keys(seen).sort()).toEqual(expect.arrayContaining(["bounce", "carrots", "extra", "funhouse", "fuse", "queenlock", "repaint", "slam", "tusks", "water"]));
  }, 600_000);

  it("every step's answer, position by position (the hop and Double hop too, which the battles don't ask the host for)", async () => {
    const sheet = (boss: string, kind: string) => bossRules({ id: boss })!.steps!.find((x) => x.kind === kind)!;
    const fens = ["rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2", "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", "rnbqkbnr/ppp2ppp/8/3pp3/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 0 3"];
    for (const fen of fens) {
      const req = { t: "bossRequest", now: 0, key: "k", fen, elo: 1500, nodes: 1000 } as const;
      // (Positions to weigh, as a step's candidates are.)
      const ways = legalMoves(fen).slice(0, 4).map((mv) => applyMove(fen, mv));
      const allowed = legalMoves(fen).slice(2, 6);
      const cases: [BossRequest, string, string, string, unknown][] = [
        [{ ...req, bounce: ways }, "bigboy", "bounce", "bounce", { candidates: ways }],
        [{ ...req, slam: ways }, "alfil", "alfil", "slam", { candidates: ways }],
        [{ ...req, fuse: ways }, "alfil", "alfil", "tusks", { candidates: ways }],
        [{ ...req, fuse: ways, pass: true }, "alfil", "alfil", "fuse", { candidates: ways }],
        [{ ...req, hop: ways }, "hopper", "hop", "hop", { candidates: ways }],
        [{ ...req, repaint: ways }, "smudgy", "repaint", "repaint", { candidates: ways, any: false }],
        [{ ...req, repaint: ways, repaintAny: true }, "smudgy", "repaint", "repaint", { candidates: ways, any: true }],
        [{ ...req, pass: true }, "hopper", "carrots", "carrots", {}],
        [{ ...req, pass: true }, "chandy", "queenlock", "queenlock", {}],
        [{ ...req, extra: true }, "hollow", "extra", "extra", {}],
        [{ ...req, extra: true }, "dash", "extra", "extra", {}],
        [{ ...req, extra: true }, "hopper", "extra", "extra", {}],
        [{ ...req, funhouse: true }, "clown", "funhouse", "funhouse", { allowed: null }],
        [{ ...req, funhouse: true, allowed }, "clown", "funhouse", "funhouse", { allowed }],
      ];
      for (const [m, boss, step, kind, ask] of cases)
        expect((await legacyStepAnswer(m, boss)!([fakeEngine()])) ?? "", `${boss} ${kind} at ${fen}`).toBe(await sheet(boss, step).answer!([fakeEngine()], fen, ask, kind));
    }
  });
});
