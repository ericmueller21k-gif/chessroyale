import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { judgedBoard, legalMoves, runJudgeJob, type BoardScore, type ClientMessage, type EngineLike, type JudgeJob, type ScoreJob, type UciEngine } from "@chessroyale/chess";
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

describe("the searches a round's score takes, made while players think (Dec 31: a 50 v 50's move waited 1 to 3 s for them after the last pick)", () => {
  const rules = { botCandidateMoves: 8, botRandomMoveChance: 0.9, botPowerUpLoss: 15 };
  const bots = Array.from({ length: 12 }, (_, i) => ({ id: `bot${i}`, skill: 3, powerUps: 0 }));
  /** This device through a round up to the bots' picks, every search it was asked for listed. */
  async function round(plan: object, engines = 2) {
    const searched: string[] = [];
    const one = (n: number): EngineLike => {
      const e = engine();
      return {
        topMoves: (fen, k) => (searched.push(`${n} top`), e.topMoves(fen, k)),
        scoreMoves: (fen, moves) => (searched.push(`${n} moves`), e.scoreMoves(fen, moves)),
        scoreMovesAt: (fen, moves, nodes) => (searched.push(`${n} deep`), e.scoreMovesAt!(fen, moves, nodes)),
      };
    };
    const pool = Array.from({ length: engines }, (_, n) => one(n) as unknown as UciEngine);
    const m = new NetMatch("TEST", "Ann", async () => pool) as unknown as {
      key: string;
      send: (msg: ClientMessage) => void;
      prefetch: (fens: string[]) => void;
      planBots: (plan: object) => Promise<void>;
      judge: (key: string, jobs: JudgeJob[]) => Promise<void>;
      hostScore: (key: string, jobs: ScoreJob[]) => Promise<void>;
    };
    const sent: ClientMessage[] = [];
    m.send = (msg) => sent.push(msg);
    m.key = "k";
    m.prefetch([FEN]);
    await m.planBots({ key: "k", fen: FEN, bots, ...plan });
    await new Promise((r) => setTimeout(r, 5));
    const picks = (sent.find((x) => x.t === "botPlan") as Extract<ClientMessage, { t: "botPlan" }>).picks;
    return { m, sent, searched, picks };
  }

  it("a judge has nothing left to search when the people's picks are ones already looked at, and says what it would have", async () => {
    const { m, sent, searched, picks } = await round({ seed: 7, rules });
    expect(searched).toEqual(["0 top", "1 moves"]);
    const j: JudgeJob = { id: "k/0", fen: FEN, picks: [FIRST, picks.bot0!].sort(), bots: bots.map(({ skill, powerUps }) => ({ skill, powerUps })), seed: 7, rules };
    await m.judge("k", [j]);
    expect(searched).toHaveLength(2);
    const said = (sent.find((x) => x.t === "judged") as Extract<ClientMessage, { t: "judged" }>).report;
    expect(said).toEqual(await runJudgeJob(engine(), j));
  });

  it("the host alike, its re-check of the close calls too", async () => {
    const { m, sent, searched, picks } = await round({});
    const before = searched.length;
    expect(searched[0]).toBe("0 top");
    expect(searched.slice(1).every((s) => s.startsWith("1 "))).toBe(true);
    const cold = { m: new NetMatch("TEST", "Ann", async () => [engine() as unknown as UciEngine]) as unknown as typeof m, sent: [] as ClientMessage[] };
    cold.m.send = (msg) => cold.sent.push(msg);
    const j: ScoreJob = { boardId: 0, fen: FEN, humanPicks: { a: picks.bot0! }, bots, botPlan: picks };
    await m.hostScore("k", [j]);
    await cold.m.hostScore("k", [j]);
    expect(searched).toHaveLength(before);
    const board = (list: ClientMessage[]) => ({ ...(list.find((x) => x.t === "scores") as Extract<ClientMessage, { t: "scores" }>).boards[0]!, botThinkMs: 0 });
    expect(board(sent)).toEqual(board(cold.sent));
  });

  it("a pick nobody looked at is searched as before, on the first engine; a device with one engine searches nothing early", async () => {
    const { m, searched, picks } = await round({ seed: 7, rules });
    const other = legalMoves(FEN).slice(8).find((mv) => !Object.values(picks).includes(mv))!;
    const before = searched.length;
    await m.judge("k", [{ id: "k/0", fen: FEN, picks: [other], bots: bots.map(({ skill, powerUps }) => ({ skill, powerUps })), seed: 7, rules }]);
    expect(searched.slice(before)).toEqual(["0 moves"]);
    expect((await round({ seed: 7, rules }, 1)).searched).toEqual(["0 top"]);
  });
});
