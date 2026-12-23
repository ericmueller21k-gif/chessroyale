import { BOSS_ROSTER, ENGINE_MAX_ELO, maiaTopRating, playableBosses, rosterWithout, unlockReady, type BossDef, type MaiaDraw } from "./boss.ts";
import { mulberry32, shuffle } from "./rng.ts";
import { BATTLE_TOWER, BOSS_BRAIN, type BossBrainSettings, type Settings } from "./settings.ts";

/**
 * The Battle Tower's climb (docs/decisions/2026-11-18-battle-tower-design.md, section 3; docs/areas/battle-tower.md): how many
 * bosses each floor has and how strong they play, which bosses (the deal), and the run's steps. A run is plain data (TowerRun)
 * and every step a pure function returning the next run, for the server to save (PR 9). The numbers are BATTLE_TOWER's.
 */

/** The tower's numbers (BATTLE_TOWER's shape, so a test or a sim can pass others). */
export interface TowerRules {
  floors: number;
  pattern: readonly number[];
  maiaStart: number;
  /** [from this floor, + this a floor] rows, in floor order (BATTLE_TOWER.maiaSteps). */
  maiaSteps: readonly (readonly [number, number])[];
  bossesBonus: readonly number[];
  /** A lone boss has his bonus from this floor on (BATTLE_TOWER.loneBonusFrom). Left out: every floor. */
  loneBonusFrom?: number;
  stockfishFrom: number;
  stockfishStart: number;
  stockfishStep: number;
  leaveFreeBefore: number;
  /** A run's lives: each floor lost, drawn or left after your 2nd move costs one; a loss with none left ends the run. */
  lives: number;
  apart: readonly (readonly [string, string])[];
  maxBosses: number;
  /** Floors that are one boss's alone (BATTLE_TOWER.bossFloors: the Stranger's), by floor. Left out: none. */
  bossFloors?: Readonly<Record<number, string>>;
  /** Which ultimates a boss of his own floors brings on each, in order, by meeting, the last repeating (BATTLE_TOWER.bossFloorUltimates). Left out: his roster one. */
  bossFloorUltimates?: Readonly<Record<string, readonly (readonly string[])[]>>;
  /** Which passive a boss of his own floors brings on each, by meeting, the last repeating (BATTLE_TOWER.bossFloorPowers). Left out: his roster one. */
  bossFloorPowers?: Readonly<Record<string, readonly string[]>>;
  /** The ultimates a boss of his own floors brings off the tower, in the order wins on his floors earn them (BATTLE_TOWER.soloUltimates). */
  soloUltimates?: Readonly<Record<string, readonly string[]>>;
}

/** How many bosses floor `floor` has: the pattern looping (1, 2, 2, 3: floors 1, 5, 9 … one; 4, 8 … three). */
export const floorBossCount = (floor: number, s: TowerRules = BATTLE_TOWER): number => s.pattern[(floor - 1) % s.pattern.length]!;

/**
 * How every boss on a floor plays (each boss the floor's own: no roster offset, no difficulty).
 * - `brain` "maia": Maia at `rating` (Boss alone's brain, `bossBrainFor`'s `alone`); "stockfish": Stockfish at UCI_Elo `rating`
 *   with the blunder guard, as a Stockfish boss always plays.
 * - `full`: Stockfish's best every move (the move kind "best"), `rating` its ceiling.
 */
export interface FloorStrength {
  brain: "maia" | "stockfish";
  rating: number;
  full: boolean;
}

/** Maia's rating on floor `floor` before any solo bonus or cap: maiaStart, plus each later floor's step (its maiaSteps row's). */
export function maiaFloorRating(floor: number, s: Pick<TowerRules, "maiaStart" | "maiaSteps"> = BATTLE_TOWER): number {
  let r = s.maiaStart;
  for (let g = 2; g <= floor; g++) r += s.maiaSteps.reduce((step, [from, add]) => (g >= from ? add : step), 0);
  return r;
}

