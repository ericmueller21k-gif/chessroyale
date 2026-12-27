/**
 * The shared boss test kit (Eric, Oct 18: "I should be able to tell you to add a boss and it should take an hour"):
 * the driver, the stand-in engine and the invariants every boss gets for free. Used by `boss-kit.test.ts` (a short
 * seeded fuzz of every boss in BOSS_ROSTER, hidden ones included) and by the server's `boss-kit-parity.test.ts` (the
 * same battle through solo's path and the lobby's). docs/decisions/2026-10-18-boss-test-kit.md has why each check is
 * here; docs/areas/bosses.md, "Adding a boss", what a new boss still adds.
 *
 * The invariants, checked after every step (a crowd move, each step at the start of his turn, his move, his extra
 * move, the funhouse's move, the battle's end):
 *  1. The position is one Stockfish 19 plays: `stockfishRefuses` (pawns never on rank 1 or 8, at most 8 pawns, no more
 *     pieces than promotions could make, the side not to move never in check), at most 16 pieces a side, and the en
 *     passant square only where Stockfish keeps it (`epKept`: #275's S2).
 *  2. chess.js's legal moves are Stockfish's (`go perft 1`, the real engine) wherever a power made the position (a
 *     base at its ply) and at the start: the moves the judge and the boss are asked about are the moves the engine path
 *     accepts (S2's 22 against 21; an ordinary move's position is chess.js's own). A round's scored moves are each legal and
 *     listed once ("A move scored twice", Oct 14), and the crowd's move is one it was allowed.
 *  3. Whoever is to move has a legal move unless the game is over, and a power's limit leaves at least one (the
 *     crowd's `crowdAllowed`, the boss's `bossAllowed`); the boss's move is one he was allowed (lifted: any legal).
 *  4. The replay from the last base reproduces the position (`fenAtPly`; "A move only legal after a burn", Oct 9), and
 *     the boss view builds and serializes (the screens and the lobby send it).
 *  5. No step at the start of his turn (Lights out, a bounce, Alfil's steps, the Carrot Patch's cast, a Repaint, a watering, a hop) leaves him
 *     a promotion he didn't have as the crowd's move left the board: his move comes straight after, with no crowd turn
 *     between (#273's "instant queen"). A boss whose sheet allows one opts out in PROMOTION_OPT_OUT.
 *  6. A power's declared win beats a draw on the same move (#275's S1): whenever a power declares the battle his (an
 *     event whose kind ends in `Win`, e.g. `carrotWin`), a copy of the battle with the board stalemated must still end
 *     "boss"; and at the real end, such an event means "boss".
 *  7. A power's moments precede the result (#275's N-a): when the board's game ends on his move, the turn his rules
 *     would set up (prepareTurn) declares nothing the view leaves out; a battle the boss won with no mate, no time-out
 *     and before the move cap carries its declaring event in the last view before the result.
 *  8. Several bosses on one side: every piece of the side a boss tracks stands where he tracks it (sideTracked), and none is let
 *     go (the runner's followBoard) after a step that moved no piece but by a move, or by a return to an earlier position
 *     (Revision): the trackers follow every move, so a let-go there is a tracker that missed a move or followed a crossed-out one.
 *  9. Several bosses on one side: the boss to move is never held to another boss's own forced move (his own part only: not a
 *     stop that binds the whole side, `sideStops`, nor any of a boss with no `sideStops`).
 * 10. The held pieces' rule (Eric, Dec 4): the crowd's pieces a power kept from moving on its last turn, as the kit counts them there
 *     (`kitKept`: every held mark on the board on a crowd piece with no move the turn allowed), are the ones the battle keeps safe
 *     (BossState.heldSafe), and his move takes none of them (a pawn only with check) unless every move he was allowed does.
 * 11. A step that changes the board outside a move (nothing in the history, no `moved`) says so on its sheet (BossStep.edits; the crash
 *     hunt, Dec 23), or the other bosses on a floor keep tracking pieces it moved or took off.
 */
import { afterAll, beforeAll, vi } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, BOSS_ROSTER, BOSS_STAND_IN, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type BossDef, type BossState, type Settings, type UltQuietSettings } from "@chessroyale/core";
import {
  ITEM_STEP,
  KIT_TURN_STEPS,
  MatchRunner,
  SAW_SWAP_TEST_CHECK,
  applyMove,
  boardEnd,
  bossAllowed,
  bossRules,
  capturedSquare,
  fenAtPly,
  inCheck,
  legalMoves,
  pieceAt,
  prepareTurn,
  sanLineToUci,
  sideToMove,
  stepIs,
  stockfishRefuses,
  trackedPieces,
  type DueStep,
  type StepDone,
  type EngineLike,
  type Opening,
  type RoundReport,
} from "../src/index.ts";
import { nodeTransport } from "../src/node.ts";

/**
 * Bosses whose sheet lets a power hand him a promotion for his very next move (invariant 5). Empty unless a boss's
 * sheet says so: `{ <boss id>: "<the sheet's words, and its decision file>" }`.
 */
export const PROMOTION_OPT_OUT: Readonly<Record<string, string>> = {};

/**
 * The runner's methods that name a step (`…Due`, `…Step`): its steps' own (nextStep, playStep, applyStep, startStep, begunStep and their helpers: null)
 * and the boss's strike (bossKillDue, the match's own: null). No alias of a boss's step is left (its kind, here): every caller is on the
 * step API since Nov 30 (docs/decisions/2026-11-30-boss-aliases.md; Hollow's last six, 2026-11-30-hollow-aliases.md). A runner method
 * that names a step and isn't listed here fails the kit (`unknownSteps`): a new kind of step goes on its boss's sheet (BossRules.steps),
 * where the driver plays it with no edit.
 */
export const RUNNER_STEPS: Readonly<Record<string, string | null>> = {
  nextStep: null,
  playStep: null,
  applyStep: null,
  startStep: null,
  begunStep: null,
  dueStep: null,
  runStep: null,
  landStep: null,
  bossKillDue: null,
};

/** Runner methods that look like steps but aren't in RUNNER_STEPS. */
export function unknownSteps(): string[] {
  const names = Object.getOwnPropertyNames(MatchRunner.prototype).filter((n) => /(?:Due|Step)$/.test(n));
  return names.filter((n) => !(n in RUNNER_STEPS));
}

/** A device's search budget in the kit (ms of the kit's clock): a power that searches against the clock gets this. */
export const KIT_SEARCH_MS = 200;

/**
 * A recorded game, by its seed or by the very move its stand-in engine hands him: the easy stand-in (BOSS_STAND_IN, Dec 23) off, since its
 * looser draw plays another game. Around one test (`recordedGame`) or called in a describe for all of it (`recordedGames`). The
 * stand-in's own tests: easy-stand-in.test.ts.
 */
