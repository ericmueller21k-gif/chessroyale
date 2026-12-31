/**
 * Bramble, a honey bear with a jar and a bubble wand (BOSS_ROSTER "bramble"; Eric, Dec 27; docs/decisions/2026-12-27-bramble-rules.md).
 *
 * His passive, Honey bubbles:
 * - The first is blown after `honeyFirstSec` of battle time (Battle.now), then one every `honeyEverySec`, and holds nothing up. It bobs
 *   beside him until the end of his next turn, then goes over the board and pops or lands. One goes a turn; the rest wait.
 * - Only a pawn ever lands (Eric, Dec 30; docs/decisions/2026-12-30-bramble-bubbles.md): one of the first four bubbles, and one of the 11th
 *   to 13th (`landIn`), or the next pawn after it that finds a square (every second bubble after it is one). The rest are for show: shapes by
 *   honeyOdds, and all of them pop.
 * - Which lands and every shape come from the battle's own secret, and the host is asked for a square for every pawn, so nothing tells one
 *   that will land from one that will pop.
 * - It lands by Babur's guards (tiger.ts landCheck, landFrom). With all his pawns, or no square, it pops.
 * - Through the quiet around an ultimate it keeps bobbing. On a tower floor where another boss adds the pieces (`noAdd`) he blows none.
 *
 * His ultimate, the Honeycomb:
 * - The meter's warning on a turn; on his turn after it he lays the comb, then his move shows (the runner's bossMoveMoment, with his move
 *   known, so the engine can check the position you'll face). It covers the light or the dark squares of b2 to g7 (18): the color more of
 *   your moves land on, as long as your best move off it costs you at most combLossPawns. Neither color: he waits a turn, still warned.
 * - On his later turns the engine looks at it again after his move: when your best move off it would cost you more than combDryPawns, it
 *   dries up as your turn begins (no answer: it stays). With no move off it at all, whatever leaves you so, it always dries up then (clear).
 * - Your pieces standing on a cell are safe. The first to move onto one is sealed: the comb goes, and he eats the piece at once, then plays
 *   his move. A capture counts, and en passant counts by the square the pawn lands on. A castling rook and a promotion always land on
 *   the first or last rank, which the comb never reaches. Your king wipes the cell he steps on. His own pieces don't mind the honey.
 * - A move that ends the game springs nothing.
 * - He can't eat a piece when that would leave your king in check on his turn, open a check on his own king, or leave him no move. It then
 *   stays sealed (it can't move; it still blocks, attacks and defends, and the held pieces' rule keeps his own moves off it) and is eaten
 *   after the first of your moves that allows it. After sealTurns of your turns he lets it go: it's free where it stands.
 * - After combTurns of your turns with nothing caught it dries up.
 *
 * The judge counts a caught piece as gone (combExpected), for the scores, the bots, the hints and the God King's move, and he never plays
 * a move onto the comb (kingAvoids). A turn with the comb down, a piece sealed or a bubble just landed doesn't count for fair play.
 */
import { BOSS_POWERS, type BossPowerSettings, type BossPowerState, type BossState, type BrambleState, type HoneyComb, type PowerEvent, type Settings } from "@chessroyale/core";
import { BOSS_OPENING, boardEnd, newBoard } from "../boards.ts";
import { layerMoves, type BoardLayer } from "../board-layer.ts";
import type { EngineLike } from "../runner.ts";
import { applyMove, exchangeAt, exchangeNet, keptEnPassant, kingAttacked, legalMoves, pieceAt, positionOver, sideToMove, withoutPiece } from "../rules.ts";
import { stockfishRefuses, type MoveScore } from "../uci.ts";
import { VALUE, calmNow, from, heldBy, logit, meterFull, other, powerRoll, testSwitch, to, unleashed, type Battle, type BossRules, type JudgedEvaluation, type Side } from "./base.ts";
import { BALLOON_TEST_MOVES, bestOf, landCheck, type BalloonAsk, type HoopsAsk } from "./tiger.ts";

