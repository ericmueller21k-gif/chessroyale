/**
 * The Battle Tower's items used from the God King's menu, and those that act as the floor begins (v2, Dec 7, phase B of the tower shop;
 * docs/decisions/2026-12-07-tower-shop-v2-items.md; numbers: TOWER_SHOP). The menu's (core KING_ITEMS, the Dice Block aside): you use one
 * on your turn, once a floor; it doesn't use your move, and the turn is dealt again with it in (as a Dice Block's roll is: the drivers set
 * the turn aside and begin it again). What each does is the runner's (MatchRunner.useTowerItem: the meters, the clock, the Strike, the
 * quiet turn change); this module keeps the record (MatchState.towerItems' `used`), says why one can't be used now (the menu's greyed
 * reason), and lands Freeze's and Roadblock's holds as their step once the engine has picked (the bosses' best move now, as if it were
 * their turn: its piece held, or its square barred). The holds bind through the Dice Block's marks (chess tower-dice.ts diceMarks reads
 * them), so a held piece looks and binds as the Dice Block's Freeze does.
 *
 * The floor's start items (core START_ITEMS) are used as the battle begins (startItems): Slow Start and Sleepy Bosses act through the
 * runner (its quiet turn changes and its weaker moves), the Spyglass on the screens.
 */
import { CRYSTAL_BALL, TOWER_SHOP, isKingItem, isStartItem, type KingItemId, type MatchState, type TowerItemPlay } from "@chessroyale/core";
import { legalMoves, sideToMove } from "./rules.ts";
import { PIECE_VALUE, gridOf } from "./bosses/grid.ts";
import { other, pickOf, powerRoll, type Battle, type BossStep, type Side, type StepPick } from "./bosses/base.ts";
import { hisTurnFen } from "./tower-dice.ts";
import { marksKey, marksOf, type ItemEnv, type ItemMarks } from "./tower-items.ts";
import type { EngineLike } from "./runner.ts";

/** The step that lands Freeze's and Roadblock's holds (BossStep.kind; online the host's answer is found by it). */
export const USE_STEP = "towerUse";

/** The floor's items with their plays so far (MatchState.towerItems over settings.towerItems). */
function plays(b: Pick<Battle, "settings" | "state">): TowerItemPlay[] {
  const kept = b.state.towerItems ?? [];
  return (b.settings.towerItems ?? []).map((c, i) => ({ ...(kept[i] ?? {}), item: c.item, holder: c.holder }));
}

/** The battle's one board. */
const boardOf = (b: Battle) => b.boards.get(b.state.boards[0]!)!;

/**
 * Where `holder`'s `item` is in the floor's list, or -1: not carried in (or dropped: its holder gone). A list with the same item twice for
 * one holder (never in play: one of each goes in; a list a client made up) gives its first copy not used yet, so TOWER_SHOP.helpedMax is
 * what stops a fourth Crystal Ball.
 */
function indexOf(b: Pick<Battle, "settings" | "state">, holder: string, item: string): number {
  const listed = (b.settings.towerItems ?? []).flatMap((c, i) => (c.item === item && c.holder === holder && !b.state.towerItems?.[i]?.gone ? [i] : []));
  return listed.find((i) => !b.state.towerItems?.[i]?.used) ?? listed[0] ?? -1;
}

/**
 * Why `holder`'s menu item can't be used now (the God King's menu greys it with the reason), or null: it can. `none`: not carried (or its
 * holder gone); `used`: used on this floor; `turn`: not your turn; `struck`: Extra Strike while the God King has struck this move already;
 * `calm`: Lullaby with every meter empty and no ultimate warned (`calm`, the runner's word on the side's meters); `nothing`: Freeze or
 * Roadblock with nothing of theirs to hold (worked out only when `full`: it reads the board); `helped`: a Crystal Ball for a player who has
 * had TOWER_SHOP.helpedMax helped moves on this floor already (`by`: that player; never reached with one held, the last guard).
 */
