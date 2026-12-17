import { SQUADS, TIMEOUT_MOVE, timeoutRandom, type SquadsClock, type SquadsSettings } from "@chessroyale/core";
import { START_FEN, fenAfter } from "../rules.ts";
import { timeoutMove } from "../timeout-move.ts";
import { pickOpenings, usableAt, type Opening } from "../openings.ts";
import {
  boardPoints,
  colourToMove,
  decideByMaterial,
  newSquadsBoard,
  otherSide,
  playOnBoard,
  sideOf,
  type BoardResult,
  type BoardStart,
  type Colour,
  type Side,
  type SquadsBoard,
} from "./board.ts";
import { allowedMoves, checkBlock, isBlocked, liftBlocks, type BlockError, type BlockLift, type BlockPiece, type SquadsBlock } from "./blocks.ts";
import { ROUND_FORMAT, coin, squadsRng, type Squad, type SquadsFormat, type SquadsRound } from "./lobby.ts";
import { boardCoins, brilliantCandidate, captureCoins, capturedPiece, itemCounts, type BrilliantCandidate, type CapturePiece, type CoinWhy, type ItemCounts } from "./mercenary.ts";
import { movesSinceLastPlayed, pairSchedule, relaySeat } from "./schedule.ts";
import type { TokenUse, TokenVerdict } from "./tokens.ts";
import { defaultClock, modeOf, upgradeClock, type SquadsMode, type SquadsRules } from "./votes.ts";

/**
 * One Squads match between two squads, in its round's format: Relay (round 1), Pairs (round 2) or the majority vote
 * (the final), or the Armageddon board after a drawn final. Pure and replayable: every random draw comes from the
 * match's seed and the decision's name (`squadsRng`). No engine: legal moves and mate in one come from chess.js; only
 * the silent safety cap and the test-only "Next round" fall back on material; a same-move token's refund weighs the
 * judge's top moves, given as data (`settleTokenUse`).
 *
 * Squads v2 (Eric, Oct 12): Pairs partners may pick the same move while their squad has a token (it plays, a token
 * burns, the judge may refund it); in every round a squad may block one move of the other squad's on a board before
 * its own move there (`placeBlock`; blocks.ts), paid from its block bank for the match; the final is a majority vote of
 * the whole squad.
 *
 * The clocks are the squads' team clocks: one bank per squad for the whole tournament (`Squad.bankMs`), brought into
 * the match (`banks`) and carried out of it (`settleTeamClocks`). A match is played in turns of two halves: every
 * board's White move, then every board's Black move (in the final, the White squad's move, then the Black squad's).
 * In each half the server collects choices (`choose`, `lockIn`) until everyone has locked in or the deadlines pass,
 * then `resolveHalf` plays the half with each player's thinking time:
 * - Each move being thought about drains its squad's bank past the free seconds (`delayMs`): a Relay mover, a pair
 *   (the slower picker), the final's squad (its slowest picker). Placing a block is thinking time too: the move's
 *   time runs to the block if that came later. Two of a squad's moves being thought about at once drain it twice as
 *   fast.
 * - While the bank is above zero, the time control's cap on a move (`capMs`) bounds it; if the bank runs out during
 *   the half, every move of that squad still being thought about is cut off. At zero it's sudden death: each move
 *   within the free seconds. A move not made in time is a missed action: the timeout move (safe, never a strong one). No flag falls.
 * - Each move made in time earns the increment (`incrementMs`), credited to the bank after the half, as on a chess
 *   clock: a quick move earns time back, and a squad in sudden death that keeps making its moves in time lives on it.
 * - Move replay (Eric, Nov 5): a move on a board the rotation brings its player back to gets more free seconds,
 *   `replayMsPerMove` for each move played there since they last played it (`Duty.freeMs`), replay shown or not.
 */

/** A squad in a match: its id and its players' ids in seat order. */
export interface Lineup {
  squadId: number;
  seats: readonly string[];
}

export interface MatchResult {
  /** The winning side; null only for a drawn final (Armageddon decides). */
  winner: Side | null;
  points: readonly [number, number];
  /**
   * clinch: passed half the points with boards still going (on 3 boards, 2 of 3); boards: won on points with every
   * board finished; black_draws: level on points, more boards drawn as Black (rounds 1 and 2, Nov 5); time: level on
   * those too, more team bank left; coin: level on all three; armageddon: the Armageddon board; admin: the test-only
   * "Next round".
   */
  how: "clinch" | "boards" | "black_draws" | "time" | "coin" | "armageddon" | "admin";
  /** Each side's team bank left (ms), when it came to a tie. */
  timeLeft?: readonly [number, number];
  /** Each side's drawn boards as Black, when they decided a tie. */
  blackDraws?: readonly [number, number];
}

export interface SquadsMatch {
  /** Names the match for its random draws: "r0m2" (round 1, match 3), "r2m0-armageddon". */
  key: string;
  seed: number;
  round: SquadsRound;
  format: SquadsFormat;
  sides: readonly [Lineup, Lineup];
  boards: readonly SquadsBoard[];
  /** The turn being played (from 0) and its half: "w" (White moves) or "b". */
  turn: number;
  half: Colour;
  /** One board where Black has draw odds and White more time (fixed clocks, not the team banks). */
  armageddon: boolean;
  /** Each side's team bank (ms); 0 is sudden death. */
  banks: readonly [number, number];
  /** Free time every move before a bank drains (ms); in sudden death, the time to make each move. */
  delayMs: number;
  /** Credited to a squad's bank after each move it made in time (ms). */
  incrementMs: number;
  /** The time control's cap on one move while a squad's bank lasts (ms; Time chips push a move's later). */
  capMs: number;
  /**
   * Move replay (Eric, Nov 5): more free time on a move for each move played on its board since its player last played
   * there, when they come back to it (ms a move; `Duty.freeMs`). 0 in a match stored before it (its clock never changes).
   */
  replayMsPerMove: number;
  /** The silent safety cap, in moves per side. */
  safetyMoves: number;
  /** Each side's same-move tokens left (Pairs only; null in other formats). */
  tokens: readonly [number, number] | null;
  /** Each side's block bank left (blocks being placed this half are paid from it when the half is played). */
  blockBanks: readonly [number, number];
  /** Blocks in effect this half: these moves of the side to move can't be played on those boards. */
  blocks: readonly SquadsBlock[];
  /** Every same-move token burned this match, and the judge's verdict once it's in (the post-match breakdown). */
  tokenLog: readonly TokenUse[];
  /** Classic (no blocks, no coins) or Mercenary (coins earned as "coins" events; items from the shop). */
  mode: SquadsMode;
  /** Mercenary: what each side brought from the shop (null in Classic, or before the kit is in). */
  kit: readonly [ItemCounts, ItemCounts] | null;
  /** Mercenary: each side's Stockfish tokens and shields left in this match (from its kit). */
  stockfish: readonly [number, number];
  shields: readonly [number, number];
  /** Mercenary: each side's Time chips in this match (all its squad holds); what's left goes back to its wallet after. */
  chips: readonly [number, number];
  /** Every Stockfish token used this match: whose lines, where (fair play leaves those moves out). */
  assists: readonly AssistUse[];
  /** Mercenary: coins each side has earned in this match so far (its wallet holds the tournament's). */
  coins: readonly [number, number];
  /**
   * The timeout limit (TIMEOUT_MOVE.safeAllowed; Eric, Dec 3), this match so far: each player's missed moves, picks and votes
   * (`misses`), and each squad's final votes nobody picked (`voteTimeouts`). Past safeAllowed, the timeout move played for one is a
   * legal move at random. Unset (none yet, or a match stored before it): none.
   */
  misses?: Readonly<Record<string, number>>;
  voteTimeouts?: readonly [number, number];
  result: MatchResult | null;
}

/**
 * A Stockfish token used (Mercenary): who used it, on which board in which half, the position, and whose screens showed
 * the lines (the user; in the final the whole squad). Their choices there were made with the engine's moves on screen:
 * sanctioned help, never fair-play evidence, never a brilliant move.
 */
export interface AssistUse {
  turn: number;
  half: Colour;
  board: number;
  side: Side;
  by: string;
  fen: string;
  shownTo: readonly string[];
}

/**
 * A match stored by an earlier version (a lobby in play across a deploy) in today's shape, so the rules and the views
 * never read a missing field or a gone item:
 * - from before the modes: Classic, with none of Mercenary's fields;
 * - from before the Breather was taken out (Oct 13): its kit without the breather, and no per-side free seconds
 *   (`delays`): a squad that brought one plays on with the match's own free seconds;
 * - from before the Time chip (Oct 13): no chips (a time coin bought then is already in its bank);
 * - from before the time controls (Oct 13): no cap of its own: the one ceiling every option had then
 *   (`legacyCapSeconds`), so a match in play keeps its clock's numbers;
 * - from before move replay (Nov 5): no extra free seconds (`replayMsPerMove` 0).
 */
export function upgradeMatch(m: SquadsMatch, s: SquadsSettings = SQUADS): SquadsMatch {
  const old = m as Partial<SquadsMatch> & SquadsMatch & { delays?: unknown };
  const kitOk = !old.kit || old.kit.every((k) => !("breather" in k) && !("time" in k));
  if (old.mode && old.stockfish && old.shields && old.chips && old.assists && old.coins && old.kit !== undefined && kitOk && !("delays" in old) && typeof old.capMs === "number" && typeof old.replayMsPerMove === "number") return m;
  const { delays: _gone, ...rest } = old;
  return {
    ...rest,
    capMs: typeof old.capMs === "number" ? old.capMs : s.legacyCapSeconds * 1000,
    // (From before move replay, Nov 5: no extra free time, so its clock stays the one it started on.)
    replayMsPerMove: typeof old.replayMsPerMove === "number" ? old.replayMsPerMove : 0,
    mode: old.mode ?? "classic",
    kit: old.kit ? [itemCounts(old.kit[0]), itemCounts(old.kit[1])] : null,
    stockfish: old.stockfish ?? [0, 0],
    shields: old.shields ?? [0, 0],
    chips: old.chips ?? [0, 0],
    assists: old.assists ?? [],
    coins: old.coins ?? [0, 0],
  };
}

