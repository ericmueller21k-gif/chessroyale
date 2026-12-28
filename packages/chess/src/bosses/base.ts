/**
 * The base boss: what every boss's rules file (bosses/<boss>.ts) fills in, and the helpers they share. The dispatcher
 * (boss-powers.ts) calls these hooks, so the server, the solo game and every screen work out the same thing for any
 * boss. A boss is registered in bosses/index.ts by its BOSS_ROSTER id; its numbers live in BOSS_POWERS (settings.ts).
 *
 * The ground rules every boss keeps (boss-powers.ts):
 * - Every choice comes from the battle's seed (powerRoll) and the position: the same on every device and replay.
 * - A power never leaves anyone without a legal move and never breaks check (the dispatcher lifts a restriction that
 *   would leave none). The king is never frozen.
 * - The judge plays by the same rules (judgeTop, judgeCandidates, allowedSearch).
 * - Turns are the crowd's: turn N is the crowd's Nth move of the battle (crowdMoves + 1 while it's being picked).
 */
import {
  BOSS_POWERS,
  bossDef,
  mulberry32,
  type BossPowerSettings,
  type BossPowerState,
  type BossState,
  type MatchState,
  type PlayerState,
  type PowerEvent,
  type PowerId,
  type Settings,
  type StopReason,
} from "@chessroyale/core";
import type { BoardState } from "../boards.ts";
import type { HeldKind, LayerMarks } from "../board-layer.ts";
import type { Opening } from "../openings.ts";
import type { NetBoss, NetBossPowers } from "../protocol.ts";
import type * as Timing from "../boss-timing.ts";
import { pieceAt } from "../rules.ts";
import type { ScoredMove } from "../timeout-move.ts";
import type { EngineLike } from "../runner.ts";
import type { MoveScore } from "../uci.ts";

export type Side = "w" | "b";
export const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const other = (s: Side): Side => (s === "w" ? "b" : "w");
export const from = (m: string) => m.slice(0, 2);
export const to = (m: string) => m.slice(2, 4);

/** The crowd's pieces on `squares`, held by `boss`'s power (its part of the board layer: BossRules.layer); null for none. */
export function heldBy(boss: Pick<BossState, "id">, kind: HeldKind | "beam", squares: readonly string[]): LayerMarks | null {
  return squares.length ? { pieces: squares.map((square) => ({ square, kind, held: true, binds: "crowd", by: boss.id ?? "" })) } : null;
}

/** Material on the board for one side (pawns 1, knights and bishops 3, rooks 5, queens 9). */
export function materialOf(fen: string, side: Side): number {
  let total = 0;
  for (const c of fen.split(" ")[0]!) {
    const v = VALUE[c.toLowerCase()];
    if (v && (c === c.toUpperCase()) === (side === "w")) total += v;
  }
  return total;
}

/** A number in [0, 1) from the battle's seed and what it's for: the same on every device and every replay. */
export function powerRoll(seed: number, ...parts: readonly (string | number)[]): number {
  let h = (seed >>> 0) ^ 0x9e3779b9;
  for (const ch of parts.join("|")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return mulberry32(h)();
}

/** The boss's powers, if it has any (its template's passive and ultimate); none in a form without them (the Hidden Boss's child). */
export function bossPowers(boss: (Pick<BossState, "id"> & { form?: BossState["form"] }) | null | undefined): { passive: PowerId; ultimate: PowerId } | null {
  if (boss?.form === "child") return null;
  return bossDef(boss?.id)?.powers ?? null;
}

/** The crowd turn being picked now. */
export const turnOf = (boss: Pick<BossState, "crowdMoves">) => boss.crowdMoves + 1;

/** The crowd's half of the board (ranks 1-4 for White, 5-8 for Black). */
export function crowdHalf(crowd: Side): string[] {
  const out: string[] = [];
  for (const f of "abcdefgh") for (let r = crowd === "w" ? 1 : 5; r <= (crowd === "w" ? 4 : 8); r++) out.push(`${f}${r}`);
  return out;
}

/**
 * The squares a move touches: where it starts and lands, every square it passes over on its way (a slide along a
 * rank, file or diagonal; a pawn's double step), and a castling king's way on to his rook's corner (`fen` says it's a
 * king). A knight's jump passes over nothing.
 */
export function moveSquares(move: string, fen?: string): string[] {
  const a = from(move);
  const b = to(move);
  const out = [a, b];
  const f0 = a.charCodeAt(0) - 97;
  const r0 = Number(a[1]) - 1;
  const df = b.charCodeAt(0) - 97 - f0;
  const dr = Number(b[1]) - 1 - r0;
  const sq = (f: number, r: number) => `${"abcdefgh"[f]}${r + 1}`;
  if (df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr)) {
    const n = Math.max(Math.abs(df), Math.abs(dr));
    for (let k = 1; k < n; k++) out.push(sq(f0 + Math.sign(df) * k, r0 + Math.sign(dr) * k));
  }
  if (fen && dr === 0 && Math.abs(df) === 2 && pieceAt(fen, a)?.type === "k") {
    // (Castling: his way past the square he lands on, to the rook's corner.)
    for (let f = f0 + df + Math.sign(df); f >= 0 && f <= 7; f += Math.sign(df)) out.push(sq(f, r0));
  }
  return out;
}

/**
 * Each position's top move at `nodes`, shared out over the engines (each takes the next position as it's free): Big
 * Boy's bounce and Alfil's fusion and Slam weigh their candidates this way.
 */
export async function topEach(engines: readonly EngineLike[], fens: readonly string[], nodes: number): Promise<(MoveScore | undefined)[]> {
  return eachOn(engines, fens, async (e, fen) => (await (e.topMovesAt ? e.topMovesAt(fen, 1, nodes) : e.topMoves(fen, 1)))[0]);
}

/** `work` on each item, shared out over the engines (each takes the next item as it's free); in the items' order. */
export async function eachOn<T, R>(engines: readonly EngineLike[], items: readonly T[], work: (engine: EngineLike, item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    engines.map(async (e) => {
      while (next < items.length) {
        const i = next++;
        out[i] = await work(e, items[i]!);
      }
    }),
  );
  return out;
}

export const logit = (x: number) => {
  const q = Math.min(0.999, Math.max(0.001, x));
  return Math.log(q / (1 - q));
};

/**
 * How much a move gives away against the best: points of expected score (0-100) and log-odds. Log-odds
 * catch a blunder in a position that's already won or lost, where the points shrink (0.05 to 0.01 is 4
 * points but throws the rest away).
 */
export function moveLoss(best: number, got: number): { points: number; logit: number } {
  const g = Math.min(best, got);
  return { points: (best - g) * 100, logit: logit(best) - logit(g) };
}

// ---------------- The pass guard ----------------

/**
 * The host's answer that a power spending his whole turn waits (the pass guard): he plays his move instead. Asked for
 * only by a request marked `pass`, and taken by the server for that step only.
 */
export const PASS_WAIT = "wait";

/** One position a power that spends his whole turn can leave (the crowd to move), as the engine scored it. */
export interface PassScore {
  fen: string;
  /** His expected score there. */
  expected: number;
  /** What it gains him against his evaluation before it (him to move: his best move's), in pawns (log-odds, bouncePawnLogit). */
  gain: number;
}

/**
 * Each position a power that spends his whole turn can leave (`after`, the crowd to move: Alfil's fusion's squares, the
 * Carrot Patch's pass), scored against the position before (`fen`, him to move), each searched at `nodes` on this
 * device's engines (the host's online, solo's, the sims'). `ahead`: put on every position before it's searched, the one
 * before too, so both sides of the comparison see the same board (Alfil's Slam's pieces down when they land right
 * after). Null: no engine, or no answer for the position before.
 */
