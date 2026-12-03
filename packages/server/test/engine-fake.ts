// The engine server as the lobby meets it, for every judges test and sim (the delta review 3 of #1194, M1). Four rounds of fakes answered
// any number of moves, while the container (engine/server.mjs) answers 400 to more than ENGINE_SERVER.movesMax, and so a request over 8
// went unseen in every test and sim. Here a lobby's request (ServerScoreRequest) goes through lobby-do.ts serve's own split (judges.ts
// judgeGroups and mergeGroups, as engine.ts serverJudgeAt uses them), and each group to a container holding the real rule: more than
// movesMax moves is rejected (its 400). Every judges test, judges-ring.ts, the boss checks' tests and the judges' sims answer through it.
import { ENGINE_SERVER } from "@chessroyale/core";
import type { MoveScore } from "@chessroyale/chess";
import { judgeGroups, mergeGroups } from "../src/judges.ts";
import type { ServerScoreRequest } from "../src/lobby.ts";

/** How the engine server answers: honestly, not at all (no answer in time, an error), refused for the day's budget, or rejected (a 400). */
export type ServerMode = "honest" | "none" | "refused" | "rejected";
/** A move's expected score in a position, as the fake container's Stockfish gives it. */
export type Score = (fen: string, move: string) => number;
/** One request the fake served: its id, its moves, and the groups the container was sent. */
export interface Served {
  id: string;
  moves: number;
  groups: number[];
}

/** One search on the container: each move scored, or null past its limit (as containerScore reads its 400). */
export function containerAnswer(fen: string, group: readonly string[], score: Score): MoveScore[] | null {
  const unique = [...new Set(group)];
  if (!unique.length || unique.length > ENGINE_SERVER.movesMax) return null;
  return unique.map((move) => ({ move, expected: score(fen, move) }));
}

/** What lobby-do.ts serve hands the lobby for `req`, the container scoring with `score`: its groups searched and merged. */
export function serverAnswer(req: Pick<ServerScoreRequest, "fen" | "moves">, score: Score): MoveScore[] | null {
  const groups = judgeGroups(req.moves);
  return mergeGroups(groups[0]?.[0], groups.map((g) => containerAnswer(req.fen, g, score)));
}

/** serverAnswer with a real engine's search for each group (a sim's Stockfish): the same split, the same rule. */
export async function serverAnswerAsync(req: Pick<ServerScoreRequest, "fen" | "moves">, search: (fen: string, group: string[]) => Promise<MoveScore[]>): Promise<MoveScore[] | null> {
  const groups = judgeGroups(req.moves);
  const answers: (MoveScore[] | null)[] = [];
  for (const g of groups) answers.push(g.length > ENGINE_SERVER.movesMax ? null : await search(req.fen, g));
  return mergeGroups(groups[0]?.[0], answers);
}

/** The lobby's side of an answer (LobbyCore.serverScored, or anything shaped like it). */
interface Scored {
  serverScored(id: string, moves: MoveScore[] | null, refused?: boolean, rejected?: boolean): void;
}

/**
 * Answers every request in `asks` (emptied first, so answers that ask again wait for the next call) as lobby-do.ts serve does: `mode` for
 * all, or per request. A request the split can't make fit (none can) is rejected, as the container's 400. Returns what it served.
 */
export function serveAll(core: Scored, asks: ServerScoreRequest[], score: Score, mode: ServerMode | ((req: ServerScoreRequest) => ServerMode) = "honest"): Served[] {
  const out: Served[] = [];
  for (const req of asks.splice(0)) {
    const m = typeof mode === "function" ? mode(req) : mode;
    const groups = judgeGroups(req.moves);
    out.push({ id: req.id, moves: new Set(req.moves).size, groups: groups.map((g) => g.length) });
    if (m !== "honest") core.serverScored(req.id, null, m === "refused", m === "rejected");
    else {
      const moves = serverAnswer(req, score);
      core.serverScored(req.id, moves, false, !moves);
    }
  }
  return out;
}
