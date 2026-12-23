/**
 * The Battle Tower's piece items (the seal's shop, step 2, Dec 5; docs/decisions/2026-12-05-tower-piece-items.md; numbers:
 * TOWER_SHOP.pieces): the Extra Pawn, the Reinforcement Bishop and the Comeback Knight. Eric: "the player never places anything; our
 * engine picks where a piece lands, so it brings you back without being instantly game-winning".
 *
 * A piece item lands as your turn begins (a step of the battle that isn't anyone's move: the runner offers it after any boss's step
 * as the crowd's turn begins, MatchRunner.dueStep), once its rule holds (itemRuleHolds) and a square passes every guard (itemCandidates:
 * pure, the same on the server, the host and solo, as Alfil's Slam's lifts). The engine weighs `looks` of the squares (itemScores) and
 * takes the one whose gain is in TOWER_SHOP.pieces.swing nearest its target (pickItem, as pickSlam does with its band); online the
 * host's engines answer (answerStep), the server checks the answer is one of the squares and lands it; no engine anywhere, the first
 * square of the seeded order. It lands as a base on the board (the position changes outside a move, as the Slam's pieces land), the
 * landing kept in the match's state (MatchState.towerItems) and its moment ("item") in the boss in focus's queue for the screens.
 */
import { BOSS_POWERS, PIECE_ITEMS, TOWER_SHOP, isPieceItem, type MatchState, type PieceItemId, type TowerItemPlay } from "@chessroyale/core";
import { legalMoves, mateInOne, inCheck, sideToMove } from "./rules.ts";
import { stockfishRefuses } from "./uci.ts";
import { editedFen } from "./bosses/alfil.ts";
import { PIECE_VALUE, gridAttackers, gridHanging, gridOf, type Grid } from "./bosses/grid.ts";
import { eachOn, logit, materialOf, other, pickOf, powerRoll, type Battle, type BossStep, type Side, type StepPick } from "./bosses/base.ts";
import type { EngineLike } from "./runner.ts";

/** The step's kind (BossStep.kind; the request's `step.kind` online: answerStep finds it by this). */
export const ITEM_STEP = "towerItem";

/** The settings the landing reads (TOWER_SHOP.pieces), and the pawns of log-odds a pawn is (BOSS_POWERS.bouncePawnLogit). */
export interface ItemSettings {
  swing: readonly [number, number];
  target: number;
  looks: number;
  nodes: number;
  bishopAfter: number;
  bishopBehind: number;
  knightAfter: number;
  knightBehind: number;
  rookAfter: number;
  rookBehind: number;
  queenAfter: number;
  queenBehind: number;
  pairLands: number;
  pawnLogit: number;
}
const SETTINGS: ItemSettings = { ...TOWER_SHOP.pieces, pawnLogit: BOSS_POWERS.bouncePawnLogit };

/**
 * The landing's moment, beat by beat (ms into it; nobody's clock runs): its banner (the item's name) over the board until `dropAt`, then
 * the piece falls onto its square in `fallMs` (Alfil's landing's drop and thump: the app's TowerItem.tsx), and the board holds until
 * `total`. The board leaves the piece off until it lands (`dropAt + fallMs`).
 */
export const ITEM_BEATS = { dropAt: 1300, fallMs: 450, total: 2300 } as const;
/** How long the landing's moment holds the screen (POWER_FX in boss-timing.ts). */
export const ITEM_FX = { item: ITEM_BEATS.total } as const;

const FILES = "abcdefgh";
const rankOf = (sq: string) => Number(sq[1]);

/** A FEN letter for `side`'s piece of `type`. */
const letter = (side: Side, type: string) => (side === "w" ? type.toUpperCase() : type);

/** Your rank `n` (1 your back rank) as the board's rank, for `side`. */
const yourRank = (side: Side, n: number) => (side === "w" ? n : 9 - n);