export type UseRefusal = "none" | "used" | "turn" | "struck" | "calm" | "nothing" | "helped";
export function useRefusal(b: Battle, holder: string, id: KingItemId, env: ItemEnv, side: { calm: boolean; struck: boolean }, full = false, by?: string): UseRefusal | null {
  const i = indexOf(b, holder, id);
  if (i < 0) return "none";
  if (b.state.towerItems?.[i]?.used) return "used";
  // (A Crystal Ball: one a move, and at most helpedMax a floor for whoever uses it.)
  if (id === CRYSTAL_BALL && by !== undefined && helpedOn(b.state.towerItems, by, b.state.boss?.crowdMoves ?? 0)) return "used";
  if (id === CRYSTAL_BALL && by !== undefined && helpsBy(b.state.towerItems, by) >= TOWER_SHOP.helpedMax) return "helped";
  const boss = b.state.boss;
  if (!boss?.powers || boss.result || b.finalGameOver() || b.bossToMove()) return "turn";
  const fen = boardOf(b).fen;
  if (sideToMove(fen) !== boss.crowdSide) return "turn";
  if (id === "extra-strike" && side.struck) return "struck";
  if (id === "lullaby" && side.calm) return "calm";
  if (full && (id === "freeze" || id === "roadblock") && !holdTargets(id, fen, boss.crowdSide, boss.powers.seed, boss.crowdMoves, marksOf(env, b, fen)).length) return "nothing";
  return null;
}

/**
 * Marks `holder`'s `item` used now (your moves made; `at`: on that move instead), in the match's state; `by`, the player a Crystal Ball
 * helped. False: it isn't carried, or was used already.
 */
export function markUsed(b: Pick<Battle, "settings" | "state">, holder: string, item: string, by?: string, at?: number): boolean {
  const i = indexOf(b, holder, item);
  if (i < 0 || b.state.towerItems?.[i]?.used) return false;
  const kept = plays(b);
  kept[i] = { ...kept[i]!, used: { at: at ?? b.state.boss?.crowdMoves ?? 0, ...(by !== undefined ? { by } : {}) } };
  b.state = { ...b.state, towerItems: kept };
  return true;
}

/**
 * The floor's start items not used yet, marked used now (as the battle begins): how many. One copy a board: a start item acts for the whole
 * board (carries), so two members carrying it use only the first holder's; the others' stay theirs (the review of #1318, m2).
 */
export function startItems(b: Pick<Battle, "settings" | "state">): number {
  let n = 0;
  const listed = b.settings.towerItems ?? [];
  for (const c of listed) {
    if (!isStartItem(c.item) || listed.some((d, i) => d.item === c.item && b.state.towerItems?.[i]?.used)) continue;
    if (markUsed(b, c.holder, c.item)) n++;
  }
  return n;
}

/** A start item of this id carried into the floor (anyone's, a party's included: a board item acts for the whole board). */
export const carries = (b: Pick<Battle, "settings" | "state">, item: string): boolean => (b.settings.towerItems ?? []).some((c, i) => c.item === item && !b.state.towerItems?.[i]?.gone);

/** Whether an item is one this module uses (a menu item but the Dice Block: core KING_ITEMS leaves it out). */
export const usable = (item: string): item is KingItemId => isKingItem(item);

// ---------------- Freeze and Roadblock: what they hold ----------------

/**
 * What Freeze or Roadblock may hold now (the crowd to move in `fen`), as the bosses' moves would be if it were their turn: Freeze, his
 * pieces that have a move (never his king, never one a boss hides or tracks), most valuable first, seeded among equals; Roadblock, the
 * squares his moves land on (none a boss hides or tracks), seeded. Empty: nothing to hold.
 */
