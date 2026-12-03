/**
 * Review probes (review/fable-bosses). Each `it` states what a trustworthy engine would do; a red test is a finding.
 * Changes no code under review. Run from the repo root (copy this file into packages/chess/test/ first):
 *   npx vitest run packages/chess/test/zz-probe-findings.test.ts
 */
import { describe, expect, it } from "vitest";
import { BOSS_POWERS, mulberry32 } from "@chessroyale/core";
import { MatchRunner, PASS_WAIT, START_FEN, applyMove, boardEnd, checkSoloLog, legalMoves, passTurn, sanLineToUci, stepIs, type BoardState, type Opening } from "../src/index.ts";
import { KIT_OPENING, copyOf, crowdPick, fakeEngine, kitBosses, kitSettings, quickSearches } from "./boss-kit-lib.ts";

const opening = (id: string, san: string[]): Opening => {
  const moves = sanLineToUci(san);
  return { id, eco: "", name: id, family: id, unusual: false, moves, namedPlies: moves.length, expected: Object.fromEntries([...moves, ""].map((_, i) => [i, 0.5])) };
};

describe("1. a boss's power steps stand on the host device's word alone", () => {
  // Online, a step's answer comes from the host only (lobby.ts playBoss -> runner.applyStep; no second device, no `unvouch`).
  // A host that always answers PASS_WAIT ("passing would lose him material") is believed every time, with no cap.
  it("a host answering 'wait' to every pass-guarded step cancels no power an honest host would have landed", async () => {
    const undo = quickSearches();
    const cancelled: Record<string, number> = {};
    try {
      for (const def of kitBosses()) {
        for (const test of [def.powers!.ultimate, def.powers!.passive]) {
          const k = { boss: def.id, test, maxMoves: 30 };
          const settings = kitSettings(k);
          const engines = [fakeEngine()];
          const r = new MatchRunner({ settings, rng: mulberry32(11), engines, library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
          const rng = mulberry32(77);
          for (let i = 0; i < 300 && !r.isOver() && !r.stageComplete(); i++) {
            r.triggerUltimate();
            if (r.bossToMove()) {
              for (let s = 0, step = r.nextStep("hisTurn"); step && s < 12; s++, step = r.nextStep("hisTurn")) {
                if (stepIs(step.step.passGuard, step.kind)) {
                  // What an honest host's engines answer here (a copy), against the lying host's "wait".
                  const honest = copyOf(r, settings, engines);
                  await honest.playStep(engines, "hisTurn");
                  r.applyStep(PASS_WAIT, step.kind, "hisTurn");
                  if (!honest.bossToMove() && r.bossToMove()) cancelled[`${def.id}:${step.kind}`] = (cancelled[`${def.id}:${step.kind}`] ?? 0) + 1;
                } else await r.playStep(engines, "hisTurn");
              }
              if (r.bossToMove()) await r.playBoss(engines[0]);
              continue;
            }
            if (r.nextStep()) {
              await r.playStep(engines);
              continue;
            }
            r.deal();
            const fen = r.boards.get(r.state.boards[0]!)!.fen;
            const move = r.nextStep("crowdPick") ? ((await r.playStep(engines, "crowdPick"))?.result as string) : crowdPick(fen, r.crowdAllowed() ?? legalMoves(fen), rng);
            await r.score(new Map([[r.alive()[0]!.id, { move, thinkMs: 1000 }]]));
            if (r.bossKillDue()) r.bossKill();
          }
        }
      }
    } finally {
      undo();
    }
    expect(cancelled, "whole-turn powers an honest host lands and a lying host cancelled, by boss:step").toEqual({});
  }, 300_000);
});

describe("2. the server's replay of a solo boss game (checkSoloLog) and the runner disagree on when a game is over", () => {
  // The runner counts a repetition from the latest base only (rules.ts gameEndWith/lineTo); the check keeps counting through a
  // base that only passes the turn (solo-check.ts replay). So a game the runner plays on, the server refuses: no XP, coins or token.
  it("a board the runner plays on is a board the check takes", () => {
    const history: string[] = [];
    let fen = START_FEN;
    const play = (m: string) => {
      history.push(m);
      fen = applyMove(fen, m);
    };
    // The starting position twice, by the knights.
    for (const m of ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3"]) play(m);
    // His whole-turn power passes his turn (Hollow's passTurn: the same pieces, the other side to move), a base at this ply.
    const pass1 = passTurn(fen)!;
    const bases = [{ ply: history.length, fen: pass1 }];
    fen = pass1;
    play("f3g1");
    // And again on his next turn: the starting position, White to move, for the third time in the game.
    const pass2 = passTurn(fen)!;
    bases.push({ ply: history.length, fen: pass2 });
    fen = pass2;
    const before = { history: [...history], bases: [...bases] } as unknown as BoardState;
    expect(boardEnd(before), "the runner: not over, the crowd moves").toBeNull();
    play("e2e4");
    expect(boardEnd({ history, bases } as unknown as BoardState)).toBeNull();
    const turns: [string, string][] = [[START_FEN, "g1f3"]];
    expect(checkSoloLog({ turns, boards: [{ history, bases }], side: "w" }, { mode: "boss", won: false, ms: null })).toMatchObject({ ok: true });
  });

  // Known and accepted in docs/decisions/2026-12-03-solo-check.md ("a made-up but legal game still pays"), but cheaper than it says:
  // a base may name any position, so no chess program is needed. One base, one move, "a win the boards show".
  it("a record of one base and one move isn't a won boss battle", () => {
    const mateInOne = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
    const check = checkSoloLog({ turns: [[mateInOne, "a1a8"]], boards: [{ history: ["a1a8"], bases: [{ ply: 0, fen: mateInOne }] }], side: "w" }, { mode: "boss", won: true, ms: 10 * 60_000 });
    expect(check).not.toMatchObject({ ok: true, won: true });
  });
});

describe("3. Chandy's Dodge from your mate", () => {
  // The crowd checkmates Chandy; the battle is held for a timed vote. Nobody at the screen (a look away after the mating move):
  // each round's square comes from the seed, 8 of 9 a hit, two hits lose.
  it("a player who mates him and then gives no input still wins more often than not", async () => {
    const lib = opening("mate-next", ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6"]);
    let lost = 0;
    let held = 0;
    const N = 200;
    for (let seed = 1; seed <= N; seed++) {
      const settings = kitSettings({ boss: "chandy", test: "", maxMoves: 60 }, { openingMoves: 3 });
      const engines = [fakeEngine()];
      const r = new MatchRunner({ settings, rng: mulberry32(seed), engines, library: [lib], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
      // (The board set to a mate in one for the crowd, as the kit sets a stalemate: a base at this ply.)
      const id = r.state.boards[0]!;
      const b0 = r.boards.get(id)!;
      const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
      expect(r.boss!.crowdSide).toBe("w");
      r.boards.set(id, { ...b0, fen, bases: [...(b0.bases ?? []).filter((x) => x.ply !== b0.history.length), { ply: b0.history.length, fen }] });
      r.deal();
      await r.score(new Map([["h0", { move: "h5f7", thinkMs: 1000 }]]));
      expect(boardEnd(r.boards.get(r.state.boards[0]!)!)).toBe("checkmate");
      if (!r.stageComplete()) held++;
      for (let i = 0; i < 12 && !r.stageComplete(); i++) {
        const step = r.nextStep();
        if (!step) break;
        if (step.step.timed) {
          r.startStep();
          r.applyStep({}, step.kind);
        } else await r.playStep(engines);
      }
      expect(r.stageComplete(), "the battle ends once the Dodge is over").toBe(true);
      if (r.finishBossBattle() === "boss") lost++;
    }
    expect(held).toBe(N);
    expect(lost / N, `lost ${lost} of ${N} battles the crowd had won by checkmate`).toBeLessThan(0.5);
    void BOSS_POWERS;
  }, 120_000);
});

describe("4. the boss kit's own invariants, on battles longer than CI plays (50 crowd moves; CI: 16 to 20)", () => {
  // Found by zz-probe-deep.test.ts (PROBE=threes): Alfil's Mammoth Slam lifts the crowd's bishop off f1 with a boss pawn on f2,
  // so the side promotes on its very next move (the kit's invariant 5, #273's "instant queen"). alfil.ts has no promotion guard.
  it("tiger + hopper + alfil, seed 9016: no power hands the bosses a promotion for their very next move", async () => {
    const { runBattle } = await import("./boss-kit-lib.ts");
    const undo = quickSearches();
    try {
      const bosses = ["tiger", "hopper", "alfil"];
      const run = await runBattle({ boss: bosses[0]!, bosses, seed: 9016, side: "w", test: "", triggerFrom: 2, strikes: [4, 11, 19, 33], maxMoves: 50, opening: KIT_OPENING }, null);
      expect(run.failures.map((f) => f.split("\n")[0])).toEqual([]);
    } finally {
      undo();
    }
  }, 120_000);

  // Found by zz-probe-solocheck.test.ts: an honest battle against Puddles (the kit's driver, the admins' trigger pulled each turn, so
  // he waters turn after turn) that the server's replay refuses: the same position comes a third time across his passes.
  it("gardener, seed 7078: an honest battle passes the server's replay check", async () => {
    const { runBattle } = await import("./boss-kit-lib.ts");
    const undo = quickSearches();
    try {
      const turns: [string, string | null][] = [];
      let last: MatchRunner | null = null;
      const run = await runBattle({ boss: "gardener", seed: 7078, side: "w", test: "seeds", triggerFrom: 4, strikes: [3, 9, 17, 30], maxMoves: 60, opening: KIT_OPENING }, null, (r) => void (last = r), (r, fen, move) => {
        last = r;
        turns.push([fen, move]);
      });
      expect(run.failures).toEqual([]);
      const b = [...(last as unknown as MatchRunner).boards.values()][0]!;
      const check = checkSoloLog({ turns, boards: [{ history: b.history, bases: b.bases }], side: "w" }, { mode: "boss", won: run.result === "crowd", ms: null });
      expect(check).toMatchObject({ ok: true });
    } finally {
      undo();
    }
  }, 120_000);
});