/**
 * Whether a piece item's own rule holds now (TOWER_SHOP.pieces), the crowd (`crowd`) to move in `fen` with `crowdMoves` made: never in
 * check; the Extra Pawn and the Pawn Pair once it has fewer than 8 pawns, the Bishop after its `bishopAfter`th move while it's `bishopBehind` pawns or more behind, the Knight after its `knightAfter`th
 * while it's `knightBehind` pawns or more behind in material, the Reserve Rook after its `rookAfter`th while `rookBehind` or more behind,
 * and Queen's Return after its `queenAfter`th while `queenBehind` or more behind.
 */
export function itemRuleHolds(id: PieceItemId, fen: string, crowd: Side, crowdMoves: number, s: ItemSettings = SETTINGS, now = false): boolean {
  if (sideToMove(fen) !== crowd || inCheck(fen)) return false;
  // (The test switch, settings.towerItemTest: the move and behind rules hold at once; a ninth pawn still never.)
  if (now && id !== "extra-pawn") return true;
  const behind = (after: number, by: number) => crowdMoves >= after && materialOf(fen, other(crowd)) - materialOf(fen, crowd) >= by;
  switch (id) {
    case "extra-pawn":
    case "pawn-pair":
      return [...(fen.split(" ")[0] ?? "")].filter((c) => c === letter(crowd, "p")).length < 8;
    case "reinforcement-bishop":
      return behind(s.bishopAfter, s.bishopBehind);
    case "comeback-knight":
      return behind(s.knightAfter, s.knightBehind);
    case "reserve-rook":
      return behind(s.rookAfter, s.rookBehind);
    case "queens-return":
      return behind(s.queenAfter, s.queenBehind);
  }
}

/**
 * The squares a piece item may land on by its own rule, empty, in square order: the Extra Pawn and the Pawn Pair your third rank in front
 * of a pawn of yours on your second; the Bishop, the Rook and the Queen your back rank; the Knight your half of the board (your ranks 1 to 4).
 */
export function itemSquares(id: PieceItemId, fen: string, crowd: Side): string[] {
  const g = gridOf(fen);
  const out: string[] = [];
  for (const f of FILES)
    for (let r = 1; r <= 8; r++) {
      const sq = `${f}${r}`;
      if (g.has(sq)) continue;
      const mine = crowd === "w" ? r : 9 - r;
      const pawn = PIECE_ITEMS[id] === "p";
      if (pawn ? mine === 3 && g.get(`${f}${yourRank(crowd, 2)}`) === letter(crowd, "p") : id === "comeback-knight" ? mine <= 4 : mine === 1) out.push(sq);
    }
  return out;
}

/** A piece on `sq` hangs: attacked by a cheaper piece, or attacked and undefended (Big Boy's bounce's rule, alfil.ts `hangs`). */
function hangs(g: Grid, sq: string): boolean {
  const c = g.get(sq)!;
  const side: Side = c === c.toUpperCase() ? "w" : "b";
  const att = gridAttackers(g, sq, other(side));
  if (!att.length) return false;
  const v = PIECE_VALUE[c.toLowerCase()]!;
  return att.some((a) => PIECE_VALUE[g.get(a)!.toLowerCase()]! < v) || !gridAttackers(g, sq, side).length;
}

/**
 * What the side's powers hold on the board now, which every landing (a piece item's, a Dice Block roll's) leaves be: read from the runner
 * (ItemEnv) once a position.
 * - `marked`: the bosses' square marks (a pie, a plant, fire): nothing lands there.
 * - `hidden`: the squares a boss hides or tracks now (Hollow's dark, Smudgy's hidden rook, the side's tracked pieces: bosses/index.ts
 *   trackedPieces). Nothing lands there, and a roll never catches, moves, eats, hops over or fuses a piece there: it would show what's
 *   hidden, or leave a boss tracking a square his piece has left.
 * - `aloft`: the crowd's pieces in the air (FEN letters: Alfil's Mammoth Slam), which come down later. The engine's guard counts them
 *   (stockfishRefuses' `aloft`), so nothing put down makes a ninth pawn or a third knight once they land.
 */