const standIn = BOSS_STAND_IN as { upTo: number };
export const recordedGame = (fn: () => unknown) => async () => {
  const { upTo } = standIn;
  standIn.upTo = 0;
  try {
    await fn();
  } finally {
    standIn.upTo = upTo;
  }
};
export function recordedGames(): void {
  const { upTo } = standIn;
  beforeAll(() => void (standIn.upTo = 0));
  afterAll(() => void (standIn.upTo = upTo));
}

/**
 * `fn` with the quiet around an ultimate set as `patch` says (BOSS_POWERS.ultQuiet: `on: false`, as before Dec 13; `floorWide: false`),
 * then as it was, whatever `fn` does.
 */
export async function withUltQuiet<T>(patch: Partial<UltQuietSettings>, fn: () => T | Promise<T>): Promise<T> {
  const q = BOSS_POWERS.ultQuiet;
  const keep = { ...q };
  Object.assign(q, patch);
  try {
    return await fn();
  } finally {
    Object.assign(q, keep);
  }
}

/**
 * Every power's search that runs against the clock (a `…SearchMs`, `…TurnMs` or `…TestMs` in BOSS_POWERS: Wrangler's
 * showdown, 3 to 10 s a turn) cut to KIT_SEARCH_MS, on a clock that steps 1 ms each time it's read (`performance.now`):
 * a search's length is then a count of its own steps, not the machine's speed, so a battle is the same on every run and
 * on both paths of the parity test (on the real clock, a busy machine found other line-ups). The stand-in engine answers
 * at once, so a full budget would only be waiting. The rules and their guards don't change. Returns the undo.
 */
export function quickSearches(): () => void {
  const powers = BOSS_POWERS as unknown as Record<string, unknown>;
  const old: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(powers)) {
    if (/(?:Search|Turn|Test)Ms$/.test(k) && typeof v === "number" && v > KIT_SEARCH_MS) {
      old[k] = v;
      powers[k] = KIT_SEARCH_MS;
    }
  }
  let t = 0;
  const clock = vi.spyOn(performance, "now").mockImplementation(() => (t += 1));
  return () => {
    clock.mockRestore();
    Object.assign(powers, old);
  };
}

export const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
/**
 * The stand-in engine's score of a move: the same on every path (the server tests' host uses it too). A hash, plus a
 * bonus for a pawn's step forward that grows as it nears the last rank, and more for a promotion: both sides push
 * their pawns, so the fuzz meets promotions, pawns nose to nose and en passant often (where #273 and #275's S2 lived).
 */
export function fakeScore(fen: string, m: string): number {
  const p = pieceAt(fen, m.slice(0, 2));
  if (p?.type !== "p") return 0.3 + 0.4 * hash(fen + m);
  const ahead = p.color === "w" ? Number(m[3]) - 2 : 7 - Number(m[3]);
  return Math.min(0.99, 0.3 + 0.3 * hash(fen + m) + 0.04 * ahead + (m.length === 5 ? 0.3 : 0));
}

/**
 * A stand-in engine, a pure function of the position: every legal move scored by a hash, best first; the boss plays
 * the best of them. Quick (no search), and the same answers on every path, so solo and the lobby can be compared.
 */
export function fakeEngine(): EngineLike {
  const ranked = (fen: string) =>
    legalMoves(fen)
      .map((move) => ({ move, expected: fakeScore(fen, move) }))
      .sort((a, b) => b.expected - a.expected || (a.move < b.move ? -1 : 1));
  return {
    topMoves: async (fen, n) => ranked(fen).slice(0, n),
    scoreMoves: async (fen, moves) => [...new Set(moves)].sort().map((move) => ({ move, expected: fakeScore(fen, move) })),
    topMovesAt: async (fen, n) => ranked(fen).slice(0, n),
    playAtElo: async (fen) => ranked(fen)[0]?.move ?? "0000",
  };
}

