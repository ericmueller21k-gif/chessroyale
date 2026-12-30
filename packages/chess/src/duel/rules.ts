import { Chess } from "chess.js";
import { LEAVES, RANKED_1V1, duelControl, isDuelZone, votedControl, type DuelControl, type DuelZone } from "@chessroyale/core";
import { START_FEN } from "../rules.ts";

/**
 * Ranked 1 v 1's game (pure: the server's game object and the app's bot game both play by it; docs/areas/ranked.md).
 * Normal chess between two players with real clocks, after a ten-second vote on the time control (it closes a beat after both
 * have picked, RANKED_1V1.voteBothPickedMs):
 *   - vote → overlay (the vote's result, then the countdown: RANKED_1V1.overlayMs + countdownMs) → play → over;
 *   - each first move has RANKED_1V1.firstMoveSeconds, untimed (the clocks start after Black's first move, as on the
 *     big chess sites); a first move that doesn't come aborts the game: no result, no rank change;
 *   - after that a Fischer clock: the mover's thinking comes off their clock and the increment goes on after the move;
 *   - the game ends by checkmate, resignation, time (a loss, but a draw when the side still on time can't mate),
 *     stalemate, threefold repetition, the 50-move rule, not enough material, or a draw both agree to.
 * Time comes in as `now` on every call; `tick` moves the game on when nothing else happens (the vote closing, the
 * start, a flag, a first move that never came), and `nextDeadline` says when it should next be called.
 */

export type Color = "w" | "b";
export const other = (c: Color): Color => (c === "w" ? "b" : "w");

export type DuelPhase = "vote" | "overlay" | "play" | "over";
export type DuelResult = "1-0" | "0-1" | "1/2-1/2" | "aborted";
export type DuelReason =
  | "checkmate"
  | "resign"
  | "timeout"
  /** The flag fell, but the side still on time couldn't mate: a draw. */
  | "timeout_vs_insufficient"
  | "stalemate"
  | "repetition"
  | "fifty_moves"
  | "insufficient_material"
  | "agreement"
  /** A player left (or pressed Abort) before both had made their first move. */
  | "abort"
  /** A first move didn't come in time. */
  | "no_first_move"
  /** The two players weren't both there in time (the room's, before the vote). */
  | "no_show";

export interface DuelEnd {
  result: DuelResult;
  reason: DuelReason;
  /** Who it's about: the one who resigned, ran out of time, aborted, or didn't make their first move. */
  by: Color | null;
  /** When it ended (a flag: the moment the clock reached zero, not when it was noticed). */
  at: number;
}

export interface DuelState {
  phase: DuelPhase;
  /** The vote: when it opens and closes, and each player's zone (null: no pick yet). */
  voteAt: number;
  voteEndsAt: number;
  picks: Record<Color, DuelZone | null>;
  /** The control the vote gave (its id), from the vote's close. */
  control: string | null;
  /** A test's own clock (seconds for each side, no increment), whatever the vote says. */
  testSeconds: number | null;
  /** When play begins (after the vote's result and the countdown): White's first move window starts here. */
  startsAt: number | null;
  fen: string;
  /** The moves (UCI and SAN), and how long each mover took (ms, the server's own times). */
  moves: string[];
  sans: string[];
  times: number[];
  /**
   * Times each mover's page was switched away from while it was their move, by ply (the mover's own count: fair play's case page only,
   * never scored). Missing in a game from before Dec 1.
   */
  away?: number[];
  /** How often each position has stood (board, side to move, castling, en passant): threefold repetition. */
  reps: Record<string, number>;
  /** A fixed time control (its id): no vote, the vote closes as it opens (the Weekly Cup's Blitz 3+2). */
  fixed?: string;
  /**
   * A Weekly Cup game (docs/areas/events.md): a first move that doesn't come loses the game (a forfeit) instead of aborting it, there's
   * no Abort (resigning before both first moves is a loss too), and neither side may offer a draw before its `drawFrom`th move.
   */
  event?: { drawFrom: number; firstMoveMs?: number };
  /** Each side's time left (ms) as of `turnAt`; the side to move's runs from there once the clocks run. */
  clocks: Record<Color, number>;
  /** When the side to move's turn began. */
  turnAt: number;
  /** A draw offer standing, from this side. */
  drawOffer: Color | null;
  /** A side offers again only once it has made this many moves (after a declined or lapsed offer). */
  drawAfter: Record<Color, number>;
  end: DuelEnd | null;
}

