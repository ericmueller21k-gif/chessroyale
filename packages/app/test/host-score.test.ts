import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { EngineGone, judgedBoard, legalMoves, runJudgeJob, type BoardScore, type ClientMessage, type EngineLike, type JudgeJob, type ScoreJob, type UciEngine } from "@chessroyale/chess";
import { NetMatch } from "../src/net.ts";

/**
 * The host's scoring (online with fewer than two judges): a pick scored above the engine's first line is re-checked with
 * it, exactly as the judges and solo do (docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md).
 *
 * The stand-in engine: the top-8 search lists the first 8 legal moves (the first line 0.50, then 0.49, ...); the second
 * search scores the last legal move 0.58, above the first line; the re-check's numbers are the quick ones unless
 * `deep` says otherwise.
 */
function engine(deep: Record<string, number> = {}): EngineLike {
  const top = (fen: string) => legalMoves(fen).slice(0, 8).map((move, i) => ({ move, expected: 0.5 - 0.01 * i }));
  const quick = (fen: string, m: string) => top(fen).find((x) => x.move === m)?.expected ?? (m === legalMoves(fen).at(-1) ? 0.58 : 0.3);
  return {
    topMoves: async (fen, n) => top(fen).slice(0, n),
    scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: quick(fen, move) })),
    scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: deep[move] ?? quick(fen, move) })),
  };
}

const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
const FIRST = legalMoves(FEN)[0]!;
const OVER = legalMoves(FEN).at(-1)!;
const job: ScoreJob = { boardId: 0, fen: FEN, humanPicks: { a: FIRST, b: OVER, c: null }, bots: [] };

/** The board this device sends as host. */
async function hostBoard(e: EngineLike, serverRecheck = false): Promise<BoardScore> {
  const m = new NetMatch("TEST", "Ann", async () => [e as unknown as UciEngine]);
  const sent: ClientMessage[] = [];
  (m as unknown as { send: (msg: ClientMessage) => void }).send = (msg) => sent.push(msg);
  await (m as unknown as { hostScore: (key: string, jobs: ScoreJob[], serverRecheck?: boolean) => Promise<void> }).hostScore("k", [job], serverRecheck);
  const scores = sent.find((x) => x.t === "scores") as Extract<ClientMessage, { t: "scores" }>;
  return scores.boards[0]!;
}

describe("the host's board", () => {
  it("re-checks the pick above the first line with it (the anchor): held up, it's the best; with the server to re-check, the first line and the numbers go as they are", async () => {
    const checked = await hostBoard(engine());
    expect(checked.bestMove).toBe(OVER);
    expect(checked.bestExpected).toBeCloseTo(0.58, 9);
    // (The engine server re-checks on the Worker, anchored the same way; resolveBoard names the best.)
    const quick = await hostBoard(engine(), true);
    expect(quick.bestMove).toBe(FIRST);
    expect(quick.expectedAfter[OVER]).toBe(0.58);
  });

  it("like for like, the first line is a point better: it stays the best, and the pick above it loses a point", async () => {
    const b = await hostBoard(engine({ [FIRST]: 0.55, [OVER]: 0.54 }));
    expect(b.bestMove).toBe(FIRST);
    expect(b.bestExpected).toBe(0.5);
    expect(b.expectedAfter[OVER]).toBeCloseTo(0.49, 9);
  });

  it("is the board two judges work out from the same searches", async () => {
    for (const deep of [{}, { [FIRST]: 0.55, [OVER]: 0.54 }]) {
      const e = engine(deep);
      const j: JudgeJob = { id: "k/0", fen: FEN, picks: [FIRST, OVER].sort(), bots: [], seed: 1, rules: { botCandidateMoves: 8, botRandomMoveChance: 0.02, botPowerUpLoss: 15 }, recheck: DEFAULT_SETTINGS };
      const judged = judgedBoard(j, await runJudgeJob(e, j))!;
      const host = await hostBoard(e);
      expect(host.bestMove).toBe(judged.bestMove);
      expect(host.bestExpected).toBe(judged.bestExpected);
      for (const m of j.picks) expect(host.expectedAfter[m]).toBe(judged.expectedAfter[m]);
    }
  });
});

