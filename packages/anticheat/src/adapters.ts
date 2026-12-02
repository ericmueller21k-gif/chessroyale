/**
 * HunChess AntiCheat's adapters (Dec 2): each mode's own moves or picks in, the standard record out (record.ts), so one scorer and one
 * decision read every mode. Ranked 1 v 1: a checked side of a game (the devices', our residents' program's or the deep check's numbers,
 * priced by Maia). 50 v 50 and raids: a round's picks, measured against the other real people picking in the same position (the lobby's
 * noteFair calls `crowdPicks`). Squads: a half's picks with the judge's numbers from other parties' devices (server squads-fair.ts
 * `fairMoveOf` calls `squadsPick`; docs/decisions/2026-12-02-squads-fairplay.md). The read side for both: `crowdGame`.
 */
import { FAIRPLAY } from "@chessroyale/core";
import { duelSkip, type DuelGameInput, type DuelMove, type DuelSource } from "./duel-fairplay.ts";
import { foundBest, type FairMove } from "./fairplay.ts";
import { acSkipOf, type AcGame, type AcMode, type AcMove, type AcSource } from "./record.ts";

// ---------------- Ranked 1 v 1 ----------------

const SOURCE: Record<DuelSource, AcSource> = { devices: "devices", resident: "residents", server: "server" };
const DUEL_SOURCE: Record<AcSource, DuelSource> = { devices: "devices", residents: "resident", server: "server" };

/** One checked 1 v 1 move as the standard record. */
function duelMove(player: string, game: string, rating: number | null, by: AcSource, m: DuelMove): AcMove {
  return {
    player,
    mode: "1v1",
    ranked: true,
    game,
    ply: m.ply,
    move: m.move,
    best: m.best,
    loss: m.loss,
    rank: m.rank,
    bestExp: m.bestExp,
    gap: m.gap,
    near: m.near,
    legal: m.legal,
    ...(m.recapture ? { recapture: true } : {}),
    thinkMs: m.thinkMs,
    away: m.away ?? 0,
    rating,
    // (Theory plies are never asked for nor kept, chess theory.ts: a 1 v 1 side holds only the moves after it.)
    skip: duelSkip(m),
    by,
    ...(m.human ? { human: m.human } : {}),
    ...(m.humanPlayed !== undefined ? { humanPlayed: m.humanPlayed } : {}),
    ...(m.sound !== undefined ? { sound: m.sound } : {}),
  };
}

/** A record's 1 v 1 move back as 1 v 1's scorer reads it. */
function asDuelMove(m: AcMove): DuelMove {
  return {
    ply: m.ply,
    move: m.move,
    best: m.best,
    loss: m.loss,
    rank: m.rank ?? 1,
    bestExp: m.bestExp,
    gap: m.gap,
    near: m.near,
    legal: m.legal,
    ...(m.recapture ? { recapture: true } : {}),
    thinkMs: m.thinkMs,
    ...(m.sound !== undefined ? { sound: m.sound } : {}),
    ...(m.human ? { human: m.human } : {}),
    ...(m.humanPlayed !== undefined ? { humanPlayed: m.humanPlayed } : {}),
    ...(m.away ? { away: m.away } : {}),
  };
}

/** A 1 v 1 side as the standard record: its moves, its deep check's, and what its scorer reads them against. */
export interface AcDuelGame extends AcGame {
  mode: "1v1";
  /** The deep check's read of the same side (the full network on our residents' host), priced. */
  deep?: readonly AcMove[];
  /** 1 v 1's own facts the level reads (DuelGameInput's): the result, the opponent, the climb, past Maia's range, lies. */
  duel: Pick<DuelGameInput, "score" | "opp" | "anchor" | "above" | "disputed" | "caused" | "oppId">;
}