export const BRAMBLE_ID = "bramble";
type BrambleSettings = BossPowerSettings["bramble"];
export type HoneyShape = "p" | "n" | "b" | "r" | "q";
export type CombColor = "light" | "dark";

/**
 * His moments (ms), from his art's own lengths. `comb`: he sweeps his wand and the comb spreads from `spreadAt`. A caught piece: the comb
 * rushes in (`net`) and closes on it (`seal`), he goes wild (`turn`), runs to it (`run`), bites (`bite`), comes back (`back`) and settles
 * (`calm`, on both sides of his way back). A piece sealed on an earlier turn skips the first two.
 */
export const BRAMBLE_BEATS = { comb: { spreadAt: 1110, total: 2040 }, net: 500, seal: 545, turn: 1000, run: 420, bite: 1355, back: 420, calm: 2040 } as const;
/** (Only the comb holds the screen as a moment: a catch plays while he thinks, brambleTurnMs; the rest hold nothing up.) */
export const BRAMBLE_FX = { honeyLand: 0, honeyPop: 0, comb: BRAMBLE_BEATS.comb.total, combSeal: 0, combEat: 0, combWipe: 0, combDry: 0 } as const;

/** How long his turn's thinking lasts at least for a piece sealed or eaten as your move landed (0: neither). */
export function brambleTurnMs(view: { powers?: { events: readonly { kind: string }[] } | null }): number {
  const has = (kind: string) => !!view.powers?.events.some((e) => e.kind === kind);
  const B = BRAMBLE_BEATS;
  return (has("combSeal") ? B.net + B.seal : 0) + (has("combEat") ? B.turn + B.run + B.bite + B.back + B.calm : 0);
}

// ---------------- The honeycomb: its squares and what it does ----------------

const isColor = (c: unknown): c is CombColor => c === "light" || c === "dark";
const CELLS: Readonly<Record<CombColor, readonly string[]>> = (() => {
  const all = [..."bcdefg"].flatMap((f) => [2, 3, 4, 5, 6, 7].map((r) => ({ sq: `${f}${r}`, dark: ("abcdefgh".indexOf(f) + r) % 2 === 1 })));
  return { light: all.filter((x) => !x.dark).map((x) => x.sq), dark: all.filter((x) => x.dark).map((x) => x.sq) };
})();

/** A comb's cells still there (all 18 of its color, less the ones your king wiped). */
export const combCells = (comb: Pick<HoneyComb, "color" | "wiped">): string[] => CELLS[comb.color].filter((sq) => !comb.wiped.includes(sq));

/** The cells the crowd's move now can land on: the comb lying there (none: empty). */
export const combNow = (boss: Pick<BossState, "id" | "powers"> | null | undefined): string[] => {
  const comb = boss?.id === BRAMBLE_ID ? boss.powers?.bramble?.comb : null;
  return comb ? combCells(comb) : [];
};

/** What a crowd move that springs the comb costs: `lost`, what plain chess hasn't counted yet; `net`, what the move takes less the piece caught. */
interface Sprung {
  lost: number;
  net: number;
}
const sprungMemo = new Map<string, Sprung | null>();

/**
 * Whether the crowd's `move` (`fen`: before it) puts a piece on a cell of the comb, and what that costs; null: it springs nothing (another
 * square, the king, or a move that ends the game). Plain chess may already have him winning something on that square, so only the rest of
 * the piece's value is `lost` (exchangeAt): a pawn he would have taken back anyway isn't counted twice.
 */
export function combSprung(fen: string, move: string, cells: readonly string[]): Sprung | null {
  const sq = to(move);
  if (!cells.includes(sq)) return null;
  const piece = pieceAt(fen, from(move));
  if (!piece || piece.type === "k") return null;
  const key = `${fen}|${move}`;
  const hit = sprungMemo.get(key);
  if (hit !== undefined) return hit;
  let out: Sprung | null = null;
  try {
    const after = applyMove(fen, move);
    if (!positionOver(after)) {
      const value = VALUE[piece.type]!;
      const taken = pieceAt(fen, sq);
      // (En passant: a pawn's step to the side onto an empty square.)
      const gain = taken ? VALUE[taken.type]! : piece.type === "p" && move[0] !== sq[0] ? 1 : 0;
      out = { lost: Math.max(0, value - exchangeAt(after, sq)), net: gain - value };
    }
  } catch {
    out = null;
  }
  sprungMemo.set(key, out);
  if (sprungMemo.size > 2000) sprungMemo.delete(sprungMemo.keys().next().value!);
  return out;
}