export async function passScores(
  engines: readonly EngineLike[],
  fen: string,
  after: readonly string[],
  nodes: number,
  s: Pick<BossPowerSettings, "bouncePawnLogit"> = BOSS_POWERS,
  ahead: ((fen: string) => string) | null = null,
): Promise<PassScore[] | null> {
  if (!after.length || !engines.length) return null;
  const [before, ...scored] = await topEach(engines, [fen, ...after].map((f) => (ahead ? ahead(f) : f)), nodes);
  if (!before) return null;
  return after.flatMap((f, i) => {
    const m = scored[i];
    return m ? [{ fen: f, expected: 1 - m.expected, gain: (logit(1 - m.expected) - logit(before.expected)) / s.bouncePawnLogit }] : [];
  });
}

/**
 * The pass guard (Eric, Oct 18; docs/decisions/2026-10-18-turn-passing-guard.md), one rule for every power that spends
 * his whole turn (Alfil's fusion, Chub & Chirp's Carrot Patch cast): passing loses real material when what the power
 * gains him (PassScore.gain, for the way it would go) is passGuardPawns or more below zero, a piece of his left hanging
 * or worse. Then the power waits a turn and he plays his move; it's checked again on his next turn, with no cap.
 */
export const passLoses = (gain: number, s: Pick<BossPowerSettings, "passGuardPawns"> = BOSS_POWERS): boolean => gain <= -s.passGuardPawns;

/** The host's answer for such a power: PASS_WAIT when passing loses real material (passLoses), else the position picked; null: no pick (it comes as ever). */
export const passAnswer = (pick: { fen: string; gain: number } | null, s: Pick<BossPowerSettings, "passGuardPawns"> = BOSS_POWERS): string | null =>
  pick ? (passLoses(pick.gain, s) ? PASS_WAIT : pick.fen) : null;

// ---------------- The ultimate's meter ----------------

/** The rates the meter fills at (BOSS_POWERS). */
export type RageRates = Pick<BossPowerSettings, "rageFull" | "rageOverTime" | "ragePerMove" | "rageAheadMax" | "rageAheadFull" | "ragePerMaterial" | "rageSpeed">;

/**
 * One crowd move's worth of rage over time: ragePerMove, plus up to rageAheadMax more while the crowd is ahead on the
 * judged eval (`judged`: its expected score after the move, 0-1; all of it from rageAheadFull). Nothing with the
 * switch off (rageOverTime).
 */
export function rageTick(judged: number | undefined, s: RageRates = BOSS_POWERS): number {
  if (!s.rageOverTime) return 0;
  const ahead = judged === undefined ? 0 : Math.max(0, Math.min(1, (judged - 0.5) / Math.max(0.01, s.rageAheadFull - 0.5)));
  return s.ragePerMove + s.rageAheadMax * ahead;
}

/** Rage points gathered all battle: the charge from time, the eval and strikes, plus the boss's own material lost. */
export function ragePoints(p: Pick<BossPowerState, "charge" | "lost">, s: Pick<RageRates, "ragePerMaterial"> = BOSS_POWERS): number {
  return (p.charge ?? 0) + p.lost * s.ragePerMaterial;
}

/**
 * The boss is in danger (BOSS_POWERS.dangerAt; Eric, Nov 26, about Birdie): the crowd's expected score after its last move, as the
 * judge has it (`judged`), at or above dangerAt. Nothing judged yet: not in danger. Only Birdie's Fall and the bosses in
 * `dangerBosses` read it (not Chandy's Dodge: his meter or your mate only, since Nov 26): every other boss's meter fills as it
 * always has (docs/decisions/2026-11-26-ult-danger-birdie-only.md).
 */
export const inDanger = (judged: number | undefined, s: Pick<BossPowerSettings, "dangerAt"> = BOSS_POWERS): boolean => judged !== undefined && judged >= s.dangerAt;

/**
 * The meter's charge for a boss in `dangerBosses` in danger (inDanger) who hasn't used his ultimate yet this battle (`ults` 0): at
 * least what makes it full now (rageNow at rageFull, with his material lost), so its step warns (or brings it) this turn. Otherwise
 * `charge` as it is: once he has used one, the rule is done for the battle (Eric, Nov 26: never ulting twice close together).
 */
export function dangerCharge(id: string, p: Pick<BossPowerState, "charge" | "lost" | "rageUsed" | "judged" | "ults">, speed: number, s: Pick<RageRates, "rageFull" | "ragePerMaterial"> & Pick<BossPowerSettings, "dangerAt" | "dangerBosses"> = BOSS_POWERS): number {
  const charge = p.charge ?? 0;
  if (!s.dangerBosses.includes(id) || (p.ults ?? 0) > 0 || !inDanger(p.judged, s)) return charge;
  // (A hair over full, so the meter reads full whatever the rounding of the division.)
  return Math.max(charge, s.rageFull / Math.max(1e-6, speed) + (p.rageUsed ?? 0) - p.lost * s.ragePerMaterial + 1e-6);
}

/** How fast a boss's meter fills (BOSS_POWERS.rageSpeed: every gain times this). */
export const rageSpeedOf = (id: string | undefined, s: Pick<RageRates, "rageSpeed"> = BOSS_POWERS): number => (id && s.rageSpeed[id]) || 1;

/**
 * The meter now, in rage points: what was gathered since the last ultimate spent it (and since its effect ended),
 * times the boss's speed. 0 to rageFull and past it (a full meter waits for its ultimate).
 */
export function rageNow(p: Pick<BossPowerState, "charge" | "lost" | "rageUsed">, speed: number, s: Pick<RageRates, "ragePerMaterial"> = BOSS_POWERS): number {
  return Math.max(0, ragePoints(p, s) - (p.rageUsed ?? 0)) * speed;
}

// ---------------- The real-time meter ----------------

/**
 * The real-time meter, one block for every power that runs on real time (Puddles' seeds, Timber's scraps):
 * how many ticks have come by clock time `now` (ms, the battle's clock: Battle.now, the server's online, the page's
 * visible time solo, the sims' own) since `since`, one every `everyMs`, and when the next one comes. A pure function of
 * two numbers, so the server and every device agree with nothing sent as a tick lands, and nothing runs per frame: a
 * screen reads it on a timer of its own (the seed meter's and the workshop strip's 250 ms) or when it next draws.
 */
export function ticksAt(since: number, now: number, everyMs: number): { ticks: number; next: number } {
  const every = Math.max(1, everyMs);
  const ticks = Math.floor(Math.max(0, now - since) / every);
  return { ticks, next: since + (ticks + 1) * every };
}

// ---------------- The base boss ----------------

/** What a boss's hooks get as a crowd turn begins (prepareTurn). Events go in `events`, in the order they happen. */
/** The brain for one move of the boss's: Maia at `rating` (null: Stockfish), Stockfish at `elo` (Maia's stand-in too). */
export interface BrainNow {
  rating: number | null;
  elo: number;
  /** Maia's move drawn as BOSS_BRAIN draws it, not by the battle's own looser draw. */
  steady?: true;
}