export function holdTargets(id: "freeze" | "roadblock", fen: string, crowd: Side, seed: number, at: number, marks: ItemMarks): string[] {
  const his = hisTurnFen(fen);
  if (!his) return [];
  let moves: string[];
  try {
    moves = legalMoves(his);
  } catch {
    return [];
  }
  const g = gridOf(fen);
  const theirs = (c: string) => (c === c.toUpperCase()) === (other(crowd) === "w");
  if (id === "freeze") {
    const from = new Set(moves.map((m) => m.slice(0, 2)));
    return [...g]
      .filter(([sq, c]) => from.has(sq) && theirs(c) && c.toLowerCase() !== "k" && !marks.hidden.has(sq))
      .map(([sq, c]) => ({ sq, v: PIECE_VALUE[c.toLowerCase()]!, r: powerRoll(seed, "item-freeze", at, sq) }))
      .sort((a, b) => b.v - a.v || a.r - b.r)
      .map((x) => x.sq);
  }
  return [...new Set(moves.map((m) => m.slice(2, 4)))]
    .filter((sq) => !marks.hidden.has(sq))
    .map((sq) => ({ sq, r: powerRoll(seed, "item-roadblock", at, sq) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.sq);
}

/** His best move now (as if it were his turn), on these engines: its from and to squares, or null (none weighed). */
async function hisBest(engines: readonly EngineLike[], fen: string): Promise<{ from: string; to: string } | null> {
  const his = hisTurnFen(fen);
  const e = engines[0];
  if (!his || !e) return null;
  const top = (await (e.topMovesAt ? e.topMovesAt(his, 1, TOWER_SHOP.pieces.nodes) : e.topMoves(his, 1)))[0];
  return top ? { from: top.move.slice(0, 2), to: top.move.slice(2, 4) } : null;
}

/** The engine's pick of a hold's target: his best move's piece (Freeze) or square (Roadblock), if it's a candidate; else the first. */
export async function holdPick(engines: readonly EngineLike[], fen: string, id: "freeze" | "roadblock", candidates: readonly string[]): Promise<string> {
  if (!candidates.length) return "";
  const best = await hisBest(engines, fen).catch(() => null);
  const want = best ? (id === "freeze" ? best.from : best.to) : null;
  return (want && candidates.includes(want) ? want : candidates[0]) ?? "";
}

/** What the step asks: whose item (its place in settings.towerItems), which, and the squares it may hold. */
export interface UseAsk extends StepPick {
  index: number;
  item: "freeze" | "roadblock";
}

/** The hold due to land now (a Freeze or Roadblock used and not landed, the crowd to move) and its candidates; null: none. */
function dueHold(b: Battle, env: ItemEnv): UseAsk | null {
  const boss = b.state.boss;
  if (!boss?.powers || boss.result || b.finalGameOver() || b.bossToMove()) return null;
  const kept = plays(b);
  const index = kept.findIndex((k) => (k.item === "freeze" || k.item === "roadblock") && k.used && !k.hold && !k.gone);
  if (index < 0) return null;
  const fen = boardOf(b).fen;
  const key = `${fen}|${boss.crowdMoves}|${index}|${marksKey(env, b, fen)}`;
  const memo = b.memo.get(USE_STEP) as { key: string; ask: UseAsk | null } | undefined;
  if (memo?.key === key) return memo.ask;
  const item = kept[index]!.item as "freeze" | "roadblock";
  const ask: UseAsk = { index, item, candidates: holdTargets(item, fen, boss.crowdSide, boss.powers.seed, kept[index]!.used!.at, marksOf(env, b, fen)) };
  b.memo.set(USE_STEP, { key, ask });
  return ask;
}

/** Lands the hold due as `pick` (one of its candidates; anything else, the first; none: nothing held, the item spent). */
function landHold(b: Battle, ask: UseAsk, pick: string | null): { index: number; squares: string[] } {
  const fen = boardOf(b).fen;
  const chosen = pick !== null && ask.candidates.includes(pick) ? pick : ask.candidates[0];
  const kept = plays(b);
  const squares = chosen ? [chosen] : [];
  const pieces = ask.item === "freeze" ? squares.map((sq) => { const c = gridOf(fen).get(sq); return c ? `${c === c.toUpperCase() ? "w" : "b"}${c.toLowerCase()}` : ""; }) : undefined;
  kept[ask.index] = { ...kept[ask.index]!, hold: { squares, ...(pieces ? { pieces } : {}), ply: boardOf(b).history.length } };
  b.state = { ...b.state, towerItems: kept } as MatchState;
  return { index: ask.index, squares };
}

/** Freeze's and Roadblock's step (the runner's own, after the piece items' and the Dice Block's as your turn begins again). */
export function useStep(env: ItemEnv): BossStep {
  return {
    kind: USE_STEP,
    when: "crowdTurn",
    due: (b) => !!dueHold(b, env),
    ask: (b) => dueHold(b, env),
    answer: answerUse,
    // (Solo and the sims: this device's engines pick.)
    play: async (b, engines) => {
      const ask = dueHold(b, env);
      if (!ask) return null;
      return landHold(b, ask, engines.length ? await holdPick(engines, boardOf(b).fen, ask.item, ask.candidates) : null);
    },
    apply: (b, answer) => {
      const ask = dueHold(b, env);
      return ask ? landHold(b, ask, pickOf(answer) || null) : null;
    },
    // (No screen of its own: the hold shows on the board as the turn is dealt again.)
    moment: () => null,
  };
}

/** The host's answer to the step's ask (answerStep): the candidate its engines pick, or "" (the server's fallback, the first). */
export async function answerUse(engines: readonly EngineLike[], fen: string, ask: unknown): Promise<string> {
  const a = ask as Partial<UseAsk> | null;
  if (!a || (a.item !== "freeze" && a.item !== "roadblock") || !Array.isArray(a.candidates) || !a.candidates.every((c) => typeof c === "string")) return "";
  return holdPick(engines, fen, a.item, a.candidates).catch(() => "");
}

/**
 * A menu item was used on this turn of yours (`crowdMoves`): fair play's power turn, as a Dice Block's roll's turn is. Not the Crystal
 * Ball: it changes nothing on the board and isn't dealt again, so only its user's own move is helped (helpedOn), never the turn.
 */
export const usedOn = (items: readonly Pick<TowerItemPlay, "item" | "used">[] | undefined, crowdMoves: number): boolean =>
  (items ?? []).some((it) => it.used?.at === crowdMoves && usable(it.item) && it.item !== CRYSTAL_BALL);

/**
 * `player`'s move on this turn (`crowdMoves`, your moves made) was helped (v2, Dec 7, phase C): a Crystal Ball showed them the engine's
 * lines. Fair play leaves that move out, as the God King's own, and no move that turn earns a best-move ticket (helpedTurn).
 */
export const helpedOn = (items: readonly Pick<TowerItemPlay, "item" | "used">[] | undefined, player: string, crowdMoves: number): boolean =>
  (items ?? []).some((it) => it.item === CRYSTAL_BALL && it.used?.by === player && it.used.at === crowdMoves);

/**
 * Anyone's move on this turn (`crowdMoves`) was helped: no best move counts for anyone that turn, since a party sees each other's picks
 * (the runner's bestMovesNow; the review of #1319, m2).
 */
export const helpedTurn = (items: readonly Pick<TowerItemPlay, "item" | "used">[] | undefined, crowdMoves: number): boolean =>
  (items ?? []).some((it) => it.item === CRYSTAL_BALL && it.used?.at === crowdMoves);

/** How many of `player`'s moves on this floor a Crystal Ball has helped (at most TOWER_SHOP.helpedMax: useRefusal's `helped`). */
export const helpsBy = (items: readonly Pick<TowerItemPlay, "item" | "used">[] | undefined, player: string): number =>
  (items ?? []).filter((it) => it.item === CRYSTAL_BALL && it.used?.by === player).length;