/** The board once he has eaten the crowd's piece on `square` (`fen`: him to move), or null: he can't yet, and it stays sealed. */
export function combEaten(fen: string, square: string): string | null {
  const his = sideToMove(fen);
  const crowd = other(his);
  const after = keptEnPassant(withoutPiece(fen, square));
  if (kingAttacked(after, crowd) || (!kingAttacked(fen, his) && kingAttacked(after, his))) return null;
  return legalMoves(after).length && !stockfishRefuses(after) ? after : null;
}

// ---------------- The judge ----------------

/** The best plain score among the moves that spring nothing, or null: none was scored. */
const bestSafe = (scores: readonly (readonly [string, number])[], fen: string, cells: readonly string[]): number | null => {
  const safe = scores.filter(([m]) => !combSprung(fen, m, cells)).map(([, e]) => e);
  return safe.length ? Math.max(...safe) : null;
};

/**
 * A springing move's expected score with its piece counted as gone (combPawnLogit log-odds a pawn). It's also never more than the best
 * move off the comb plus what this move nets in material: the piece is gone before it can carry out any threat, so a fork wins nothing.
 */
export function combExpected(expected: number, sprung: Sprung | null, safe: number | null, s: Pick<BrambleSettings, "combPawnLogit"> = BOSS_POWERS.bramble): number {
  if (!sprung) return expected;
  const gone = logit(expected) - sprung.lost * s.combPawnLogit;
  const x = safe === null ? gone : Math.min(gone, logit(safe) + sprung.net * s.combPawnLogit);
  return Math.min(expected, 1 / (1 + Math.exp(-x)));
}

/** Top moves as the comb's judge ranks them (bots, hints), best first; a tie goes to the move off the comb, then by move. */
export function combRanked(top: readonly MoveScore[], fen: string, cells: readonly string[] | null | undefined): MoveScore[] {
  if (!cells?.length) return [...top];
  const safe = bestSafe(top.map((m) => [m.move, m.expected] as const), fen, cells);
  return top
    .map((m) => ({ m, sprung: combSprung(fen, m.move, cells) }))
    .map(({ m, sprung }) => ({ m: sprung ? { ...m, expected: combExpected(m.expected, sprung, safe) } : m, on: sprung ? 1 : 0 }))
    .sort((a, b) => b.m.expected - a.m.expected || a.on - b.on || (a.m.move < b.m.move ? -1 : 1))
    .map(({ m }) => m);
}

/** A board's evaluation as the comb's judge sees it: each springing move's piece gone, the best move the best of those. Pure. */
export function combJudged<E extends JudgedEvaluation>(evaluation: E, fen: string, cells: readonly string[]): E {
  if (!cells.length) return evaluation;
  const raw = Object.entries({ [evaluation.bestMove]: evaluation.bestExpected, ...evaluation.expectedAfter });
  const ranked = combRanked(raw.map(([move, expected]) => ({ move, expected }) as MoveScore), fen, cells);
  const by = new Map(ranked.map((m) => [m.move, m.expected]));
  const [best] = ranked;
  return { ...evaluation, bestMove: best!.move, bestExpected: best!.expected, expectedAfter: Object.fromEntries(Object.keys(evaluation.expectedAfter).map((m) => [m, by.get(m)!])) };
}

/** The moves off the comb the judge always scores and the bots may always pick: the `combSafe` best by a quick exchange check. */
export function combSafeMoves(fen: string, cells: readonly string[] | null | undefined, s: Pick<BrambleSettings, "combSafe"> = BOSS_POWERS.bramble): string[] {
  if (!cells?.length) return [];
  return legalMoves(fen)
    .filter((m) => !combSprung(fen, m, cells))
    .map((m) => ({ m, net: exchangeNet(fen, m) ?? 0 }))
    .sort((a, b) => b.net - a.net || (a.m < b.m ? -1 : 1))
    .slice(0, s.combSafe)
    .map((x) => x.m);
}