const line = (id: string, san: string[]): Opening => {
  const moves = sanLineToUci(san);
  return { id, eco: "C88", name: id, family: id, unusual: false, moves, namedPlies: moves.length, expected: Object.fromEntries(moves.map((_, i) => [i, 0.52])) };
};
/** The game so far for most battles (a boss with an opening of his own starts from it instead). */
export const KIT_OPENING = line("kit", ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O"]);
/**
 * The stress start (the crowd White): pawns locked across the board and one of his nose to nose with one of yours on
 * your third rank, the square behind yours empty (d4 against d3, d2 open): where a power could hand him a promotion for
 * his very next move (#273's hop onto your second rank, then dxc1=Q).
 */
export const KIT_STRESS = line("kit-stress", ["d3", "d5", "Nf3", "d4", "g3", "c5", "Bg2", "Nc6", "O-O", "e5", "a3", "f5", "h3", "h5", "Kh2", "Nf6"]);

/** One fuzz battle: which boss, its seed, the crowd's side, the test switch, from which crowd turn the trigger is pulled. */
export interface KitBattle {
  boss: string;
  seed: number;
  side: "w" | "b";
  /** The test switch (`?power=`): the boss's passive or ultimate. */
  test: string;
  /** The admins' test trigger, pulled whenever it may be from this crowd turn on. */
  triggerFrom: number;
  /** Crowd turns on which the crowd calls the God King's strike. */
  strikes: readonly number[];
  maxMoves: number;
  /** The game so far (the stress start, or the usual one). */
  opening: Opening;
  /** Several bosses on one side (the Battle Tower: settings.bossIds), `boss` the first; none: him alone. */
  bosses?: readonly string[];
  /** Any other settings (a tower floor: `towerFloor`). */
  patch?: Partial<Settings>;
  /** The engine for the judge and the boss (the stand-in, fakeEngine, without one): ult-danger.test.ts's lost battles. */
  engine?: () => EngineLike;
  /** The crowd's own doing as its turn begins, before any step is offered (the Dice Block's roll: tower-dice.test.ts). */
  crowdTurn?: (r: MatchRunner) => void;
}

/**
 * A boss's powers beyond its passive and ultimate, by their test switches (?power=): each gets a battle of its own in the kit, switched
 * on early, the trigger pulled from the middle (Ginger's Super Freeze, his second meter: Nov 18).
 */
export const KIT_EXTRA_TESTS: Readonly<Record<string, readonly string[]>> = { gingerbread: ["superfreeze"], clown: ["stack"], sawyer: ["sawswap"], hopper: ["pawnbounce"], stranger: ["gravity", "cyclone", "soulblade"] };

/**
 * A test switch whose power waits on one move of the crowd's (Sawyer's Saw Swap, Nov 20: the check its position is set up for): the
 * crowd's first move in that switch's battle (`moves`, by the side the crowd plays), when it's allowed; its other moves as ever
 * (crowdPick). Its battle must show the power's event (`kind`), or the kit no longer tests it. Chub & Chirp's Pawn Bounce (Nov 22): a
 * double push from the kit's opening (the crowd Black: h7h5; White: d2d4), knocked back at the start of his turn.
 */
export const KIT_FIRST_MOVE: Readonly<Record<string, { moves: Readonly<Record<"w" | "b", string>>; kind: string }>> = { sawswap: { moves: SAW_SWAP_TEST_CHECK, kind: "sawSwap" }, pawnbounce: { moves: { w: "d2d4", b: "h7h5" }, kind: "pawnBounce" } };

/**
 * The battles each boss gets: his passive switched on early (crowd White); his ultimate switched on early and the
 * admins' trigger pulled again and again (crowd Black); and from the stress start with the trigger pulled from the
 * first turn (crowd White); and each of his other powers' test switches (KIT_EXTRA_TESTS). `extra` more seeds of each
 * (KIT_SEEDS, for a deeper run by hand).
 */
export function kitBattles(def: BossDef, maxMoves: number, extra = 0): KitBattle[] {
  const p = def.powers;
  if (!p) return [];
  const out: KitBattle[] = [];
  for (let k = 0; k <= extra; k++) {
    const base = 1 + Math.floor(hash(def.id) * 1000) + 10 * k;
    out.push(
      { boss: def.id, seed: base, side: "w", test: p.passive, triggerFrom: 12, strikes: [3, 9], maxMoves, opening: KIT_OPENING },
      { boss: def.id, seed: base + 1, side: "b", test: p.ultimate, triggerFrom: 1, strikes: [6], maxMoves, opening: KIT_OPENING },
      { boss: def.id, seed: base + 2, side: "w", test: "", triggerFrom: 1, strikes: [4], maxMoves, opening: KIT_STRESS },
      ...(KIT_EXTRA_TESTS[def.id] ?? []).map((test, i): KitBattle => ({ boss: def.id, seed: base + 3 + i, side: i % 2 ? "w" : "b", test, triggerFrom: 6, strikes: [5], maxMoves, opening: KIT_OPENING })),
    );
  }
  return out;
}

export const kitSettings = (b: Pick<KitBattle, "boss" | "test" | "maxMoves" | "bosses">, patch: Partial<Settings> = {}): Settings =>
  ({
    ...DEFAULT_SETTINGS,
    ...RAID_SETTINGS,
    bossFixedElo: 2000,
    bossId: b.boss,
    bossUnfinished: true,
    bossHidden: true,
    lastStandFrom: 999,
    bossMaxMoves: b.maxMoves,
    bossPowerTest: b.test,
    // (Several bosses: the tower's side, no strikes on the crowd, as a Boss Battle party.)
    ...(b.bosses ? { bossIds: b.bosses, bossNoStrikes: true } : {}),
    ...patch,
  }) as Settings;

/** Every boss in the roster (hidden ones too), with powers. */
export const kitBosses = (): BossDef[] => BOSS_ROSTER.filter((d) => d.powers);

/**
 * Pull requests play a share of the kit's long battle lists (Nov 27, docs/decisions/2026-11-27-kit-side-sample.md: boss-kit-side's
 * pairs; Nov 30, docs/decisions/2026-11-30-migration-checks.md: the parity battles). With KIT_PAIR_SHARE=n (check.yml sets 4 on
 * pull_request events) a PR plays the battles whose place in their list is KIT_PAIR_ROTATE (the PR number) mod n, so any n PRs in a
 * row play every one; the rest show as skipped. Unset (every push to main, and by hand): every battle. Known breaks and seeds always play.
 */
const PAIR_SHARE = Math.max(1, Math.floor(Number(process.env.KIT_PAIR_SHARE || 1)));
const PAIR_ROTATE = Math.floor(Number(process.env.KIT_PAIR_ROTATE || 0));

/** Whether the battle at place i of its list plays in this run: every one unless KIT_PAIR_SHARE samples them. */
export const pairInSample = (i: number, share = PAIR_SHARE, rotate = PAIR_ROTATE): boolean =>
  share <= 1 || (((i - rotate) % share) + share) % share === 0;
/** Whether this run samples (a pull request): a check over every battle of a list (each step kind seen) holds only when it doesn't. */
export const sampling = (): boolean => PAIR_SHARE > 1;

// ---------------- Several bosses on one side (boss-kit-side.test.ts) ----------------

/** The tower's bosses: every one with powers but the Hidden Boss. */
export const towerBosses = (): string[] => kitBosses().map((d) => d.id).filter((id) => id !== "recluse");
const apart = (ids: readonly string[]) => BATTLE_TOWER.apart.some(([a, b]) => ids.includes(a) && ids.includes(b));

/** Every pair once, the order dealt by the pair's own hash (so either boss may move first). */
export function kitPairs(): string[][] {
  const ids = towerBosses();
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const pair = [ids[i]!, ids[j]!];
      if (apart(pair)) continue;
      out.push(hash(pair.join("+")) < 0.5 ? pair : [pair[1]!, pair[0]!]);
    }
  return out;
}

/** A seeded sample of threes (none BATTLE_TOWER.apart keeps apart), each boss in as many as the sample allows. */
export function kitThrees(count: number): string[][] {
  const ids = towerBosses();
  const out: string[][] = [];
  for (let k = 0; out.length < count && k < count * 20; k++) {
    const pick = (n: number) => ids[Math.floor(hash(`three:${k}:${n}`) * ids.length)]!;
    const three = [ids[(k * 7) % ids.length]!, pick(1), pick(2)];
    if (new Set(three).size < 3 || apart(three) || out.some((t) => t.join() === three.join())) continue;
    out.push(three);
  }
  return out;
}

/** One battle of several bosses (boss-kit-side.test.ts): the crowd White, the admins' trigger from the second turn, `k`: another seed. */
export const sideBattle = (bosses: string[], k = 0, maxMoves = 16): KitBattle => ({
  boss: bosses[0]!,
  bosses,
  seed: 1 + Math.floor(hash(bosses.join("+")) * 100000) + 7 * k,
  side: "w",
  test: "",
  triggerFrom: 2,
  strikes: [4, 11],
  maxMoves,
  opening: KIT_OPENING,
});

// ---------------- Stockfish's own move list ----------------