export interface ItemMarks {
  marked: ReadonlySet<string>;
  hidden: ReadonlySet<string>;
  aloft: readonly string[];
}
export const NO_MARKS: ItemMarks = { marked: new Set(), hidden: new Set(), aloft: [] };

/** A square nothing lands on now (a boss's mark, or one a boss hides or tracks). */
export const offLimits = (m: ItemMarks, sq: string): boolean => m.marked.has(sq) || m.hidden.has(sq);

/**
 * The positions a piece item may land as (the crowd to move in each), `looks` of them in a seeded order (`seed`, `at`: the crowd moves
 * made). Of itemSquares, those nothing holds (`marks`: no boss's mark, nothing hidden or tracked), where the position is one the engine
 * reads, the pieces in the air counted (stockfishRefuses: no check on his king, never a ninth pawn or more pieces than promotions could
 * make) with a move to play, the piece not left hanging, no more of the crowd's material hanging than before, and no mate in one for the
 * crowd it didn't have already. Queen's Return only where no boss piece attacks it and it attacks none of theirs (`quiet`: Eric, Dec 6,
 * "somewhere safe but not aggressive").
 */
export function itemCandidates(id: PieceItemId, fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks = NO_MARKS, s: Pick<ItemSettings, "looks"> = SETTINGS): string[] {
  const g0 = gridOf(fen);
  const hung = gridHanging(g0, crowd);
  const mated = !!mateInOne(fen);
  const c = letter(crowd, PIECE_ITEMS[id]);
  const out: { fen: string; roll: number }[] = [];
  for (const sq of itemSquares(id, fen, crowd)) {
    if (offLimits(marks, sq)) continue;
    const g = new Map(g0);
    g.set(sq, c);
    if (hangs(g, sq) || gridHanging(g, crowd) > hung) continue;
    if (id === "queens-return" && !quiet(g, sq, crowd)) continue;
    const after = editedFen(fen, g);
    if (stockfishRefuses(after, marks.aloft) || !hasMove(after) || (!mated && mateInOne(after))) continue;
    out.push({ fen: after, roll: powerRoll(seed, "item", id, at, sq) });
  }
  return out
    .sort((a, b) => a.roll - b.roll)
    .slice(0, s.looks)
    .map((x) => x.fen);
}

/** A piece of `crowd`'s on `sq` that no piece of the other side attacks, and that attacks none of theirs (the king included: never check). */
function quiet(g: Grid, sq: string, crowd: Side): boolean {
  if (gridAttackers(g, sq, other(crowd)).length) return false;
  for (const [at, c] of g) if ((c === c.toUpperCase() ? "w" : "b") !== crowd && gridAttackers(g, at, crowd).includes(sq)) return false;
  return true;
}

/** The side to move has a legal move. */
function hasMove(fen: string): boolean {
  try {
    return legalMoves(fen).length > 0;
  } catch {
    return false;
  }
}

/** The square a landing put its piece on: the one empty in `before` and taken in `after`; null: none. */
export function placedSquare(before: string, after: string): string | null {
  const a = gridOf(before);
  const b = gridOf(after);
  return [...b.keys()].find((sq) => !a.has(sq)) ?? null;
}

/** A candidate weighed: the crowd's expected score in it (the crowd to move), or the crowd mated on the engine's line. */
export interface ItemScored {
  fen: string;
  crowd: number;
  mated?: true;
}

