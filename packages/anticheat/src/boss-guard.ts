/**
 * The boss results guard (Eric, Nov 29; FAIRPLAY.bosses; docs/decisions/2026-11-30-boss-results-guard.md). Solo boss battles and Battle
 * Tower floors are played on the device, so nobody judges their moves (the device would judge itself): the server weighs their results
 * instead. Pure: the server's schedule (server/fairplay-bosses.ts) reads a player's recorded battles and their online strength, and this
 * says whether their wins are improbable for an honest player that strong, and why. Never a ban, never the pool: a flag for a person.
 *
 * The model: an honest player's chance to win a battle is Elo's expected score for their strength plus `edge` against the boss's level,
 * held between `minChance` and `maxChance`. Their wins are weighed together (the chance an honest player wins at least as many: the
 * Poisson binomial's upper tail), so no single game flags anyone ("we don't flag a single game"). A win in few moves is "quick"; against a
 * boss an honest player would probably lose (`quickBelow`), an honest win is quick at most `quickShare` of the time, and those quick wins
 * are weighed the same way ("wins too fast"). The strength is the most generous one known; one that doesn't rest on `solidMatches` judged
 * matches or a 1 v 1 rating counts `thinMargin` higher, up to `unknownStrength` (guardStrength).
 */
import { FAIRPLAY } from "@chessroyale/core";

type Widen<T> = { [K in keyof T]: T[K] extends number ? number : T[K] };
export type BossGuardSettings = Widen<typeof FAIRPLAY.bosses>;

/** Where a battle was played: a solo Boss Battle (Boss alone, a Solo raid), a tower floor alone, a tower party's floor, an online raid. */
export type BossKind = "alone" | "tower" | "party" | "raid";
export type BossOutcome = "won" | "lost" | "drew";

/** One recorded boss battle, as the guard reads it (server fairplay_bosses). */
export interface BossBattle {
  kind: BossKind;
  at: number;
  /** The boss's strength (a rating), null when unknown. */
  level: number | null;
  /** A tower floor's number. */
  floor?: number | null;
  outcome: BossOutcome;
  /** The player's own moves (the device's word solo; the match room's count online). */
  moves: number | null;
  /** Online: 1 when every boss move was checked by a second device (or settled by the engine server), 0 when not; null solo. */
  checked?: number | null;
  /** Online: the account whose device played the boss's moves. */
  host?: string | null;
  /**
   * The first tower item the floor used for the player (the seal's shop: a TOWER_SHOP.items id; a piece item that landed, a menu item, a
   * Crystal Ball's help; the review of #1283, v2): the floor was won or lost with an item's help, so it's left out of the strongest boss
   * beaten and the highest floor won. Null: none. It's
   * the device's report of the landing, paid for with the item (its use in the ledger), so a helped win still counts in the wins and
   * their tail: the mark is the device's to make, and a cheat's device could mark every win to hide it (the delta review of #1283).
   */
  item?: string | null;
}

/**
 * Whether a battle is the player's own to weigh: Boss alone or a tower floor played alone, with its level known. Online battles (a raid,
 * a party, a tower party's floor) are recorded with who hosted the boss and whether a second device checked him, for a person to read,
 * and never weighed: their result is the crowd's or the party's, never one player's (a weak host's strong party would flag the host).
 */
export const bossCounts = (b: BossBattle): boolean => b.level !== null && (b.kind === "alone" || b.kind === "tower");

/** An honest player's chance to win against a boss at `level` (BossGuardSettings: Elo plus `edge`, within `minChance`..`maxChance`). */
export function honestWinChance(strength: number, level: number, s: Pick<BossGuardSettings, "edge" | "minChance" | "maxChance"> = FAIRPLAY.bosses): number {
  const p = 1 / (1 + 10 ** ((level - strength - s.edge) / 400));
  return Math.max(s.minChance, Math.min(s.maxChance, p));
}

