import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, JUDGES, modeSettings, mulberry32 } from "@chessroyale/core";
import { legalMoves, runJudgeJob, sanLineToUci, type EngineLike, type JudgeJob, type JudgeReport, type MoveScore, type Opening, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type ServerScoreRequest } from "../src/lobby.ts";
import { drawJudges } from "../src/judges.ts";

/**
 * PROBE (review/fable-online, finding 2): "many judges" trusts any two devices that send the same report (JUDGES.tolerance 0,
 * lobby.ts settleTask → accept "agreed"). Two accounts running the same modified app agree on anything. In a public 50 v 50 that bots
 * filled, the two are the only devices, so they judge every round, their own picks included, with the engine server up and never asked.
 * The harness is judges.test.ts's (same fakes: `truth` is the honest engine).
 */
const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const line = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7", "c4"]);
const library: Opening[] = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, eco: "C95", name: `Opening ${i}`, family: `Family ${i}`, unusual: false, moves: line, namedPlies: 21, expected: Object.fromEntries(Array.from({ length: 22 }, (_, n) => [n, 0.5])) }));
const truth = (fen: string, m: string) => 0.3 + 0.4 * hash(fen + m);
const honest: EngineLike = {
  topMoves: async (fen, n) => legalMoves(fen).map((move) => ({ move, expected: truth(fen, move) })).sort((a, b) => b.expected - a.expected).slice(0, n),
  scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
  scoreMovesAt: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: truth(fen, move) })),
};
/** The modified app, the same on both accounts: the pair's pick is scored far above everything else, so nothing is a close call. */
const lie = (own: string) => (r: JudgeReport): JudgeReport => {
  const fix = (list: MoveScore[]) => list.map((m) => ({ ...m, expected: m.move === own ? 0.99 : Math.min(m.expected, 0.2) }));
  return { ...r, top: fix(r.top), extra: fix(r.extra) };
};

type Msg = ServerMessage;

describe("probe: two accounts that agree", () => {
  it("a pair's agreed lie about its own pick doesn't stand unchecked in a ranked, bot-filled 50 v 50", async () => {
    let now = 1_000_000;
    const inbox = new Map<string, Msg[]>();
    const serverAsks: ServerScoreRequest[] = [];
    const make = (seed: number) =>
      new LobbyCore(
        newLobbyRecord("JUDGE", now),
        { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), { ...msg, now } as Msg]), judges: JUDGES, judgeRng: mulberry32(3), serverEngine: true, serverScore: (req) => void serverAsks.push(req) },
        library,
        mulberry32(seed),
        { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: false }), stageRounds: [], roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0 },
      );
    let core = make(1);
    const last = <T extends Msg["t"]>(id: string, t: T) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as Extract<Msg, { t: T }> | undefined;
    // Two people (the pair), bots in the other 98 seats; a seed that puts both on White, as judges.test.ts's begin() does.
    for (let seed = 1; ; seed++) {
      core = make(seed);
      inbox.clear();
      for (const i of [1, 2]) {
        core.connect(undefined, `P${i}`, "phone");
        core.message(`p${i}`, { t: "speed", nps: 300_000 });
      }
      core.message("p1", { t: "start" });
      for (let i = 0; i < 40 && core.record.phase !== "play"; i++) {
        now += 1000;
        while (core.nextAlarm && core.nextAlarm <= now) core.alarm();
      }
      if (core.save().runner!.state.players.every((p) => p.isBot || p.colour === "w")) break;
      expect(seed).toBeLessThan(2000);
    }
    const round = last("p1", "round")!;
    const fen = round.board!.fen;
    // Both pick the worst move on the board.
    const worst = legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b))[0]!;
    const best = Math.max(...legalMoves(fen).map((m) => truth(fen, m)));
    for (const id of ["p1", "p2"]) core.message(id, { t: "pick", key: round.key, move: worst });
    expect(core.record.phase).toBe("scoring");
    expect(Object.values(core.record.judges!.tasks!)[0]!.judges.sort()).toEqual(["p1", "p2"]);
    for (const id of ["p1", "p2"]) {
      const m = last(id, "judge")!;
      for (const job of m.jobs as JudgeJob[]) core.message(id, { t: "judged", key: m.key, id: job.id, report: lie(worst)(await runJudgeJob(honest, job)) });
    }
    const rev = last("p1", "reveal")!;
    const mine = rev.picks.find((p) => p.playerId === "p1")!;
    const trueLoss = (best - truth(fen, worst)) * 100;
    console.log(`true loss of the pair's pick: ${trueLoss.toFixed(1)} points; loss the lobby used: ${mine.loss}; engine server asked ${serverAsks.length} times; judges' stats ${JSON.stringify(core.record.judges!.stats)}; unvouched: ${core.record.unvouched ?? "no"}`);
    // What an outsider expects: the lobby noticed, or at least didn't use the pair's number as the truth.
    expect(Math.abs((mine.loss ?? 0) - trueLoss), "the pick's loss is the engine's, not the pair's").toBeLessThan(1.5);
  });

  it("how often a pair that claims the top speed judges together among honest phones (the claim is the device's own word)", () => {
    const rng = mulberry32(11);
    // Two colluders claiming JUDGES.maxNps beside 8 honest phones at 300k nodes/s, all "phone" (the class is the device's own word too).
    const devices = [
      { id: "c1", nps: JUDGES.maxNps!, owner: "c1", kind: "phone" as const },
      { id: "c2", nps: JUDGES.maxNps!, owner: "c2", kind: "phone" as const },
      ...Array.from({ length: 8 }, (_, i) => ({ id: `h${i}`, nps: 300_000, owner: `h${i}`, kind: "phone" as const })),
    ];
    let both = 0;
    let either = 0;
    const N = 5000;
    for (let i = 0; i < N; i++) {
      const two = drawJudges(rng, devices, 2, JUDGES);
      const n = two.filter((j) => j.startsWith("c")).length;
      if (n === 2) both++;
      if (n >= 1) either++;
    }
    console.log(`2 colluders among 10 devices: both judge ${((100 * both) / N).toFixed(1)}% of jobs, at least one ${((100 * either) / N).toFixed(1)}%`);
    // An honest pair of 10 equal devices would judge together 1 job in 45 (2.2%).
    expect(both / N, "claiming a speed buys no more than an honest device's share of jobs").toBeLessThan(0.05);
  });
});