// ---------------- The engine's side ----------------

/** The crowd's moves in `fen` under the other bosses' marks (`only`: those alone, or undefined when nothing stops any). */
const leftBy = (fen: string, layer: BoardLayer | undefined): { legal: string[]; only: string[] | undefined } => {
  const all = legalMoves(fen);
  const legal = layer ? layerMoves(layer, fen, all).moves : all;
  return { legal, only: legal.length < all.length ? legal : undefined };
};

/**
 * Which color he lays (`fen`: the crowd to move, after his move), on this device's engines (the host's online, solo's, the sims'): the
 * color more of the crowd's moves land on first (a tie by `order`); the first whose best move off it is at most combLossPawns worse
 * than the crowd's best move of all. "": neither, or no answer. `layer`: what the other bosses of a floor have on the board (HoopsAsk).
 */
export async function combAnswer(engines: readonly EngineLike[], fen: string, order: number, layer?: BoardLayer, s: BrambleSettings = BOSS_POWERS.bramble): Promise<CombColor | ""> {
  const [engine] = engines;
  const { legal, only } = leftBy(fen, layer);
  if (!engine || !legal.length) return "";
  const best = await bestOf(engine, fen, only, s.combNodes);
  if (best === null) return "";
  const colors = (["light", "dark"] as const)
    .map((color, i) => ({ color, off: legal.filter((m) => !combSprung(fen, m, CELLS[color])), k: (order + i) % 2 }))
    .sort((a, b) => a.off.length - b.off.length || a.k - b.k);
  for (const { color, off } of colors) {
    if (!off.length) continue;
    const got = off.length === legal.length ? best : await bestOf(engine, fen, off, s.combNodes);
    if (got !== null && (logit(best) - logit(got)) / s.combPawnLogit <= s.combLossPawns) return color;
  }
  return "";
}

/** A comb already lying there (`cells`; `fen`: the crowd to move, after his move): "dry" when the crowd's best move off it costs over combDryPawns, else "". */
export async function combStays(engines: readonly EngineLike[], fen: string, cells: readonly string[], layer?: BoardLayer, s: BrambleSettings = BOSS_POWERS.bramble): Promise<"dry" | ""> {
  const [engine] = engines;
  const { legal, only } = leftBy(fen, layer);
  const off = legal.filter((m) => !combSprung(fen, m, cells));
  if (!engine || !off.length || off.length === legal.length) return "";
  const best = await bestOf(engine, fen, only, s.combNodes);
  const got = best === null ? null : await bestOf(engine, fen, off, s.combNodes);
  return best !== null && got !== null && (logit(best) - logit(got)) / s.combPawnLogit > s.combDryPawns ? "dry" : "";
}

// ---------------- His state ----------------

/** The test links' ?balloon= as his bubbles' shape. */
const TEST_SHAPE: Record<NonNullable<Settings["bossBalloonTest"]>, HoneyShape> = { pawn: "p", knight: "n", bishop: "b", rook: "r", queen: "q", fakequeen: "q" };
const fresh = (since: number, secret: number): BrambleState => ({ since, secret, sent: 0, landed: 0, last: null, comb: null, sealed: null });
export const brambleOf = (p: Pick<BossPowerState, "bramble"> | null | undefined): BrambleState => p?.bramble ?? fresh(0, 0);

type HoneyDraw = Pick<BrambleState, "sent" | "landed" | "secret" | "queens" | "test">;
/** How many bubbles past the battle's next landing's own (landIn, picked from the secret) the next one to go is: 0, that one; below, not yet; null: no more land. */
function pastPick(st: HoneyDraw, s: Pick<BrambleSettings, "landIn">): number | null {
  const span = s.landIn[st.landed];
  return span ? st.sent + 1 - span[0] - Math.floor(powerRoll(st.secret, "honey-land", st.landed) * (span[1] - span[0] + 1)) : null;
}

