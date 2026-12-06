import { TOWER_SHOP } from "./settings.ts";
import { hashPick, hashString, mulberry32 } from "./rng.ts";

/**
 * The Dice Block's roll (Eric, Dec 6; docs/decisions/2026-12-06-dice-block.md; the numbers: TOWER_SHOP.dice). Pure, so the runner on a
 * device, a party's match room and the server's check of a solo roll draw the same: from the floor's dice seed (the server's, set as the
 * floor begins: settings.towerItems' `seed`) and the turn it's rolled on (`at`: your moves made), over the faces and boss moves that can
 * land now (chess tower-dice.ts works those out from the position). A face or move that can't land is never drawn, the rest re-weighted.
 */

/** The cube's six faces, in the order the cube shows them (each once). */
export const DICE_FACES = ["pawn", "boss", "knight", "bishop", "rook", "queen"] as const;
export type DiceFace = (typeof DICE_FACES)[number];
export const isDiceFace = (v: unknown): v is DiceFace => typeof v === "string" && (DICE_FACES as readonly string[]).includes(v);

/** The piece a face drops (FEN letter), or null: the boss move. */
export const DICE_PIECE: Record<DiceFace, "p" | "n" | "b" | "r" | "q" | null> = { pawn: "p", boss: null, knight: "n", bishop: "b", rook: "r", queen: "q" };

/** The boss moves cast for you: TOWER_SHOP.dice.moves' ids. */
export type DiceMoveId = keyof typeof TOWER_SHOP.dice.moves;
export const DICE_MOVES = Object.keys(TOWER_SHOP.dice.moves) as DiceMoveId[];
export const isDiceMove = (v: unknown): v is DiceMoveId => typeof v === "string" && Object.hasOwn(TOWER_SHOP.dice.moves, v);

/** A boss move's tier (TOWER_SHOP.dice.tiers' keys). */
export type DiceTier = keyof typeof TOWER_SHOP.dice.tiers;
export const DICE_TIERS = Object.keys(TOWER_SHOP.dice.tiers) as DiceTier[];

/** A boss move's definition (TOWER_SHOP.dice.moves'). */
export interface DiceMoveDef {
  readonly name: string;
  readonly boss: string;
  readonly tier: DiceTier;
  /** A hold: `count` of his pieces (of his `of` most valuable; `block`: every one in a 3 x 3), for `moves` of his moves. */
  readonly hold?: { readonly kind: "frozen" | "stunned" | "dizzy"; readonly count: number; readonly of: number; readonly moves: number; readonly block?: boolean };
  /** A board edit's gain band (pawns of log-odds). */
  readonly band?: readonly [number, number];
}
export const diceMove = (id: DiceMoveId): DiceMoveDef => TOWER_SHOP.dice.moves[id] as DiceMoveDef;

/** The Dice Block's item id (TOWER_SHOP.items). */
export const DICE_ITEM = "dice-block";

/** What can land now: the faces, and the boss moves (the boss face can land only with one of them). */
export interface DiceCan {
  faces: DiceFace[];
  moves: DiceMoveId[];
}

/** A roll: its face, and for the boss face its tier and move. */
export interface DiceDraw {
  face: DiceFace;
  tier?: DiceTier;
  move?: DiceMoveId;
}

/** One weighted pick from `opts` (weights `w`, all > 0) by `r` in [0, 1): null when none. */
function weighted<T>(opts: readonly T[], w: (t: T) => number, r: number): T | null {
  const total = opts.reduce((s, o) => s + w(o), 0);
  if (!(total > 0)) return null;
  let x = r * total;
  for (const o of opts) {
    x -= w(o);
    if (x < 0) return o;
  }
  return opts[opts.length - 1] ?? null;
}

/**
 * The roll (`seed`: the floor's dice seed; `at`: your moves made; `can`: what can land now). The face by TOWER_SHOP.dice.faces over the
 * faces that can land (the boss face only with a move that can); for the boss face, its tier by TOWER_SHOP.dice.tiers over the tiers with
 * a move that can land, then one of that tier's moves, each as likely. Null: nothing can land (the roll waits; the menu greys it).
 * `force` (the test switch, settings.towerDiceTest): that face or move when it can land.
 */
export function diceDraw(seed: number, at: number, can: DiceCan, force?: string): DiceDraw | null {
  const s = TOWER_SHOP.dice;
  const moves = DICE_MOVES.filter((m) => can.moves.includes(m));
  const faces = DICE_FACES.filter((f) => can.faces.includes(f) && (f !== "boss" || moves.length > 0));
  if (!faces.length) return null;
  if (force && isDiceMove(force) && moves.includes(force)) return { face: "boss", tier: diceMove(force).tier, move: force };
  if (force && isDiceFace(force) && faces.includes(force) && force !== "boss") return { face: force };
  const rng = mulberry32(hashString(`tower-dice:${seed >>> 0}:${at}`));
  const r1 = rng();
  const r2 = rng();
  const r3 = rng();
  const face = force === "boss" && faces.includes("boss") ? "boss" : weighted(faces, (f) => s.faces[f], r1)!;
  if (face !== "boss") return { face };
  const tiers = DICE_TIERS.filter((t) => moves.some((m) => diceMove(m).tier === t));
  const tier = weighted(tiers, (t) => s.tiers[t], r2)!;
  const inTier = moves.filter((m) => diceMove(m).tier === tier);
  return { face, tier, move: inTier[Math.min(inTier.length - 1, Math.floor(r3 * inTier.length))]! };
}

/** The chance of each face and move now (`can`), for the tests and the decision note: the exact odds diceDraw draws by. */
export function diceOdds(can: DiceCan): { faces: Partial<Record<DiceFace, number>>; moves: Partial<Record<DiceMoveId, number>> } {
  const s = TOWER_SHOP.dice;
  const moves = DICE_MOVES.filter((m) => can.moves.includes(m));
  const faces = DICE_FACES.filter((f) => can.faces.includes(f) && (f !== "boss" || moves.length > 0));
  const fTotal = faces.reduce((n, f) => n + s.faces[f], 0);
  const out = { faces: {} as Partial<Record<DiceFace, number>>, moves: {} as Partial<Record<DiceMoveId, number>> };
  for (const f of faces) out.faces[f] = s.faces[f] / fTotal;
  const tiers = DICE_TIERS.filter((t) => moves.some((m) => diceMove(m).tier === t));
  const tTotal = tiers.reduce((n, t) => n + s.tiers[t], 0);
  for (const m of moves) {
    const t = diceMove(m).tier;
    const n = moves.filter((x) => diceMove(x).tier === t).length;
    out.moves[m] = ((out.faces.boss ?? 0) * s.tiers[t]) / tTotal / n;
  }
  return out;
}

/**
 * The dice seed a floor's server gives each Dice Block carried in (settings.towerItems' `seed`): from the run's own seed (the server's
 * draw, never sent to a device on its own) and the floor's fight id, so every floor's rolls differ, and the room and the server's check
 * draw the same as the device.
 */
export const diceSeed = (runSeed: number, fight: string, holder: string): number => hashString(`tower-dice-seed:${runSeed >>> 0}:${fight}:${holder}`);

/**
 * The boss whose face the cube's boss face shows (call 9: "it doesn't have any meaning ... just so it adds variety"), from the seed: one
 * of `bosses` (the app's: every boss with a portrait), the same on every screen. Cosmetic only.
 */
export const diceFaceBoss = (seed: number, bosses: readonly string[]): string | null => (bosses.length ? bosses[hashPick(`tower-dice-face:${seed >>> 0}`, bosses.length)]! : null);