export interface TurnContext {
  /** The crowd turn being set up. */
  turn: number;
  /** The position, the crowd to move. */
  fen: string;
  crowd: Side;
  seed: number;
  /** The boss's powers (its BOSS_ROSTER template). */
  passive: PowerId;
  ultimate: PowerId;
  /** The test switch (?power=): this ultimate comes early. */
  test: string;
  /** The test trigger (an admin's) was pulled: bring the ultimate now, without the warning. */
  ultNext: boolean;
  /** The boss's move just played (Hollow covers its piece's square after his first). */
  lastMove: string | null;
  /** How fast this boss's meter fills (rageSpeedOf). */
  rageSpeed: number;
  s: BossPowerSettings;
  events: PowerEvent[];
  /**
   * Several bosses on one side: the crowd's allowed moves this turn on the whole side (every boss's limits, the lift; worked out
   * only when asked). Left out (one boss): his own limits decide (Chandy's last chance read them until Nov 26).
   */
  crowdMoves?: () => readonly string[];
  /**
   * A Battle Tower item keeps his powers still at this turn change (Hush, Slow Start; chess tower-uses.ts): the dispatcher skips the
   * ultimate's step and the passive, and everyTurn still shows what his move did. An everyTurn that starts a power of its own (Dash's
   * Scramble Rush) holds it.
   */
  quiet?: boolean;
  /**
   * The quiet around an ultimate holds at this turn change (BOSS_POWERS.ultQuiet: his own window, or on a floor of several any boss's):
   * the dispatcher skips the passive; an everyTurn that starts something of its own (Dash's clock fit and pop-off) leaves it, and one
   * under way holds its count (Grex's sparkler). His ultimate's own steps go on.
   */
  calm?: boolean;
  /**
   * A floor of several (BOSS_POWERS.ultQuiet.floorWide): another boss's window holds at this turn change and his own doesn't, so no
   * ultimate of his starts: the dispatcher holds his ultimate's step, and an everyTurn that warns of one of his own leaves it (Dash's
   * Scramble Rush). One already warned goes on.
   */
  floor?: boolean;
}

/**
 * A boss's rules: the hooks the dispatcher (boss-powers.ts) calls. Each hook sees only its own boss's battles, so it
 * reads and writes only its own state (BossPowerState's fields for its powers). Hooks change `next` in place, as the
 * turn is set up.
 */