/**
 * The shape of the bubble beside him, or the next one: a pawn for the one picked to land and every second one after it until one has (rooks
 * and queens still show between them), else by honeyOdds. (From the secret, never the seed, which a screen could work it out from: a pawn
 * that should have been a rook would be one that lands.)
 */
export function honeyShape(st: HoneyDraw, s: Pick<BrambleSettings, "honeyOdds" | "landIn"> = BOSS_POWERS.bramble): HoneyShape {
  if (st.test) return st.test;
  const past = pastPick(st, s);
  if (past !== null && past >= 0 && past % 2 === 0) return "p";
  const r = powerRoll(st.secret, "honey", st.sent) * 100;
  let edge = 0;
  const shape = (["p", "n", "b", "r", "q"] as const).find((k) => r < (edge += s.honeyOdds[k])) ?? "p";
  return shape === "q" && !st.queens ? "r" : shape;
}

/** Whether the next bubble to go lands if it finds a square: any pawn from the one picked on. */
export const honeyLands = (st: HoneyDraw, s: Pick<BrambleSettings, "honeyOdds" | "landIn"> = BOSS_POWERS.bramble): boolean =>
  honeyShape(st, s) === "p" && (!!st.test || (pastPick(st, s) ?? -1) >= 0);

type HoneyClock = Pick<BrambleSettings, "honeyFirstSec" | "honeyEverySec">;
/** When he blows bubble `n` (0: the first), on the battle's clock. */
export const honeyDueAt = (since: number, n: number, s: HoneyClock = BOSS_POWERS.bramble): number => since + 1000 * (s.honeyFirstSec + n * s.honeyEverySec);

/** A bubble bobs beside him at clock time `now`: more were blown than have gone. */
export const honeyBobs = (st: Pick<BrambleState, "since" | "sent">, now: number, s: HoneyClock = BOSS_POWERS.bramble): boolean => now >= honeyDueAt(st.since, st.sent, s);

/**
 * His fields for the screens (NetBossPowers.bramble): the bubbles (honeyBobs says whether one bobs now, never with `noAdd`; `shape`, that one's or the next's),
 * how the last ended, the comb (its cells left and the crowd moves it still lasts), and the piece sealed. Nothing says what a bubble will do.
 */
export interface BrambleView {
  since: number;
  sent: number;
  shape: HoneyShape;
  last: BrambleState["last"];
  comb: { cells: string[]; left: number } | null;
  sealed: string | null;
}
export function brambleView(p: BossPowerState): BrambleView {
  const st = brambleOf(p);
  return { since: st.since, sent: st.sent, shape: honeyShape(st), last: st.last ? { ...st.last } : null, comb: st.comb ? { cells: combCells(st.comb), left: st.comb.left } : null, sealed: st.sealed };
}