// ---- Starting positions ----

export const STANDARD_START: BoardStart = { fen: START_FEN, openingId: null };

/** An opening from the library as a board's start, `openingMoves` moves per side in (White to move). */
export function openingStart(o: Opening, s: SquadsSettings = SQUADS): BoardStart {
  return { fen: fenAfter(o.moves.slice(0, 2 * s.openingMoves)), openingId: o.id };
}

/**
 * The library lines a Squads board can start from: usable at `openingMoves` and not leaving the side to move in check
 * (Eric, Nov 25: no forced first move, e.g. the Steinitz Gambit's 4...Qh4+).
 */
export function squadsOpenings(library: readonly Opening[], s: SquadsSettings = SQUADS): Opening[] {
  const plies = 2 * s.openingMoves;
  return library.filter((o) => usableAt(o, plies, s.openingBalance));
}

/** `count` different balanced openings (classic lines, distinct families where the library allows), none starting in check. */
export function drawOpenings(library: readonly Opening[], count: number, rng: () => number, s: SquadsSettings = SQUADS): BoardStart[] {
  const picked = pickOpenings(rng, squadsOpenings(library, s), { classic: count, unusual: 0 }, 2 * s.openingMoves, s.openingBalance);
  if (picked.length < count) throw new Error("Not enough openings in the library");
  return picked.slice(0, count).map((o) => openingStart(o, s));
}

/** What a lobby decided before round 1: its seed, the votes' rules, and its one opening (Start: "same opening"). */
export interface SquadsPlan {
  seed: number;
  rules: SquadsRules;
  start: BoardStart | null;
}

/** The lobby's plan: with "same opening", the one opening every board starts from is drawn now. */
export function planLobby(seed: number, rules: SquadsRules, library: readonly Opening[], s: SquadsSettings = SQUADS): SquadsPlan {
  return { seed, rules, start: rules.start === "same" ? drawOpenings(library, 1, squadsRng(seed, "lobby-opening"), s)[0]! : null };
}

/**
 * Each board's start and White side for a match of `boards` boards. Side 0 is White on boards 1 and 3, side 1 on
 * boards 2 and 4 (so every Relay player alternates colors turn by turn; in Pairs each squad is White on one board).
 * Random openings: each opening is played on two boards, colors swapped (boards 1-2, 3-4). One board (the final):
 * a coin gives White.
 */
export function matchStarts(plan: SquadsPlan, key: string, boards: number, library: readonly Opening[], s: SquadsSettings = SQUADS): { starts: BoardStart[]; whites: Side[] } {
  const whites: Side[] = boards === 1 ? [coin(squadsRng(plan.seed, key, "white"))] : Array.from({ length: boards }, (_, k) => (k % 2) as Side);
  const rule = plan.rules.start;
  if (rule === "standard") return { starts: Array(boards).fill(STANDARD_START), whites };
  if (rule === "same") return { starts: Array(boards).fill(plan.start ?? STANDARD_START), whites };
  const openings = drawOpenings(library, Math.ceil(boards / 2), squadsRng(plan.seed, key, "openings"), s);
  return { starts: Array.from({ length: boards }, (_, k) => openings[k >> 1]!), whites };
}

export interface MatchSetup {
  key: string;
  seed: number;
  round: SquadsRound;
  format: SquadsFormat;
  sides: readonly [Lineup, Lineup];
  starts: readonly BoardStart[];
  whites: readonly Side[];
  /** Each side's team bank coming in (ms), the free time a move and the increment (ms). */
  banksMs: readonly [number, number];
  delayMs: number;
  incrementMs: number;
  /** The cap on one move while a bank lasts (ms); default the default Clock option's. */
  capMs?: number;
  /** Move replay's extra free time a move missed (ms); default SQUADS.replaySecondsPerMove. */
  replayMsPerMove?: number;
  armageddon?: boolean;
  /** Each side's block bank coming in (Armageddon: what the final left); default the bank for a match. */
  blockBanks?: readonly [number, number];
  /** Classic (the default) or Mercenary. */
  mode?: SquadsMode;
  /** Armageddon after a drawn final carries the final's items on: its tokens, shields, chips and kit. */
  stockfish?: readonly [number, number];
  shields?: readonly [number, number];
  chips?: readonly [number, number];
  kit?: readonly [ItemCounts, ItemCounts] | null;
}

export function createSquadsMatch(o: MatchSetup, s: SquadsSettings = SQUADS): SquadsMatch {
  if (o.starts.length !== o.whites.length || !o.starts.length) throw new Error("One start and one White side per board");
  for (const st of o.starts) if (colourToMove(st) !== "w") throw new Error("Every board starts with White to move");
  return {
    mode: o.mode ?? "classic",
    kit: o.kit ?? null,
    stockfish: o.stockfish ? [o.stockfish[0], o.stockfish[1]] : [0, 0],
    shields: o.shields ? [o.shields[0], o.shields[1]] : [0, 0],
    chips: o.chips ? [o.chips[0], o.chips[1]] : [0, 0],
    assists: [],
    coins: [0, 0],
    key: o.key,
    seed: o.seed,
    round: o.round,
    format: o.format,
    sides: o.sides,
    boards: o.starts.map((st, k) => newSquadsBoard(k, st, o.whites[k]!)),
    turn: 0,
    half: "w",
    armageddon: !!o.armageddon,
    banks: [Math.max(0, o.banksMs[0]), Math.max(0, o.banksMs[1])],
    delayMs: o.delayMs,
    incrementMs: o.incrementMs,
    capMs: o.capMs ?? defaultClock(s).capSeconds * 1000,
    replayMsPerMove: o.replayMsPerMove ?? Math.round(s.replaySecondsPerMove * 1000),
    safetyMoves: s.safetyCap,
    tokens: o.format === "pairs" && !o.armageddon ? [s.tokens.perMatch, s.tokens.perMatch] : null,
    blockBanks: o.blockBanks ? [o.blockBanks[0], o.blockBanks[1]] : [s.blocks.bankPerMatch, s.blocks.bankPerMatch],
    blocks: [],
    tokenLog: [],
    result: null,
  };
}

/** A squad's lineup: its id and players in seat order. */
export const lineupOf = (sq: Squad): Lineup => ({ squadId: sq.id, seats: sq.players.map((p) => p.id) });

// ---- Team clocks across the tournament ----

/** Every squad's team bank at the start of the tournament, from the voted Clock option. */
export function startTeamClocks(squads: readonly Squad[], clock: Pick<SquadsClock, "bankSeconds">): Squad[] {
  return squads.map((sq) => ({ ...sq, bankMs: clock.bankSeconds * 1000 }));
}

/** After a match, its squads carry what's left of their banks into the next round (Armageddon's fixed clocks aside). */
export function settleTeamClocks(squads: readonly Squad[], m: SquadsMatch): Squad[] {
  if (m.armageddon) return [...squads];
  return squads.map((sq) => {
    const side = m.sides.findIndex((l) => l.squadId === sq.id);
    return side < 0 ? sq : { ...sq, bankMs: m.banks[side as Side] };
  });
}

/** What every player sees beside each squad's name: its bank, and whether it's in sudden death. */
export interface TeamClock {
  squadId: number;
  bankMs: number;
  suddenDeath: boolean;
}

/** Every squad's team clock in the lobby (between matches, or for squads not playing). */
export function teamClocks(squads: readonly Squad[]): TeamClock[] {
  return squads.map((sq) => ({ squadId: sq.id, bankMs: sq.bankMs, suddenDeath: sq.bankMs <= 0 }));
}

/** The two squads' clocks in a match, as they stand (live during the match). */
export function matchClocks(m: SquadsMatch): [TeamClock, TeamClock] {
  const one = (side: Side): TeamClock => ({ squadId: m.sides[side].squadId, bankMs: m.banks[side], suddenDeath: m.banks[side] <= 0 });
  return [one(0), one(1)];
}

/**
 * A bracket match ready to play: round 1 Relay on 3 boards (Nov 5; 4 before), round 2 Pairs on 2, the final on 1. Each squad brings its
 * team bank, topped up if this is a later round (it advanced). Classic has no blocks (a block bank of 0); Mercenary the
 * bank for a match, and the items each squad bought come in as its kit (`applyKit`) when the match starts.
 */
export function planMatch(plan: SquadsPlan, round: SquadsRound, index: number, squads: readonly [Squad, Squad], library: readonly Opening[], s: SquadsSettings = SQUADS): SquadsMatch {
  const format = ROUND_FORMAT[round];
  const key = `r${round}m${index}`;
  const { starts, whites } = matchStarts(plan, key, s.boards[format], library, s);
  // (A lobby stored before the time controls: its clock's own numbers and the ceiling it had then.)
  const c = upgradeClock(plan.rules.clock, s);
  const topUp = round > 0 ? c.topUpSeconds * 1000 : 0;
  const mode = modeOf(plan.rules);
  const bank = mode === "classic" ? 0 : s.blocks.bankPerMatch;
  return createSquadsMatch(
    {
      key,
      seed: plan.seed,
      round,
      format,
      sides: [lineupOf(squads[0]), lineupOf(squads[1])],
      starts,
      whites,
      banksMs: [squads[0].bankMs + topUp, squads[1].bankMs + topUp],
      delayMs: c.delaySeconds * 1000,
      incrementMs: c.incrementSeconds * 1000,
      capMs: c.capSeconds * 1000,
      blockBanks: [bank, bank],
      mode,
    },
    s,
  );
}

