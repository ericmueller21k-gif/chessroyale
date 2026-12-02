/**
 * HunChess AntiCheat's standard move record (Dec 2; the design: the director's brief `notes/briefs/anticheat-unify.md`, agreed with Eric):
 * every PvP mode's adapter turns its human moves or picks into these, so one scorer and one decision read every mode alike.
 *
 * A record is one person's move in one position, as the server's own judged numbers have it (never numbers a browser made up; the
 * page switches are the one exception, a fact only). Its skip flag says why it isn't evidence: a premove's time, a boss power, a Stockfish
 * token, a power-up, opening theory, and the positions no mode counts (the book, a forced or only move, a recapture, a game decided).
 * Who scored it: the devices agreeing, our residents' program, or the engine server. Crowd modes also carry the other people's picks in
 * the same position, so a find is measured against real people.
 */
import { skipReason, type FairMove, type SkipReason } from "./fairplay.ts";

/**
 * The modes AntiCheat reads (Eric, Dec 2: "a singular block that runs against all games"). A raid's picks are recorded as today (the
 * crowd's signals); solo boss battles and the tower keep the boss results guard (boss-guard.ts).
 */
export type AcMode = "1v1" | "crowd" | "raid" | "squads";

/** Why a move isn't evidence (null: it counts). `premove` only takes its time out of timing; the rest leave the move out. */
export type AcSkip = SkipReason | "theory" | "premove";

/** Who scored a move: both devices agreeing, our residents' program, or the engine server (the deep re-check, or a dispute). */
export type AcSource = "devices" | "residents" | "server";

/** One person's move in one position, as every mode's adapter makes it. */
export interface AcMove {
  /** The account, the mode, whether the game was ranked, and the game (a ranked game's id, or a lobby's code). */
  player: string;
  mode: AcMode;
  ranked: boolean;
  game: string;
  /** Plies played before it (0: White's first move); the position (FEN) when the mode keeps it; the move (UCI). */
  ply: number;
  fen?: string;
  move: string;
  /** The judged best move, what the move gave away against it (points of expected score, 0-100), its place among the scored moves. */
  best: string;
  loss: number;
  rank?: number;
  /** The mover's expected score after the best move (0-1); the nearest rival's loss (null: one move scored); moves near the best. */
  bestExp: number;
  gap: number | null;
  near: number;
  legal: number;
  recapture?: boolean;
  /** Thinking time (ms) and page switches during it (a fact only). */
  thinkMs: number;
  away: number;
  /** Their rating going in (null: not known). */
  rating: number | null;
  /** Why it isn't evidence (null: it counts). */
  skip: AcSkip | null;
  /** Who scored it. */
  by: AcSource;
  /** Maia's chances for a person at the game's level: [near the best, good] (1 v 1's human-move check; missing until priced). */
  human?: readonly [number, number];
  humanPlayed?: number;
  sound?: number;
  /** Crowd modes: the other people picking in this position (residents never in a real person's), those who found the best, their picks. */
  crowd?: { n: number; found: number; picks?: Readonly<Record<string, number>> };
}

/** One person's side of one game (or one crowd match), its records and what the scorer reads it against. */
export interface AcGame {
  player: string;
  mode: AcMode;
  ranked: boolean;
  game: string;
  /** When it ended. */
  at: number;
  moves: readonly AcMove[];
  /** Their hidden rating and deviation before it, and the level the human-move check reads it at (1 v 1; null or missing: not known). */
  rating: number | null;
  rd?: number | null;
  level?: number | null;
}

/** Counted moves: those no skip flag leaves out (a premove counts; only its time doesn't). */
export const acCounted = (moves: readonly AcMove[]): AcMove[] => moves.filter((m) => m.skip === null || m.skip === "premove");

/** The skip flag of a move as fair play's signals read it (core skipReason), a premove marked when nothing else leaves it out. */
export function acSkipOf(m: FairMove): AcSkip | null {
  return skipReason(m) ?? (m.premove ? "premove" : null);
}