export interface DuelRules {
  voteMs: number;
  /** Both picks in: the vote closes this long after the second, if that's sooner than its end. */
  bothPickedMs: number;
  /** The vote's result (its zone flashes, the line says the control), then the countdown: play starts after both. */
  overlayMs: number;
  countdownMs: number;
  firstMoveMs: number;
  drawOfferEveryMoves: number;
}

export const duelRules = (s = RANKED_1V1): DuelRules => ({
  voteMs: s.voteSeconds * 1000,
  bothPickedMs: s.voteBothPickedMs,
  overlayMs: s.overlayMs,
  countdownMs: s.countdownMs,
  firstMoveMs: s.firstMoveSeconds * 1000,
  drawOfferEveryMoves: s.drawOfferEveryMoves,
});

/** The position's key for repetition: the board, the side to move, castling and en passant (chess.js names it only when it can be taken). */
const repKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

/**
 * A new game whose vote opens at `voteAt`. `testSeconds`: a test's clock (each side, no increment). `fixed`: a control with no vote (it
 * closes as it opens); `event`: a Weekly Cup game (DuelState.event).
 */
export function newDuel(voteAt: number, opts: { testSeconds?: number | null; fixed?: string; event?: { drawFrom: number; firstMoveMs?: number } } = {}, rules: DuelRules = duelRules()): DuelState {
  return {
    ...(opts.fixed ? { fixed: opts.fixed } : {}),
    ...(opts.event ? { event: { drawFrom: Math.max(0, Math.round(opts.event.drawFrom)), ...(opts.event.firstMoveMs ? { firstMoveMs: Math.round(opts.event.firstMoveMs) } : {}) } } : {}),
    phase: "vote",
    voteAt,
    voteEndsAt: opts.fixed ? voteAt : voteAt + rules.voteMs,
    picks: { w: null, b: null },
    control: null,
    testSeconds: opts.testSeconds && opts.testSeconds > 0 ? Math.round(opts.testSeconds) : null,
    startsAt: null,
    fen: START_FEN,
    moves: [],
    sans: [],
    times: [],
    reps: { [repKey(START_FEN)]: 1 },
    clocks: { w: 0, b: 0 },
    turnAt: voteAt,
    drawOffer: null,
    drawAfter: { w: 0, b: 0 },
    end: null,
  };
}

/** The control a game plays (a test's clock as a control with no increment). */
export function gameControl(s: DuelState): DuelControl {
  const c = duelControl(s.control);
  return s.testSeconds ? { ...c, baseSeconds: s.testSeconds, incrementSeconds: 0 } : c;
}

export const sideToMoveOf = (s: Pick<DuelState, "moves">): Color => (s.moves.length % 2 === 0 ? "w" : "b");
/** The clocks run once both first moves are made. */
export const clocksRun = (s: Pick<DuelState, "phase" | "moves">) => s.phase === "play" && s.moves.length >= 2;
/** Moves a side has made. */
export const movesBy = (s: Pick<DuelState, "moves">, c: Color) => (c === "w" ? Math.ceil(s.moves.length / 2) : Math.floor(s.moves.length / 2));

/** A side's time left at `now` (its clock runs only on its own turn, once the clocks run). */
export function clockLeft(s: DuelState, c: Color, now: number): number {
  if (!clocksRun(s) || sideToMoveOf(s) !== c) return s.clocks[c];
  return Math.max(0, s.clocks[c] - Math.max(0, now - s.turnAt));
}

/** Until when the side to move may make its first move (null once both have, or outside play). */
export function firstMoveBy(s: DuelState, rules: DuelRules = duelRules()): number | null {
  if (s.phase !== "play" || s.moves.length >= 2) return null;
  // (A Weekly Cup game's own window: WEEKLY_CUP.firstMoveSeconds.)
  return s.turnAt + (s.event?.firstMoveMs ?? rules.firstMoveMs);
}

/** Abort, rather than resign: before both players have made their first move (the vote, its result and the countdown included). Never in a Weekly Cup game. */
export const canAbort = (s: DuelState) => !s.event && s.phase !== "over" && s.moves.length < 2;

/** The game over at `at`. Each side keeps the time it had then: the side to move's thinking since its turn began comes off (a flag: to zero). */
function finish(s: DuelState, result: DuelResult, reason: DuelReason, by: Color | null, at: number): DuelState {
  return { ...s, clocks: { w: clockLeft(s, "w", at), b: clockLeft(s, "b", at) }, phase: "over", end: { result, reason, by, at }, drawOffer: null };
}

const winFor = (c: Color): DuelResult => (c === "w" ? "1-0" : "0-1");