/**
 * Mercenary: each side's kit (what its squad bought for this match) comes in as the match starts: block points into
 * its block bank, its Stockfish tokens and shields (used here or lost), and its Time chips (all it holds, `kit.chip`;
 * what's left goes back after). Once, before the first half (a match whose kit is in keeps it).
 */
export function applyKits(m: SquadsMatch, kits: readonly [ItemCounts, ItemCounts], s: SquadsSettings = SQUADS): SquadsMatch {
  if (m.mode !== "mercenary" || m.kit !== null || m.turn !== 0 || m.half !== "w" || m.result) return m;
  const c = s.mercenary;
  const per = <T>(f: (k: ItemCounts, side: Side) => T): [T, T] => [f(kits[0], 0), f(kits[1], 1)];
  return {
    ...m,
    kit: [itemCounts(kits[0]), itemCounts(kits[1])],
    blockBanks: per((k, side) => m.blockBanks[side] + k.blocks * c.blockPoints),
    stockfish: per((k) => k.stockfish),
    shields: per((k) => k.shield),
    chips: per((k) => k.chip),
  };
}

// ---- Who acts this half ----

export type Role = "move" | "pick";

export interface Duty {
  board: number;
  side: Side;
  role: Role;
  /** One player (a Relay move), two (a pair's picks) or the whole squad (the final's vote). */
  players: readonly string[];
  /**
   * How long they have (ms): the time control's cap on a move; in sudden death (the squad's bank at zero), the free
   * seconds (`freeMs`). (A bank running out during the half cuts its moves off sooner: see `resolveHalf`. Time chips: later.)
   */
  deadlineMs: number;
  /**
   * The move's free time (ms) before its squad's bank drains: the match's free seconds, and with move replay (Eric,
   * Nov 5) `replayMsPerMove` more for each move in `replay`'s largest (a pair shares one move's time).
   */
  freeMs: number;
  /** Each of `players` (in order): the moves played on this board since they last played it, coming back to it (else 0). */
  replay: readonly number[];
}

export interface HalfDuties {
  duties: Duty[];
  /** Whoever's turn it would be on a finished board: they sit this half out (and scout). */
  scouts: Duty[];
  /** Boards whose side to move has only one move it may play (a block counted): it plays itself (Pairs and the final). */
  forced: number[];
}

/** The blocks in effect on a board this half: the moves the side to move can't play there. */
export const blocksOn = (m: Pick<SquadsMatch, "blocks">, board: number): string[] => m.blocks.filter((b) => b.board === board).map((b) => b.move);

/** The moves the side to move may play on a board this half: every legal move but the blocked ones. */
export const movesAllowed = (m: Pick<SquadsMatch, "blocks" | "boards">, board: number): readonly string[] => allowedMoves(m.boards[board]!.fen, blocksOn(m, board));

const seatsOf = (m: SquadsMatch, side: Side, seats: readonly number[]) => seats.map((i) => m.sides[side].seats[i]!);

/**
 * A duty on a board for these seats: its players, each one's moves to replay (coming back to the board: Eric, Nov 5),
 * its free time (the match's free seconds, and `replayMsPerMove` for each of the most moves missed) and its deadline
 * (the cap while the bank lasts; in sudden death the free time).
 */
function dutyFor(m: SquadsMatch, b: SquadsBoard, side: Side, role: Role, seats: readonly number[]): Duty {
  const black = m.half === "b";
  const size = m.sides[side].seats.length;
  const replay = m.armageddon ? seats.map(() => 0) : seats.map((seat) => movesSinceLastPlayed(m.format, m.boards.length, seat, b.id, m.turn, black, b.moves.length, side, size));
  const freeMs = m.delayMs + Math.max(0, ...replay) * (m.replayMsPerMove ?? 0);
  return { board: b.id, side, role, players: seatsOf(m, side, seats), deadlineMs: m.banks[side] > 0 ? m.capMs : freeMs, freeMs, replay };
}

/** Who acts in the half being played, board by board, and their deadlines. */
export function halfDuties(m: SquadsMatch, s: SquadsSettings = SQUADS): HalfDuties {
  const out: HalfDuties = { duties: [], scouts: [], forced: [] };
  if (m.result) return out;
  const n = m.boards.length;
  for (const b of m.boards) {
    const side = sideOf(b, m.half);
    if (m.format === "relay") {
      // (On 3 boards the ring, a seat's place in it fixed; on 4, a match stored before Nov 5, one board along a turn.)
      const duty = dutyFor(m, b, side, "move", [relaySeat(n, b.id, m.turn, m.sides[side].seats.length, side)]);
      (b.result ? out.scouts : out.duties).push(duty);
      continue;
    }
    if (m.format === "pairs") {
      const [slot0, slot1] = pairSchedule(m.turn);
      const duty = dutyFor(m, b, side, "pick", n === 1 ? slot0 : b.id === 0 ? slot0 : slot1);
      if (b.result) out.scouts.push(duty);
      else if (movesAllowed(m, b.id).length === 1) out.forced.push(b.id);
      else out.duties.push(duty);
      continue;
    }
    // The final: the whole squad to move votes.
    if (b.result) continue;
    if (movesAllowed(m, b.id).length === 1) {
      out.forced.push(b.id);
      continue;
    }
    out.duties.push(dutyFor(m, b, side, "pick", m.sides[side].seats.map((_, i) => i)));
  }
  return out;
}

/** A player's duty this half, and their partner (Pairs), if any; in the final, `team` is the rest of the squad. */
export function dutyOf(m: SquadsMatch, playerId: string, s: SquadsSettings = SQUADS): { duty: Duty; partner: string | null; team: string[] } | null {
  for (const duty of halfDuties(m, s).duties) {
    const i = duty.players.indexOf(playerId);
    if (i < 0) continue;
    const team = duty.players.filter((p) => p !== playerId);
    return { duty, partner: duty.players.length === 2 ? team[0]! : null, team };
  }
  return null;
}

// ---- Choices during a half ----

/** A block placed this half: by whom, on which board, the move, and when (ms after the half began: thinking time). */
export interface PlacedBlock {
  board: number;
  by: string;
  move: string;
  at: number;
}

/** A Stockfish token used this half (Mercenary): by whom, on which board, when (ms after the half began). */
export interface PlacedAssist {
  board: number;
  by: string;
  at: number;
}

/** A Time chip tapped this half (Mercenary): by whom, on which board (their move there), when (ms after the half began). */
export interface PlacedChip {
  board: number;
  by: string;
  at: number;
}

/** What players have chosen so far this half (a move or a pick), who has locked in, the blocks placed, tokens used. */
export interface HalfInputs {
  choices: Readonly<Record<string, string>>;
  locked: Readonly<Record<string, boolean>>;
  blocks: readonly PlacedBlock[];
  /** Stockfish tokens used this half (Mercenary; missing: none). */
  assists?: readonly PlacedAssist[];
  /** Time chips tapped this half (Mercenary; missing: none). */
  chips?: readonly PlacedChip[];
}

export const NO_INPUTS: HalfInputs = { choices: {}, locked: {}, blocks: [] };

/** blocked: a block in effect takes that move away this half; no_tokens: your partner's move, and no same-move token left. */
export type ChoiceError = "match_over" | "no_duty" | "illegal" | "blocked" | "no_tokens" | "already_moved";

/**
 * A player chooses during the half. Relay: their move (made once, locked at once). Pairs and the final: a pick, which
 * can change until the half ends (a change unlocks it). Pairs: your partner's move only while your squad has a
 * same-move token. Never a move a block takes away.
 */
export function choose(m: SquadsMatch, inputs: HalfInputs, playerId: string, move: string, s: SquadsSettings = SQUADS): { inputs: HalfInputs } | { error: ChoiceError } {
  if (m.result) return { error: "match_over" };
  const d = dutyOf(m, playerId, s);
  if (!d) return { error: "no_duty" };
  const legal = allowedMoves(m.boards[d.duty.board]!.fen, null);
  if (!legal.includes(move)) return { error: "illegal" };
  if (isBlocked(move, blocksOn(m, d.duty.board))) return { error: "blocked" };
  if (d.duty.role === "move") {
    if (inputs.choices[playerId]) return { error: "already_moved" };
    return { inputs: { ...inputs, choices: { ...inputs.choices, [playerId]: move }, locked: { ...inputs.locked, [playerId]: true } } };
  }
  if (m.format === "pairs" && d.partner && inputs.choices[d.partner] === move && tokensLeft(m, d.duty.side) <= 0) return { error: "no_tokens" };
  return { inputs: { ...inputs, choices: { ...inputs.choices, [playerId]: move }, locked: { ...inputs.locked, [playerId]: false } } };
}

/** A side's same-move tokens left (0 outside Pairs). */
export const tokensLeft = (m: Pick<SquadsMatch, "tokens">, side: Side): number => m.tokens?.[side] ?? 0;

/** A side's block bank now: the match's, less the blocks it has placed this half (paid at once). */
export function blockBankNow(m: Pick<SquadsMatch, "blockBanks" | "boards" | "half">, inputs: Pick<HalfInputs, "blocks">, side: Side, s: SquadsSettings = SQUADS): number {
  let bank = m.blockBanks[side];
  for (const b of inputs.blocks) {
    const board = m.boards[b.board];
    if (!board || sideOf(board, m.half) !== side) continue;
    const c = checkBlock(board.fen, m.half === "w" ? "b" : "w", b.move, s);
    if ("cost" in c) bank -= c.cost;
  }
  return bank;
}

/**
 * A player blocks one move of the other squad on their board this half (blocks.ts), paid at once from the squad's
 * block bank: as many a turn as the bank allows (or `blocks.maxPerTurn`), each a different move, none taken back. Any
 * of the squad's players with a duty on that board may place one, before the squad's move there is settled: in Relay
 * before the move is made, in Pairs and the final while any of them hasn't locked in. `at` is when (ms after the half
 * began): it counts as thinking time.
 */