/**
 * log10 of the chance of at least `k` successes in independent trials with chances `ps` (the Poisson binomial's upper tail), by its
 * exact sum. 0 for k <= 0; -Infinity when it's below what a number holds (about 1 in 10^300).
 */
export function tailLog10(ps: readonly number[], k: number): number {
  if (k <= 0) return 0;
  if (k > ps.length) return -Infinity;
  // dp[j]: the chance of exactly j successes so far.
  let dp = [1];
  for (const p of ps) {
    const next = new Array<number>(dp.length + 1).fill(0);
    for (let j = 0; j < dp.length; j++) {
      next[j]! += dp[j]! * (1 - p);
      next[j + 1]! += dp[j]! * p;
    }
    dp = next;
  }
  let tail = 0;
  for (let j = k; j < dp.length; j++) tail += dp[j]!;
  return tail > 0 ? Math.log10(Math.min(1, tail)) : -Infinity;
}

/** "1 in 2,400,000" (or "1 in 10^15" past a trillion), for a log10 chance. */
export function oneIn(log10: number): string {
  const k = -log10;
  if (!Number.isFinite(k)) return "less than 1 in 10^300";
  if (k < 1) return `${Math.round(10 ** log10 * 100)}%`;
  if (k <= 12) return `1 in ${Math.round(10 ** k).toLocaleString("en-US")}`;
  return `1 in 10^${Math.floor(k)}`;
}

/** A strength known for a player: `solid` when it rests on `solidMatches` judged matches or more, or is a 1 v 1 rating with `duelGames` games. */
export interface KnownStrength {
  strength: number;
  solid: boolean;
}

/**
 * The strength the guard weighs a player at: the most generous one known. With none solid, `thinMargin` above it, up to
 * `unknownStrength` (one bad online match, or a lone rating, can sit far under a strong player's real strength; yet a reading of 1,200
 * from two matches is no 1,800 player: the delta review of #1088, SF1); with one solid, as known (a solid low strength is what they are).
 * `unknown`: none known; `thin`: none solid and the best under `unknownStrength`, so it's counted higher than it reads.
 */
export function guardStrength(known: readonly KnownStrength[], s: Pick<BossGuardSettings, "unknownStrength" | "thinMargin"> = FAIRPLAY.bosses): { strength: number; unknown: boolean; thin: boolean } {
  if (!known.length) return { strength: s.unknownStrength, unknown: true, thin: false };
  const best = Math.round(Math.max(...known.map((k) => k.strength)));
  if (known.some((k) => k.solid) || best >= s.unknownStrength) return { strength: best, unknown: false, thin: false };
  return { strength: Math.min(s.unknownStrength, best + s.thinMargin), unknown: false, thin: true };
}

/** What the guard says about a player's battles: whether to flag, the reasons (one line each) and the numbers behind them. */
export interface BossVerdict {
  flag: boolean;
  reasons: string[];
  numbers: {
    /** The strength weighed against (theirs; `unknownStrength` when `unknown`; `thinMargin` above theirs, up to it, when `thin`: guardStrength). */
    strength: number;
    unknown: boolean;
    thin: boolean;
    /** Battles weighed (their own: bossCounts), wins, an honest player's expected wins, and log10 of the chance of that many or more. */
    battles: number;
    wins: number;
    expected: number;
    tail: number;
    /**
     * Quick wins (`quickMoves` own moves or fewer) against bosses an honest player that strong would probably lose (`quickBelow`), and
     * log10 of an honest player's chance of that many or more.
     */
    quick: number;
    quickTail: number;
    /**
     * The strongest boss beaten and the highest tower floor won, each without a tower item's help (BossBattle.item), the longest run of
     * floors won in a row (by time), and the wins with an item's help (`helped`: left out of the first two, counted everywhere else).
     */
    topLevel: number | null;
    topFloor: number | null;
    floorRun: number;
    helped: number;
  };
}