/** The 1 v 1 adapter: one player's checked side of one ranked game as the standard record. */
export function duelGame(player: string, g: DuelGameInput): AcDuelGame {
  const by = SOURCE[g.source];
  const game = g.id ?? "";
  const { score, opp, anchor, above, disputed, caused, oppId } = g;
  const facts = Object.fromEntries(Object.entries({ score, opp, anchor, above, disputed, caused, oppId }).filter(([, v]) => v !== undefined));
  return {
    player,
    mode: "1v1",
    ranked: true,
    game,
    at: g.at,
    moves: g.moves.map((m) => duelMove(player, game, g.rating, by, m)),
    ...(g.deep ? { deep: g.deep.map((m) => duelMove(player, game, g.rating, "residents", m)) } : {}),
    rating: g.rating,
    ...(g.rd !== undefined ? { rd: g.rd } : {}),
    ...(g.level !== undefined ? { level: g.level } : {}),
    duel: facts as AcDuelGame["duel"],
  };
}

/** A 1 v 1 record back as 1 v 1's scorer (duelLevel) reads it: every number it had. */
export function asDuelInput(g: AcDuelGame): DuelGameInput {
  return {
    at: g.at,
    moves: g.moves.map(asDuelMove),
    source: DUEL_SOURCE[g.moves[0]?.by ?? "devices"],
    ...(g.deep ? { deep: g.deep.map(asDuelMove) } : {}),
    score: g.duel.score ?? null,
    rating: g.rating,
    opp: g.duel.opp ?? null,
    ...(g.game ? { id: g.game } : {}),
    ...(g.rd !== undefined ? { rd: g.rd } : {}),
    ...(g.level !== undefined ? { level: g.level } : {}),
    ...(g.duel.anchor !== undefined ? { anchor: g.duel.anchor } : {}),
    ...(g.duel.above !== undefined ? { above: g.duel.above } : {}),
    ...(g.duel.disputed !== undefined ? { disputed: g.duel.disputed } : {}),
    ...(g.duel.caused !== undefined ? { caused: g.duel.caused } : {}),
    ...(g.duel.oppId !== undefined ? { oppId: g.duel.oppId } : {}),
  };
}

// ---------------- 50 v 50 and raids: a round's picks ----------------

/** One board of a crowd round, as the lobby has it after the round is judged. */
export interface CrowdBoard {
  /** The position before the round's move, and its legal moves' count. */
  fenBefore: string;
  legal: number;
  /** The round's judged moves, best first (the judges' or the engine server's), and the engine's own where a boss's judge changed them. */
  scored: readonly { move: string; expected: number; loss: number }[];
  fairScored?: readonly { move: string; expected: number; loss: number }[];
  /** A boss power touched the turn (never counted). */
  power?: boolean;
  /** The last move played on this board (a recapture's square), or null. */
  last: string | null;
  /** Every seat's pick on the board, with the round's loss for it. */
  players: readonly { playerId: string; move: string | null; loss: number | null; usedPowerUp?: boolean }[];
}

/** What the lobby knows of one person's pick this round (round.picks): think time, page switches, a premove the server held ahead. */
export interface CrowdPickFacts {
  thinkMs?: number;
  away?: number;
  premove?: boolean;
}

/**
 * The crowd adapter (the lobby's noteFair, rebuilt onto AntiCheat): each person's pick this round as fair play's stored move, measured
 * against the other real people picking in the same position. `people`: the round's people not practicing (practice players are never
 * recorded); `residents`: those of them who are residents (in a resident's own crowd, never in a real person's: the review's m4). Anyone
 * who used a power-up is in nobody's crowd. Returns each person's moves, in board order.
 */