/** Stockfish 19 (the same build as the game's), asked for each position's legal moves (`go perft 1`). */
export class StockfishMoves {
  private t = nodeTransport();
  private listener: ((line: string) => void) | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  constructor() {
    this.t.onLine((l) => this.listener?.(l));
  }
  private until(send: string[], done: (l: string) => boolean, each?: (l: string) => void): Promise<void> {
    return new Promise((resolve) => {
      this.listener = (l) => {
        each?.(l);
        if (done(l)) {
          this.listener = null;
          resolve();
        }
      };
      for (const c of send) this.t.send(c);
    });
  }
  async init() {
    await this.until(["uci"], (l) => l === "uciok");
    await this.until(["isready"], (l) => l === "readyok");
  }
  /** Stockfish's legal moves in a position (UCI, sorted). Only for a position stockfishRefuses passes. */
  moves(fen: string): Promise<string[]> {
    const run = async () => {
      const out: string[] = [];
      await this.until([`position fen ${fen}`, "go perft 1"], (l) => l.startsWith("Nodes searched"), (l) => {
        const m = /^([a-h][1-8][a-h][1-8][nbrq]?): \d+$/.exec(l);
        if (m) out.push(m[1]!);
      });
      return out.sort();
    };
    const next = this.queue.then(run);
    this.queue = next.catch(() => undefined);
    return next;
  }
  close() {
    this.t.close();
  }
}

// ---------------- The invariants ----------------

const FILES = "abcdefgh";
const sq = (f: number, r: number) => (f >= 0 && f < 8 && r >= 1 && r <= 8 ? `${FILES[f]}${r}` : null);

/**
 * Whether Stockfish keeps the FEN's en passant square (its Position::set): on the side to move's sixth rank, a pawn of
 * the side to move attacking it, the pawn that just moved in front of it, and both it and the square behind it empty.
 * "-" is always kept.
 */
export function epKept(fen: string): boolean {
  const [, side, , ep = "-"] = fen.split(" ");
  if (ep === "-") return true;
  const f = FILES.indexOf(ep[0]!);
  const r = Number(ep[1]);
  if (f < 0 || r !== (side === "w" ? 6 : 3)) return false;
  const them = side === "w" ? "b" : "w";
  const dir = side === "w" ? 1 : -1;
  const pushed = sq(f, r - dir);
  const behind = sq(f, r + dir);
  const attackers = [sq(f - 1, r - dir), sq(f + 1, r - dir)].filter((s): s is string => !!s);
  const isPawn = (s: string | null, c: string) => !!s && pieceAt(fen, s)?.type === "p" && pieceAt(fen, s)?.color === c;
  return attackers.some((s) => isPawn(s, side!)) && isPawn(pushed, them) && !pieceAt(fen, ep) && !!behind && !pieceAt(fen, behind);
}

/** Pieces a side has on the board. */
const piecesOf = (fen: string, color: "w" | "b") => [...fen.split(" ")[0]!].filter((c) => /[a-z]/i.test(c) && (color === "w" ? c === c.toUpperCase() : c === c.toLowerCase())).length;

/** The boss's promotions in a position (him to move): `from+to`, one per square pair. */
export const promotionsOf = (fen: string) => [...new Set(legalMoves(fen).filter((m) => m.length === 5).map((m) => m.slice(0, 4)))];

/**
 * Invariants 1 and 2 on one position: what's wrong with it (nothing: []). `stockfish`: Stockfish's own legal moves there
 * (StockfishMoves), or null to skip that comparison.
 */
export function positionProblems(fen: string, stockfish: readonly string[] | null): string[] {
  const out: string[] = [];
  const refused = stockfishRefuses(fen);
  if (refused) out.push(`a position Stockfish refuses: ${refused}`);
  for (const c of ["w", "b"] as const) if (piecesOf(fen, c) > 16) out.push(`${c} has more than 16 pieces`);
  if (!epKept(fen)) out.push(`an en passant square Stockfish drops (${fen.split(" ")[3]})`);
  if (stockfish && !refused) {
    const ours = [...legalMoves(fen)].sort();
    const theirs = [...stockfish].sort();
    if (ours.join() !== theirs.join()) out.push(`chess.js has ${ours.length} legal moves, Stockfish ${theirs.length} (only chess.js: ${ours.filter((m) => !theirs.includes(m)).join(" ") || "-"}; only Stockfish: ${theirs.filter((m) => !ours.includes(m)).join(" ") || "-"})`);
  }
  return out;
}

/** Invariant 5 on two positions (him to move in both): the promotions he has after a power's step and didn't before it. */
export const newPromotions = (crowdLeft: string, after: string) => {
  const before = promotionsOf(crowdLeft);
  return promotionsOf(after).filter((m) => !before.includes(m));
};

/** A copy of a runner, as every lobby event restores it. */
export function copyOf(r: MatchRunner, settings: Settings, engines: EngineLike[]): MatchRunner {
  return MatchRunner.restore(structuredClone(r.snapshot()), { settings, rng: mulberry32(1), engines, library: [KIT_OPENING, KIT_STRESS] });
}

/** A stalemate with `side` to move (its king boxed in by a queen; nothing else on the board). */
export const stalemateFor = (side: "w" | "b") => (side === "w" ? "7k/8/8/8/8/1q6/8/K7 w - - 0 60" : "k7/8/1Q6/8/8/8/8/7K b - - 0 60");

const winsIn = (events: readonly { kind: string; turn: number }[] | undefined) => (events ?? []).filter((e) => /Win$/.test(e.kind));

/**
 * The squares a boss tracks a piece of the bosses' side on (invariant 8): Smudgy's hidden rook, Sawyer's split halves, Alfil's Tusks
 * pawns and elephants, Don Dough's gold pieces. The game's own list (bosses/index.ts trackedPieces), which the tower's rolls leave be too.
 */
export const sideTracked = (b: BossState): [string, string][] => trackedPieces(b);

/** A failed invariant: where it happened, so it can be replayed (the battle, the step, the position, the moves). */
export class KitFailure extends Error {}

/** One battle's checks; `where` names the battle in every failure. */
export class Checker {
  failures: string[] = [];
  steps = 0;
  /** Each invariant that ran, and how often (so a check that never ran shows). */
  ran: Record<string, number> = {};
  private seenWins = new Set<string>();
  constructor(
    private where: string,
    private sf: StockfishMoves | null,
    private settings: Settings,
  ) {}
  /** Invariant 8's let-goes: what the runner's followBoard let go of since the last step (`follow`), and the bases the last step left. */
  private letGo: string[] = [];
  private lastBases: string[] = [];

  /** Several bosses: records each tracked piece the runner's followBoard lets go of (invariant 8). */
  follow(r: MatchRunner) {
    const runner = r as unknown as { followBoard(): void };
    const original = runner.followBoard;
    const tracked = () => new Set(r.sideBosses().flatMap((b) => sideTracked(b).map(([what, sq]) => `${b.id}'s ${what} on ${sq}`)));
    runner.followBoard = () => {
      const was = tracked();
      original.call(r);
      const now = tracked();
      this.letGo.push(...[...was].filter((t) => !now.has(t)));
    };
  }