export const BRAMBLE: BossRules = {
  id: BRAMBLE_ID,
  // The comb: the meter full as a turn begins, its warning that turn; laid on his turn after it (brambleBattle.lay). The admins' trigger is
  // kept until his next turn, with no warning.
  ultimateOnHisTurn: true,
  ultimate(next, t) {
    if (next.warnAt !== undefined || t.ultNext) return false;
    if (meterFull(next, t) || testSwitch(t, next)) {
      next.warnAt = t.turn;
      t.events.push({ kind: "warn", turn: t.turn });
    }
    return false;
  },
  // From the comb until it's gone and the piece it caught is eaten.
  ultimateRunning: (p, turn) => turn <= (p.ultAt ?? 0) || !!p.bramble?.comb || !!p.bramble?.sealed,
  // As the crowd's turn begins: how the bubble that went at the end of his turn ended.
  everyTurn(next, t) {
    const last = next.bramble?.last;
    if (last && last.at + 1 === t.turn) t.events.push(last.square ? { kind: "honeyLand", turn: t.turn, square: last.square, shape: last.shape } : { kind: "honeyPop", turn: t.turn, shape: last.shape });
  },
  // (His bubbles come by the clock and his turns: honeyAsk, afterBossMove.)
  passive() {},
  layer: (boss) => heldBy(boss, "sealed", boss.powers?.bramble?.sealed ? [boss.powers.bramble.sealed] : []),
  powerTurn(boss) {
    const st = boss.powers?.bramble;
    return !!st?.comb || !!st?.sealed || (!!st?.last?.square && st.last.at === boss.crowdMoves);
  },
  judge: {
    mustScore: (boss, fen) => combSafeMoves(fen, combNow(boss)),
    offer: (boss, fen) => combSafeMoves(fen, combNow(boss)),
    rank: (boss, top, fen) => combRanked(top, fen, combNow(boss)),
    evaluation: (boss, evaluation, fen) => combJudged(evaluation, fen, combNow(boss)),
  },
  kingAvoids: (boss, fen, move) => !!combSprung(fen, move, combNow(boss)),
  turnHoldMs: (view) => brambleTurnMs(view),
  opening: {
    // (What a bubble does is a draw of its own from the match's random source, kept from every device.)
    // (The test switches ?stage= and ?power=honey: a bubble waiting at every turn, as Babur's balloons come ready. ?balloon=pawn: Babur's
    // opening, a pawn gone from each side, and every bubble that can land does; any other piece: the same, and every bubble is one and pops.)
    setUp(b, at) {
      const waiting = b.settings.bossStageTest || b.settings.bossPowerTest === "honey";
      if (b.settings.bossBalloonTest) b.boards.set(at.boardId, newBoard(at.boardId, { ...BOSS_OPENING, moves: [...BALLOON_TEST_MOVES] }, BALLOON_TEST_MOVES.length, at.generation));
      const start = fresh(b.now() - (waiting ? 1000 * BOSS_POWERS.bramble.honeyEverySec * 1000 : 0), Math.floor(b.random() * 2 ** 32));
      const test = b.settings.bossBalloonTest;
      return { bramble: { ...start, queens: true, ...(test ? { test: TEST_SHAPE[test] } : {}) } };
    },
  },
  afterCrowdMove: (b, move) => brambleBattle.afterCrowdMove(b, move),
  afterBossMove(b, move, extras) {
    brambleBattle.follow(b, move);
    const comb = live(b)?.bramble?.comb;
    if (comb && extras?.hoops === "dry" && comb.at < b.state.boss!.crowdMoves) setHim(b, { comb: { ...comb, over: true } });
    brambleBattle.sendBubble(b, extras?.balloon ?? null, extras?.balloonGain ?? null);
  },
  followMove: (b, move) => brambleBattle.follow(b, move),
  followBoard: (b) => brambleBattle.follow(b, null),
  view: (p) => ({ bramble: brambleView(p) }),
};

// ---------------- His part in the match runner ----------------

const boardOf = (b: Battle) => b.boards.get(b.state.boards[0]!)!;
/** Changes his state, with his turn's `events`. */
const setHim = (b: Battle, change: Partial<BrambleState>, events: readonly PowerEvent[] = []): void => {
  const boss = b.state.boss!;
  const p = boss.powers!;
  b.state = { ...b.state, boss: { ...boss, powers: { ...p, bramble: { ...brambleOf(p), ...change }, events: [...p.events, ...events] } } };
};
/** The board changed outside a move: a base at its ply, the moves after it played from there. */
const setFen = (b: Battle, fen: string): void => {
  const board = boardOf(b);
  const ply = board.history.length;
  b.boards.set(b.state.boards[0]!, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen }] });
};
/** His powers in a battle still on, or null. */
const live = (b: Battle): BossPowerState | null => {
  const boss = b.state.boss;
  return boss?.id === BRAMBLE_ID && boss.powers && !boss.result ? boss.powers : null;
};

