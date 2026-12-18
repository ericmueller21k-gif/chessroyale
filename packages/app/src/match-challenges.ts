/**
 * Match challenges on the device (Eric, Dec 18; the rules: core's challenges.ts; docs/areas/match-challenges.md): a match's three,
 * their progress read from the board's moves as they're played, when each was first done (so the screen's check and sound happen once,
 * however often it's drawn), and the result at the end.
 */
import { challengeProgress, challengeResult, matchChallengeList, type Challenge, type ChallengeId, type ChallengeMove, type ChallengeProgress, type ChallengeResult } from "@chessroyale/core";
import { applyMove, baseAt, captureOf, fenAtPly, inCheck, pieceAt, type Base } from "@chessroyale/chess";

/** A board's moves (UCI, with its bases: positions a power changed) from `from` on, as the challenges read them. */
export function challengeMoves(history: readonly string[], bases: readonly Base[] | undefined, from: number): ChallengeMove[] {
  const out: ChallengeMove[] = [];
  let fen = fenAtPly(history, from, bases);
  for (let i = from; i < history.length; i++) {
    const b = baseAt(i, bases);
    if (b.ply === i && i > from) fen = b.fen;
    const m = verbose(fen, history[i]!);
    if (m) out.push(m.move);
    // (A move that can't be read (a power's own step): the position after it from the board's own record.)
    fen = m?.after ?? fenAtPly(history, i + 1, bases);
  }
  return out;
}

function verbose(fen: string, uci: string): { move: ChallengeMove; after: string } | null {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const mover = pieceAt(fen, from);
  if (!mover) return null;
  let after: string;
  try {
    after = applyMove(fen, uci);
  } catch {
    return null;
  }
  const taken = captureOf(fen, uci, 0);
  const promotion = uci[4] as ChallengeMove["promotion"] | undefined;
  const castle = mover.type === "k" && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2 ? (to[0] === "g" ? "k" : "q") : "";
  const ep = mover.type === "p" && from[0] !== to[0] && !pieceAt(fen, to) ? "e" : "";
  const double = mover.type === "p" && Math.abs(Number(from[1]) - Number(to[1])) === 2 ? "b" : "";
  const flags = (taken && !ep ? "c" : "") + ep + castle + (promotion ? "p" : "") + double || "n";
  const move: ChallengeMove = { color: mover.color, piece: mover.type, from, to, flags, ...(taken ? { captured: taken.piece } : {}), ...(promotion ? { promotion } : {}), ...(inCheck(after) ? { check: true } : {}) };
  return { move, after };
}

/** A match's challenges as it's played: one per match, kept by the match (SoloMatch.challenges). */
export class ChallengeTracker {
  readonly list: Challenge[];
  progress: ChallengeProgress[];
  /** When each challenge was first seen done (Date.now()): the screen's check and its sound go from here, once. */
  readonly doneAt = new Map<ChallengeId, number>();
  /** When the intro began (the screen sets it on the battle's first playable frame); null until then. */
  introAt: number | null = null;
  /** The list opened by a tap on the tab (kept here: the battle's screens change every turn, the tab with them). */
  opened = false;
  /** The match's end (set once): what it earned. */
  result: ChallengeResult | null = null;
  private moves: ChallengeMove[] = [];
  private seen: { history: readonly string[]; bases: readonly Base[] | undefined; from: number } | null = null;

  constructor(readonly ids: readonly ChallengeId[]) {
    this.list = matchChallengeList({ ids });
    this.progress = this.list.map((c) => challengeProgress(c, [], "w"));
  }

  /**
   * Reads the board's moves since the battle began (`from`: the first time it's asked, kept after), for `you`. Returns the challenges
   * newly done by this update (the caller plays the sound). Cheap when nothing changed.
   */
  update(history: readonly string[], bases: readonly Base[] | undefined, from: number, you: "w" | "b", now = Date.now()): ChallengeId[] {
    if (this.result) return [];
    const was = this.seen;
    if (was && was.history === history && was.bases === bases) return [];
    const start = was?.from ?? from;
    // (Only the new moves when the board carries on from what was read; else the whole line again: a power took a move back.)
    const goesOn = was && was.bases === bases && history.length >= was.history.length && was.history.every((m, i) => history[i] === m);
    this.moves = goesOn ? [...this.moves, ...challengeMoves(history, bases, was.history.length)] : challengeMoves(history, bases, start);
    this.seen = { history, bases, from: start };
    return this.refresh(you, false, now);
  }

  /** The match's end: the last read with the result (a challenge met by the win itself comes now), then the earnings. */
  finish(you: "w" | "b", won: boolean, now = Date.now()): ChallengeResult {
    if (!this.result) {
      this.refresh(you, won, now);
      this.result = challengeResult(this.list, this.moves, you, won);
    }
    return this.result;
  }

  private refresh(you: "w" | "b", won: boolean, now: number): ChallengeId[] {
    this.progress = this.list.map((c) => challengeProgress(c, this.moves, you, won));
    const fresh: ChallengeId[] = [];
    for (const p of this.progress)
      if (p.done && !this.doneAt.has(p.id)) {
        this.doneAt.set(p.id, now);
        fresh.push(p.id);
      }
    return fresh;
  }
}