  private fail(what: string, r: MatchRunner, step: string) {
    const b = r.boards.get(r.state.boards[0]!)!;
    this.failures.push(`${this.where}, after ${step}: ${what}\n  FEN ${b.fen}\n  moves ${b.history.join(" ")}\n  bases ${JSON.stringify(b.bases ?? [])}`);
  }
  private count(name: string) {
    this.ran[name] = (this.ran[name] ?? 0) + 1;
  }
  board(r: MatchRunner) {
    return r.boards.get(r.state.boards[0]!)!;
  }

  /** Invariants 1-4 and 6's probe, after any step. */
  async position(r: MatchRunner, step: string) {
    this.steps++;
    const b = this.board(r);
    const fen = b.fen;
    // 1 and 2. A position Stockfish plays, and chess.js's moves are Stockfish's. (Stockfish is asked only where a power
    // made the position, a base at this ply, and at the start: a position an ordinary move made is chess.js's own.)
    this.count("legal position");
    const edited = !b.history.length || !!b.bases?.some((x) => x.ply === b.history.length) || this.steps === 1;
    const theirs = edited && this.sf && !stockfishRefuses(fen) ? await this.sf.moves(fen) : null;
    if (theirs) this.count("chess.js = Stockfish");
    for (const problem of positionProblems(fen, theirs)) this.fail(problem, r, step);
    // 3. A move for whoever is to move.
    const over = boardEnd(b) !== null;
    const legal = legalMoves(fen);
    this.count("a move to play");
    if (!over && !legal.length) this.fail("no legal move, and the game isn't over", r, step);
    if (!over && r.boss && !r.stageComplete()) {
      const crowdTurn = sideToMove(fen) === r.boss.crowdSide;
      const allowed = crowdTurn ? r.crowdAllowed() : r.bossAllowed();
      if (allowed && !allowed.length) this.fail(`the ${crowdTurn ? "crowd" : "boss"} is left no allowed move`, r, step);
      for (const m of allowed ?? []) if (!legal.includes(m)) this.fail(`the ${crowdTurn ? "crowd" : "boss"} is allowed an illegal move ${m}`, r, step);
    }
    // 8 and 9. Several bosses on one side: each boss's tracked pieces stand where he tracks them, and no boss is held to another's
    // own forced move.
    if (r.several()) this.side(r, step);
    // 4. The replay reproduces it; the view builds.
    this.count("replay");
    const replay = fenAtPly(b.history, b.history.length, b.bases);
    if (replay !== fen) this.fail(`the replay from the last base gives ${replay}`, r, step);
    let events: { kind: string; turn: number }[] = [];
    try {
      const view = r.bossView();
      JSON.parse(JSON.stringify(view));
      events = view?.powers?.events ?? [];
      const turn = r.boss?.powers?.turn ?? 0;
      for (const e of events) if (e.turn > turn + 1) this.fail(`an event from a turn to come (${e.kind}, turn ${e.turn}, now ${turn})`, r, step);
    } catch (e) {
      this.fail(`the boss view fails: ${e instanceof Error ? e.message : String(e)}`, r, step);
    }
    // 6. A power declared the battle his: it stands even when the same move draws on the board.
    for (const w of winsIn(events)) {
      const key = `${w.kind}@${w.turn}`;
      if (this.seenWins.has(key)) continue;
      this.seenWins.add(key);
      this.count("a declared win beats a draw");
      const copy = copyOf(r, this.settings, []);
      const cb = copy.boards.get(copy.state.boards[0]!)!;
      const stale = stalemateFor(r.boss!.crowdSide);
      copy.boards.set(cb.id, { ...cb, fen: stale, bases: [...(cb.bases ?? []).filter((x) => x.ply !== cb.history.length), { ply: cb.history.length, fen: stale }] });
      const result = copy.stageComplete() ? copy.finishBossBattle() : "not over";
      if (result !== "boss") this.fail(`${w.kind} declared the battle his, but with the same move stalemating it ends "${result}"`, r, step);
    }
  }

  /**
   * Invariants 8 and 9 (several bosses on one side; the review of PR #808). 8: every square a boss tracks a piece of the side on
   * (sideTracked) holds a piece of the bosses' side: another boss's move reaches his trackers too. 9: the boss to move is never held
   * to another boss's own forced move (Smudgy's Camouflage step): when another boss's own stops (bossStops) leave a single move
   * that his part binding the whole side (sideStops) doesn't, the side's allowed moves are that move alone only when the boss to
   * move's own rules alone say so too. A boss with no sideStops binds the side with all of his (Babur's hoops): never checked.
   */
  private side(r: MatchRunner, step: string) {
    const board = this.board(r);
    const fen = board.fen;
    const side = r.sideBosses();
    this.count("tracked pieces in place");
    for (const b of side)
      for (const [what, sq] of sideTracked(b)) {
        const pc = pieceAt(fen, sq);
        if (!pc || pc.color === b.crowdSide) this.fail(`${b.id}'s ${what} on ${sq}: ${pc ? "a piece of the crowd's" : "an empty square"} stands there`, r, step);
      }
    // (A let-go needs a power that put a piece somewhere no move took it: a base this step that moved pieces, never one that only
    // passed the turn, nor a return to an earlier position (Revision's base, `from`: the side's pieces stand as they stood then).)
    this.count("no let-go without a cause");
    const lost = this.letGo.splice(0);
    const had = new Set(this.lastBases);
    const bases = board.bases ?? [];
    this.lastBases = bases.map((x) => JSON.stringify(x));
    const placed = (f: string) => f.split(" ")[0];
    const moved = bases.some((x) => !had.has(JSON.stringify(x)) && x.from === undefined && placed(x.fen) !== placed(fenAtPly(board.history, x.ply, bases.filter((y) => y !== x))));
    if (lost.length && !moved) this.fail(`${lost.join(", ")}: let go after a step that moved no piece but by a move (a tracker missed a move, or followed one crossed out)`, r, step);
    if (!r.bossToMove() || r.stageComplete()) return;
    const allowed = r.bossAllowed();
    if (allowed?.length !== 1) return;
    const legal = legalMoves(fen);
    this.count("no other boss's forced move");
    for (const other of side.slice(1)) {
      // (Only the other boss's own part: a boss with no sideStops binds the whole side with every stop of his (Babur's hoops), and
      // a guard of his that binds the side (Smudgy's disguise) may leave the boss to move one move by design. Audit 1, finding 4.)
      const rules = bossRules(other);
      if (!rules?.sideStops) continue;
      const stop = rules.bossStops?.(other);
      const forced = stop ? legal.filter((m) => !stop(m, fen)) : [];
      if (forced.length !== 1 || forced[0] !== allowed[0]) continue;
      const guard = rules.sideStops(other);
      const guarded = guard ? legal.filter((m) => !guard(m, fen)) : legal;
      if (guarded.length === 1 && guarded[0] === allowed[0]) continue;
      const own = bossAllowed(side[0]!, fen) ?? legal;
      if (own.length > 1) this.fail(`${side[0]!.id} to move is held to ${other.id}'s own forced move ${allowed[0]}`, r, step);
    }
  }