/** The searches the pick reads: the crowd's expected score now (its move) and in each candidate, at `nodes`, shared over the engines. */
export async function itemScores(engines: readonly EngineLike[], fen: string, candidates: readonly string[], s: Pick<ItemSettings, "nodes"> = SETTINGS): Promise<{ before: number; outs: ItemScored[] } | null> {
  if (!candidates.length || !engines.length) return null;
  const search = async (e: EngineLike, f: string) => (await (e.topMovesAt ? e.topMovesAt(f, 1, s.nodes) : e.topMoves(f, 1)))[0];
  const [before, ...outs] = await eachOn(engines, [fen, ...candidates], search);
  if (!before) return null;
  const scored = candidates.flatMap((c, i): ItemScored[] => {
    const top = outs[i];
    if (!top) return [];
    return [top.mate !== undefined && top.mate < 0 ? { fen: c, crowd: 0, mated: true } : { fen: c, crowd: top.expected }];
  });
  return { before: before.expected, outs: scored };
}

/** How many pawns better off the crowd is (its expected score `before`, then `after`), in pawns of log-odds (as the Slam measures). */
export const itemGain = (before: number, after: number, s: Pick<ItemSettings, "pawnLogit"> = SETTINGS): number => (logit(after) - logit(before)) / s.pawnLogit;

/**
 * The engine's pick (Eric: "brings you back without being instantly game-winning"): the gain in `swing` nearest `target`; none in it,
 * the one nearest it (below: the most it can be; above: the least); never a line where the crowd is mated. Null: none weighed.
 */
export function pickItem(before: number, scored: readonly ItemScored[], s: Pick<ItemSettings, "swing" | "target" | "pawnLogit"> = SETTINGS): { fen: string; gain: number } | null {
  const [lo, hi] = s.swing;
  const all = scored.filter((c) => !c.mated).map((c) => ({ fen: c.fen, gain: itemGain(before, c.crowd, s) }));
  const off = (g: number) => (g < lo ? lo - g : g > hi ? g - hi : 0);
  const pick = [...all].sort((a, b) => off(a.gain) - off(b.gain) || Math.abs(a.gain - s.target) - Math.abs(b.gain - s.target) || (a.fen < b.fen ? -1 : 1))[0];
  return pick ? { fen: pick.fen, gain: Math.round(pick.gain * 100) / 100 } : null;
}

/** The pick on these engines (the host's answer online; solo's own): the candidate's position, or "" (none weighed: the fallback). */
export async function itemFrom(engines: readonly EngineLike[], fen: string, candidates: readonly string[]): Promise<{ fen: string; gain: number } | null> {
  const scored = await itemScores(engines, fen, candidates);
  return scored ? pickItem(scored.before, scored.outs) : null;
}

// ---------------- In the match ----------------

/** The floor's items (settings.towerItems, in its order) with their landings so far, or gone (MatchState.towerItems): the screens' view. */
export function itemsOf(b: Pick<Battle, "settings" | "state">): TowerItemPlay[] {
  const kept = b.state.towerItems ?? [];
  return (b.settings.towerItems ?? []).map((c, i) => ({
    item: c.item,
    holder: c.holder,
    // (Off this floor: Queen's Return on a climb that has had one (the review of #1318, m1). The menu greys it with why.)
    ...(c.off ? { off: c.off } : {}),
    ...(kept[i]?.landed ? { landed: kept[i]!.landed, ...(kept[i]!.lands ? { lands: kept[i]!.lands } : {}) } : kept[i]?.gone ? { gone: true as const } : {}),
    // (The Dice Block's roll, chess tower-dice.ts.)
    ...(kept[i]?.roll ? { roll: kept[i]!.roll } : {}),
    // (An item used from the God King's menu or as the floor began, and Freeze's or Roadblock's hold: chess tower-uses.ts.)
    ...(kept[i]?.used ? { used: kept[i]!.used } : {}),
    ...(kept[i]?.hold ? { hold: kept[i]!.hold } : {}),
  }));
}

/**
 * A party floor's items whose holders are no longer in the room (`here`: the accounts still in it; the room's MatchRunner.dropTowerItems):
 * each not landed yet is dropped (`gone`), so it never lands and is never used, and stays its holder's (the review of #1283: a member who
 * left, was kicked or never came). The view as it is now, and how many were dropped.
 */