/**
 * Whether a side could still mate if the game went on (for a flag: the side still on time). The simple rule: a lone
 * king, or a king with one knight or one bishop and nothing else, can't; anything more can.
 */
export function canMate(fen: string, c: Color): boolean {
  const board = fen.split(" ")[0]!;
  const mine = [...board].filter((ch) => /[a-z]/i.test(ch) && (c === "w" ? ch === ch.toUpperCase() : ch === ch.toLowerCase())).map((ch) => ch.toLowerCase());
  const extra = mine.filter((p) => p !== "k");
  if (extra.length === 0) return false;
  return !(extra.length === 1 && (extra[0] === "n" || extra[0] === "b"));
}

/**
 * Moves the game on to `now`: the vote closes (the control from both picks: votedControl), play begins after the
 * vote's result and the countdown (`startsAt`), a first move that didn't come aborts, a flag falls. Anything that acts on the game calls this first, so
 * a move after the flag is never played.
 */
export function tick(s: DuelState, now: number, rules: DuelRules = duelRules()): DuelState {
  let g = s;
  if (g.phase === "vote" && now >= g.voteEndsAt) {
    const control = g.fixed ? duelControl(g.fixed) : votedControl(g.picks.w, g.picks.b);
    const ms = (g.testSeconds ?? control.baseSeconds) * 1000;
    g = { ...g, phase: "overlay", control: control.id, clocks: { w: ms, b: ms }, startsAt: duelStartsAt(g.voteEndsAt, rules) };
  }
  if (g.phase === "overlay" && now >= g.startsAt!) g = { ...g, phase: "play", turnAt: g.startsAt! };
  if (g.phase !== "play") return g;
  const due = firstMoveBy(g, rules);
  // (A Weekly Cup game: the side that didn't move loses it, a forfeit.)
  if (due !== null && now >= due) return finish(g, g.event ? winFor(other(sideToMoveOf(g))) : "aborted", "no_first_move", sideToMoveOf(g), due);
  if (clocksRun(g)) {
    const c = sideToMoveOf(g);
    const flagAt = g.turnAt + g.clocks[c];
    if (now >= flagAt) {
      const them = other(c);
      return canMate(g.fen, them)
        ? finish(g, winFor(them), "timeout", c, flagAt)
        : finish(g, "1/2-1/2", "timeout_vs_insufficient", c, flagAt);
    }
  }
  return g;
}

/** When play starts for a vote that closes at `voteEndsAt`: after the vote's result (`overlayMs`) and the countdown (`countdownMs`). */
export const duelStartsAt = (voteEndsAt: number, rules: Pick<DuelRules, "overlayMs" | "countdownMs"> = duelRules()) => voteEndsAt + rules.overlayMs + rules.countdownMs;

/** When `tick` next has something to do (null: nothing until someone acts, or the game is over). */
export function nextDeadline(s: DuelState, rules: DuelRules = duelRules()): number | null {
  if (s.phase === "vote") return s.voteEndsAt;
  if (s.phase === "overlay") return s.startsAt;
  if (s.phase !== "play") return null;
  const due = firstMoveBy(s, rules);
  if (due !== null) return due;
  return s.turnAt + s.clocks[sideToMoveOf(s)];
}

export type Refusal = "phase" | "turn" | "illegal" | "over";
export type Acted = { ok: true; state: DuelState } | { ok: false; reason: Refusal; state: DuelState };

/**
 * A pick in the vote (it can change until the vote closes). Anything but a zone is ignored. Once both have picked, the vote closes
 * `bothPickedMs` after the pick that made it two (never later than its own end): a change in that beat counts, and doesn't put the
 * close back.
 */
export function pick(s0: DuelState, c: Color, zone: unknown, now: number, rules: DuelRules = duelRules()): Acted {
  const s = tick(s0, now, rules);
  if (s.phase !== "vote") return { ok: false, reason: "phase", state: s };
  if (!isDuelZone(zone)) return { ok: false, reason: "illegal", state: s };
  const picks = { ...s.picks, [c]: zone };
  const both = picks.w !== null && picks.b !== null;
  const voteEndsAt = both ? Math.min(s.voteEndsAt, Math.max(now, s.voteAt) + rules.bothPickedMs) : s.voteEndsAt;
  return { ok: true, state: { ...s, picks, voteEndsAt } };
}

/**
 * A move (UCI) by `c`. It must be their turn and legal (a promotion names its piece). The mover's thinking comes off
 * their clock once the clocks run, and the increment goes on. Then the game's end, if it has come.
 */