  /** Invariant 2's other half: a round's scored moves are legal, each listed once, and the crowd's move was allowed. */
  round(r: MatchRunner, report: RoundReport, allowed: readonly string[], step: string) {
    this.count("scored once");
    for (const br of report.boards) {
      const legal = legalMoves(br.fenBefore);
      const moves = br.scored.map((s) => s.move);
      const twice = moves.filter((m, i) => moves.indexOf(m) !== i);
      if (twice.length) this.fail(`moves scored twice: ${[...new Set(twice)].join(" ")}`, r, step);
      for (const m of moves) if (!legal.includes(m)) this.fail(`an illegal move scored: ${m}`, r, step);
      const played = br.result.playedMove;
      if (played && !allowed.includes(played)) this.fail(`the crowd's move ${played} wasn't one it was allowed`, r, step);
    }
  }

  /** Invariant 3's last part: the boss's move was one he was allowed (or any legal one when the limit lifted). */
  /** Invariant 10: the held pieces' rule at his move (`kept`: the kit's count on the crowd's last turn; `allowed`: his moves before it). */
  heldSafe(r: MatchRunner, fenBefore: string, kept: readonly string[], allowed: readonly string[] | null, step: string) {
    const hs = r.boss!.heldSafe;
    const safe = hs && hs.at === r.boss!.crowdMoves ? [...hs.squares].sort() : [];
    if (safe.join() !== [...kept].sort().join()) this.fail(`the pieces safe from his move are [${safe}], but his powers kept [${[...kept].sort()}] from moving on the crowd's turn`, r, step);
    if (!kept.length) return;
    this.count("held pieces safe from his move");
    const takes = (m: string) => {
      const sq = capturedSquare(fenBefore, m);
      return !!sq && kept.includes(sq) && (pieceAt(fenBefore, sq)?.type !== "p" || inCheck(applyMove(fenBefore, m)));
    };
    const played = this.board(r).history.at(-1);
    if (played && takes(played) && (allowed ?? legalMoves(fenBefore)).some((m) => !takes(m))) this.fail(`his move ${played} took a piece his power held on the crowd's turn, with other moves allowed`, r, step);
  }

  bossMove(r: MatchRunner, fenBefore: string, allowed: readonly string[] | null, played: string, step: string) {
    this.count("his move allowed");
    const b = this.board(r);
    // (The move on the board: a special move, Wrangler's long pull, is recorded as its legal double step.)
    const onBoard = b.history.at(-1);
    const ok = allowed ?? legalMoves(fenBefore);
    if (!onBoard || (!ok.includes(onBoard) && !ok.includes(played))) this.fail(`his move ${played} (${onBoard}) wasn't one he was allowed in ${fenBefore}`, r, step);
  }

  /**
   * Invariant 7's probe at every win a power declares on his move: the same move played on a copy of the battle from
   * before it, with the game over on the board as it lands (the runner's game-over check answering yes, as after a mate
   * or a stalemate), still brings that win's moment. Nothing is built by hand: whatever his rules do when his move also
   * ends the game is what runs (#275's N-a: the turn's setup returned at the game's end, and his win's moments never
   * came).
   */
  endsTooProbe(pre: MatchRunner, r: MatchRunner, step: string) {
    const turn = r.boss?.powers?.turn;
    const wins = winsIn(r.bossView()?.powers?.events).filter((e) => e.turn === turn);
    if (!wins.length) return;
    this.count("moments when the game ends too");
    const move = this.board(r).history.at(-1)!;
    (pre as unknown as { finalGameOver(): boolean }).finalGameOver = () => true;
    pre.applyBossMove(move);
    const got = winsIn(pre.bossView()?.powers?.events);
    for (const w of wins) if (!got.some((x) => x.kind === w.kind)) this.fail(`with the same move also ending the game on the board, ${w.kind} never comes: its moments would be skipped before the result`, r, step);
  }

  /** Invariant 5: a step at the start of his turn left him no promotion the crowd's move hadn't. */
  promotion(r: MatchRunner, crowdLeft: string, step: string) {
    if (!r.bossToMove() || PROMOTION_OPT_OUT[r.boss!.id ?? ""]) return;
    this.count("no instant queen");
    const now = newPromotions(crowdLeft, this.board(r).fen);
    if (now.length) this.fail(`a power gave him a promotion for his very next move: ${now.join(" ")}`, r, step);
  }

  /** Invariant 11: the step just played changed the board (`before`: the board it was due on) by a move, or its sheet says `edits`. */
  marked(r: MatchRunner, before: { fen: string; history: readonly string[] }, done: StepDone | null, step: string) {
    if (!done) return;
    this.count("edits marked");
    const now = this.board(r);
    if (done.step.edits || now.history.length !== before.history.length || done.step.moved?.(done.result)) return;
    if (now.fen.split(" ")[0] !== before.fen.split(" ")[0]) this.fail("it changed the board outside a move, but its sheet's `edits` isn't set", r, step);
  }

  /** Invariants 6 and 7 at the end (before finishBossBattle), then the result; returns it. */
  end(r: MatchRunner, step: string): "crowd" | "boss" | "draw" {
    const b = this.board(r);
    const boss = r.boss!;
    const ending = boardEnd(b);
    const events = r.bossView()?.powers?.events ?? [];
    const wins = winsIn(events);
    // 7. The game ended on his move: the turn his rules would set up declares nothing the view leaves out.
    if (ending && sideToMove(b.fen) === boss.crowdSide) {
      this.count("moments before the result");
      const would = prepareTurn(boss, b.fen, this.settings.bossPowerTest, BOSS_POWERS, b.lastMove ?? null);
      for (const w of winsIn(would.powers?.events)) if (!wins.some((x) => x.kind === w.kind)) this.fail(`the game ended on his move, and ${w.kind} (his rules' moment for that turn) never reached the view`, r, step);
    }
    const timedOut = r.bossOutOfTime() && !ending;
    const result = r.finishBossBattle();
    this.count("result");
    if (ending === "checkmate") {
      const mated = sideToMove(b.fen);
      const want = mated === boss.crowdSide ? "boss" : "crowd";
      if (result !== want) this.fail(`checkmate, but the result is "${result}"`, r, step);
    }
    if (wins.length && result !== "boss") this.fail(`${wins.map((w) => w.kind).join(", ")} declared the battle his, but the result is "${result}"`, r, step);
    if (result === "boss" && ending !== "checkmate" && !timedOut && boss.crowdMoves < this.settings.bossMaxMoves && !wins.length) this.fail(`the boss won with no mate, no time-out and before the move cap, and no power's win is in the view before the result`, r, step);
    return result;
  }
}