export function placeBlock(m: SquadsMatch, inputs: HalfInputs, playerId: string, board: number, move: string, at: number, s: SquadsSettings = SQUADS): { inputs: HalfInputs; block: SquadsBlock } | { error: BlockError } {
  if (m.result) return { error: "match_over" };
  const d = dutyOf(m, playerId, s);
  if (!d || d.duty.board !== board) return { error: "no_duty" };
  if (d.duty.role === "move" && inputs.choices[playerId]) return { error: "already_moved" };
  if (d.duty.players.every((p) => inputs.locked[p])) return { error: "locked" };
  const here = inputs.blocks.filter((b) => b.board === board);
  if (here.some((b) => b.move === move) || (s.blocks.maxPerTurn !== null && here.length >= s.blocks.maxPerTurn)) return { error: "block_taken" };
  const fen = m.boards[board]!.fen;
  const c = checkBlock(fen, m.half === "w" ? "b" : "w", move, s);
  if ("error" in c) return c;
  if (blockBankNow(m, inputs, d.duty.side, s) < c.cost) return { error: "bank" };
  const placed: PlacedBlock = { board, by: playerId, move, at: Math.max(0, at) };
  return { inputs: { ...inputs, blocks: [...inputs.blocks, placed] }, block: { board, side: d.duty.side, by: playerId, move, piece: c.piece, cost: c.cost } };
}

/** The blocks placed this half, as everyone sees them (blocks are public: both squads and spectators). */
export function placedBlocks(m: SquadsMatch, inputs: Pick<HalfInputs, "blocks">, s: SquadsSettings = SQUADS): SquadsBlock[] {
  return inputs.blocks.flatMap((b) => {
    const board = m.boards[b.board];
    if (!board) return [];
    const c = checkBlock(board.fen, m.half === "w" ? "b" : "w", b.move, s);
    return "cost" in c ? [{ board: b.board, side: sideOf(board, m.half), by: b.by, move: b.move, piece: c.piece, cost: c.cost }] : [];
  });
}

/** A side's Stockfish tokens now: the match's, less those its players have used this half. */
export function stockfishNow(m: Pick<SquadsMatch, "stockfish" | "boards" | "half">, inputs: Pick<HalfInputs, "assists">, side: Side): number {
  const used = (inputs.assists ?? []).filter((a) => {
    const board = m.boards[a.board];
    return !!board && sideOf(board, m.half) === side;
  }).length;
  return m.stockfish[side] - used;
}

/** Who sees a Stockfish token's lines: the one who used it, or in the final the whole squad voting (Eric). */
export const assistShownTo = (format: SquadsFormat, duty: Pick<Duty, "players">, by: string): string[] => (format === "final" ? [...duty.players] : [by]);

/** no_tokens: none left; shown: already on your screen this half (yours, or in the final your squad's). */
export type AssistError = "match_over" | "no_duty" | "already_moved" | "locked" | "no_tokens" | "shown";

/**
 * A player uses one of their squad's Stockfish tokens (Mercenary) on their own decision this half: their Relay move
 * before it's made, their pick or vote before they lock in. Paid at once. It shows their own top moves in this position
 * (their side to move; never the other squad's moves) to them, or in the final to the whole squad: one a half is
 * enough there, and one a player a half anywhere. `at`: ms after the half began.
 */
export function useStockfish(m: SquadsMatch, inputs: HalfInputs, playerId: string, at: number, s: SquadsSettings = SQUADS): { inputs: HalfInputs; use: AssistUse } | { error: AssistError } {
  if (m.result) return { error: "match_over" };
  const d = dutyOf(m, playerId, s);
  if (!d) return { error: "no_duty" };
  if (d.duty.role === "move" && inputs.choices[playerId]) return { error: "already_moved" };
  if (inputs.locked[playerId]) return { error: "locked" };
  const here = (inputs.assists ?? []).filter((a) => a.board === d.duty.board);
  if (here.some((a) => a.by === playerId || (m.format === "final" && d.duty.players.includes(a.by)))) return { error: "shown" };
  if (stockfishNow(m, inputs, d.duty.side) <= 0) return { error: "no_tokens" };
  const placed: PlacedAssist = { board: d.duty.board, by: playerId, at: Math.max(0, at) };
  const use: AssistUse = { turn: m.turn, half: m.half, board: d.duty.board, side: d.duty.side, by: playerId, fen: m.boards[d.duty.board]!.fen, shownTo: assistShownTo(m.format, d.duty, playerId) };
  return { inputs: { ...inputs, assists: [...(inputs.assists ?? []), placed] }, use };
}

/** The Stockfish tokens used this half, as everyone sees them (who used one is public; the lines are only on their screens). */
export function placedAssists(m: SquadsMatch, inputs: Pick<HalfInputs, "assists">, s: SquadsSettings = SQUADS): AssistUse[] {
  const duties = halfDuties(m, s).duties;
  return (inputs.assists ?? []).flatMap((a) => {
    const d = duties.find((x) => x.board === a.board && x.players.includes(a.by));
    if (!d) return [];
    return [{ turn: m.turn, half: m.half, board: a.board, side: d.side, by: a.by, fen: m.boards[a.board]!.fen, shownTo: assistShownTo(m.format, d, a.by) }];
  });
}

/**
 * Whether a player's choice on a board in a half was made with a Stockfish token's lines on their screen (sanctioned
 * engine help: fair play never counts it, and it's never brilliant).
 */
export const isAssisted = (m: Pick<SquadsMatch, "assists">, playerId: string, turn: number, half: Colour, board: number): boolean =>
  m.assists.some((a) => a.turn === turn && a.half === half && a.board === board && a.shownTo.includes(playerId));

// ---- Time chips (Mercenary) ----

/** The Time chips tapped on a board's move this half. */
export const chipsOn = (inputs: Pick<HalfInputs, "chips">, board: number): number => (inputs.chips ?? []).filter((c) => c.board === board).length;

/** A side's Time chips now: the match's, less those its players have tapped this half. */
export function chipsNow(m: Pick<SquadsMatch, "chips" | "boards" | "half">, inputs: Pick<HalfInputs, "chips">, side: Side): number {
  const used = (inputs.chips ?? []).filter((c) => {
    const board = m.boards[c.board];
    return !!board && sideOf(board, m.half) === side;
  }).length;
  return (m.chips?.[side] ?? 0) - used;
}

/** A move's deadline this half (ms after the half began): the duty's, `chipSeconds` later for each Time chip on it. */
export const dutyDeadline = (inputs: Pick<HalfInputs, "chips">, duty: Pick<Duty, "board" | "deadlineMs">, s: SquadsSettings = SQUADS): number =>
  duty.deadlineMs + chipsOn(inputs, duty.board) * s.mercenary.chipSeconds * 1000;

/**
 * When a move's Time chips hold its squad's bank still (ms after the half began): each chip `chipMs`, from when it was
 * tapped (not before the free seconds are over), or straight after the one before it if that one's still running.
 * Sorted, never overlapping.
 */
export function chipWindows(taps: readonly number[], delayMs: number, chipMs: number): [number, number][] {
  const out: [number, number][] = [];
  for (const at of [...taps].sort((a, b) => a - b)) {
    const start = Math.max(at, delayMs);
    const last = out[out.length - 1];
    if (last && start <= last[1]) last[1] += chipMs;
    else out.push([start, start + chipMs]);
  }
  return out;
}

/** A board's chip windows this half (`freeMs`: its move's free time, the duty's; default the match's free seconds). */
export const chipWindowsOn = (m: Pick<SquadsMatch, "delayMs">, inputs: Pick<HalfInputs, "chips">, board: number, s: SquadsSettings = SQUADS, freeMs: number = m.delayMs): [number, number][] =>
  chipWindows((inputs.chips ?? []).filter((c) => c.board === board).map((c) => c.at), freeMs, s.mercenary.chipSeconds * 1000);

/**
 * A squad's bank over a half: its moves, each ending at `end` (ms after the half began) and holding the bank still in
 * its chip `windows`, drain it together, each past its own `free` time (default `delayMs`: move replay gives a move
 * coming back to its board more). When it runs out (Infinity: it lasts) and what they drained.
 */
export function bankTimeline(moves: readonly { end: number; free?: number; windows?: readonly (readonly [number, number])[] }[], delayMs: number, bankMs: number): { out: number; drained: number } {
  const freeOf = (mv: { free?: number }) => mv.free ?? delayMs;
  const first = moves.length ? Math.min(...moves.map(freeOf)) : delayMs;
  const points = new Set<number>([first]);
  for (const mv of moves) {
    points.add(freeOf(mv));
    if (Number.isFinite(mv.end)) points.add(mv.end);
    for (const [a, b] of mv.windows ?? []) {
      points.add(a);
      points.add(b);
    }
  }
  const ts = [...points].filter((t) => t >= first).sort((a, b) => a - b);
  let left = bankMs;
  let drained = 0;
  for (let i = 0; i + 1 < ts.length; i++) {
    const t0 = ts[i]!;
    const t1 = ts[i + 1]!;
    const mid = (t0 + t1) / 2;
    const rate = moves.filter((mv) => mid > freeOf(mv) && mid < mv.end && !(mv.windows ?? []).some(([a, b]) => mid > a && mid < b)).length;
    if (!rate) continue;
    const span = (t1 - t0) * rate;
    if (span >= left) return { out: t0 + left / rate, drained: drained + left };
    left -= span;
    drained += span;
  }
  return { out: Infinity, drained };
}

/**
 * When each of a side's moves this half is cut off (ms after the half began, by board): its deadline (the cap, or
 * the free seconds in sudden death, each Time chip on it later), or its squad's bank running out (never before the move's
 * own free time ends), unless a chip is holding the bank still for that move then (it runs to that chip's end). `ends`: when each move ended (made), or
 * its deadline if it's still being thought about. Also the bank's run-out time and what it drained.
 */