/**
 * The guard's verdict on a player's battles (any order; only those that are theirs to weigh count: bossCounts) for the strengths known
 * for them (guardStrength; a number: one solid strength; null or none: `unknownStrength`). Flags at `minWins` or more wins whose chance
 * for an honest player is 1 in 10^`tailBar` or less, or `quickMin` or more quick wins against bosses they'd probably lose at that chance.
 */
export function bossVerdict(battles: readonly BossBattle[], strength: number | null | readonly KnownStrength[], s: BossGuardSettings = FAIRPLAY.bosses): BossVerdict {
  const own = battles.filter(bossCounts).sort((a, b) => a.at - b.at);
  const known = typeof strength === "number" ? [{ strength, solid: true }] : (strength ?? []);
  const at = guardStrength(known, s);
  const { unknown, thin } = at;
  const S = at.strength;
  const ps = own.map((b) => honestWinChance(S, b.level!, s));
  const won = own.map((b) => b.outcome === "won");
  const wins = won.filter(Boolean).length;
  const quickOf = (b: BossBattle) => b.outcome === "won" && b.moves !== null && b.moves <= s.quickMoves;
  // (Only battles with their moves known, against bosses an honest player that strong would probably lose: S2.)
  const hard = own.map((b, i) => ({ b, p: ps[i]! })).filter((x) => x.b.moves !== null && x.p < s.quickBelow);
  const quick = hard.filter((x) => quickOf(x.b)).length;
  const tail = tailLog10(ps, wins);
  const quickTail = tailLog10(
    hard.map((x) => x.p * s.quickShare),
    quick,
  );
  let topLevel: number | null = null;
  let topFloor: number | null = null;
  let floorRun = 0;
  let runNow = 0;
  let helped = 0;
  for (const b of own) {
    // (A floor won with a tower item's piece on the board says less of the player alone: never their strongest or highest. #1283. Still a
    // win in the tail and the run: the item is the device's report, BossBattle.item.)
    if (b.outcome === "won" && b.item) helped++;
    if (b.outcome === "won" && !b.item) topLevel = Math.max(topLevel ?? 0, b.level!);
    if (b.kind !== "tower" && b.kind !== "party") continue;
    if (b.outcome === "won") {
      runNow++;
      floorRun = Math.max(floorRun, runNow);
      if (b.floor && !b.item) topFloor = Math.max(topFloor ?? 0, b.floor);
    } else runNow = 0;
  }
  const expected = Math.round(ps.reduce((a, p) => a + p, 0) * 10) / 10;
  const r = (x: number) => Math.round(x * 100) / 100;
  const numbers = { strength: S, unknown, thin, battles: own.length, wins, expected, tail: r(tail), quick, quickTail: r(quickTail), topLevel, topFloor, floorRun, helped };
  const reasons: string[] = [];
  const n = S.toLocaleString("en-US");
  const reading = thin ? Math.round(Math.max(...known.map((k) => k.strength))).toLocaleString("en-US") : "";
  const who = unknown ? `no online strength (counted as ${n})` : thin ? `an online strength of ${reading} from few matches (counted as ${n})` : `online strength ${n}`;
  if (wins >= s.minWins && tail <= -s.tailBar)
    reasons.push(`won ${wins} of ${own.length} boss battles with ${who}; an honest player expects about ${expected}: ${oneIn(tail)}`);
  if (quick >= s.quickMin && quickTail <= -s.tailBar)
    reasons.push(`${quick} wins in ${s.quickMoves} moves or fewer against bosses they'd probably lose, with ${who}: ${oneIn(quickTail)}`);
  if (reasons.length) {
    const tower = topFloor !== null ? `; tower: floors won up to ${topFloor}, ${floorRun} in a row without a loss` : "";
    // (How many wins those two leave out, an item's piece on the board: the reviewer reads them as the player's best alone.)
    const items = helped ? `; ${helped} ${helped === 1 ? "win" : "wins"} with a tower item left out of these` : "";
    reasons.push(`strongest boss beaten ${topLevel?.toLocaleString("en-US") ?? "–"}${tower}${items}`);
  }
  return { flag: reasons.length > 0, reasons, numbers };
}