export function dropItems(b: Pick<Battle, "settings" | "state">, here: ReadonlySet<string>): { items: TowerItemPlay[]; dropped: number } {
  let dropped = 0;
  const items = itemsOf(b).map((p) => {
    // (A Dice Block rolled has been used: it stays, as a piece landed does.)
    if (p.landed || p.roll || p.used || p.gone || here.has(p.holder)) return p;
    dropped++;
    return { ...p, gone: true as const };
  });
  return { items, dropped };
}

/** What the step asks: the item (its place in settings.towerItems and id) and the positions it may land as. */
export interface ItemAsk extends StepPick {
  index: number;
  item: PieceItemId;
}

/** Where a step reads what the side's powers hold (ItemMarks): the runner's, from every boss on the side. */
export interface ItemEnv {
  /** Every boss's square marks on the side (the runner's board layer), for `fen`. */
  marked(b: Battle, fen: string): ReadonlySet<string>;
  /** The squares a boss on the side hides or tracks now (Hollow's dark, the tracked pieces: trackedPieces). */
  hidden(b: Battle, fen: string): ReadonlySet<string>;
  /** The crowd's pieces in the air now (FEN letters: every boss's powers.airborne). */
  aloft(b: Battle): readonly string[];
}

/** The marks now, from `env`. */
export function marksOf(env: ItemEnv, b: Battle, fen: string): ItemMarks {
  return { marked: env.marked(b, fen), hidden: env.hidden(b, fen), aloft: env.aloft(b) };
}
/** The part of the marks a step's memo keys by beside the position (`hidden`, `aloft`: they change with the bosses' powers). */
export const marksKey = (env: ItemEnv, b: Battle, fen: string): string => `${[...env.hidden(b, fen)].sort().join()}|${env.aloft(b).join("")}`;

/** The battle's one board. */
const boardOf = (b: Battle) => b.boards.get(b.state.boards[0]!)!;

/** A piece item has landed all it lands this floor: once, or the Pawn Pair TOWER_SHOP.pieces.pairLands times. */
export const landedAll = (p: Pick<TowerItemPlay, "item" | "landed" | "lands"> | undefined, s: Pick<ItemSettings, "pairLands"> = SETTINGS): boolean =>
  !!p?.landed && (p.item !== "pawn-pair" || (p.lands ?? 1) >= s.pairLands);

/**
 * The piece item due now and its candidates, or null: none (none carried, all landed or gone, the battle over or the bosses to move, no
 * rule holding, no square yet). The first not landed nor gone (its holder left: dropItems), in settings' order, whose rule holds and that
 * has a square. Worked out once a position.
 */
function dueItem(b: Battle, env: ItemEnv): ItemAsk | null {
  const boss = b.state.boss;
  if (!boss?.powers || boss.result || b.finalGameOver() || b.bossToMove()) return null;
  const listed = b.settings.towerItems ?? [];
  if (!listed.length) return null;
  const fen = boardOf(b).fen;
  const kept = b.state.towerItems ?? [];
  const key = `${fen}|${boss.crowdMoves}|${kept.map((k) => (k.landed ? `${k.landed.square}${k.lands ?? ""}` : k.gone ? "-" : "")).join()}|${marksKey(env, b, fen)}`;
  const memo = b.memo.get(ITEM_STEP) as { key: string; ask: ItemAsk | null } | undefined;
  if (memo?.key === key) return memo.ask;
  let ask: ItemAsk | null = null;
  let marks: ItemMarks | null = null;
  for (let index = 0; index < listed.length && !ask; index++) {
    const id = listed[index]!.item;
    // (The Pawn Pair's next pawn waits for a later turn than the last: one a turn, "each time you lose one".)
    // (Off this floor (Queen's Return on a climb that has had one): it never lands.)
    if (!isPieceItem(id) || listed[index]!.off || landedAll(kept[index] && { ...kept[index]!, item: id }) || kept[index]?.landed?.at === boss.crowdMoves || kept[index]?.gone) continue;
    if (!itemRuleHolds(id, fen, boss.crowdSide, boss.crowdMoves, SETTINGS, !!b.settings.towerItemTest)) continue;
    marks ??= marksOf(env, b, fen);
    const candidates = itemCandidates(id, fen, boss.crowdSide, boss.powers.seed, boss.crowdMoves, marks);
    if (candidates.length) ask = { index, item: id, candidates };
  }
  b.memo.set(ITEM_STEP, { key, ask });
  return ask;
}