/**
 * Floor `floor`'s strength with `bosses` on it: before stockfishFrom, Maia at maiaFloorRating (maiaStart, then maiaSteps), held at
 * Maia's top (2500); from stockfishFrom, Stockfish at stockfishStart + stockfishStep a floor, held at ENGINE_MAX_ELO on the
 * floor that reaches it, its best from the floor after. The floor's boss count moves it by its bossesBonus (a lone boss more, two and
 * three less; a lone boss only from loneBonusFrom), within the same caps and never under Maia's lowest.
 */
export function floorStrength(floor: number, bosses: number, s: TowerRules = BATTLE_TOWER): FloorStrength {
  const bonus = bosses <= 1 && floor < (s.loneBonusFrom ?? 1) ? 0 : s.bossesBonus[Math.min(Math.max(bosses, 1), s.bossesBonus.length) - 1] ?? 0;
  if (floor < s.stockfishFrom) return { brain: "maia", rating: Math.max(BOSS_BRAIN.maiaRatingMin, Math.min(maiaTopRating(), maiaFloorRating(floor, s) + bonus)), full: false };
  const at = (f: number) => s.stockfishStart + s.stockfishStep * (f - s.stockfishFrom);
  const full = floor > s.stockfishFrom && at(floor - 1) >= ENGINE_MAX_ELO;
  return { brain: "stockfish", rating: full ? ENGINE_MAX_ELO : Math.min(ENGINE_MAX_ELO, at(floor) + bonus), full };
}

/**
 * How Maia's move is drawn on floor `floor` (a Maia floor): BATTLE_TOWER.carelessDraw's temperature and topP (straight between its rows,
 * held at the first row before it), from its last row's floor on BOSS_BRAIN's own; never a gift (noGift) on every floor.
 */
export function floorDraw(floor: number, rows: TowerDrawRows = BATTLE_TOWER.carelessDraw, own: Pick<BossBrainSettings, "temperature" | "topP"> = BOSS_BRAIN): MaiaDraw {
  const last = rows[rows.length - 1];
  if (!last || floor >= last[0]) return { temperature: own.temperature, topP: own.topP, noGift: true };
  let [f0, t0, p0] = rows[0]!;
  if (floor <= f0) return { temperature: t0, topP: p0, noGift: true };
  for (const [f1, t1, p1] of rows.slice(1)) {
    if (floor <= f1) {
      const k = (floor - f0) / (f1 - f0);
      const round = (x: number) => Math.round(x * 1000) / 1000;
      return { temperature: round(t0 + k * (t1 - t0)), topP: round(p0 + k * (p1 - p0)), noGift: true };
    }
    [f0, t0, p0] = [f1, t1, p1];
  }
  return { temperature: own.temperature, topP: own.topP, noGift: true };
}

/**
 * A draw looser than BOSS_BRAIN's own (a tower floor's first floors: floorDraw), a hotter temperature or a wider topP: the lobby gives no
 * throw strike on such a battle (BOSS_CHECK.throwLoss was set at BOSS_BRAIN's draw, and an older app draws that way). Never a gift alone
 * isn't looser: it only takes gifts away.
 */
export const drawLooser = (draw: MaiaDraw | undefined, own: Pick<BossBrainSettings, "temperature" | "topP"> = BOSS_BRAIN): boolean =>
  !!draw && (draw.temperature > own.temperature || draw.topP > own.topP);

/** BATTLE_TOWER.carelessDraw's shape: [floor, temperature, topP] rows in floor order. */
export type TowerDrawRows = readonly (readonly [number, number, number])[];

/**
 * The bosses the tower deals from, in roster order: every playable boss (a complete character with powers, live for everyone:
 * never the hidden one, never one in the game for admins first) but those resting (`off`: the kill switches, rosterWithout).
 */
export const towerPool = (off?: readonly string[], roster: readonly BossDef[] = BOSS_ROSTER, opts: { unfinished?: boolean; admin?: boolean } = {}, s: Pick<TowerRules, "bossFloors"> = BATTLE_TOWER): string[] => {
  const left = rosterWithout(off, roster);
  // (And the bosses whose own floors these are, once ready to meet and not resting (unlockReady): never in a deck (deal), only on their
  // floors. While one is in the game for admins first, only an admin's climb (`admin`, the server's read of the session) meets him; a
  // test switch's server passes `unfinished`, so a test meets him as an admin does (and before his art).)
  const own = new Set(Object.values(s.bossFloors ?? {}));
  const floors = left.filter((b) => own.has(b.id) && !off?.includes(b.id) && unlockReady(b, !!opts.unfinished, !!opts.admin));
  return [...playableBosses(left).map((b) => b.id), ...floors.map((b) => b.id)];
};