export function moveCutoffs(m: SquadsMatch, inputs: HalfInputs, side: Side, duties: readonly Duty[], ends: readonly number[], s: SquadsSettings = SQUADS): { cutoffs: Map<number, number>; out: number; drained: number } {
  const cutoffs = new Map<number, number>();
  const bank = m.banks[side];
  if (bank <= 0) {
    for (const d of duties) cutoffs.set(d.board, dutyDeadline(inputs, d, s));
    return { cutoffs, out: 0, drained: 0 };
  }
  const windows = duties.map((d) => chipWindowsOn(m, inputs, d.board, s, d.freeMs ?? m.delayMs));
  const t = bankTimeline(duties.map((d, i) => ({ end: ends[i]!, free: d.freeMs ?? m.delayMs, windows: windows[i] })), m.delayMs, bank);
  duties.forEach((d, i) => {
    // (Never inside the move's own free time: a teammate's move can drain the bank before it ends, and move replay makes free times
    // differ. The audit's item 17, Dec 6.)
    const at = Math.max(t.out, d.freeMs ?? m.delayMs);
    const holding = windows[i]!.find(([a, b]) => at >= a && at < b);
    const cut = t.out === Infinity ? Infinity : holding ? holding[1] : at;
    cutoffs.set(d.board, Math.min(dutyDeadline(inputs, d, s), cut));
  });
  return { cutoffs, ...t };
}

/**
 * When a move still being thought about is cut off, as things stand `nowMs` into the half (`thinkMs`: when each
 * player who's done chose): the other moves still going run to their deadlines (the soonest it could be).
 */
export function liveCutoff(m: SquadsMatch, inputs: HalfInputs, duty: Duty, thinkMs: Readonly<Record<string, number>> = {}, s: SquadsSettings = SQUADS): number {
  const mine = halfDuties(m, s).duties.filter((d) => d.side === duty.side);
  const ends = mine.map((d) => (d.players.every((p) => inputs.locked[p]) ? Math.max(0, ...d.players.map((p) => thinkMs[p] ?? 0)) : dutyDeadline(inputs, d, s)));
  return moveCutoffs(m, inputs, duty.side, mine, ends, s).cutoffs.get(duty.board) ?? dutyDeadline(inputs, duty, s);
}

/** no_chips: none left (or Classic); done: the move is made (everyone on it locked in); late: its time is up; stale: someone tapped first. */
export type ChipError = "match_over" | "no_duty" | "done" | "no_chips" | "late" | "stale";

/**
 * A player taps one of their squad's Time chips (Mercenary) on their own board's move this half, while it's being
 * thought about: `chipSeconds` more for that move only (its deadline later, the bank held still meanwhile; any of it
 * unused is lost). Any player with a duty on that board may (in Pairs both partners share it), and several chips can
 * go on one move. `seen`: how many the tapper saw on it already, so two teammates tapping at once spend one (the first
 * tap wins). `at`: ms after the half began; `thinkMs` as for `liveCutoff`.
 */
export function useChip(m: SquadsMatch, inputs: HalfInputs, playerId: string, at: number, seen: number, thinkMs: Readonly<Record<string, number>> = {}, s: SquadsSettings = SQUADS): { inputs: HalfInputs; chip: PlacedChip & { side: Side } } | { error: ChipError } {
  if (m.result) return { error: "match_over" };
  if (m.mode !== "mercenary") return { error: "no_chips" };
  const d = dutyOf(m, playerId, s);
  if (!d) return { error: "no_duty" };
  if (d.duty.role === "move" && inputs.choices[playerId]) return { error: "done" };
  if (d.duty.players.every((p) => inputs.locked[p])) return { error: "done" };
  if (seen !== chipsOn(inputs, d.duty.board)) return { error: "stale" };
  if (chipsNow(m, inputs, d.duty.side) <= 0) return { error: "no_chips" };
  const when = Math.max(0, at);
  if (when > liveCutoff(m, inputs, d.duty, thinkMs, s)) return { error: "late" };
  const placed: PlacedChip = { board: d.duty.board, by: playerId, at: when };
  return { inputs: { ...inputs, chips: [...(inputs.chips ?? []), placed] }, chip: { ...placed, side: d.duty.side } };
}

/** A player locks in their current choice (nothing to lock without one). */
export function lockIn(inputs: HalfInputs, playerId: string): HalfInputs {
  if (!inputs.choices[playerId] || inputs.locked[playerId]) return inputs;
  return { ...inputs, locked: { ...inputs.locked, [playerId]: true } };
}

/** Whether the half can be resolved before its deadlines: everyone with a duty has locked in. */
export function halfReady(m: SquadsMatch, inputs: HalfInputs, s: SquadsSettings = SQUADS): boolean {
  return halfDuties(m, s).duties.every((d) => d.players.every((p) => inputs.locked[p]));
}

/**
 * The choices a viewer sees live (a squad's member: their side; a spectator: null): only their own squad's, in every
 * round (the final: teammates' picks as they're made). Blocks are public (`placedBlocks`).
 */
export function visibleChoices(m: SquadsMatch, inputs: HalfInputs, viewer: Side | null, s: SquadsSettings = SQUADS): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of halfDuties(m, s).duties) {
    if (viewer !== d.side) continue;
    for (const p of d.players) if (inputs.choices[p]) out[p] = inputs.choices[p]!;
  }
  return out;
}

// ---- Playing a half ----

export type SquadsEvent =
  | {
      kind: "relay";
      turn: number;
      half: Colour;
      board: number;
      side: Side;
      player: string;
      move: string;
      missed: boolean;
      /** Missed past TIMEOUT_MOVE.safeAllowed times this match: the move played is a legal move at random (the timeout limit). */
      anyMove?: true;
      /** Mercenary: chosen with a Stockfish token's lines on screen. */
      assisted?: readonly string[];
    }
  | {
      kind: "pair";
      turn: number;
      half: Colour;
      board: number;
      side: Side;
      players: readonly string[];
      /** The two picks as played (a missed slot holds its timeout move); the same move twice when `same`. */
      picks: readonly [string, string];
      missed: readonly [boolean, boolean];
      /** A missed slot whose player is past TIMEOUT_MOVE.safeAllowed misses this match: a legal move at random (the timeout limit). */
      anyMove?: readonly [boolean, boolean];
      /** Both picked the same move: it played without a coin, and a token burned (`token`: its place in the log). */
      same: boolean;
      token: number | null;
      /** Which pick the coin played (null: the same move, no coin). */
      coin: 0 | 1 | null;
      move: string;
      /** Mercenary: the players who picked with a Stockfish token's lines on screen. */
      assisted?: readonly string[];
    }
  | {
      kind: "vote";
      turn: number;
      half: Colour;
      board: number;
      side: Side;
      players: readonly string[];
      /** Each player's pick as it counted (null: none in time, so it didn't count). */
      picks: readonly (string | null)[];
      /** Every move picked and its votes, most first. */
      tally: readonly { move: string; votes: number }[];
      /** The moves tied for the most votes (one: a clear winner). */
      tied: readonly string[];
      /** A tie: which of `tied` the coin played. */
      coin: number | null;
      /** Nobody picked: the timeout move played (the field's name is older than the rule). */
      random: boolean;
      /** Nobody picked, past TIMEOUT_MOVE.safeAllowed times this match for the squad: a legal move at random (the timeout limit). */
      anyMove?: true;
      move: string;
      /** Mercenary: the players who voted with a Stockfish token's lines on screen. */
      assisted?: readonly string[];
    }
  /**
   * A block placed this half, after the blocking side's move: in effect on the other side's next turn there ("on"),
   * canceled by the other squad's shield ("shielded": its points still spent), or lifted and refunded (why).
   */
  | { kind: "block"; turn: number; half: Colour; board: number; side: Side; by: string; move: string; piece: BlockPiece; cost: number; outcome: "on" | "shielded" | BlockLift }
  /**
   * Mercenary: coins a side earned (a capture, a board won, drawn or mated, the match won). `board` and `move`: where;
   * `piece`: the piece taken.
   */
  | { kind: "coins"; turn: number; half: Colour; side: Side; coins: number; why: CoinWhy; board: number | null; move?: string; piece?: CapturePiece }
  | { kind: "forced"; turn: number; half: Colour; board: number; side: Side; move: string }
  | { kind: "scout"; turn: number; half: Colour; board: number; side: Side; players: readonly string[] }
  /** A squad's team bank this half: how much its moves drained, what's left (after any increment), sudden death. */
  | { kind: "bank"; turn: number; half: Colour; side: Side; drainedMs: number; leftMs: number; suddenDeath: boolean }
  /** A squad's bank ran out and its increment didn't lift it: each of its moves must be made within the free seconds (until one does). */
  | { kind: "sudden_death"; turn: number; half: Colour; side: Side }
  | { kind: "board_end"; board: number; result: BoardResult }
  | { kind: "match_end"; result: MatchResult };

export interface HalfOutcome {
  match: SquadsMatch;
  events: SquadsEvent[];
  /** Tokens burned this half (indices into the match's `tokenLog`): each waits for the judge (`settleTokenUse`). */
  tokensUsed: number[];
  /** Players who acted, and who missed (for each player's record: `noteActions`). */
  acted: string[];
  missed: string[];
  /**
   * Of `missed`, those who weren't absent but out of time: in sudden death, or cut off when their squad's bank ran
   * out. (A slow move under pressure isn't a no-show: leave these out of the no-show streak if you like.)
   */
  timeouts: string[];
  /** Mercenary: moves played this half that could be brilliant, for the judge (`isBrilliant`). */
  brilliant: BrilliantCandidate[];
}

/** Plies played from the starting position, by the position's move number (an opening's moves count). */
export const plyOf = (fen: string): number => {
  const [, side, , , , full] = fen.split(" ");
  return (Math.max(1, Number(full) || 1) - 1) * 2 + (side === "b" ? 1 : 0);
};

/**
 * Plays the half being played, from the choices as they stand (everyone locked in, or the deadlines passed).
 * `thinkMs` is each player's thinking time up to their last choice; a player without one ran to their deadline.
 */