export function crowdPicks(boards: readonly CrowdBoard[], people: ReadonlySet<string>, residents: ReadonlySet<string>, picks: Readonly<Record<string, CrowdPickFacts | undefined>>): Map<string, FairMove[]> {
  const sig = FAIRPLAY.signals;
  const out = new Map<string, FairMove[]>();
  for (const b of boards) {
    const picked = b.players.filter((p) => people.has(p.playerId) && p.move && p.loss !== null);
    // (The round's numbers, or the engine's own where a boss's judge changed them: `fairScored`.)
    const scored = b.fairScored ?? b.scored;
    const fairLoss = b.fairScored ? new Map(b.fairScored.map((x) => [x.move, x.loss])) : null;
    const lossOf = (p: { move: string | null; loss: number | null }) => fairLoss?.get(p.move!) ?? p.loss!;
    if (!picked.length || !scored.length) continue;
    const best = scored[0]!;
    const near = scored.filter((x) => x.loss <= sig.nearPoints).length;
    const [, side, , , , full] = b.fenBefore.split(" ");
    const ply = (Math.max(1, Number(full) || 1) - 1) * 2 + (side === "b" ? 1 : 0);
    const everyone = picked.filter((p) => !p.usedPowerUp);
    const real = everyone.filter((o) => !residents.has(o.playerId));
    const tallyOf = (crowd: typeof everyone) => {
      const tally = new Map<string, number>();
      for (const o of crowd) tally.set(o.move!, (tally.get(o.move!) ?? 0) + 1);
      return tally;
    };
    const [everyoneTally, realTally] = [tallyOf(everyone), tallyOf(real)];
    for (const p of picked) {
      const resident = residents.has(p.playerId);
      const [crowd, tally] = resident ? [everyone, everyoneTally] : [real, realTally];
      const others = crowd.filter((o) => o.playerId !== p.playerId);
      // What the others picked, the most picked few (the crowd's rate for any move, read later).
      const mine = crowd.includes(p) ? p.move! : null;
      const top = Object.fromEntries(
        [...tally.entries()]
          .map(([m, n]) => [m, n - (m === mine ? 1 : 0)] as const)
          .filter(([, n]) => n > 0)
          .sort((x, y) => y[1] - x[1])
          .slice(0, 6),
      );
      const pick = picks[p.playerId];
      const move: FairMove = {
        ply,
        fen: b.fenBefore,
        move: p.move!,
        best: best.move,
        loss: Math.round(lossOf(p) * 100) / 100,
        bestExp: Math.round(best.expected * 1000) / 1000,
        near,
        gap: scored.length > 1 ? Math.round(scored[1]!.loss * 100) / 100 : null,
        crowd: others.length,
        crowdFound: others.filter((o) => lossOf(o) <= sig.foundLoss).length,
        picks: top,
        thinkMs: pick?.thinkMs ?? 0,
        away: pick?.away ?? 0,
        ...(pick?.premove ? { premove: true } : {}),
        legal: b.legal,
        top: scored.slice(0, FAIRPLAY.deep.candidates).map((x) => x.move),
        ...(p.usedPowerUp ? { powerUp: true } : {}),
        ...(b.power ? { power: true } : {}),
        ...(b.last && best.move.slice(2, 4) === b.last.slice(2, 4) ? { recapture: true } : {}),
      };
      const list = out.get(p.playerId);
      if (list) list.push(move);
      else out.set(p.playerId, [move]);
    }
  }
  return out;
}

// ---------------- Squads: a half's picks ----------------

/** A Squads board's position this half, as the recording has it (server squads-fair.ts FairBoard, its legal moves counted). */
export interface SquadsPickBoard {
  fen: string;
  legal: number;
  /** The move played before this position (recaptures); null at the board's start. */
  last: string | null;
  /** Blocks took some legal moves away this half (as a boss power's turn: never counted). */
  power?: true;
  /** Every person's pick on the board this half (the board's best is the highest of the judge's best and these). */
  picks: readonly { move: string }[];
}

/** One person's Squads pick: think time, a Stockfish token's lines on their screen, a teammate's same pick made first. */
export interface SquadsPickFacts {
  move: string;
  thinkMs: number;
  engineToken?: true;
  teammate?: true;
}

const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;