/** The boss floor `floor` is the one boss of (BATTLE_TOWER.bossFloors), when he's in `pool` (ready and not resting); else null. */
export const floorBoss = (floor: number, pool: readonly string[], s: Pick<TowerRules, "bossFloors"> = BATTLE_TOWER): string | null => {
  const id = s.bossFloors?.[floor];
  return id && pool.includes(id) ? id : null;
};

/**
 * The ultimates the boss of floor `floor` brings there, in order (BATTLE_TOWER.bossFloorUltimates: his own floors in order take its
 * entries one by one, the last repeating): one, that ultimate alone at its own cap (the Stranger's storm on 10); two or more, each once in
 * that order (his Gravity Well then Soul Blade on 20; Soul Blade then the storm or the well, by turns, from 30). Null: his roster one (a
 * floor that isn't `id`'s own, no floor, or none listed).
 */
export function floorUltimates(floor: number | null | undefined, id: string, s: Pick<TowerRules, "bossFloors" | "bossFloorUltimates"> = BATTLE_TOWER): readonly string[] | null {
  const list = s.bossFloorUltimates?.[id];
  if (!floor || !list?.length || s.bossFloors?.[floor] !== id) return null;
  const floors = Object.entries(s.bossFloors ?? {})
    .filter(([, b]) => b === id)
    .map(([f]) => Number(f))
    .sort((a, b) => a - b);
  const pick = list[Math.min(floors.indexOf(floor), list.length - 1)]!;
  return pick.length ? pick : null;
}

/**
 * The passive the boss of floor `floor` brings there when it isn't his roster one (BATTLE_TOWER.bossFloorPowers: his own floors in
 * order take the list's entries one by one, the last repeating: the Stranger's Cyclone, "cyclone", on 20 to 90), or null: his usual
 * one (Frostfire on 10), a floor that isn't `id`'s own, or no floor.
 */
export function floorPower(floor: number | null | undefined, id: string, s: Pick<TowerRules, "bossFloors" | "bossFloorPowers"> = BATTLE_TOWER): string | null {
  const list = s.bossFloorPowers?.[id];
  if (!floor || !list?.length || s.bossFloors?.[floor] !== id) return null;
  const floors = Object.entries(s.bossFloors ?? {})
    .filter(([, b]) => b === id)
    .map(([f]) => Number(f))
    .sort((a, b) => a - b);
  const pick = list[Math.min(floors.indexOf(floor), list.length - 1)]!;
  return pick === list[0] ? null : pick;
}

/** Whether `id` is a boss of his own floors (BATTLE_TOWER.bossFloors): never dealt from a deck. */
const ownFloors = (id: string, s: Pick<TowerRules, "bossFloors">) => Object.values(s.bossFloors ?? {}).includes(id);

/** The first floor that can unlock `id` (his first own floor, BATTLE_TOWER.bossFloors: the Stranger's 10), or null: not a boss of his own floors. */
export function unlockFloor(id: string, s: Pick<TowerRules, "bossFloors"> = BATTLE_TOWER): number | null {
  const floors = Object.entries(s.bossFloors ?? {}).filter(([, b]) => b === id).map(([f]) => Number(f));
  return floors.length ? Math.min(...floors) : null;
}

/**
 * The ultimates `id` brings in a boss battle off the tower (Eric, Dec 17: "as far as you've gotten is how many ults he has"): the first of
 * BATTLE_TOWER.soloUltimates, one for each floor of his own (bossFloors) at or under `best`, your best floor won (the higher of the solo
 * and party bests); none for a boss without such a list. The Stranger: his storm from floor 10, Gravity Well from 20, Soul Blade from 30.
 */
export function ultimatesWon(id: string, best: number, s: Pick<TowerRules, "bossFloors" | "soloUltimates"> = BATTLE_TOWER): string[] {
  const list = s.soloUltimates?.[id] ?? [];
  const floors = Object.entries(s.bossFloors ?? {}).filter(([f, b]) => b === id && Number(f) <= best).length;
  return list.slice(0, floors);
}