export const brambleBattle = {
  /** The comb comes on this turn of his: warned on an earlier turn, or the admins' trigger. */
  combDue(b: Battle): boolean {
    const p = live(b);
    if (!p || !b.bossToMove() || b.finalGameOver() || p.ultAt !== undefined) return false;
    return !!p.ultNext || (p.warnAt !== undefined && p.warnAt <= b.state.boss!.crowdMoves);
  },

  /**
   * What the host's engines need after his move (the boss request's `hoops`, with `comb`): to pick the color of a comb that's due, or
   * (`cells`) to say whether the one lying there leaves the crowd a sound move. Null: neither. `layer`: the other bosses' marks as the
   * crowd's next turn will have them (a floor of several).
   */
  combAsk(b: Battle, layer?: BoardLayer | null): HoopsAsk | null {
    const marks = layer ? { layer } : {};
    const lying = live(b)?.bramble?.comb;
    if (lying && b.bossToMove() && !b.finalGameOver()) return { order: 0, comb: true, cells: combCells(lying), ...marks };
    if (!brambleBattle.combDue(b)) return null;
    const p = live(b)!;
    return { order: Math.floor(powerRoll(p.seed, "comb-order", p.ults ?? 0) * 2 ** 32), comb: true, ...marks };
  },

  /**
   * His move is known and about to show (bossMoveMoment): he lays the comb in the color the engines picked (`answer`: the host's online,
   * this device's in solo), if it leaves the crowd a move off it. Returns how long it holds the screen; 0: nothing laid, so with no answer
   * the warning stays and he's asked again next turn.
   */
  lay(b: Battle, move: string, answer: string | null | undefined, layer?: BoardLayer | null): number {
    if (!isColor(answer) || !brambleBattle.combDue(b)) return 0;
    const after = applyMove(boardOf(b).fen, move);
    if (!leftBy(after, layer ?? undefined).legal.some((m) => !combSprung(after, m, CELLS[answer]))) return 0;
    const boss = b.state.boss!;
    const { ultNext: _trigger, ...p } = boss.powers!;
    b.state = { ...b.state, boss: { ...boss, powers: unleashed({ ...p, ultAt: boss.crowdMoves }) } };
    const comb: HoneyComb = { color: answer, at: boss.crowdMoves, left: Math.max(1, Math.round(BOSS_POWERS.bramble.combTurns)), wiped: [] };
    setHim(b, { comb }, [{ kind: "comb", turn: p.turn, squares: combCells(comb) }]);
    return BRAMBLE_FX.comb;
  },
  /** Whether his comb was laid this very turn, his move still to come. */
  sweeping: (b: Battle): boolean => !!b.state.boss?.powers?.events.some((e) => e.kind === "comb" && e.turn === b.state.boss!.powers!.turn),

  /**
   * As the crowd's turn begins, every boss's marks on the board (`allowed`: the moves it may play): the comb dries up when none of them
   * keeps off it, or when his engine found the best of them too costly (combStays).
   */
  clear(b: Battle, allowed: () => readonly string[]): void {
    const comb = live(b)?.bramble?.comb;
    const fen = comb ? boardOf(b).fen : "";
    if (!comb || sideToMove(fen) !== b.state.boss!.crowdSide || boardEnd(boardOf(b)) !== null) return;
    const cells = combCells(comb);
    if (comb.over || !allowed().some((m) => !combSprung(fen, m, cells))) setHim(b, { comb: null }, [{ kind: "combDry", turn: b.state.boss!.powers!.turn, squares: cells }]);
  },

  /** As the crowd's move lands: the comb catches the piece, loses a cell to the king, or dries up; and a sealed piece is eaten if it can be. */
  afterCrowdMove(b: Battle, move: string | null): void {
    const p = live(b);
    if (!p || !move) return;
    if (brambleOf(p).sealed) brambleBattle.follow(b, move);
    const st = brambleOf(live(b));
    if (!st.comb && !st.sealed) return;
    const fen = boardOf(b).fen;
    const crowd: Side = b.state.boss!.crowdSide;
    // (The game is over on the board, or the crowd's move was crossed out: nothing more happens.)
    if (sideToMove(fen) === crowd || boardEnd(boardOf(b)) !== null) return;
    const turn = p.turn;
    const events: PowerEvent[] = [];
    let { comb, sealed } = st;
    const waited = sealed ? (st.waited ?? 0) + 1 : 0;
    if (comb) {
      const sq = to(move);
      const piece = combCells(comb).includes(sq) ? pieceAt(fen, sq) : null;
      const caught = piece?.color === crowd;
      if (caught && piece.type !== "k") {
        events.push({ kind: "combSeal", turn, square: sq });
        [comb, sealed] = [null, sq];
      } else {
        if (caught) {
          events.push({ kind: "combWipe", turn, square: sq });
          comb = { ...comb, wiped: [...comb.wiped, sq] };
        }
        comb = { ...comb, left: comb.left - 1 };
        if (comb.left <= 0) {
          events.push({ kind: "combDry", turn, squares: combCells(comb) });
          comb = null;
        }
      }
    }
    const after = sealed ? combEaten(fen, sealed) : null;
    if (sealed && !after && waited >= BOSS_POWERS.bramble.sealTurns) {
      // (He never got to eat it: the honey dries and it's free.)
      events.push({ kind: "combDry", turn, squares: [sealed] });
      sealed = null;
    }
    if (!sealed || !after) return setHim(b, { comb, sealed, waited: sealed ? waited : 0 }, events);
    const piece = pieceAt(fen, sealed)!.type;
    setFen(b, after);
    setHim(b, { comb, sealed: null, waited: 0, eaten: { at: b.state.boss!.crowdMoves, square: sealed, piece } }, [...events, { kind: "combEat", turn, square: sealed, shape: piece as HoneyShape }]);
  },

  /** The crowd's piece still sealed, for the held pieces' rule on his next move: from the very turn it was caught. */
  sealedNow: (boss: BossState): string[] => (boss.powers?.bramble?.sealed ? [boss.powers.bramble.sealed] : []),

  /** A move or another boss's power changed the board: a sealed piece that moved is followed, one that's gone is let go. */
  follow(b: Battle, move: string | null): void {
    const sealed = live(b)?.bramble?.sealed;
    if (!sealed) return;
    const now = move && from(move) === sealed ? to(move) : sealed;
    const kept = pieceAt(boardOf(b).fen, now)?.color === b.state.boss!.crowdSide ? now : null;
    if (kept !== sealed) setHim(b, { sealed: kept });
  },

  /**
   * His turn's check of his bubbles, made once a turn as his move is asked for: whether one goes at the end of this turn. Then what the
   * engines need to land it (the boss request's `balloon`), the same ask for every pawn; null: none goes, or it's another piece, which pops.
   */
  honeyAsk(b: Battle): BalloonAsk | null {
    const p = live(b);
    if (!p || p.noAdd || !b.bossToMove()) return null;
    const at = b.state.boss!.crowdMoves;
    if (brambleOf(p).asked?.at !== at) setHim(b, { asked: { at, due: honeyBobs(brambleOf(p), b.now()) && !calmNow(b, true) } });
    const st = brambleOf(live(b));
    return st.asked?.due && honeyShape(st) === "p" ? { shape: "p", order: Math.floor(powerRoll(p.seed, "honey-order", st.sent) * 2 ** 32), blocks: [] } : null;
  },

  /** The end of his turn, his move played: a bubble due now lands on `square` (the engines' answer, checked: landCheck) or pops. */
  sendBubble(b: Battle, square: string | null, gain: number | null): void {
    const p = live(b);
    const st = brambleOf(p);
    const at = b.state.boss!.crowdMoves;
    if (!p || p.noAdd || st.asked?.at !== at || !st.asked.due) return;
    const fen = boardOf(b).fen;
    const crowd: Side = b.state.boss!.crowdSide;
    // (The battle is over on the board: nothing more happens.)
    if (sideToMove(fen) !== crowd || boardEnd(boardOf(b)) !== null) return;
    const shape = honeyShape(st);
    const after = square && honeyLands(st) ? landCheck(fen, "p", square, []) : null;
    if (after) setFen(b, after);
    setHim(b, { sent: st.sent + 1, landed: st.landed + (after ? 1 : 0), asked: { at, due: false }, last: { at, shape, square: after ? square : null, gain: after ? gain : null } });
  },
};