/**
 * The Squads adapter (the recording job's, #1129, moved in): a pick as fair play records it, once the judge's numbers are in. `top`: the
 * board's top moves (the mover's expected score after each); `after`: each pick outside them that was scored. As 50 v 50's: the best is
 * the highest of the judge's best and the board's picks, every scored move's loss in points from it. A pick outside the top moves with no
 * score of its own is below every top move, so the lowest of them is a lower bound on its loss (the review's M1); it's recorded only when
 * that bound is a miss, since a top list that flat (or short) can't tell a miss from a find. No crowd: teammates see each other's picks.
 * Null: not recorded.
 */
export function squadsPick(b: SquadsPickBoard, pick: SquadsPickFacts, top: readonly { move: string; expected: number }[], after: Readonly<Record<string, number>>): FairMove | null {
  if (!top.length) return null;
  const expectedAfter = new Map(top.map((m) => [m.move, m.expected] as const));
  for (const [move, e] of Object.entries(after)) if (!expectedAfter.has(move)) expectedAfter.set(move, e);
  const bound = !expectedAfter.has(pick.move);
  const mine = expectedAfter.get(pick.move) ?? Math.min(...top.map((m) => m.expected));
  const picks = b.picks.flatMap((p) => (expectedAfter.has(p.move) ? [expectedAfter.get(p.move)!] : []));
  const high = Math.max(...top.map((m) => m.expected), ...picks);
  const scored = [...expectedAfter]
    .map(([move, expected]) => ({ move, expected, loss: Math.max(0, (high - expected) * 100) }))
    .sort((x, y) => y.expected - x.expected);
  const best = scored[0]!;
  const loss = round(Math.max(0, (high - mine) * 100), 2);
  if (bound && foundBest({ loss })) return null;
  const [, side, , , , full] = b.fen.split(" ");
  return {
    ply: (Math.max(1, Number(full) || 1) - 1) * 2 + (side === "b" ? 1 : 0),
    fen: b.fen,
    move: pick.move,
    best: best.move,
    loss,
    bestExp: round(best.expected, 3),
    near: scored.filter((x) => x.loss <= FAIRPLAY.signals.nearPoints).length,
    gap: scored.length > 1 ? round(scored[1]!.loss, 2) : null,
    crowd: 0,
    crowdFound: 0,
    thinkMs: Math.round(pick.thinkMs),
    away: 0,
    legal: b.legal,
    top: scored.slice(0, FAIRPLAY.deep.candidates).map((x) => x.move),
    ...(pick.engineToken ? { engineToken: true } : {}),
    ...(pick.teammate ? { teammate: true } : {}),
    ...(b.power ? { power: true } : {}),
    ...(b.last && best.move.slice(2, 4) === b.last.slice(2, 4) ? { recapture: true } : {}),
  };
}

/** One stored crowd pick as the standard record (the judges' numbers; the deep re-check's, when it searched it, are the server's). */
function crowdMove(player: string, mode: AcMode, ranked: boolean, game: string, rating: number | null, m: FairMove): AcMove {
  return {
    player,
    mode,
    ranked,
    game,
    ply: m.ply,
    fen: m.fen,
    move: m.move,
    best: m.deep?.best ?? m.best,
    loss: m.deep?.loss ?? m.loss,
    ...(m.deep ? { rank: m.deep.rank } : {}),
    bestExp: m.bestExp,
    gap: m.gap,
    near: m.near,
    legal: m.legal,
    ...(m.recapture ? { recapture: true } : {}),
    thinkMs: m.thinkMs,
    away: m.away,
    rating,
    skip: acSkipOf(m),
    by: m.deep ? "server" : "devices",
    crowd: { n: m.crowd, found: m.crowdFound, ...(m.picks ? { picks: m.picks } : {}) },
  };
}

/** The crowd adapter's read side: one player's stored picks of one match (50 v 50, a raid, Squads) as the standard record. */
export function crowdGame(player: string, mode: Exclude<AcMode, "1v1">, ranked: boolean, game: string, at: number, rating: number | null, moves: readonly FairMove[]): AcGame {
  return { player, mode, ranked, game, at, moves: moves.map((m) => crowdMove(player, mode, ranked, game, rating, m)), rating };
}