/**
 * The bosses a floor WON unlocks (Eric, Nov 27: "you have to beat him to unlock him"): on a floor of a boss's own (BATTLE_TOWER.bossFloors:
 * the Stranger's, every tenth), him, only when he was on it (`bosses`, the floor as dealt: while he isn't ready or rests, his floor deals
 * others, and beating them is not beating him). Never a floor lost with a life spent, nor one climbed past: the server writes what this
 * names as a won floor's result is taken (server tower.ts, `boss_unlocks`; docs/decisions/2026-11-27-stranger-unlock-win.md).
 */
export function floorUnlocks(floor: number, bosses: readonly string[], s: Pick<TowerRules, "bossFloors"> = BATTLE_TOWER): string[] {
  const id = s.bossFloors?.[floor];
  return id && bosses.includes(id) ? [id] : [];
}

const apart = (a: string, b: string, s: TowerRules) => s.apart.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/**
 * Why `ids` can't be one floor's bosses (null: they can): a boss with no powers (or no such boss), none or more than maxBosses,
 * one twice, a pair `apart` keeps apart, or (with `pool`) one not in it now (resting, hidden or not live). The one rule for a
 * side: the runner's start (several bosses) throws it for a test switch; the tower's start deals again instead (startFloor).
 */
export function sideRefusal(ids: readonly string[], pool?: readonly string[], s: TowerRules = BATTLE_TOWER, roster: readonly BossDef[] = BOSS_ROSTER): string | null {
  const unknown = ids.filter((id) => !roster.some((d) => d.id === id && d.powers));
  if (unknown.length) return `no boss with powers named ${unknown.join(", ")}`;
  if (!ids.length || ids.length > s.maxBosses || new Set(ids).size < ids.length) return `1 to ${s.maxBosses} different bosses, not ${ids.join(", ")}`;
  const pair = s.apart.find(([a, b]) => ids.includes(a) && ids.includes(b));
  if (pair) return `${pair[0]} and ${pair[1]} never share a floor (BATTLE_TOWER.apart)`;
  const out = pool ? ids.filter((id) => !pool.includes(id)) : [];
  return out.length ? `not in the tower's pool now: ${out.join(", ")}` : null;
}

/**
 * A climb, as the server saves it. `floors[f - 1]` is floor f's bosses in the order they take turns; the last is the floor to
 * fight (dealt as the floor before was won), so the floor is `floors.length`. `deck`: the bosses still to deal, in order; `decks`:
 * how many decks were shuffled from `seed` so far.
 */
export interface TowerRun {
  seed: number;
  floors: readonly (readonly string[])[];
  deck: readonly string[];
  decks: number;
  /**
   * "open": climbing; "top": the last floor (99) played through, won or with a life spent on it; "out": a floor lost, drawn, or left
   * after your 2nd move with no life left.
   */
  status: "open" | "top" | "out";
  /**
   * The floors lost (or drawn, or left after your 2nd move), in order (Nov 20: lives): each one cost a life, and a run that's out has
   * the floor that ended it last. A run saved before lives has none (all its lives left). livesLeft, floorsWonBest.
   */
  lost: readonly number[];
  /** Lives bought for this climb (the seal's Extra Life, v2, Dec 7: at most TOWER_SHOP.items["extra-life"].perClimb). Unset: none. */
  extra?: number;
  /**
   * Queen's Returns that landed on this climb (v2, the design's "1 a climb"; the review of #1318, m1): counted by the end of the floor it
   * landed on (a free leave gives it back, uncounted). One or more: a held Queen's Return goes into its floors off. Unset: none.
   */
  queens?: number;
}

/** The lives a run has: BATTLE_TOWER.lives, and any bought for it (Extra Life). */
export const runLives = (run: Pick<TowerRun, "extra">, s: Pick<TowerRules, "lives"> = BATTLE_TOWER): number => s.lives + (run.extra ?? 0);
/** The lives a run has left (none for a run that's out). */
export const livesLeft = (run: Pick<TowerRun, "lost" | "extra">, s: Pick<TowerRules, "lives"> = BATTLE_TOWER): number => Math.max(0, runLives(run, s) - run.lost.length);