export interface BossRules {
  /** Its BOSS_ROSTER id. */
  id: string;
  /**
   * Its ultimate comes at the start of the boss's turn, after the crowd's move (Hollow's Lights out, Big Boy's Big
   * Bounce), not as a crowd turn begins: the test trigger is kept until then.
   */
  ultimateOnHisTurn?: boolean;
  /** The test trigger is worked out at his turn, after his move (Wrangler's line-up): kept until its ultimate comes. */
  triggerAtHisTurn?: boolean;
  /**
   * His move has put the ultimate due at crowd turn `turn` on the board already (Wrangler's line-up, or the trigger's stand-in drag):
   * on a floor of several the quiet around another boss's ultimate never holds its step (BOSS_POWERS.ultQuiet.floorWide), so it lands
   * with what's on the board. His turn doesn't prepare one while that quiet holds.
   */
  prepared?(p: BossPowerState, turn: number): boolean;
  /**
   * Several bosses on one side: its ultimate can't wait for his own turn change (Chandy's last chance used it, Nov 19 to Nov 26: no
   * boss does now; docs/decisions/2026-11-26-chandy-mate-dodge.md), asked at every turn change (`p`: his powers as his last turn left them; `t.crowdMoves`: the side's allowed
   * moves). Yes: his ultimate's step runs at this turn change, first, the others' waiting, and he holds the crowd's turn (its show
   * read from him, as at his own turn change). The Battle Tower's audit 1, finding 2 (docs/decisions/2026-11-19-ultimate-now.md).
   */
  ultimateNow?(p: BossPowerState, t: TurnContext): boolean;
  /**
   * Its ultimate comes once a battle (Chub & Chirp's Carrot Patch): once it has come, the meter is off (nothing
   * gathers: its ultimateRunning holds for the rest of the battle) and the test trigger refuses.
   */
  ultimateOnce?: boolean;
  /**
   * Its ultimate comes at most this many times a battle (Smudgy's Repaint): after the last, as after a once-a-battle
   * ultimate, the meter is off (its ultimateRunning holds for the rest of the battle) and the test trigger refuses.
   */
  ultimateMax?: number;
  /**
   * After its last ultimate (ultimateMax) the meter stays on the bar, empty and dimmed, rather than going (Timber, Nov 2: nothing
   * hidden; Chub & Chirp and Smudgy since Dec 22: their name and level dropped 6 px as it went).
   */
  spentMeterShown?: boolean;
  /**
   * The God King's help doesn't work against this boss (the Hidden Boss's passive): his move, his strike and his Last
   * Stand never come (the runner's kingDecision, callStrike, lastStandFor). A player's try at his move or strike spends a
   * charge as if it had worked (the runner's kingTried; Eric, Oct 14); the Last Stand, which nobody calls, spends nothing.
   */
  blocksKing?: boolean;
  /**
   * The boss never strikes the crowd: nobody is knocked out every bossKillEvery moves (the runner's bossKillDue), and
   * the screens get no count to its next strike (`strikeIn` null). The Hidden Boss: his real fight is a squad of four,
   * who must all reach phase 2's four boards (Oct 14).
   */
  noStrikes?: boolean;
  /**
   * Out of time is never a loss against this boss (Dash, Nov 3: the brief's "never an instant loss on time"): the battle's bank
   * running out doesn't end it (the runner's bossOutOfTime); a move nobody picked in time gets `outOfTime`'s move instead.
   */
  noTimeLoss?: boolean;
  /**
   * Nobody picked in time (every pick of the round empty, the God King not playing it): the move played for the crowd, drawn
   * with this boss's own seed (Dash's flag: the timeout move, TIMEOUT_MOVE; `allowed`, the moves the crowd may play; `ranked`,
   * the round's scored moves, best first). Null: the runner's timeout move as for any other turn nobody picked. The runner
   * marks the round `flag`, and afterCrowdMove's `judged` says so. `random`: the timeout limit's random stage (past
   * TIMEOUT_MOVE.safeAllowed of the battle's own timeouts: a legal move at random, by the same draw).
   */
  outOfTime?(boss: BossState, fen: string, allowed: readonly string[], ranked: readonly ScoredMove[], random?: boolean): string | null;
  /** Beaten: the board holds this long for its fall before the result screen, solo and online (the Hidden Boss's collapse). */
  fallMs?: number;
  /**
   * The battle lost on time against him: the board holds this long for his scene before the result screen, solo and online (the
   * Abominable Snowman's blizzard: your pieces frozen and shattered when his clock runs out; SNOWMAN_BEATS.timeUp).
   */
  timeUpMs?: number;
  /**
   * Its own meter instead of the rage meter (Wrangler's: his moves fill it, nothing else): how full (0-1) as crowd turn
   * `turn` is picked, or null (none shown). The King's strike adds nothing to it.
   */
  meter?(p: BossPowerState, turn: number, s: BossPowerSettings): number | null;
  /**
   * His own meter, full as a turn begins, brings his ultimate's warning then (Chandy's Dodge): the quiet around an ultimate's look ahead
   * reads it (quietAhead). Left out: his own meter warns of nothing that can be known a turn ahead (Birdie's Fall and the Hidden Boss's
   * bullet clock come at once; Wrangler's can sit full looking for a line-up).
   */
  meterWarns?: boolean;
  /** As a crowd turn begins, first: what wore off (its passive's state after its turns). */
  wearOff?(next: BossPowerState, t: TurnContext): void;
  /**
   * The ultimate's step as a crowd turn begins, while none is under way (`ultAt` unset): the meter, the warning, the
   * trigger, the test switch. True when it comes now (the passive then waits a turn if it was due). It comes again and
   * again: once its effect is over (ultimateRunning) the dispatcher clears `warnAt` and `ultAt`, and the meter fills
   * again from empty.
   */
  ultimate(next: BossPowerState, t: TurnContext): boolean;
  /**
   * A test switch of his own that brings an ultimate of his as the template's does (warned as the second turn begins: Boingo's
   * ?power=stack, his tower, where the template's is the funhouse), so the quiet's look ahead (quietAhead) foresees its warning too.
   */
  testUltimate?(test: string): boolean;
  /**
   * Its ultimate's effect still runs on crowd turn `turn` (it came at `p.ultAt`): the meter stays empty and no other
   * ultimate can come. Without it, the effect is its own turn only (the Big Bounce). Read from the state
   * as the previous turn left it, before anything wears off.
   */
  ultimateRunning?(p: BossPowerState, turn: number, s: BossPowerSettings): boolean;
  /**
   * The quiet window's middle (BOSS_POWERS.ultQuiet): its ultimate's own effect still runs on crowd turn `turn`, for a boss whose
   * ultimateRunning also holds the meter spent for good after his last (`ults` at the cap: Timber's, Alfil's, the Stranger's...) or a
   * lasting form (Armored Birdie). Left out: ultimateRunning.
   */
  ultEffect?(p: BossPowerState, turn: number, s: BossPowerSettings): boolean;
  /**
   * An ultimate of his own beside the meter's, for the quiet window (Dash's Scramble Rush: warned through `warned`): the crowd turn it
   * came, or null: none yet.
   */
  ultOwn?(p: BossPowerState): number | null;
  /** Every turn after the ultimate's step (Grex's barrage). */
  everyTurn?(next: BossPowerState, t: TurnContext): void;
  /**
   * A warning of his own is out beside the meter's `warnAt` (Dash's Scramble Rush warned and still to come; Folio's crease line). It
   * changes only through `everyTurn`, the ultimate or `calm`, never through the passive: the Hush reads any change between its loud and
   * quiet runs as an ultimate and empties his meter (runner.ts, the Hush's `own`; the delta review of #1318).
   */
  warned?(p: BossPowerState): boolean;
  /**
   * His powers with what he keeps of his own toward an ultimate called off (Lullaby; a Hush that quiets the turn change it would come
   * at; v2, Dec 7): his own warning (Dash's Rush, Folio's crease line) and his own meter emptied (Chandy's Dodge meter, Wrangler's, Birdie's fall).
   * The meter's `warnAt` and `rageUsed` are the caller's. `turn`: the crowd turn now.
   */
  calm?(p: BossPowerState, turn: number): BossPowerState;
  /** The passive's step. */
  passive(next: BossPowerState, t: TurnContext): void;
  /**
   * Its marks on the board now (`fen`: the position, either side to move), its part of the board layer (board-layer.ts): the
   * crowd's pieces its powers hold (`heldBy`): Ginger's frozen piece, his blizzard's and Super Freeze's ice, Boingo's frozen
   * piece, Moo's stunned pieces, Folio's folded piece, Chandy's dizzy pieces and those under his beam; and its marks on
   * squares: Boingo's pies, Big Boy's toy blocks, Puddles' plants, Chandy's beam and scatter shot, Don Dough's dough; its
   * edges: Sawyer's saw cut and board saw, Folio's crease; and its shields: Don Dough's gold, Chandy's shields. One rule for all
   * of them (Eric, Oct 27): the dispatcher leaves out every move the layer stops for the side to move (a held piece's, castling
   * with a held rook, onto or through a square's mark, across an edge's, taking a shielded piece), then the boss's other limits
   * (`crowdFilter`, `bossStops`),
   * and lifts them all for the turn if no move is left. A power with marks on the board says so here, never in `crowdFilter`
   * or `bossStops`.
   */
  layer?(boss: BossState, fen: string): LayerMarks | null;
  /** Its other limits on the crowd's moves this turn (the dispatcher lifts them for the turn if none are left). */
  crowdFilter?(allowed: string[], boss: BossState, fen: string): string[];
  /** What else stops the boss's own moves now (Sawyer's first move, a pawn's; the hoops), or null: nothing does. */
  bossStops?(boss: BossState): ((move: string, fen: string) => boolean) | null;
  /**
   * Several bosses on one side: what of its `bossStops` binds the other bosses' moves too (the side's guards: Smudgy's disguise),
   * or null: none (Sawyer's first move, a pawn's, and Smudgy's forced moves bind only his own). Left out: all of its `bossStops`
   * (the hoops, Big Boy's toys). sideBossAllowed.
   */
  sideStops?(boss: BossState): ((move: string, fen: string) => boolean) | null;
  /**
   * Which of its powers stops `move` now, either side (for the screens' words: a refused move of yours, the boss's only
   * move through it), or null. It reads only fields the screens' view carries too (`StopFields`), so the app asks it.
   */
  stopReason?(boss: { powers?: StopFields | null }, fen: string, move: string): StopReason | null;
  /**
   * A power touches this crowd turn: its picks don't count as fair-play signals. `fen`: the position, the crowd to move, for a
   * boss whose answer depends on it (Big Boy's toy blocks count only when they take one of the crowd's moves away); every other
   * boss reads its state alone. Without it, such a boss answers as if its power touched the turn (its toys up: a power turn).
   */
  powerTurn?(boss: BossState, fen?: string): boolean;
  /**
   * Its powers only hold some of the crowd's pieces for a turn (the board and the judge's numbers are plain chess's): such a power
   * turn counts for fair play after all when every legal move was scored, the best of them all is a move the crowd may play, and it
   * may play more than one (the runner's heldTurnCounts). Then the turn is plain chess with some worse moves held, judged as the
   * player faced it. The Abominable Snowman's (the review of #1587, S1: on his 3-minute clock, a third of your turns are frozen).
   */
  heldOnly?: true;
  /**
   * Something of its powers is on the board now that powerTurn, bossStops and crowdFilter don't show (Hollow's dark, the
   * Roman candle's shadows, the carrots): the God King's Last Stand sits out (boardAltered in boss-powers.ts).
   */
  altersBoard?(boss: BossState): boolean;
  /**
   * The Last Stand's own test for this boss, in place of boardAltered's general one (its powerTurn, bossStops, crowdFilter and
   * altersBoard then don't count for the Last Stand): its powers change the board for the crowd's move `played` (`fen`: before
   * it). `reply`: the boss's reply the judge fears, the one the Last Stand would replay (undefined: not known). Big Boy's (Eric's
   * (b), Nov 18): only when his toy blocks take that reply away.
   */
  standAltered?(boss: BossState, fen: string, played: string, reply: string | undefined): boolean;
  /** The squares that show ice (`crowdAllowed`: the dispatcher's). */
  iced?(boss: BossState, fen: string, crowdAllowed: (boss: BossState, fen: string) => string[] | null): string[];
  /**
   * The judge's view of a crowd turn under its rules (Grex's fire): moves it must score too, the top moves as it ranks
   * them, and a board's evaluation as it sees it. Without it, the engine's numbers stand as they are.
   */
  judge?: {
    mustScore(boss: BossState, fen: string): string[];
    /**
     * Of those, the moves the bots may pick too (scored before they pick, beside the engine's top moves): Chub & Chirp's
     * race, the moves that pull a carrot. Without it, the bots pick from the top moves only (Grex's fire).
     */
    offer?(boss: BossState, fen: string): string[];
    rank(boss: BossState, top: readonly MoveScore[], fen: string): MoveScore[];
    evaluation<E extends JudgedEvaluation>(boss: BossState, evaluation: E, fen: string): E;
  };
  /** A move the God King never plays for the crowd (`fen`: the crowd to move), whatever its score: Bramble's honeycomb would catch its piece. */
  kingAvoids?(boss: BossState, fen: string, move: string): boolean;
  /**
   * The judge's look past the crowd's move (Sawyer's Saw Swap, Eric, Nov 21): of `allowed` (the crowd's moves this turn, the crowd to
   * move), those that set off a power as they land, each with the board after it (the boss to move). The judge scores such a move on
   * that board instead of the one right after it: one search of it, on the device that scores the turn (the lobby sends the boards in
   * the job, `swap`), its best line read from the crowd's side (swapScores, swapJudged). Without it: none.
   */
  judgeAfter?(b: Battle, allowed: readonly string[]): Record<string, string>;
  /**
   * In the match: what happens after any crowd move (Grex's fire burns what was left on a tile ablaze). `judged`: the
   * judge's numbers for it (a scored round's; none for a move a power played for the crowd), which Folio's Revision reads.
   */
  afterCrowdMove?(b: Battle, move: string | null, judged?: JudgedMove | null): void;
  /**
   * The crowd's move just played was crossed out (Folio's Revision: the board went back to before the boss's last move):
   * its round doesn't count for fair play (the runner marks it `power` after the move).
   */
  crossedOut?(boss: BossState): boolean;
  /** In the match: a crowd turn has just been set up (prepareTurn): the Hidden Boss's bullet clock sets every bank as it comes. */
  turnBegun?(b: Battle): void;
  /**
   * In the match: what happens after the boss's own move, before the crowd's next turn is set up (Sawyer saws the pawn of
   * his first move in two; the halves follow every move; Wrangler's long pull, drag and showdown line-up). `extras`:
   * what the boss's turn worked out besides the move (the host's answer online, this device's in solo).
   */
  afterBossMove?(b: Battle, move: string, extras?: BossMoveExtras): void;
  /**
   * Several bosses on one side: another boss's move was just played (`fenBefore`: the position before it). What of his follows
   * pieces on the board follows it, as it follows the crowd's moves (afterCrowdMove) and his own (afterBossMove), so every move
   * on the board reaches every boss's trackers: Smudgy's hidden rook (and its unmasking), Sawyer's split halves, Alfil's Tusks
   * pawns and elephants, Don Dough's gold, Chandy's locks and aim, Boingo's splats. The leapfrog hop (a pawn's, before Hopper's
   * move) reaches them as a move too. One boss: never called.
   */
  followMove?(b: Battle, move: string, fenBefore: string): void;
  /**
   * Several bosses on one side: the board may have changed outside a move (another boss's power: Wrangler's line-up or pull,
   * Smudgy's swap or Repaint, Alfil's fusion, Revision): a piece of the side he tracks that no longer stands where he tracks it is
   * let go, as a capture lets it go (Smudgy's hidden rook, Sawyer's halves, Alfil's Tusks pawns and elephants, Don Dough's gold).
   * Run after every boss's turn and every crowd move. One boss: never called.
   */
  followBoard?(b: Battle): void;
  /**
   * A boss move its rules play as something else (Wrangler's long pull, written as its three squares: the double step,
   * then the pawn goes on in afterBossMove), with the move as the screens name it. Null: an ordinary move.
   */
  specialMove?(boss: BossState, fen: string, move: string): { play: string; san: string } | null;
  /**
   * The boss plays at full strength for a stretch of his moves, the crowd's turns between them too (Moo's Full Moon): the bar's level
   * lifts for all of it, not only while he's to move (`bestReply` is for his move now). Left out: none.
   */
  fullStretch?(boss: BossState): boolean;
  /**
   * The boss's move now (`board`: him to move) is the follow-up its power's engine search scored (Wrangler's reply to
   * the showdown's duel): it must be the engine's best move at full strength (BossMoveKind "best": never the brain's, a
   * slip or a stumble), or the power plays out other than it was scored. The server decides it, so the host and solo
   * play it alike. The King's strike still staggers it.
   */
  bestReply?(boss: BossState, board: BoardState): boolean;
  /**
   * The brain for his move now, from the battle's (`plan`: Maia's rating for this move, null: Stockfish; Stockfish's strength `elo`,
   * also Maia's stand-in while it isn't there): Armored Birdie's much stronger after his fall. The runner asks it for every move of his
   * (MatchRunner.brainNow), solo and the lobby's request alike. Left out: the battle's.
   */
  brainNow?(boss: BossState, plan: BrainNow, s: BossPowerSettings): BrainNow;
  /**
   * Several bosses on one side: his move now (`board`: the bosses to move) comes out of turn, before the boss whose turn it is
   * (Wrangler's reply to the showdown's duel; Folio's move again after Revision crossed out its own); the order then goes on
   * from the boss after him. Left out: never.
   */
  outOfTurn?(boss: BossState, board: BoardState): boolean;
  /**
   * Several bosses on one side: his move just played reached another boss's trackers (that boss's followMove changed what he
   * follows). Folio: Revision never crosses that move out (rewinding the board would leave the other's trackers a move ahead).
   */
  followedBy?(b: Battle): void;
  /**
   * What the boss's turn must work out besides its move, with the engine (Wrangler's long pull, drag and showdown), in
   * the position before its move: the server asks the host's device for it with the move; solo works it out. Null:
   * nothing.
   */
  asks?(boss: BossState, fen: string): BossAsks | null;
  /** In the match: its own costs on a round's scores (Hollow's wrong tries into the dark). */
  scoreRound?(b: Battle, players: { playerId: string; roundScore: number }[]): void;
  /**
   * How its battle starts, if not from the game so far: `fromStart`, from the starting position; `crowdWhite`, the crowd
   * always plays White (in a raid where it would have been Black, he claims the dark side first); `setUp`, anything
   * else done to the board before move 1, returning what to add to its powers' state (Big Boy eats a pawn).
   */
  opening?: {
    fromStart?: boolean;
    crowdWhite?: boolean;
    setUp?(b: Battle, at: { boardId: number; seed: number; crowdSide: Side; generation: number }): Partial<BossPowerState>;
  };
  /** What the screens get of its own state, on top of every boss's (protocol.ts, NetBossPowers). */
  view?(p: BossPowerState): Partial<NetBossPowers>;
  /**
   * What plays while he thinks, at the start of his turn (Moo's Full Moon, Birdie's train, Alfil's early landing...): the ms his
   * thinking lasts at least for it; 0 or left out: nothing. Summed over every boss in one place, bossTurnHoldMs (boss-timing.ts), which
   * solo and the server both ask, once a turn (from his turn's first thinking, a step's or his move's). `view`: his view; `state`: his state as the server keeps it (solo hands the view again); `t`: the
   * timing module (boss-timing.ts reads every boss's numbers as it loads, so a boss's file never imports it).
   */
  turnHoldMs?(view: HoldView, state: BossState | HoldView, t: typeof Timing): number;
  /**
   * The steps of his battle that aren't his move (Big Boy's bounce, Smudgy's Repaint, Chandy's queen lock, Lights out...), in the
   * order they're tried: the runner offers the first one due (MatchRunner.nextStep), so no driver names a boss (the boss
   * architecture's 2 a, Nov 29). Left out: none.
   */
  steps?: readonly BossStep[];
}