describe("a settled job's close calls, asked of this device (`again`: the engine server couldn't re-check them)", () => {
  it("searches the moves asked together at the job's nodes and sends only them: no quick part, whatever this device scored before", async () => {
    const searched: { moves: readonly string[]; nodes: number }[] = [];
    const e = engine({ [OVER]: 0.51 });
    const at = e.scoreMovesAt!;
    e.scoreMovesAt = (fen, moves, nodes) => (searched.push({ moves, nodes }), at(fen, moves, nodes));
    e.topMoves = e.scoreMoves = async () => Promise.reject(new Error("a quick search"));
    const m = new NetMatch("TEST", "Ann", async () => [e as unknown as UciEngine]);
    const sent: ClientMessage[] = [];
    (m as unknown as { send: (msg: ClientMessage) => void }).send = (msg) => sent.push(msg);
    const rules = { botCandidateMoves: 8, botRandomMoveChance: 0.02, botPowerUpLoss: 15 };
    const check: JudgeJob = { id: "k/0~check", fen: FEN, picks: [], bots: [], seed: 1, rules, again: [FIRST, OVER], recheck: { ...DEFAULT_SETTINGS, recheckNodes: 700_000 } };
    await (m as unknown as { judge: (key: string, jobs: JudgeJob[]) => Promise<void> }).judge("k", [check]);
    expect(searched).toEqual([{ moves: [FIRST, OVER], nodes: 700_000 }]);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ t: "judgedDeep", key: "k", id: "k/0~check" });
    const { deep } = sent[0] as Extract<ClientMessage, { t: "judgedDeep" }>;
    expect(Object.fromEntries(deep.map((d) => [d.move, d.expected]))).toEqual({ [FIRST]: 0.5, [OVER]: 0.51 });
  });
});

describe("an engine of this judge's gone silent for good (uci.ts `gone`)", () => {
  /** Judges six boards on `n` engines, the first `dead` of them gone at the first search asked of them: the jobs answered, and the searches each was asked for. */
  async function judged(n: number, dead: number) {
    const asked = Array.from({ length: n }, () => 0);
    const on = asked.map((_, i) => {
      const e = engine() as EngineLike & { gone: boolean };
      const { topMoves } = e;
      e.gone = false;
      e.topMoves = async (...a) => {
        asked[i]!++;
        // (A gone engine refuses at once, long before another has an answer.)
        if (i < dead) return (e.gone = true), Promise.reject(new EngineGone());
        await new Promise((ok) => setTimeout(ok, 5));
        return topMoves(...a);
      };
      return e as unknown as UciEngine;
    });
    const m = new NetMatch("TEST", "Ann", async () => on);
    const sent: ClientMessage[] = [];
    (m as unknown as { send: (msg: ClientMessage) => void }).send = (msg) => sent.push(msg);
    const rules = { botCandidateMoves: 8, botRandomMoveChance: 0.02, botPowerUpLoss: 15 };
    // (Six positions: one searched twice would be searched once.)
    const jobs: JudgeJob[] = legalMoves(FEN).slice(0, 6).map((_, i) => ({ id: `k/${i}`, fen: FEN.replace("2 3", `2 ${3 + i}`), picks: [], bots: [], seed: 1, rules }));
    await (m as unknown as { judge: (key: string, jobs: JudgeJob[]) => Promise<void> }).judge("k", jobs);
    return { asked, answered: sent.map((x) => (x as Extract<ClientMessage, { t: "judged" }>).id) };
  }

  it("takes no more jobs: only the one it had goes unanswered (the lobby gives it to another device), the engines still here do the rest", async () => {
    const { asked, answered } = await judged(2, 1);
    expect(asked[0]).toBe(1);
    expect(answered).toEqual(["k/1", "k/2", "k/3", "k/4", "k/5"]);
  });

  it("with none left, it's over at once and nothing is sent", async () => {
    const { asked, answered } = await judged(2, 2);
    expect(asked).toEqual([1, 1]);
    expect(answered).toEqual([]);
  });

  it("the host scoring: the engine still here scores every board; with none, or refused in one, nothing is sent and nothing is thrown", async () => {
    const jobs = [0, 1, 2].map((boardId) => ({ ...job, boardId }));
    const thrown = vi.fn();
    process.on("unhandledRejection", thrown);
    /** The boards sent, two engines asked: `gone` before it starts, or `refuses` in its first search. */
    const boards = async (...how: ("fine" | "gone" | "refuses")[]) => {
      const on = how.map((h) => {
        const e = engine() as EngineLike & { gone: boolean };
        e.gone = h === "gone";
        if (h !== "fine") e.topMoves = async () => ((e.gone = true), Promise.reject(new EngineGone()));
        return e as unknown as UciEngine;
      });
      const m = new NetMatch("TEST", "Ann", async () => on);
      const sent: ClientMessage[] = [];
      const it = m as unknown as { send: (msg: ClientMessage) => void; onMessage: (msg: unknown) => void };
      it.send = (msg) => sent.push(msg);
      it.onMessage({ t: "scoreRequest", key: "k", jobs, now: 0 });
      await new Promise((ok) => setTimeout(ok, 20));
      return sent.flatMap((x) => (x.t === "scores" ? x.boards.map((b) => b.boardId) : []));
    };
    expect(await boards("gone", "fine")).toEqual([0, 1, 2]);
    expect(await boards("gone", "gone")).toEqual([]);
    expect(await boards("refuses", "refuses")).toEqual([]);
    process.off("unhandledRejection", thrown);
    expect(thrown).not.toHaveBeenCalled();
  });
});