/**
 * The highest floor a run has won (0: none), for a best (Nov 20, the director's call: a floor lost with a life spent counts for the
 * run's floor, never for a best). The floors played: those under its floor to fight, or every one for a run at the top; the run that's
 * out ended on its floor.
 */
export function floorsWonBest(run: Pick<TowerRun, "floors" | "lost" | "status">): number {
  for (let f = run.status === "top" ? run.floors.length : run.floors.length - 1; f > 0; f--) if (!run.lost.includes(f)) return f;
  return 0;
}

/**
 * Deals from `deck`, in order, onto `on` (up to `k`): never a boss already on it, one on the floor before (`before`) or one `apart`
 * from one on it; those it passes over stay, in order, for the next floor. Returns them.
 */
function take(deck: readonly string[], k: number, on: string[], before: readonly string[], s: TowerRules): string[] {
  const rest: string[] = [];
  for (const b of deck) {
    if (on.length < k && !before.includes(b) && !on.includes(b) && !on.some((c) => apart(b, c, s))) on.push(b);
    else rest.push(b);
  }
  return rest;
}

/**
 * Whether `deck`, dealt from `floor` on (`on` already on that floor, `before` the floor before's), is dealt to its last boss with
 * none left behind: never a floor it can't fill while some of it waits (an `apart` pair at its end), when the next deck's would come
 * first. (The pool as it is now; a kill switch later may still leave one behind, dealt on the next floor.)
 */
function dealsOut(deck: readonly string[], floor: number, on: readonly string[], before: readonly string[], s: TowerRules): boolean {
  let rest = deck;
  let floorOn = [...on];
  let prev = before;
  for (let f = floor; f <= s.floors; f++) {
    rest = take(rest, floorBossCount(f, s), floorOn, prev, s);
    if (!rest.length) return true;
    if (floorOn.length < floorBossCount(f, s)) return false;
    prev = floorOn;
    floorOn = [];
  }
  return true;
}

/** Shuffles of the pool tried for a deck that deals out (dealsOut) before the last one is kept as it is (a pool too small for the rules). */
const DECK_TRIES = 64;