export function resolveHalf(m: SquadsMatch, inputs: HalfInputs, thinkMs: Readonly<Record<string, number>> = {}, s: SquadsSettings = SQUADS): HalfOutcome {
  if (m.result) throw new Error(`Match ${m.key} is over`);
  const duties = halfDuties(m, s);
  const placed = placedBlocks(m, inputs, s);
  // Stockfish tokens used this half: paid, and logged with whose screens showed the lines.
  const assistsNow = m.mode === "mercenary" ? placedAssists(m, inputs, s) : [];
  const stockfish: [number, number] = [m.stockfish[0], m.stockfish[1]];
  for (const a of assistsNow) stockfish[a.side] = Math.max(0, stockfish[a.side] - 1);
  const ctx: Ctx = {
    m,
    s,
    inputs,
    thinkMs,
    boards: [...m.boards],
    banks: [...m.banks],
    events: [],
    acted: [],
    missed: [],
    timeouts: [],
    cutoffs: new Map(),
    earned: [0, 0],
    tokens: m.tokens ? [m.tokens[0], m.tokens[1]] : null,
    tokenLog: [...m.tokenLog],
    tokensUsed: [],
    blockBanks: [m.blockBanks[0], m.blockBanks[1]],
    coins: [m.coins[0], m.coins[1]],
    shields: [m.shields[0], m.shields[1]],
    assistsNow,
    brilliant: [],
    misses: { ...m.misses },
    voteTimeouts: [m.voteTimeouts?.[0] ?? 0, m.voteTimeouts?.[1] ?? 0],
  };
  for (const side of [0, 1] as const) drainBank(ctx, side, duties.duties.filter((d) => d.side === side));
  for (const d of duties.scouts) ctx.events.push({ kind: "scout", turn: m.turn, half: m.half, board: d.board, side: d.side, players: d.players });
  for (const id of duties.forced) {
    const b = m.boards[id]!;
    const move = movesAllowed(m, id)[0]!;
    ctx.events.push({ kind: "forced", turn: m.turn, half: m.half, board: id, side: sideOf(b, m.half), move });
    play(ctx, id, move);
  }
  for (const d of duties.duties) {
    if (d.role === "move") relayMove(ctx, d);
    else if (m.format === "pairs") pairMove(ctx, d);
    else voteMove(ctx, d);
  }
  // The blocks placed this half: paid, then in effect on the other side's next turn, or lifted and refunded (each
  // board's together, by the mercy rules: the most recent first). Then a shield (Mercenary) cancels the first of them,
  // in the order they were placed, that would take effect against its squad: that block's points stay spent. A lifted
  // block never uses a shield (it would never have taken effect).
  const lifted = new Map<SquadsBlock, BlockLift | null>();
  for (const board of new Set(placed.map((b) => b.board))) {
    const here = placed.filter((b) => b.board === board);
    const after = ctx.boards[board]!;
    const lifts = after.result ? here.map((): BlockLift => "impossible") : liftBlocks(after.fen, here.map((b) => b.move), s);
    here.forEach((b, i) => lifted.set(b, lifts[i] ?? null));
  }
  const next: SquadsBlock[] = [];
  for (const b of placed) {
    const lift = lifted.get(b) ?? null;
    let outcome: "on" | "shielded" | BlockLift = lift ?? "on";
    if (!lift) {
      ctx.blockBanks[b.side] -= b.cost;
      const target = otherSide(b.side);
      if (ctx.shields[target] > 0) {
        ctx.shields[target]--;
        outcome = "shielded";
      } else next.push(b);
    }
    ctx.events.push({ kind: "block", turn: m.turn, half: m.half, board: b.board, side: b.side, by: b.by, move: b.move, piece: b.piece, cost: b.cost, outcome });
  }
  ctx.nextBlocks = next;
  // The increment: each move made in time earns it, credited after the half (a squad in sudden death that made its
  // moves in time is out of it again, living on its increment). A bank that ran out and stays empty: sudden death.
  for (const side of [0, 1] as const) {
    if (!ctx.earned[side] || !m.incrementMs) continue;
    ctx.banks[side] += ctx.earned[side] * m.incrementMs;
  }
  for (const e of ctx.events) {
    if (e.kind !== "bank") continue;
    e.leftMs = ctx.banks[e.side];
    e.suddenDeath = ctx.banks[e.side] <= 0;
  }
  for (const side of [0, 1] as const) {
    if (m.banks[side] > 0 && ctx.banks[side] <= 0) ctx.events.push({ kind: "sudden_death", turn: m.turn, half: m.half, side });
  }
  return afterHalf(ctx, stockfish);
}

interface Ctx {
  m: SquadsMatch;
  s: SquadsSettings;
  inputs: HalfInputs;
  thinkMs: Readonly<Record<string, number>>;
  boards: SquadsBoard[];
  banks: [number, number];
  events: SquadsEvent[];
  acted: string[];
  missed: string[];
  timeouts: string[];
  /** The timeout limit's counts, this match so far (SquadsMatch's `misses` and `voteTimeouts`), with this half's added as they come. */
  misses: Record<string, number>;
  voteTimeouts: [number, number];
  /**
   * Each move this half (by board) counts only if made by this time (ms): its deadline (the cap, or the free seconds
   * in sudden death; Time chips push it later) or its squad's bank running out.
   */
  cutoffs: Map<number, number>;
  /** Moves each side made in time this half (each earns the increment). */
  earned: [number, number];
  tokens: [number, number] | null;
  tokenLog: TokenUse[];
  tokensUsed: number[];
  blockBanks: [number, number];
  /** The blocks in effect on the next half. */
  nextBlocks?: SquadsBlock[];
  /** Mercenary: coins each side has earned this match; shields left; Stockfish tokens used this half; brilliant candidates. */
  coins: [number, number];
  shields: [number, number];
  assistsNow: AssistUse[];
  brilliant: BrilliantCandidate[];
}

const rngFor = (c: Ctx, board: number, what: string) => squadsRng(c.m.seed, c.m.key, c.m.turn, c.m.half, board, what);

/**
 * When a bank of `bankMs` runs out, if moves ending at `ends` (ms from the half's start) each drain it past `delayMs`
 * at the same time: the moment, or Infinity if it lasts.
 */
export function bankRunsOut(ends: readonly number[], delayMs: number, bankMs: number): number {
  return bankTimeline(ends.map((end) => ({ end })), delayMs, bankMs).out;
}

/**
 * A squad's bank this half. Each of its moves (a Relay mover, a pair, the final's squad) drains it from the free
 * seconds until the move is made (its slowest player, or a block placed later, which is thinking time too), or to its
 * deadline if one of them never chose; several at once drain it together. A Time chip on a move holds the bank still
 * for its seconds and pushes that move's deadline later. If the bank runs out, moves not yet made are cut off (one a
 * chip is holding: when the chip's time ends); at zero (sudden death) each move has only the free seconds (and its chips').
 */
function drainBank(c: Ctx, side: Side, duties: readonly Duty[]) {
  const { m, s } = c;
  if (!duties.length) return;
  const bank = c.banks[side];
  const ends = duties.map((d) => {
    const deadline = dutyDeadline(c.inputs, d, s);
    const allowed = movesAllowed(m, d.board);
    const all = d.players.every((p) => {
      const mv = c.inputs.choices[p];
      return !!mv && allowed.includes(mv) && (c.thinkMs[p] ?? 0) <= deadline;
    });
    const blockAt = Math.max(0, ...c.inputs.blocks.filter((b) => b.board === d.board && d.players.includes(b.by)).map((b) => b.at));
    return all ? Math.min(deadline, Math.max(blockAt, ...d.players.map((p) => c.thinkMs[p] ?? 0))) : deadline;
  });
  const r = moveCutoffs(m, c.inputs, side, duties, ends, s);
  for (const [board, cut] of r.cutoffs) c.cutoffs.set(board, cut);
  if (bank <= 0) {
    c.events.push({ kind: "bank", turn: m.turn, half: m.half, side, drainedMs: 0, leftMs: 0, suddenDeath: true });
    return;
  }
  c.banks[side] = r.out === Infinity ? bank - r.drained : 0;
  // (Sudden death, if the bank is still empty once the half's increments are in: `resolveHalf`.)
  c.events.push({ kind: "bank", turn: m.turn, half: m.half, side, drainedMs: Math.min(bank, r.drained), leftMs: c.banks[side], suddenDeath: c.banks[side] <= 0 });
}

/**
 * A player's choice if it may be played here (legal, not blocked) and was made in time, else null (a miss); logs them
 * as acting, missing, or out of time.
 */
function take(c: Ctx, player: string, board: number, side: Side): string | null {
  const move = c.inputs.choices[player];
  const chose = !!move && movesAllowed(c.m, board).includes(move);
  const limit = c.cutoffs.get(board) ?? Infinity;
  const inTime = chose && (c.thinkMs[player] ?? 0) <= limit;
  if (inTime) c.acted.push(player);
  else {
    c.missed.push(player);
    c.misses[player] = (c.misses[player] ?? 0) + 1;
    if (chose) c.timeouts.push(player);
    else if (c.m.banks[side] <= 0 || limit < c.m.capMs + chipsOn(c.inputs, board) * c.s.mercenary.chipSeconds * 1000) c.timeouts.push(player);
  }
  return inTime ? move! : null;
}

/**
 * The move played on a board this half for a missed move, pick or vote: the timeout move (TIMEOUT_MOVE; Eric, Dec 2: safe, never
 * a strong one; a random legal move until then), by the exchange check alone (a half is decided without an engine: the recapture
 * on the square the other side's last move landed on, else a safe move), drawn from its own seeded stream; never one of `exclude`
 * unless nothing else may be played. `random`: the timeout limit's random stage (Eric, Dec 3): a legal move at random, by the same
 * draw.
 */