/** The God King's strike, when the crowd calls it (its first player). */
const callStrike = (r: MatchRunner) => {
  const p = r.alive()[0];
  if (p && (r.boss?.kingCharges ?? 0) > 0) r.callStrike(p.id);
};

/**
 * The crowd's move: cheap and seeded. A promotion when it has one, else pawn moves often (they make promotions,
 * nose-to-nose pawns and en passant), captures sometimes, else any allowed move.
 */
export function crowdPick(fen: string, allowed: readonly string[], rng: () => number): string {
  const sorted = [...allowed].sort();
  const pick = (xs: string[]) => xs[Math.floor(rng() * xs.length)]!;
  const promos = sorted.filter((m) => m.length === 5);
  if (promos.length && rng() < 0.8) return pick(promos);
  const pawns = sorted.filter((m) => pieceAt(fen, m.slice(0, 2))?.type === "p");
  const caps = sorted.filter((m) => pieceAt(fen, m.slice(2, 4)));
  const x = rng();
  if (pawns.length && x < 0.45) return pick(pawns);
  if (caps.length && x < 0.7) return pick(caps);
  return pick(sorted);
}

/** What one battle did: its result, the steps checked, the steps it played by kind, the events seen. */
export interface KitRun {
  result: "crowd" | "boss" | "draw" | null;
  steps: number;
  played: Record<string, number>;
  events: Set<string>;
  failures: string[];
  ran: Record<string, number>;
}

/**
 * One battle through the match runner, as solo plays one (simulateRest's order of steps), every invariant after every
 * step. Every step is the runner's one branch over the bosses' sheets (nextStep, playStep: BossRules.steps); his move is `playBoss` on the stand-in
 * engine. `watch`: called as each crowd turn is dealt (`who` "crowd", the crowd to move) and before each move of his ("boss")
 * (the board layer's twin tests read it). `picked`: the crowd's pick each turn, and the position it was picked in (solo-check.test.ts
 * sends them as a solo game's turns).
 */
/**
 * Invariant 10's count, the kit's own: the crowd's pieces a held mark (any boss's on the side) is on, none of whose moves the turn
 * allows (`allowed`: the crowd's moves this turn, in `fen`).
 */
export function kitKept(r: MatchRunner, fen: string, allowed: readonly string[]): string[] {
  const crowd = r.boss!.crowdSide;
  const marks = r.sideBosses().flatMap((b) => (b.powers ? (bossRules(b)?.layer?.(b, fen)?.pieces ?? []) : []));
  const held = new Set(marks.filter((m) => m.held && m.binds !== "bosses" && pieceAt(fen, m.square)?.color === crowd).map((m) => m.square));
  return [...held].filter((sq) => !allowed.some((m) => m.slice(0, 2) === sq));
}