/** What came of a landing (the step's result): the item, its square and piece, and its gain when an engine weighed it. */
export interface ItemLanded {
  index: number;
  item: PieceItemId;
  square: string;
  piece: string;
  gain?: number;
}

/**
 * Lands the item due as `pick` (one of its candidates; anything else, the first of them: the fallback with no engine): the board's
 * position changes outside a move (a base at its ply, as the Slam's pieces land), the landing is kept (MatchState.towerItems), and its
 * moment goes into the boss in focus's queue ("item", for the screens).
 */
function land(b: Battle, ask: ItemAsk, pick: string | null, gain?: number): ItemLanded | null {
  const fen = boardOf(b).fen;
  const after = pick !== null && ask.candidates.includes(pick) ? pick : ask.candidates[0];
  const square = after ? placedSquare(fen, after) : null;
  if (!after || !square) return null;
  const id = b.state.boards[0]!;
  const board = b.boards.get(id)!;
  const ply = board.history.length;
  b.boards.set(id, { ...board, fen: after, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen: after }] });
  const piece = PIECE_ITEMS[ask.item];
  const boss = b.state.boss!;
  const kept = itemsOf(b);
  // (The Pawn Pair's second: `landed` the latest, `lands` the count.)
  const before = kept[ask.index]!;
  kept[ask.index] = { ...before, landed: { square, piece, at: boss.crowdMoves, ...(gain !== undefined ? { gain } : {}) }, ...(before.landed ? { lands: (before.lands ?? 1) + 1 } : {}) };
  const p = boss.powers!;
  const state: MatchState = { ...b.state, towerItems: kept, boss: { ...boss, powers: { ...p, events: [...p.events, { kind: "item", turn: p.turn, square, shape: piece, item: ask.item }] } } };
  b.state = state;
  return { index: ask.index, item: ask.item, square, piece, ...(gain !== undefined ? { gain } : {}) };
}

/**
 * The piece items' step (BossStep; the runner's own, not a boss's: MatchRunner.dueStep offers it after every boss's step as the crowd's
 * turn begins). `env`: where it reads the board's marks.
 */
export function itemStep(env: ItemEnv): BossStep {
  return {
    kind: ITEM_STEP,
    when: "crowdTurn",
    due: (b) => !!dueItem(b, env),
    ask: (b) => dueItem(b, env),
    answer: answerItem,
    // (Solo and the sims: this device's engines weigh it, and the landing keeps its gain.)
    play: async (b, engines) => {
      const ask = dueItem(b, env);
      if (!ask) return null;
      const r = engines.length ? await itemFrom(engines, boardOf(b).fen, ask.candidates).catch(() => null) : null;
      return land(b, ask, r?.fen ?? null, r?.gain);
    },
    apply: (b, answer) => {
      const ask = dueItem(b, env);
      return ask ? land(b, ask, pickOf(answer) || null) : null;
    },
    moment: (r) => (r ? "item" : null),
    edits: true,
  };
}

/** The host's answer to the step's ask (answerStep): the candidate its engines pick, or "" (none weighed: the server's fallback). */
export async function answerItem(engines: readonly EngineLike[], fen: string, ask: unknown): Promise<string> {
  const candidates = (ask as Partial<ItemAsk> | null)?.candidates;
  if (!Array.isArray(candidates) || !candidates.every((c) => typeof c === "string")) return "";
  return (await itemFrom(engines, fen, candidates))?.fen ?? "";
}
