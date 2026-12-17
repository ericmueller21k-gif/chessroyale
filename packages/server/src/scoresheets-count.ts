import { START_FEN, etchMove, etchMoves, type BoardRound } from "@chessroyale/chess";
import type { SquadsEvent, SquadsMatch } from "@chessroyale/chess/squads";
import { addMove, emptyStats, gameEtchings, gameStats, type EtchCounts, type GameStats } from "@chessroyale/core";

/**
 * Scoresheets' counting from the server's own record of a game (Dec 17; core scoresheets.ts, the chess package's etchMoves): what each
 * player's own moves added to each kind of etching. Never a device's word.
 *
 *   - A 1 v 1 (ranked from the queue, a Weekly Cup game): each side's moves from the start, and a win (`duelCounts`).
 *   - A crowd's match (50 v 50, an online raid, Classic): as each round is played, each person whose pick was the move played has it
 *     added to their stats (`noteCrowdRound`, kept on the lobby's record); at their result, a win and a boss beaten (lobby-do.ts).
 *   - Squads: as each half is played, each person whose move it was (a relay's player, a pair's pick that played, a vote's voters for the
 *     move played; never a timeout's move) has it added (`noteSquadsHalf`, kept on the lobby's record); at their reward, a win (1st).
 */

/** What a finished 1 v 1 added for each side: its moves read from the start, its result. */
export function duelCounts(g: { moves: readonly string[]; result: string }): Record<"w" | "b", Record<string, EtchCounts>> {
  const read = etchMoves(START_FEN, g.moves);
  const side = (c: "w" | "b") =>
    gameEtchings(
      gameStats(
        read.filter((m) => m.color === c).map((m) => m.move),
        { won: g.result === (c === "w" ? "1-0" : "0-1") },
      ),
    );
  return { w: side("w"), b: side("b") };
}

/**
 * A crowd's round, into the stats of each person whose pick was the move played (`stats`, by player id; `people`: who's a person, never a
 * bot). Not a move the crowd didn't pick: the God King's (`king`), one played for nobody in time (`flag`, a timeout's), or one he took
 * back (`lastStand`). One read of the move a round, however many picked it. Answers whether anyone's stats changed (the lobby then stores
 * them, under their own key: lobby-do.ts).
 */
export function noteCrowdRound(stats: Record<string, GameStats>, boards: readonly BoardRound[], people: (id: string) => boolean): boolean {
  let added = false;
  for (const b of boards) {
    if (b.king || b.flag || b.lastStand || b.timeoutNo) continue;
    const played = b.result.playedMove;
    if (played) added = credit(stats, b.fenBefore, played, b.result.players.filter((p) => p.move === played && people(p.playerId)).map((p) => p.playerId)) || added;
  }
  return added;
}

/** A move read once for everyone it's credited to. Answers whether it was credited to anyone. */
function credit(stats: Record<string, GameStats>, fenBefore: string | undefined, move: string, who: readonly string[]): boolean {
  if (!fenBefore || !who.length) return false;
  let read: ReturnType<typeof etchMove> = null;
  try {
    read = etchMove(fenBefore, move);
  } catch {
    read = null;
  }
  if (!read) return false;
  for (const id of who) addMove((stats[id] ??= emptyStats()), read.move);
  return true;
}

/**
 * A Squads half, into the stats of each person whose move it was (`before`: the match as the half began, its boards' positions before the
 * half's moves; `people`: who's a person). A relay's player when they didn't miss; a pair's players whose pick played (both when they
 * picked the same); a vote's players who voted for the move played (not a timeout's). A move forced by the rules is nobody's.
 */
export function noteSquadsHalf(stats: Record<string, GameStats>, before: Pick<SquadsMatch, "boards">, events: readonly SquadsEvent[], people: (id: string) => boolean): void {
  for (const e of events) {
    const fen = e.kind === "relay" || e.kind === "pair" || e.kind === "vote" ? before.boards[e.board]?.fen : undefined;
    if (e.kind === "relay" && !e.missed && !e.anyMove) credit(stats, fen, e.move, people(e.player) ? [e.player] : []);
    if (e.kind === "pair") credit(stats, fen, e.move, e.players.filter((p, i) => !e.missed[i] && !e.anyMove?.[i] && e.picks[i] === e.move && people(p)));
    if (e.kind === "vote" && !e.random && !e.anyMove) credit(stats, fen, e.move, e.players.filter((p, i) => e.picks[i] === e.move && people(p)));
  }
}