function timeoutAllowed(c: Ctx, board: number, what: string, exclude: readonly string[] = [], random = false): string {
  const allowed = movesAllowed(c.m, board);
  const b = c.boards[board]!;
  const move = timeoutMove(b.fen, allowed, [], (n) => Math.floor(rngFor(c, board, what)() * n), TIMEOUT_MOVE, { exclude, lastTo: b.moves.at(-1)?.slice(2, 4) ?? null, random });
  if (!move) throw new Error(`No moves on board ${board}`);
  return move;
}

/** Mercenary: coins to a side, as an event. */
function pay(c: Ctx, side: Side, coins: number, why: CoinWhy, board: number | null, extra: { move?: string; piece?: CapturePiece } = {}) {
  if (c.m.mode !== "mercenary" || coins <= 0) return;
  c.coins[side] += coins;
  c.events.push({ kind: "coins", turn: c.m.turn, half: c.m.half, side, coins, why, board, ...extra });
}

/**
 * Mercenary: a finished match's coins. Both squads get the base for playing it (`played`, the steady part of the
 * economy; a drawn final's Armageddon doesn't pay it again), the winner `matchWin` more.
 */
function payMatch(c: Ctx, result: MatchResult) {
  if (!c.m.armageddon) for (const side of [0, 1] as const) pay(c, side, c.s.mercenary.played, "played", null);
  if (result.winner != null) pay(c, result.winner, c.s.mercenary.matchWin, "match_win", null);
}

/** Mercenary: a finished board's coins (a win and any mate bonus, or a draw for each side). */
function payBoard(c: Ctx, b: SquadsBoard) {
  if (c.m.mode !== "mercenary" || !b.result) return;
  for (const x of boardCoins(b.result, c.m.round, c.s, c.m.boards.length)) pay(c, sideOf(b, x.colour), x.coins, x.why, b.id);
}

function play(c: Ctx, board: number, move: string) {
  const b = c.boards[board]!;
  if (colourToMove(b) !== c.m.half) throw new Error(`Board ${board} is out of step with the half`);
  const taken = c.m.mode === "mercenary" ? capturedPiece(b.fen, move) : null;
  const next = playOnBoard(b, move);
  c.boards[board] = next;
  if (taken) pay(c, sideOf(b, c.m.half), captureCoins(taken, c.m.round, c.s, c.m.boards.length), "capture", board, { move, piece: taken });
  if (next.result) {
    c.events.push({ kind: "board_end", board, result: next.result });
    payBoard(c, next);
  }
}

/** The players who chose on this board this half with a Stockfish token's lines on their screen. */
const assistedOn = (c: Ctx, board: number): string[] => [...new Set(c.assistsNow.filter((a) => a.board === board).flatMap((a) => a.shownTo))];

/** Mercenary: a move played that could be brilliant (found by someone without a token's lines), for the judge. */
function maybeBrilliant(c: Ctx, d: Duty, move: string, found: readonly string[]) {
  if (c.m.mode !== "mercenary") return;
  const assisted = assistedOn(c, d.board);
  const fen = c.boards[d.board]!.fen;
  const cand: BrilliantCandidate = { board: d.board, side: d.side, fen, move, ply: plyOf(fen), finders: found.filter((p) => !assisted.includes(p)), blocked: blocksOn(c.m, d.board) };
  if (brilliantCandidate(cand, c.s)) c.brilliant.push(cand);
}

/** The `assisted` field for an event (only when a token was used there). */
const assistedField = (c: Ctx, board: number): { assisted?: readonly string[] } => {
  const a = assistedOn(c, board);
  return a.length ? { assisted: a } : {};
};

function relayMove(c: Ctx, d: Duty) {
  const player = d.players[0]!;
  const chosen = take(c, player, d.board, d.side);
  // (The timeout limit: past safeAllowed misses of theirs this match, a legal move at random.)
  const anyMove = !chosen && timeoutRandom(c.misses[player] ?? 0);
  const move = chosen ?? timeoutAllowed(c, d.board, "miss", [], anyMove);
  c.events.push({ kind: "relay", turn: c.m.turn, half: c.m.half, board: d.board, side: d.side, player, move, missed: !chosen, ...(anyMove ? { anyMove: true as const } : {}), ...assistedField(c, d.board) });
  if (chosen || c.s.incrementOnMiss) c.earned[d.side]++;
  if (chosen) maybeBrilliant(c, d, move, [player]);
  play(c, d.board, move);
}

/**
 * Two picks, different: a missed slot becomes the timeout move, never the partner's pick (`anyMove`: the timeout limit's random
 * stage, the slot's player past safeAllowed misses this match).
 */
function twoPicks(c: Ctx, d: Duty, p0: string | null, p1In: string | null): { picks: [string, string]; missed: [boolean, boolean]; anyMove: [boolean, boolean] } {
  // (Two equal picks stand only on a token, handled before this: here the second slot is then a miss.)
  const p1 = p1In !== null && p1In === p0 ? null : p1In;
  const anyMove: [boolean, boolean] = [!p0 && timeoutRandom(c.misses[d.players[0]!] ?? 0), !p1 && timeoutRandom(c.misses[d.players[1]!] ?? 0)];
  const m0 = p0 ?? timeoutAllowed(c, d.board, "miss-0", p1 ? [p1] : [], anyMove[0]);
  const m1 = p1 ?? timeoutAllowed(c, d.board, "miss-1", [m0], anyMove[1]);
  return { picks: [m0, m1], missed: [!p0, !p1], anyMove };
}

/**
 * A pair's move. Both picked the same move with a token left: it plays (no coin) and a token burns, logged for the
 * judge. Otherwise two different picks (a missed slot the timeout move, never the partner's pick) and a coin plays one.
 */
function pairMove(c: Ctx, d: Duty) {
  const chosen = [take(c, d.players[0]!, d.board, d.side), take(c, d.players[1]!, d.board, d.side)] as const;
  const base = { turn: c.m.turn, half: c.m.half, board: d.board, side: d.side, players: d.players };
  if (chosen[0] && chosen[0] === chosen[1] && c.tokens && c.tokens[d.side] > 0) {
    const move = chosen[0];
    c.tokens[d.side]--;
    const token = c.tokenLog.length;
    c.tokenLog.push({ ...base, move, fen: c.boards[d.board]!.fen, blocked: blocksOn(c.m, d.board), verdict: null });
    c.tokensUsed.push(token);
    c.events.push({ kind: "pair", ...base, picks: [move, move], missed: [false, false], same: true, token, coin: null, move, ...assistedField(c, d.board) });
    c.earned[d.side]++;
    maybeBrilliant(c, d, move, d.players);
    play(c, d.board, move);
    return;
  }
  const { picks, missed, anyMove } = twoPicks(c, d, chosen[0], chosen[1]);
  const flip = coin(rngFor(c, d.board, "coin"));
  const move = picks[flip];
  c.events.push({ kind: "pair", ...base, picks, missed, ...(anyMove.some(Boolean) ? { anyMove } : {}), same: false, token: null, coin: flip, move, ...assistedField(c, d.board) });
  if (!missed.some(Boolean) || c.s.incrementOnMiss) c.earned[d.side]++;
  if (!missed[flip]) maybeBrilliant(c, d, move, [d.players[flip]!]);
  play(c, d.board, move);
}

/**
 * The final's move, a majority vote: every pick made in time counts once; the most picked move plays; a tie for the
 * most, a seeded coin between the tied moves (`final.tie`); nobody picked, the timeout move. Copying a teammate is the
 * point: no tokens here.
 */
function voteMove(c: Ctx, d: Duty) {
  const picks = d.players.map((p) => take(c, p, d.board, d.side));
  const counts = new Map<string, number>();
  for (const p of picks) if (p) counts.set(p, (counts.get(p) ?? 0) + 1);
  // Most votes first; level ones in the order they were first picked (seat order).
  const tally = [...counts].map(([move, votes]) => ({ move, votes })).sort((a, b) => b.votes - a.votes);
  const random = !tally.length;
  const most = tally[0]?.votes ?? 0;
  const tied = tally.filter((t) => t.votes === most).map((t) => t.move);
  let coinAt: number | null = null;
  let move: string;
  // (Nobody picked: the squad's how-manyth this match; past safeAllowed, a legal move at random: the timeout limit.)
  if (random) c.voteTimeouts[d.side]++;
  const anyMove = random && timeoutRandom(c.voteTimeouts[d.side]);
  if (random) move = timeoutAllowed(c, d.board, "vote-random", [], anyMove);
  else if (tied.length > 1) {
    coinAt = Math.floor(rngFor(c, d.board, "vote-tie")() * tied.length);
    move = tied[coinAt]!;
  } else move = tied[0]!;
  c.events.push({ kind: "vote", turn: c.m.turn, half: c.m.half, board: d.board, side: d.side, players: d.players, picks, tally, tied: random ? [] : tied, coin: coinAt, random, ...(anyMove ? { anyMove: true as const } : {}), move, ...assistedField(c, d.board) });
  if (!random || c.s.incrementOnMiss) c.earned[d.side]++;
  if (!random) maybeBrilliant(c, d, move, d.players.filter((_, i) => picks[i] === move));
  play(c, d.board, move);
}