/**
 * When a step comes (BossStep.when): `hisTurn`, at the start of his turn, him to move (the crowd has moved), before his move;
 * `crowdTurn`, as the crowd's turn begins (after his move), before it's dealt; `crowdPick`, as the crowd picks (dealt): it picks the
 * crowd's move (Hollow's dark).
 */
export type StepWhen = "hisTurn" | "crowdTurn" | "crowdPick";

/** A step's answer: a device's pick (a position, a move, PASS_WAIT, a code; "": none), or a timed step's inputs (each person's, by player id). */
export type StepAnswer = string | Readonly<Record<string, unknown>>;

/**
 * One step of a boss's battle that isn't his move (BossRules.steps). Each says when it comes, whether it's due, what the host's engines
 * are asked, how a device answers, how the answer is checked and landed, whether it can be his whole turn (the pass guard), and what it
 * shows. Every step has a fallback with no engine anywhere: `apply` with no answer (null), which is also what an old tab's answer gets.
 */
export interface BossStep {
  /** Its name, as the drivers, the request and the screens call it ("bounce"); a step of several kinds names the one due (`due`). */
  kind: string;
  /** A step of several kinds: each kind it's due as (Alfil's Slam, fusion and cast), so a request's kind finds it on his sheet (sheetStep). */
  kinds?: readonly string[];
  when: StepWhen;
  /** Due now: true, or the kind due (Alfil's: "slam", "fuse" or "tusks"); false or null: not now. */
  due(b: Battle): boolean | string | null;
  /**
   * What the host's engines are asked for it now (the candidates, the roll: worked out once and kept), or null: it needs no engine,
   * and lands at once (`apply` with no answer). Left out: asks for nothing (a timed step: people answer it).
   */
  ask?(b: Battle, kind: string): unknown;
  /** How a device answers the ask on its engines (the host's online; solo's and the sims' through `play`): `fen`, the position it's due in. */
  answer?(engines: readonly EngineLike[], fen: string, ask: unknown, kind: string): Promise<string>;
  /**
   * This device's own answer and landing in one (solo, the sims), when it keeps more than the answer carries (the loss a bounce cost);
   * left out: `apply` with `answer` (no ask: with none).
   */
  play?(b: Battle, engines: readonly EngineLike[], kind: string): Promise<unknown>;
  /**
   * Checks an answer and lands it (null: the fallback with no engine); what came of it (null: nothing, e.g. it waits). `only` (a timed
   * step's verdict in solo): only this person is judged, no bots and no mean (the Rush's, Eric, Nov 8); a step that judges everyone
   * still in leaves it out.
   */
  apply(b: Battle, answer: StepAnswer | null, kind: string, only?: string): unknown;
  /**
   * By the kind due (true: every kind of it; a list: those kinds; Alfil's fusion only, not his Slam or cast). `wholeTurn`: it can be
   * his whole turn (no move of his follows it; the kit fails a step that ends his turn without it). `passGuard`: the request's `pass`
   * (lobby.ts PASS_KINDS: the host answers PASS_WAIT when passing would lose real material: it waits, and he moves; the kit ties the two).
   */
  wholeTurn?: StepKinds;
  passGuard?: StepKinds;
  /** The moment it plays as, from what came of it (its length: powerMomentMs); null or left out: none (a whole turn shows as his turn's show). */
  moment?(result: unknown, kind: string): string | null;
  /** The move of the side's it made on the board (the hop), from what came of it: every other boss's trackers follow it (several bosses). */
  moved?(result: unknown): string | null;
  /** It's his extra move (what came of it: the move, or null): several bosses, named and followed as a move of the side's, and the order goes on after him. */
  extraMove?: boolean;
  /**
   * Several bosses: while it's due as the crowd's turn begins, the focus is on him, whoever's turn change it is (Hollow's extra move,
   * after his own move; Dash's Rush and his extra move after it, at any boss's turn change); then the order goes on.
   */
  holdsFocus?: boolean;
  /** The timed ones (Lights out, the Rush, the Dodge, Boingo's tower): people answer them on a clock; `apply` is their verdict on everyone's inputs. */
  timed?: TimedStep;
  /**
   * What came of it can change the board outside a move (Boingo's tower takes a piece off, the Big Bounce moves some, a Dice Block's roll):
   * on a floor of several, every boss then lets go of a tracked piece no longer where he tracks it (BossRules.followBoard). The kit fails
   * a step that does and isn't marked (its invariant 11).
   */
  edits?: boolean;
  /**
   * By the kind due: it's his ultimate (or comes with it: Hollow's and Dash's extra moves), so the quiet around an ultimate never holds
   * it (BOSS_POWERS.ultQuiet). Any other step waits while the window holds (the runner's dueStep), unless it's `owed`.
   */
  ultimate?: StepKinds;
  /**
   * The turn can't go on without it once it's due: the players' own tries set it off (Hollow's dark playing your move, Boss alone, the
   * 3rd or 7th bulb out), and the turn's only move is its answer. The quiet around an ultimate never holds it (BOSS_POWERS.ultQuiet):
   * held, the turn would never end (the review of #1396, item 1).
   */
  owed?: boolean;
  /**
   * Its answer is the crowd's move this turn, played for it (Boingo's funhouse). Online it's asked as his own move is: of two devices
   * with one seed, compared (BOSS_CHECK); with no engine anywhere, a random allowed move; and nobody sees him think over it.
   */
  crowdMove?: boolean;
}