export function move(s0: DuelState, c: Color, uci: unknown, now: number, rules: DuelRules = duelRules(), away = 0): Acted & { san?: string } {
  const s = tick(s0, now, rules);
  if (s.phase === "over") return { ok: false, reason: "over", state: s };
  if (s.phase !== "play") return { ok: false, reason: "phase", state: s };
  if (sideToMoveOf(s) !== c) return { ok: false, reason: "turn", state: s };
  if (typeof uci !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return { ok: false, reason: "illegal", state: s };
  const chess = new Chess(s.fen);
  let played: ReturnType<Chess["move"]>;
  try {
    played = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return { ok: false, reason: "illegal", state: s };
  }
  if (played.from + played.to + (played.promotion ?? "") !== uci) return { ok: false, reason: "illegal", state: s };
  const thought = Math.max(0, now - s.turnAt);
  const timed = clocksRun(s);
  const control = gameControl(s);
  const clocks = timed ? { ...s.clocks, [c]: Math.max(0, s.clocks[c] - thought) + control.incrementSeconds * 1000 } : s.clocks;
  const fen = chess.fen();
  const key = repKey(fen);
  const reps = { ...s.reps, [key]: (s.reps[key] ?? 0) + 1 };
  // The receiver of a draw offer moving declines it (it lapses); its maker waits before offering again.
  const lapsed = s.drawOffer !== null && s.drawOffer !== c;
  const offerer = s.drawOffer;
  let g: DuelState = {
    ...s,
    fen,
    moves: [...s.moves, uci],
    sans: [...s.sans, played.san],
    times: [...s.times, thought],
    away: [...(s.away ?? []), ...Array<number>(Math.max(0, s.moves.length - (s.away?.length ?? 0))).fill(0), Number.isInteger(away) && away > 0 ? Math.min(away, 99) : 0],
    reps,
    clocks,
    turnAt: now,
    drawOffer: lapsed ? null : s.drawOffer,
    drawAfter: lapsed && offerer ? { ...s.drawAfter, [offerer]: movesBy(s, offerer) + rules.drawOfferEveryMoves } : s.drawAfter,
  };
  if (chess.isCheckmate()) g = finish(g, winFor(c), "checkmate", other(c), now);
  else if (chess.isStalemate()) g = finish(g, "1/2-1/2", "stalemate", null, now);
  else if (chess.isInsufficientMaterial()) g = finish(g, "1/2-1/2", "insufficient_material", null, now);
  else if (reps[key]! >= 3) g = finish(g, "1/2-1/2", "repetition", null, now);
  else if (Number(fen.split(" ")[4]) >= 100) g = finish(g, "1/2-1/2", "fifty_moves", null, now);
  return { ok: true, state: g, san: played.san };
}

/**
 * Whether the game has ended by itself on the board after these moves (`fen`: where they led): what `move` would have said. For an app that
 * hears of a move a moment before its result.
 */
export function endsGame(fen: string, moves: readonly string[]): boolean {
  const chess = new Chess(fen);
  const quiet = Number(fen.split(" ")[4]);
  if (chess.isCheckmate() || chess.isStalemate() || chess.isInsufficientMaterial() || quiet >= 100) return true;
  // (A third time takes eight moves in a row with nothing taken and no pawn moved.)
  if (quiet < 8) return false;
  // (Only the moves since it last looked are played: a long game's from the start took a phone a moment at every move.)
  if (!walked || !walked.moves.every((m, i) => m === moves[i])) walked = { chess: new Chess(START_FEN), moves: [], seen: new Map([[repKey(START_FEN), 1]]) };
  for (const m of moves.slice(walked.moves.length)) {
    walked.chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    walked.moves.push(m);
    const key = repKey(walked.chess.fen());
    walked.seen.set(key, (walked.seen.get(key) ?? 0) + 1);
  }
  return (walked.seen.get(repKey(fen)) ?? 0) >= 3;
}
/** The last game `endsGame` walked through, as far as it got, and how often each position came up. */
let walked: { chess: Chess; moves: string[]; seen: Map<string, number> } | null = null;

/** Resigning: a loss once both have made their first move; before that, it's an abort (no result). */
export function resign(s0: DuelState, c: Color, now: number, rules: DuelRules = duelRules()): Acted {
  const s = tick(s0, now, rules);
  if (s.phase === "over") return { ok: false, reason: "over", state: s };
  if (canAbort(s)) return { ok: true, state: finish(s, "aborted", "abort", c, now) };
  return { ok: true, state: finish(s, winFor(other(c)), "resign", c, now) };
}

/** Whether `c` may offer a draw now (none pending from them, and they've made enough moves since a declined one). */
export function canOfferDraw(s: DuelState, c: Color): boolean {
  return s.phase === "play" && s.moves.length >= 2 && s.drawOffer === null && movesBy(s, c) >= s.drawAfter[c] && movesBy(s, c) >= (s.event?.drawFrom ?? 0);
}

/** Offering a draw; or, with the other side's offer standing, accepting it (a draw by agreement). */
export function offerDraw(s0: DuelState, c: Color, now: number, rules: DuelRules = duelRules()): Acted {
  const s = tick(s0, now, rules);
  if (s.phase === "over") return { ok: false, reason: "over", state: s };
  if (s.drawOffer === other(c)) return { ok: true, state: finish(s, "1/2-1/2", "agreement", null, now) };
  if (!canOfferDraw(s, c)) return { ok: false, reason: "phase", state: s };
  return { ok: true, state: { ...s, drawOffer: c } };
}

/** Declining the other side's offer: it goes, and its maker waits RANKED_1V1.drawOfferEveryMoves moves to offer again. */
export function declineDraw(s0: DuelState, c: Color, now: number, rules: DuelRules = duelRules()): Acted {
  const s = tick(s0, now, rules);
  const them = other(c);
  if (s.phase !== "play" || s.drawOffer !== them) return { ok: false, reason: "phase", state: s };
  return { ok: true, state: { ...s, drawOffer: null, drawAfter: { ...s.drawAfter, [them]: movesBy(s, them) + rules.drawOfferEveryMoves } } };
}

/** Ends a game from outside the rules (the room: nobody turned up, "no_show"): no result. */
export function callOff(s: DuelState, reason: DuelReason, by: Color | null, now: number): DuelState {
  return s.phase === "over" ? s : finish(s, "aborted", reason, by, now);
}

/** A side's score in a finished game (1, ½ or 0), or null for an aborted one (or one still going). */
export function scoreOf(s: Pick<DuelState, "end">, c: Color): number | null {
  const r = s.end?.result;
  if (!r || r === "aborted") return null;
  if (r === "1/2-1/2") return 0.5;
  return (r === "1-0") === (c === "w") ? 1 : 0;
}

/**
 * Who left a ranked game early, and how (ranked's leave rules, phase L1: docs/areas/ranked.md "Leaving"), from how it ended
 * and who was there at that moment (`present`: the room's word, a player counting as gone only once their last socket has been
 * closed LEAVES.goneGraceMs: a backgrounded phone, a network handoff or a deploy's dropped sockets aren't leaving). Decided once,
 * as the game ends:
 *   - a **dodge** (before both first moves): never connecting (`no_show`, the one who didn't come, only if the server actually
 *     told them the game was found: `knew`); Abort or a first move that didn't come (`abort`, `no_first_move`): whoever was
 *     gone when it happened if only one was (they left first), else the one it's about (`by`: pressed Abort, or sat on their
 *     first move). Both gone: nobody (nothing tells a player who left from a server that dropped them both). Before the game
 *     began (`s` null: still waiting for both), the one who pressed Abort;
 *   - a **leave** (after): resigning before your LEAVES.quickResignMoves-th move, or a flag while you were gone and your
 *     opponent was there (abandoning: your clock was the hold). A flag that's a draw (the other side can't mate) isn't one;
 *   - everything else: nobody (checkmate, a draw, an honest resignation or flag).
 */
export type DuelConduct = Partial<Record<Color, "dodge" | "leave">>;

export function conductOf(
  end: DuelEnd,
  s: Pick<DuelState, "moves"> | null,
  present: Record<Color, boolean>,
  { knew = { w: true, b: true }, quickResignMoves = LEAVES.quickResignMoves }: { knew?: Record<Color, boolean>; quickResignMoves?: number } = {},
): DuelConduct {
  const by = end.by;
  switch (end.reason) {
    case "no_show":
      // (A player the server never told about the game, a phone asleep as it paired, can't have dodged it.)
      return by && knew[by] ? { [by]: "dodge" } : {};
    case "abort":
    case "no_first_move": {
      // (Before the game began, both players never yet there together: the one who pressed it.)
      if (!s) return by ? { [by]: "dodge" } : {};
      const gone = (["w", "b"] as const).filter((c) => !present[c]);
      if (gone.length === 1) return { [gone[0]!]: "dodge" };
      if (gone.length === 2) return {};
      return by ? { [by]: "dodge" } : {};
    }
    case "resign":
      return by && s && movesBy(s, by) < quickResignMoves ? { [by]: "leave" } : {};
    case "timeout":
      return by && !present[by] && present[other(by)] ? { [by]: "leave" } : {};
    default:
      return {};
  }
}