/** After a half: the safety cap (decided by material), the result (and the match's coins), the next half. */
function afterHalf(c: Ctx, stockfish: [number, number]): HalfOutcome {
  const { m, s } = c;
  c.boards = c.boards.map((b) => {
    if (b.result || b.moves.length < 2 * m.safetyMoves) return b;
    const done = decideByMaterial(b, "safety_cap", s);
    c.events.push({ kind: "board_end", board: b.id, result: done.result! });
    payBoard(c, done);
    return done;
  });
  const banks: [number, number] = [Math.max(0, c.banks[0]), Math.max(0, c.banks[1])];
  const result = matchResultOf({ ...m, boards: c.boards, banks }, s);
  if (result) payMatch(c, result);
  if (result) c.events.push({ kind: "match_end", result });
  const match: SquadsMatch = {
    ...m,
    boards: c.boards,
    banks,
    turn: m.half === "b" ? m.turn + 1 : m.turn,
    half: m.half === "w" ? "b" : "w",
    tokens: c.tokens,
    tokenLog: c.tokenLog,
    blockBanks: [c.blockBanks[0], c.blockBanks[1]],
    blocks: result ? [] : (c.nextBlocks ?? []),
    coins: [c.coins[0], c.coins[1]],
    shields: [c.shields[0], c.shields[1]],
    stockfish,
    // (Time chips tapped this half are spent; the rest stay the squad's.)
    chips: [Math.max(0, chipsNow(m, c.inputs, 0)), Math.max(0, chipsNow(m, c.inputs, 1))],
    assists: c.assistsNow.length ? [...m.assists, ...c.assistsNow] : m.assists,
    // (The timeout limit's counts: kept only once there are any, so a match without a miss reads as before.)
    ...(Object.keys(c.misses).length ? { misses: c.misses } : {}),
    ...(c.voteTimeouts[0] || c.voteTimeouts[1] ? { voteTimeouts: c.voteTimeouts } : {}),
    result,
  };
  return { match, events: c.events, tokensUsed: c.tokensUsed, acted: c.acted, missed: c.missed, timeouts: c.timeouts, brilliant: c.brilliant };
}

// ---- Same-move tokens: the judge's verdict ----

/**
 * The judge's verdict on a token use (tokens.ts: `judgeTokenUse`) lands on the match: logged for the breakdown, and a
 * refund gives the squad its token back (a finished match keeps the log). A use already judged is left as it is.
 */
export function settleTokenUse(m: SquadsMatch, index: number, verdict: TokenVerdict): SquadsMatch {
  const use = m.tokenLog[index];
  if (!use || use.verdict) return m;
  const tokenLog = m.tokenLog.map((u, i) => (i === index ? { ...u, verdict } : u));
  if (!verdict.refunded || !m.tokens) return { ...m, tokenLog };
  const tokens: [number, number] = [m.tokens[0], m.tokens[1]];
  tokens[use.side]++;
  return { ...m, tokenLog, tokens };
}

/** Each side's points from the finished boards (a win 1, a draw ½). */
export function matchPoints(boards: readonly SquadsBoard[], s: SquadsSettings = SQUADS): [number, number] {
  const pts: [number, number] = [0, 0];
  for (const b of boards) for (const side of [0, 1] as const) pts[side] += boardPoints(b, side, s) ?? 0;
  return pts;
}

/** Each side's drawn boards played as Black (a level match's first tiebreak: Armageddon gives a draw to Black). */
export function blackDraws(boards: readonly SquadsBoard[]): [number, number] {
  const out: [number, number] = [0, 0];
  for (const b of boards) if (b.result && b.result.winner === null) out[otherSide(b.white)]++;
  return out;
}

/**
 * A level match (rounds 1 and 2; the director's call on Eric's Nov 5 "black gets an extra point for a draw or
 * whatever", Eric's to change): the squad with more drawn boards as Black (Armageddon gives a draw to Black); level
 * there too, more team bank left; exactly level, a seeded coin. (In Pairs the first never decides: a level score there
 * is a win each, or both boards drawn, one as Black each.)
 */
function tiebreak(m: Pick<SquadsMatch, "seed" | "key" | "banks" | "boards">, points: readonly [number, number], admin: boolean): MatchResult {
  const left = m.banks;
  const timeLeft: [number, number] = [left[0], left[1]];
  const black = blackDraws(m.boards);
  if (black[0] !== black[1]) return { winner: black[0] > black[1] ? 0 : 1, points, how: admin ? "admin" : "black_draws", timeLeft, blackDraws: black };
  if (left[0] !== left[1]) return { winner: left[0] > left[1] ? 0 : 1, points, how: admin ? "admin" : "time", timeLeft };
  return { winner: coin(squadsRng(m.seed, m.key, "tiebreak")), points, how: admin ? "admin" : "coin", timeLeft };
}

/**
 * The match's result, if it's decided. A squad the other can't catch up even by winning every board left has won
 * (clinched, if boards are still going: the match ends at once; Relay's 3 boards: 2 of 3, best 2 out of 3, or 1½–0
 * with one board left). Every board finished and level: in
 * rounds 1 and 2, `tiebreak` (more draws as Black, then more team bank left, then a coin); a drawn final has no winner
 * yet (Armageddon). Armageddon: a draw is Black's.
 */
export function matchResultOf(m: Pick<SquadsMatch, "seed" | "key" | "format" | "armageddon" | "boards" | "banks">, s: SquadsSettings = SQUADS): MatchResult | null {
  const { boards } = m;
  const points = matchPoints(boards, s);
  if (m.armageddon) {
    const b = boards[0]!;
    if (!b.result) return null;
    return { winner: b.result.winner === "w" ? b.white : otherSide(b.white), points, how: "armageddon" };
  }
  const all = boards.every((b) => b.result);
  // (Nov 5: decided as soon as the other squad can't catch up even winning every board left, e.g. 1½–0 with one left;
  // more than half the points, best 2 of 3, is the usual way. A level finish still possible: played out, the tie order.)
  const left = boards.filter((b) => !b.result).length * s.winPoints;
  for (const side of [0, 1] as const) {
    if (points[side] > points[otherSide(side)] + left) return { winner: side, points, how: all ? "boards" : "clinch" };
  }
  if (!all) return null;
  return m.format === "final" ? { winner: null, points, how: "boards" } : tiebreak(m, points, false);
}

// ---- A drawn final: Armageddon ----

/** The side that picks Armageddon's colors: the one with more team bank left after the final (a coin if level). */
export function armageddonChooser(final: SquadsMatch): Side {
  if (final.banks[0] !== final.banks[1]) return final.banks[0] > final.banks[1] ? 0 : 1;
  return coin(squadsRng(final.seed, final.key, "armageddon-chooser"));
}

/** Armageddon's board starts as the lobby's Start vote says (random openings: a fresh one). */
export function armageddonStart(plan: SquadsPlan, final: Pick<SquadsMatch, "key">, library: readonly Opening[], s: SquadsSettings = SQUADS): BoardStart {
  if (plan.rules.start === "standard") return STANDARD_START;
  if (plan.rules.start === "same") return plan.start ?? STANDARD_START;
  return drawOpenings(library, 1, squadsRng(plan.seed, final.key, "armageddon-opening"), s)[0]!;
}

/**
 * One Armageddon board for a drawn final, in the final's format, on its own fixed clocks (`SQUADS.armageddon`: White
 * more, Black less, played by team-clock rules with the lobby's free seconds): Black has draw odds. `white` is the side
 * the chooser gave White. Each squad carries on with the block bank the final left it (the same match).
 */
export function startArmageddon(final: SquadsMatch, white: Side, start: BoardStart, s: SquadsSettings = SQUADS): SquadsMatch {
  if (final.format !== "final" || final.armageddon || !final.result || final.result.winner !== null) throw new Error(`Match ${final.key} isn't a drawn final`);
  const banks: [number, number] = [0, 0];
  banks[white] = s.armageddon.whiteSeconds * 1000;
  banks[otherSide(white)] = s.armageddon.blackSeconds * 1000;
  return createSquadsMatch(
    {
      key: `${final.key}-armageddon`,
      seed: final.seed,
      round: final.round,
      format: "final",
      sides: final.sides,
      starts: [start],
      whites: [white],
      banksMs: banks,
      delayMs: final.delayMs,
      incrementMs: s.armageddon.incrementSeconds * 1000,
      // (The final's cap on a move: its time control's.)
      capMs: final.capMs,
      armageddon: true,
      blockBanks: final.blockBanks,
      // (The same round: Mercenary's items carry on from the final, as its block banks do.)
      mode: final.mode,
      stockfish: final.stockfish,
      shields: final.shields,
      chips: final.chips,
      kit: final.kit,
    },
    s,
  );
}

// ---- Test-only: "Next round" ----

/**
 * The admin/test "Next round" button: every board still going is decided by material and the match ends. A level
 * result is settled like a round 1 or 2 tie (more team bank left, then a coin), so the bracket can move on.
 */
export function endByMaterial(m: SquadsMatch, s: SquadsSettings = SQUADS): { match: SquadsMatch; events: SquadsEvent[] } {
  if (m.result) return { match: m, events: [] };
  const events: SquadsEvent[] = [];
  const coins: [number, number] = [m.coins[0], m.coins[1]];
  const pay = (side: Side, n: number, why: CoinWhy, board: number | null) => {
    if (m.mode !== "mercenary" || n <= 0) return;
    coins[side] += n;
    events.push({ kind: "coins", turn: m.turn, half: m.half, side, coins: n, why, board });
  };
  const boards = m.boards.map((b) => {
    if (b.result) return b;
    const done = decideByMaterial(b, "admin", s);
    events.push({ kind: "board_end", board: b.id, result: done.result! });
    for (const x of boardCoins(done.result!, m.round, s, m.boards.length)) pay(sideOf(b, x.colour), x.coins, x.why, b.id);
    return done;
  });
  const decided = matchResultOf({ ...m, boards }, s)!;
  const result: MatchResult = decided.winner !== null ? { ...decided, how: "admin" } : tiebreak({ ...m, boards }, decided.points, true);
  if (!m.armageddon) for (const side of [0, 1] as const) pay(side, s.mercenary.played, "played", null);
  if (result.winner !== null) pay(result.winner, s.mercenary.matchWin, "match_win", null);
  events.push({ kind: "match_end", result });
  return { match: { ...m, boards, blocks: [], coins, result }, events };
}

/** The winning squad's id. */
export const winnerSquad = (m: SquadsMatch): number | null => (m.result?.winner == null ? null : m.sides[m.result.winner].squadId);