/** The step due now, as the runner offers it (MatchRunner.nextStep): its kind due, when it comes, the step itself, and whose it is (his id). */
export interface DueStep {
  kind: string;
  when: StepWhen;
  step: BossStep;
  boss: string;
}

/** A step just played (MatchRunner.playStep, applyStep): the step due as it came, and what came of it (its apply's return; null: nothing). */
export interface StepDone extends DueStep {
  result: unknown;
}

/** A step's ask when it's a pick among positions (Big Boy's bounce, Alfil's steps, the hop, the Repaint): the candidates, the same on the server, the host and solo. */
export interface StepPick {
  candidates: string[];
}

/** Which kinds of a step a flag of it holds for (BossStep.wholeTurn, passGuard): true, every kind; a list, those kinds; left out, none. */
export type StepKinds = boolean | readonly string[];

/** A step's flag (StepKinds) for the kind due. */
export const stepIs = (flag: StepKinds | undefined, kind: string): boolean => flag === true || (typeof flag === "object" && flag.includes(kind));

/**
 * The most steps a driver plays in a row at one moment (his turn's start, the crowd's turn's start) with nobody at the screen: the
 * test kit, the parity test's solo and the sims. None of today's bosses has more than Alfil's three or the Dodge's three rounds; one
 * still offered after that never clears, and the kit fails it (boss-kit-lib.ts runBattle).
 */
export const KIT_TURN_STEPS = 12;

/** A step's answer as a device's pick (a position, a move, PASS_WAIT); anything else (none, a timed step's inputs): null. */
export const pickOf = (answer: StepAnswer | null): string | null => (typeof answer === "string" ? answer : null);

/** A timed step (BossStep.timed): its timeline, the input each person gives, and what a person who isn't at the screen gives. */
export interface TimedStep {
  /** Each person's input: the pieces they missed (a count), their placements (square to piece), the square they voted, their taps (Boingo's tower: ms each). */
  inputs: "misses" | "placements" | "square" | "taps";
  /** Its beats (ms from its start; `ended`: when each round ended, for a step whose rounds end early), the same on the server and every screen. */
  timeline(b: Battle, ended?: readonly (number | undefined)[]): { total: number };
  /** It begins (the clocks stop): what it sets up (Lights out's rounds). Left out: it set itself up as it came. */
  start?(b: Battle): unknown;
  /**
   * It has begun (its `start`) and waits for its verdict, no longer `due` (so nothing starts it again): its verdict still lands on it
   * (MatchRunner.applyStep, the server's clock between the two). Left out: it stays due until its verdict (the Rush, the Dodge).
   */
  begun?(b: Battle): boolean;
  /**
   * The inputs of each person still in with nobody at the screen (the sims, a played-out rest, the test kit): nothing for a step whose
   * miss only gives him a move more (his extra move then plays), the right answer for one whose miss ends the battle (the Dodge).
   */
  standIn(b: Battle): Readonly<Record<string, unknown>>;
}

/** A boss's view as his turn's hold reads it (BossRules.turnHoldMs): the server's (NetBoss) or a screen's (its board the app's own). */
export type HoldView = Omit<NetBoss, "board"> & { board: Pick<NetBoss["board"], "fen" | "history" | "bases" | "captures"> };

/**
 * What a boss's turn must work out besides its move (BossRules.asks; Wrangler's): his long pulls to choose from (his
 * first move), his showdown's line-up after it ("try": one that qualifies; "test": the admins' trigger, the best found
 * even outside the band, or a drag standing in), and a lasso drag after it. `seed`: what the engine work is ordered by
 * (drawn from the battle's seed and the turn: the battle's own seed never leaves the server).
 */
export interface BossAsks {
  pull?: string[];
  /** Chub & Chirp's Long legs (Turf): his pawns' long steps to weigh against his move (legsFrom), written from to. */
  legs?: string[];
  drag?: true;
  /** The test switch ?power=drag, solo only: the drag nearest the band's middle, even outside the band. */
  dragAny?: true;
  showdown?: "try" | "test";
  seed: number;
}