/** Deck number `n` of the run seeded `seed`: the first of its shuffles of `pool` that deals out from `floor` (dealsOut). */
function freshDeck(seed: number, n: number, pool: readonly string[], floor: number, on: readonly string[], before: readonly string[], s: TowerRules): string[] {
  const rng = mulberry32((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
  let deck = shuffle(rng, pool);
  for (let t = 1; t < DECK_TRIES && !dealsOut(deck, floor, on, before, s); t++) deck = shuffle(rng, pool);
  return deck;
}

/**
 * Floor `floor`'s bosses from the run's deck (a resting boss leaves it), the floor before's (`before`) never again: the deck's, in
 * order, then a new deck's once it runs out (less the bosses still waiting in the old one), so a run meets every boss in the pool once
 * before any comes twice. A pool the kill
 * switches left too small for that: the floor before's bosses may come again, never an apart pair; still too small, fewer bosses.
 */
function deal(run: Pick<TowerRun, "seed" | "deck" | "decks">, floor: number, before: readonly string[], all: readonly string[], s: TowerRules): Pick<TowerRun, "deck" | "decks"> & { bosses: string[] } {
  // (A boss's own floor (BATTLE_TOWER.bossFloors, him ready and not resting): his alone, the deck kept for the next floor. He's never in a
  // deck: the pool the decks deal from leaves him out.)
  const own = floorBoss(floor, all, s);
  if (own) return { bosses: [own], deck: run.deck.filter((b) => b !== own), decks: run.decks };
  const pool = all.filter((b) => !ownFloors(b, s));
  const k = floorBossCount(floor, s);
  const bosses: string[] = [];
  let deck = take(run.deck.filter((b) => pool.includes(b)), k, bosses, before, s);
  let decks = run.decks;
  if (bosses.length < k && deck.length < pool.length) {
    // (Less the bosses still waiting in the old deck: a kill switch flipped mid-run can leave some, and they'd come twice. Audit 2, finding 7.)
    const fresh = freshDeck(run.seed, decks++, pool.filter((b) => !deck.includes(b)), floor, bosses, before, s);
    deck = [...deck, ...take(fresh, k, bosses, before, s)];
  }
  if (bosses.length < k) deck = take(deck, k, bosses, [], s);
  return { bosses, deck, decks };
}

/** A new run from `seed` (the server's draw): floor 1 dealt from the pool now (towerPool). */
export function newRun(seed: number, pool: readonly string[], s: TowerRules = BATTLE_TOWER): TowerRun {
  const { bosses, deck, decks } = deal({ seed: seed >>> 0, deck: [], decks: 0 }, 1, [], pool, s);
  return { seed: seed >>> 0, floors: [bosses], deck, decks, status: "open", lost: [] };
}

/**
 * The floor's start, the only way into a floor: its bosses from the run's deal, never from anywhere else. A deal the pool no longer
 * allows (a boss resting since, or a pair `apart` keeps apart since) is dealt again (its bosses back on top of the deck), never
 * thrown; the run returned is the one to save. Null for a run that isn't open. `settings`: the floor's for the match runner (its
 * bosses in turn order, and the floor, which sets their strength: floorStrength).
 */
export function startFloor(run: TowerRun, pool: readonly string[], s: TowerRules = BATTLE_TOWER): { run: TowerRun; settings: Partial<Settings> } | null {
  const floor = run.floors.length;
  if (run.status !== "open" || !floor) return null;
  let next = run;
  const dealt = run.floors[floor - 1]!;
  if (sideRefusal(dealt, pool, s)) {
    const { bosses, deck, decks } = deal({ ...run, deck: [...dealt, ...run.deck] }, floor, run.floors[floor - 2] ?? [], pool, s);
    next = { ...run, floors: [...run.floors.slice(0, -1), bosses], deck, decks };
  }
  return { run: next, settings: floorSettings(next) };
}

/**
 * The match runner's settings for the run's floor as it's dealt (its bosses in turn order, and the floor, which sets their strength:
 * floorStrength): startFloor's, and the server's for a floor already under way (its bosses as they were when it began).
 */
export function floorSettings(run: Pick<TowerRun, "floors">): Partial<Settings> {
  const floor = run.floors.length;
  const bosses = run.floors[floor - 1] ?? [];
  return { towerFloor: floor, bossId: bosses[0]!, bossIds: bosses, bossAvoid: "" };
}

/**
 * A floor's end (Nov 20: lives, Eric: "it doesn't make you replay. You just win the floor"). Won: the next floor dealt from the pool
 * now (and saved with the run: stopping and coming back meets the same bosses), or the run complete ("top") on the last floor. Lost or
 * drawn: the floor goes on the run's `lost` and costs a life; with one to spend the climb goes on exactly as after a win (the next floor
 * dealt, or the top on the last floor), with none the run is over ("out"). A run that isn't open stays as it is.
 */
export function finishFloor(run: TowerRun, outcome: "won" | "lost" | "drawn", pool: readonly string[], s: TowerRules = BATTLE_TOWER): TowerRun {
  if (run.status !== "open") return run;
  const floor = run.floors.length;
  const lost = outcome === "won" ? run.lost : [...run.lost, floor];
  // (Only a floor not won ends a run: a win never does, even with more floors lost than `lives` now allows (the setting lowered since
  // they were spent: the review of #839, finding 4).)
  if (outcome !== "won" && lost.length > runLives(run, s)) return { ...run, lost, status: "out" };
  if (floor >= s.floors) return { ...run, lost, status: "top" };
  const { bosses, deck, decks } = deal(run, floor + 1, run.floors[floor - 1]!, pool, s);
  return { ...run, floors: [...run.floors, bosses], deck, decks, lost };
}

/**
 * Leaving a floor under way after `crowdMoves` of your moves on it: free before your leaveFreeBefore-th (2nd) move (the run as it
 * was: the same floor and bosses, fought again later), else a loss (finishFloor: a life, the next floor dealt from `pool`).
 */
export const leaveFloor = (run: TowerRun, crowdMoves: number, pool: readonly string[], s: TowerRules = BATTLE_TOWER): TowerRun =>
  crowdMoves < s.leaveFreeBefore ? run : finishFloor(run, "lost", pool, s);