export async function runBattle(
  k: KitBattle,
  sf: StockfishMoves | null,
  watch?: (r: MatchRunner, fen: string, who: "crowd" | "boss") => void,
  picked?: (r: MatchRunner, fen: string, move: string | null) => void,
): Promise<KitRun> {
  const settings = kitSettings(k, k.patch);
  const engines = [k.engine?.() ?? fakeEngine()];
  const r = new MatchRunner({ settings, rng: mulberry32(k.seed), engines, library: [k.opening], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: k.side });
  const where = `${k.bosses ? k.bosses.join(" + ") : k.boss} (seed ${k.seed}, crowd ${k.side === "w" ? "White" : "Black"}, ?power=${k.test || "none"}, from ${k.opening.id})`;
  const c = new Checker(where, sf, settings);
  if (r.several()) c.follow(r);
  const run: KitRun = { result: null, steps: 0, played: {}, events: new Set(), failures: c.failures, ran: c.ran };
  const note = (s: string) => (run.played[s] = (run.played[s] ?? 0) + 1);
  const seen = () => {
    for (const b of r.sideBosses()) for (const e of b.powers?.events ?? []) run.events.add(e.kind);
  };
  const met = r.state.bosses?.map((o) => o.id).join(" + ") ?? r.boss?.id;
  if (met !== (k.bosses ? k.bosses.join(" + ") : k.boss)) {
    c.failures.push(`${where}: the runner met ${met ?? "no boss"} instead`);
    return run;
  }
  const rng = mulberry32(k.seed * 7919);
  // (A step that never clears ends the battle a failure: offered again right after it played (a timed one's next round excepted, the
  // match having moved on: the Dodge's), or still offered after KIT_TURN_STEPS in a row. Online the lobby's chain has no cap: it would
  // ask for it on every round for as long as the match lasts (the review of #1081, should-fix 1).)
  // (The same step: its kind and whose (three sheets share the kind "extra": two bosses' extra moves in a row are two steps).)
  const never = (step: DueStep, last: Mark | null, n: number) =>
    n >= KIT_TURN_STEPS ? `still due after ${KIT_TURN_STEPS} steps in a row` : last?.kind === step.kind && last.step === step.step && (last.at === null || last.at === JSON.stringify(r.snapshot())) ? "offered again right after it played" : null;
  const stuck = (step: DueStep, why: string) => {
    c.failures.push(`${where}: the ${step.kind} step never clears (${why}): its due must turn false once it has played, its apply(null) too`);
    run.steps = c.steps;
    return run;
  };
  // (A timed step's snapshot before it played (its rounds: the next one must find the match moved on); any other's: none. The tower's
  // piece items' step too (v2, Dec 7: up to 3 items carried, and the Pawn Pair's two pawns): another item can be due at the same turn's
  // start once one has landed, so it must only find the match moved on.)
  type Mark = { kind: string; step: DueStep["step"]; at: string | null };
  const mark = (step: DueStep): Mark => ({ kind: step.kind, step: step.step, at: step.step.timed || step.kind === ITEM_STEP ? JSON.stringify(r.snapshot()) : null });
  let crowdLast: Mark | null = null;
  let crowdRun = 0;
  // (Invariant 10: the crowd's pieces kept from moving on its last turn, by the kit's count, and after which crowd move.)
  let keptLast: { at: number; squares: string[] } | null = null;
  const keptAfter = (kept: string[], before: number) => {
    // (With the piece Bramble's honeycomb caught on this very move and he couldn't eat: still standing where it landed.)
    const caught = r.sideBosses().flatMap((b) => (b.powers?.events ?? []).filter((e) => e.kind === "combSeal" && !b.powers!.events.some((x) => x.kind === "combEat")).map((e) => e.square!));
    keptLast = r.boss!.crowdMoves === before + 1 ? { at: r.boss!.crowdMoves, squares: [...new Set([...kept, ...caught])] } : null;
  };
  await c.position(r, "the start");
  for (let i = 0; i < 400 && !r.isOver(); i++) {
    if (r.stageComplete()) {
      seen();
      run.result = c.end(r, "the last step");
      break;
    }
    if (r.boss!.crowdMoves + 1 >= k.triggerFrom) r.triggerUltimate();
    if (r.bossToMove()) {
      const crowdLeft = r.boards.get(r.state.boards[0]!)!.fen;
      // (His turn's steps (BossRules.steps: Lights out, a bounce, Alfil's, the Carrot Patch's cast, a Repaint, a watering, a hop, the
      // queen lock...), one after another on the stand-in engine, a timed one with nobody at the screen; then his move, if they left it his.)
      let last: Mark | null = null;
      for (let s = 0, step = r.nextStep("hisTurn"); step; s++, step = r.nextStep("hisTurn")) {
        const why = never(step, last, s);
        if (why) return stuck(step, why);
        last = mark(step);
        const due = c.board(r);
        c.marked(r, due, await r.playStep(engines, "hisTurn"), `his ${step.kind} step`);
        note(step.kind);
        await c.position(r, `his ${step.kind} step`);
        c.promotion(r, crowdLeft, `his ${step.kind} step`);
        // (One that ended his turn says so on its sheet, by the kind due (BossStep.wholeTurn: his turn's show, not its moment).)
        if (!r.bossToMove() && !r.stageComplete() && !stepIs(step.step.wholeTurn, step.kind)) c.failures.push(`${where}: his ${step.kind} step ended his turn, but its sheet's wholeTurn leaves it out`);
      }
      if (r.bossToMove()) {
        // (The steps' events before his move: his move starts the crowd's turn's own, Chub & Chirp's Pawn Bounce's gone by then.)
        seen();
        const fen = r.boards.get(r.state.boards[0]!)!.fen;
        watch?.(r, fen, "boss");
        const allowed = r.bossAllowed();
        const pre = copyOf(r, settings, engines);
        const kept: string[] = keptLast && (keptLast as { at: number }).at === r.boss!.crowdMoves ? (keptLast as { squares: string[] }).squares : [];
        const move = await r.playBoss(engines[0]);
        note("boss");
        await c.position(r, `his move ${move}`);
        c.bossMove(r, fen, allowed, move, `his move ${move}`);
        c.heldSafe(r, fen, kept, allowed, `his move ${move}`);
        c.endsTooProbe(pre, r, `his move ${move}`);
      }
      seen();
      crowdLast = null;
      crowdRun = 0;
      continue;
    }
    // (A step as the crowd's turn begins (Chandy's Dodge, Dash's Scramble Rush, his extra move, the funhouse): a timed one with nobody
    // at the screen (the Dodge's stand-in votes the safe square, so the battle goes on for the invariants; a hit ends it: chandy.test.ts)
    // never changes the board, but one that edits it (Boingo's tower takes a piece off: BossStep.edits); any other, or one that edits, is
    // checked as a position.)
    // (The crowd's own doing as its turn begins, before any step: the Dice Block's roll, tower-dice.test.ts.)
    if (!crowdRun) k.crowdTurn?.(r);
    const step = r.nextStep();
    if (step) {
      const why = never(step, crowdLast, crowdRun);
      if (why) return stuck(step, why);
      crowdLast = mark(step);
      crowdRun++;
      const before = r.boards.get(r.state.boards[0]!)!.fen;
      // (A step that's the crowd's move, the funhouse's: invariant 10 counts it as any crowd move.)
      const crowdBefore = r.boss!.crowdMoves;
      const keptNow = step.step.crowdMove ? kitKept(r, before, r.crowdAllowed() ?? legalMoves(before)) : null;
      const due = c.board(r);
      c.marked(r, due, await r.playStep(engines), `the ${step.kind} step`);
      if (keptNow) keptAfter(keptNow, crowdBefore);
      note(step.kind);
      if (!step.step.timed || step.step.edits) await c.position(r, `the ${step.kind} step`);
      else if (r.boards.get(r.state.boards[0]!)!.fen !== before) c.failures.push(`${where}: the ${step.kind} step changed the board`);
      continue;
    }
    crowdLast = null;
    crowdRun = 0;
    r.deal();
    const fen = r.boards.get(r.state.boards[0]!)!.fen;
    const allowed = r.crowdAllowed() ?? legalMoves(fen);
    watch?.(r, fen, "crowd");
    if (k.strikes.includes(r.boss!.crowdMoves + 1)) callStrike(r);
    // (Hollow alone, the 3rd or 7th bulb out: the dark's move is the crowd's. The driver never tries the dark, so only a
    // battle set up with it comes here.)
    const first = r.boss!.crowdMoves === 0 ? KIT_FIRST_MOVE[k.test]?.moves[k.side] : undefined;
    // (Birdie's train warned for your king: the crowd moves it, as a crowd reading the dock does ("Move your king!"); left there it ends
    // the battle at his turn's start, before the kit has a battle to check: birdie.test.ts plays that end. Every other boss: as ever.)
    const train = r.trainJob();
    const kingOut = train && pieceAt(fen, train)?.type === "k" ? allowed.filter((m) => m.startsWith(train)) : [];
    // (A step as the crowd picks (Hollow's dark): its pick is the crowd's move.)
    const darkPick = r.nextStep("crowdPick") ? ((await r.playStep(engines, "crowdPick"))?.result as string) : null;
    const move = darkPick ?? (first && allowed.includes(first) ? first : crowdPick(fen, kingOut.length ? kingOut : allowed, rng));
    const kept = kitKept(r, fen, allowed);
    const crowdBefore = r.boss!.crowdMoves;
    const report = await r.score(new Map([[r.alive()[0]!.id, { move, thinkMs: 1000 }]]));
    keptAfter(kept, crowdBefore);
    // (As the app's MoveRecord keeps your turn: the reveal's position and your pick.)
    const mine = picked && report.boards.find((b) => b.playerIds.includes("h0"));
    const mineMove = mine?.result.players.find((p) => p.playerId === "h0")?.move;
    if (mine && mineMove !== undefined) picked!(r, mine.fenBefore, mineMove ?? move);
    note("crowd");
    c.round(r, report, allowed, `the crowd's move ${move}`);
    await c.position(r, `the crowd's move ${move}`);
    if (r.bossKillDue()) r.bossKill();
    seen();
  }
  run.steps = c.steps;
  return run;
}