/**
 * What a boss's turn worked out besides its move, for afterBossMove: the move as sent when its rules played it as
 * something else (`special`: Wrangler's long pull), his drag ("c3c4") and his showdown's line-up (checkLineup's
 * spec), each checked against the rules before it's used ("" or null: none), and his edge after the best duel when
 * this device's engine worked it out (solo).
 */
export interface BossMoveExtras {
  special?: string;
  drag?: string | null;
  showdown?: string | null;
  edge?: number | null;
  /** The test trigger's line-up is outside the band (the host found none inside it). */
  outside?: boolean | null;
  /** Moo's Moonbeam: the crowd's top moves after his move, best first (beamLines; the host's answer online), each checked before it's used. */
  beam?: readonly string[] | null;
  /**
   * The circus tiger's balloon, due at the end of this turn: the square it lands on (landFrom; the host's answer online),
   * checked as it lands (landCheck), and what it gains him by that engine (null: not known here).
   */
  balloon?: string | null;
  balloonGain?: number | null;
  /**
   * The circus tiger's hoops, due at the end of this turn (asked with his move): the cast after it, by its blocks' corners
   * (hoopsCode; the host's answer online), checked as they're thrown (hoopsCheck), and what they gain him (null: not known).
   */
  hoops?: string | null;
  hoopsGain?: number | null;
  /**
   * Folio's Crease, wanted with this move (the warning, or the trigger, as the crowd's next turn begins): its line after the
   * move (creasePick; the host's answer online), checked as it's kept (creaseCheck), and what it costs the crowd by that
   * engine (null: not known here).
   */
  crease?: string | null;
  creaseLoss?: number | null;
  /**
   * The Stranger's storm, its next turn's pick made with this move (stormWanted): the free pieces or marked squares after it (stormCode's;
   * the host's answer online), checked as it's kept (stormCheck). "" or null: none (that turn is calm).
   */
  storm?: string | null;
}

/** What the judge said of the crowd's move just played (the runner's finishRound), for a boss's afterCrowdMove. */
export interface JudgedMove {
  /** The crowd's expected score with its best move (the round's highest scored). */
  best: number;
  /** Its expected score after the move it played. */
  played: number;
  /** The God King played it. */
  king?: boolean;
  /** Nobody picked it in time: the boss's rules played it for the crowd (Dash's flag, BossRules.outOfTime). */
  flag?: boolean;
  /** The flag counts toward the timeout limit (a time bank: BoardRound.timeoutNo): the battle's how-manyth, from 1. */
  timeoutNo?: number;
}

/** A board's evaluation as the judge works it out: its best move, that move's expected score, and every move's. */
export interface JudgedEvaluation {
  bestMove: string;
  bestExpected: number;
  expectedAfter: Record<string, number>;
}

/**
 * He has had every ultimate this battle allows him (`ultMax`, set by the runner on a Battle Tower floor of three: BATTLE_TOWER.ultsOnFloorOf,
 * Eric, Nov 22), on top of his own rules' cap (the lower wins: theirs still stop him where it's lower). From then: his last one's
 * effect runs out as ever, its step never runs again, nothing gathers in his meter (shown empty and dimmed), the God King's strike
 * adds none, and the test trigger refuses. Never without `ultMax`.
 */
export function ultCapped(p: Pick<BossPowerState, "ultMax" | "ults"> | null | undefined): boolean {
  return p?.ultMax !== undefined && (p.ults ?? 0) >= p.ultMax;
}

/**
 * An ultimate has come (its `ultAt` just set): one more this battle, and the meter is spent. The dispatcher calls it
 * as a turn begins; a boss's rules call it when theirs comes outside one (Lights out from the test trigger, the Big
 * Bounce).
 */
export function unleashed(next: BossPowerState, s: Pick<RageRates, "ragePerMaterial"> = BOSS_POWERS): BossPowerState {
  next.ults = (next.ults ?? 0) + 1;
  next.rageUsed = ragePoints(next, s);
  return next;
}

/**
 * The rage meter's own numbers as crowd turn `turn` begins (`fen`: the position then; `still`: a Battle Tower item holds its time
 * back): the most material lost and the charge with the time since his powers' turn. The dispatcher's prepareTurn reads them, and so
 * does the quiet window's look ahead (quietAhead), so the two never disagree.
 */
export function meterAt(p: BossPowerState, fen: string, crowd: Side, turn: number, s: RageRates = BOSS_POWERS, still = false): { lost: number; charge: number } {
  const lost = Math.max(p.lost, p.material - materialOf(fen, other(crowd)));
  const moved = p.turn > 0 ? Math.max(0, turn - p.turn) : 0;
  return { lost, charge: (p.charge ?? 0) + (still ? 0 : moved * rageTick(p.judged, s)) };
}

// ---------------- The quiet around an ultimate (Eric, Dec 13; BOSS_POWERS.ultQuiet) ----------------

/**
 * His ultimate holds on crowd turn `turn`: it came then (`ultAt`) or its effect still runs (ultEffect, else ultimateRunning; read as
 * the dispatcher reads ultimateRunning, from his state as his last turn left it).
 */
export function ultHolds(p: BossPowerState, rules: Pick<BossRules, "ultEffect" | "ultimateRunning">, turn: number, s: BossPowerSettings = BOSS_POWERS): boolean {
  if (p.ultAt === undefined) return false;
  if (turn <= p.ultAt) return true;
  const effect = rules.ultEffect ?? rules.ultimateRunning;
  return !!effect && effect(p, turn, s);
}

/** The last crowd turn an ultimate of his held, as far as his state shows (ultRan, ultAt, his own: ultOwn), or null: none yet. */
function ultLast(p: BossPowerState, rules: Pick<BossRules, "ultOwn">): number | null {
  const turns = [p.ultRan, p.ultAt, rules.ultOwn?.(p) ?? undefined].filter((x): x is number => x !== undefined);
  return turns.length ? Math.max(...turns) : null;
}

/**
 * The quiet around an ultimate holds for him on crowd turn `turn` (his powers as set up for it; his turn after the crowd's move
 * belongs to that turn): none of his powers but his ultimate's starts (BOSS_POWERS.ultQuiet; Eric, Dec 13). The window: `before`, the
 * turn it's due (warned and still to come: the meter's `warnAt` or his own warning, BossRules.warned); every turn it holds (ultHolds;
 * his own beside it, ultOwn, its turn); and `after` turns from the last of those. An ultimate with no warning (Lights out sets `ultAt`
 * as its turn begins; Wrangler's showdown waits a turn after his drag instead, pig.ts showdownDue) has no turn before to know. One
 * boss's: a floor of several asks it of each (the runner's `calm`, BossPowerSettings.ultQuiet.floorWide). Pure: the server, solo and
 * the sims agree.
 */
export function quietOf(p: BossPowerState | null | undefined, rules: BossRules | null | undefined, s: BossPowerSettings = BOSS_POWERS, turn = p?.turn ?? 0): boolean {
  const q = s.ultQuiet;
  if (!p || !rules || !q?.on) return false;
  if (q.before > 0 && p.ultAt === undefined && (p.warnAt !== undefined || !!rules.warned?.(p))) return true;
  if (ultHolds(p, rules, turn, s)) return true;
  const last = ultLast(p, rules);
  return last !== null && turn <= last + Math.max(0, Math.round(q.after));
}

/**
 * The quiet will hold for him as the crowd's next turn begins (asked at his turn, the crowd's move played: `fen`, the position now):
 * by quietOf on that turn, or his rage meter full then (meterAt, the danger line: dangerCharge, the test switch `test`; his own meter
 * that warns: BossRules.meterWarns), so its warning comes. What his turn sets off and shows as that turn begins (Wrangler's drag, Moo's beam, a balloon's landing...) waits
 * then, and never shares the warning's turn. A warning his ultimate's own rule holds back that turn (the Stranger's, for his strike's
 * burn) reads as coming: what his turn sets off waits one turn more.
 */
export function quietAhead(boss: BossState, fen: string, rules: BossRules | null | undefined, s: BossPowerSettings = BOSS_POWERS, test = ""): boolean {
  const p = boss.powers;
  if (!p || !rules || !s.ultQuiet?.on) return false;
  const turn = p.turn + 1;
  if (quietOf(p, rules, s, turn)) return true;
  if (s.ultQuiet.before <= 0 || p.ultAt !== undefined || p.warnAt !== undefined || p.noUlt || ultCapped(p)) return false;
  if (rules.ultimateMax !== undefined && (p.ults ?? 0) >= rules.ultimateMax) return false;
  if (rules.meter && !rules.meterWarns) return false;
  const powers = bossPowers(boss);
  if (powers && (test === powers.ultimate || !!rules.testUltimate?.(test)) && turn >= 2 && !p.ults) return true;
  // (His own meter that warns (Chandy's Dodge): full as that turn begins, its warning comes. Review of #1396, item 2.)
  if (rules.meter) return (rules.meter(p, turn, s) ?? 0) >= 1;
  const speed = rageSpeedOf(boss.id, s);
  const m = meterAt(p, fen, boss.crowdSide, turn, s);
  const charge = dangerCharge(boss.id ?? "", { ...p, ...m }, speed, s);
  return rageNow({ ...p, lost: m.lost, charge }, speed, s) >= s.rageFull;
}

/**
 * A boss's hook asks whether the quiet holds (BOSS_POWERS.ultQuiet): the match's answer (Battle.calm: a floor of several, every
 * boss's), or with no match to ask (a test's battle), never. `ahead`: or as the crowd's next turn begins (asked at his turn).
 */
export const calmNow = (b: Pick<Battle, "calm">, ahead = false): boolean => !!b.calm?.(ahead);

/**
 * His own window holds now or will as the crowd's next turn begins (quietOf, quietAhead), for a hook with no match to ask (a boss's
 * `asks`, `specialMove`: `fen`, the position at his turn). The match's own answer (calmNow) adds a floor's other bosses.
 */
export const quietSoon = (boss: BossState, fen: string, rules: BossRules, s: BossPowerSettings = BOSS_POWERS, test = ""): boolean =>
  quietOf(boss.powers, rules, s) || quietAhead(boss, fen, rules, s, test);

/** The rage meter is full. */
export const meterFull = (next: BossPowerState, t: Pick<TurnContext, "s" | "rageSpeed">): boolean => rageNow(next, t.rageSpeed, t.s) >= t.s.rageFull;

/**
 * The test switch brings this boss's ultimate: warned (or due) as the second turn begins, after the boss's first move.
 * Only its first: the ones after come from the meter.
 */
export const testSwitch = (t: Pick<TurnContext, "test" | "ultimate" | "turn">, p?: Pick<BossPowerState, "ults">): boolean => t.test === t.ultimate && t.turn >= 2 && !p?.ults;

/**
 * The usual ultimate (the blizzard, the funhouse, the Roman candle): the meter full (or the test switch), a warning as
 * this turn begins; the next turn, the ultimate. The test trigger: straight to it. Again whenever the meter fills
 * again. True when it comes now.
 */
export function warnThenUnleash(next: BossPowerState, t: TurnContext): boolean {
  if (t.ultNext) {
    next.ultAt = t.turn;
    return true;
  }
  if (next.warnAt === undefined) {
    if (meterFull(next, t) || testSwitch(t, next)) {
      next.warnAt = t.turn;
      t.events.push({ kind: "warn", turn: t.turn });
    }
    return false;
  }
  if (t.turn > next.warnAt) {
    next.ultAt = t.turn;
    return true;
  }
  return false;
}

// ---------------- A boss's part in the match runner ----------------

/**
 * The boss's last move, as the screens show it (and the piece it took, if any). `through`: it was his only move and a
 * power stops it (Sawyer's saw, a pie, a toy block), so the limit lifted for it (the dock says so on your turn).
 */
export type BossLastMove = { move: string; san: string; staggered?: boolean; captured?: string; through?: StopReason };

/** The power fields `BossRules.stopReason` reads: the same in the match's state and in the screens' view. */
export type StopFields = Partial<Pick<BossPowerState, "cut" | "boardSaw" | "pies" | "tower" | "scatter" | "crease" | "turn">> & {
  camo?: { square: string | null } | null;
  garden?: { plants: readonly { square: string }[] } | null;
  hoops?: { blocks: readonly string[] } | null;
  zebra?: { his?: Side; lumps: readonly { square: string }[]; gold: readonly string[] } | null;
  /** Santa's hatted pawns (naughty and nice). */
  santa?: { naughty: string | null; nice: string | null } | null;
  /** Chandy's effects (the match's state carries each one's crowd turn; the screens' view only this turn's). */
  chandy?: { scatter?: { squares: readonly string[]; turn?: number } | null; beam?: { squares: readonly string[]; turn?: number } | null; shields?: { squares: readonly string[]; turn?: number } | null } | null;
};

/**
 * What a boss's battle code (its moments in a match: the funhouse, Lights out, the bounce…) may use of the match
 * runner. The runner's methods for those moments hand it over (MatchRunner's `battle`), so each boss's code lives in its
 * own file and the runner's methods stay as they were.
 */
export interface Battle {
  state: MatchState;
  readonly boards: Map<number, BoardState>;
  readonly settings: Settings;
  bossLast: BossLastMove | null;
  readonly engines: readonly EngineLike[];
  alive(): PlayerState[];
  finalGameOver(): boolean;
  /**
   * The boss (`state.boss`) is to move. Several bosses on one side: only the boss whose turn it is (hisTurn): a hook's "the
   * bosses are to move" means "he is to move".
   */
  bossToMove(): boolean;
  /**
   * Several bosses on one side: the boss in `state.boss` is the one whose turn it is: the bosses to move, him to move next (worked
   * out before the hooks after the crowd's move run); the crowd to move, the boss whose turn change it is. One boss (or left out):
   * always.
   */
  hisTurn?(): boolean;
  crowdAllowed(boardId?: number): string[] | null;
  boardOf(playerId: string): BoardState | null;
  /** What happens after any crowd move (Grex's fire). */
  afterCrowdMove(move: string | null): void;
  /**
   * The boss's turn is over without a move on the board (Alfil's fusion is his move): the crowd's turn is set up as
   * after his move (its powers: the meter, the warning, the turn's moments).
   */
  bossPassed(): void;
  /** A boss's own scratch store, kept for the match (Big Boy's bounce candidates, worked out once per position). */
  readonly memo: Map<string, unknown>;
  /**
   * The match's clock for powers that run in real time (the hippo gardener's seeds), in ms: the lobby's (the server's
   * time) online, the page's visible time solo (the runner's `clock`). Without one (tests, the sims), a stand-in: each
   * crowd move counts as BOSS_POWERS.seedEverySec.
   */
  now(): number;
  /**
   * A draw from the match's own random source (the server's online, this device's solo): for a secret a boss keeps from
   * every device (the circus tiger's duds), never derived from the battle's seed, which the host's asks are built from.
   */
  random(): number;
  /** The opening library (the match's own; tests may leave it out): Don Dough names your opening from it. */
  readonly library?: readonly Opening[];
  /**
   * The rage rates on this side: several bosses, each meter at BATTLE_TOWER.rageScale of its speed (sideRates); one boss (or left
   * out), BOSS_POWERS. A hook that reads a meter outside his turn's step reads it at these (Folio's creaseDue).
   */
  rageRates?(): BossPowerSettings;
  /**
   * The quiet around an ultimate holds now (BOSS_POWERS.ultQuiet): this boss's window, or on a floor of several any boss's (floorWide).
   * `ahead`: or it will as the crowd's next turn begins (asked at his turn, by what his turn sets off, shown as that turn begins). Left
   * out (a test's battle): never.
   */
  calm?(ahead?: boolean): boolean;
}
