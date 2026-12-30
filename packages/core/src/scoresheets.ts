import { isAdminCopy } from "./admin-copies.ts";
import { CRATE_RIDES, MYTHIC_CRATE, isHunchess, isPrize, itemDef, rollBlemish, rollItemColor, type CrateRoll, type ItemSlot, type WornSlot } from "./crates.ts";
import type { Rng } from "./rng.ts";
import { FORGE_CRATE_ID, TRACKERS, WEEKLY_CUP } from "./settings.ts";
import { WELCOME_CHEST_ID, WELCOME_CRATE_ID, isTutorialCopyCrate } from "./welcome.ts";

/**
 * Scoresheets (item trackers; Eric, Dec 14-17; notes/briefs/item-trackers.md, "THE DESIGN NOW" and after; docs/areas/scoresheets.md):
 * etchings on a copy that count what its owner does in games. Pure rules: the catalogue, which copies can take one (`forgeable`), the
 * rolls, the slot rules and the counting. The server (server/src/scoresheets.ts) reads the stored facts and asks these.
 *
 *   - **The catalogue** (`ETCHINGS`): 18 singles, 30 "X taken with Y" and the 4 Transcendent, each with an id, a name and its tier.
 *   - **The Forge**: one buy, a random tier (TRACKERS.tierOdds); the etching itself is rolled when it's used on a copy, evenly from its
 *     tier's pool, never one the copy already has.
 *   - **Slots** (`planForge`): the crate's etching (slot 0) is the item's own and never replaced; forged ones take slots 1 and 2, or a
 *     Transcendent takes all three (slot 1). With a crate etching and a forged Transcendent the item shows 4/3.
 *   - **Counting** (`gameStats`, `etchingCounts`): from the player's own moves in a game (each already read as which piece moved, what it
 *     took, what it promoted to and which pieces then give check: the chess package's `etchMoves`), plus a win and a boss beaten.
 */

export type EtchTier = "silver" | "gold" | "platinum" | "transcendent";
export const ETCH_TIERS: readonly EtchTier[] = ["silver", "gold", "platinum", "transcendent"];
/** A tier as players read it. */
export const ETCH_TIER_NAMES: Record<EtchTier, string> = { silver: "Silver", gold: "Gold", platinum: "Platinum", transcendent: "Transcendent" };

/** A piece that can be taken. */
export type Taken = "pawn" | "knight" | "bishop" | "rook" | "queen";
/** A piece that can take (any piece). */
export type Mover = Taken | "king";
const TAKEN: readonly Taken[] = ["pawn", "knight", "bishop", "rook", "queen"];
const MOVERS: readonly Mover[] = [...TAKEN, "king"];
/** The pieces a Transcendent etching follows. */
export type GrandPiece = "queen" | "rook" | "knight" | "bishop";

/** What an etching counts. */
export type EtchStat =
  | { kind: "taken"; piece: Taken | "any" }
  | { kind: "by"; piece: Mover }
  | { kind: "takenWith"; taken: Taken; by: Mover }
  | { kind: "wins" }
  | { kind: "mates" }
  | { kind: "promotions" }
  | { kind: "underpromotions" }
  | { kind: "enPassant" }
  | { kind: "bosses" }
  /** A Transcendent: three counts, the piece's captures, its moves and the checks it gave. */
  | { kind: "grand"; piece: GrandPiece };

export interface EtchingDef {
  id: string;
  name: string;
  tier: EtchTier;
  stat: EtchStat;
}

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** "Rooks taken with a knight", "Queens taken with the king" (Eric's wording, Dec 16). */
const takenWithName = (t: Taken, b: Mover) => `${cap(t)}s taken with ${b === "king" ? "the" : "a"} ${b}`;
const takenWith = (tier: EtchTier, t: Taken, b: Mover): EtchingDef => ({ id: `${t}s-by-${b}`, name: takenWithName(t, b), tier, stat: { kind: "takenWith", taken: t, by: b } });

/** The 18 singles (one stat each), by tier: the design's list (Dec 16). Ids are the mockup's. */
const SINGLES: readonly EtchingDef[] = [
  { id: "pawns", name: "Pawns taken", tier: "silver", stat: { kind: "taken", piece: "pawn" } },
  { id: "knights", name: "Knights taken", tier: "silver", stat: { kind: "taken", piece: "knight" } },
  { id: "bishops", name: "Bishops taken", tier: "silver", stat: { kind: "taken", piece: "bishop" } },
  { id: "rooks", name: "Rooks taken", tier: "silver", stat: { kind: "taken", piece: "rook" } },
  { id: "wins", name: "Wins", tier: "silver", stat: { kind: "wins" } },
  { id: "by-pawn", name: "Captures with a pawn", tier: "silver", stat: { kind: "by", piece: "pawn" } },
  { id: "queens", name: "Queens taken", tier: "gold", stat: { kind: "taken", piece: "queen" } },
  { id: "pieces", name: "Pieces taken", tier: "gold", stat: { kind: "taken", piece: "any" } },
  { id: "by-knight", name: "Captures with a knight", tier: "gold", stat: { kind: "by", piece: "knight" } },
  { id: "by-bishop", name: "Captures with a bishop", tier: "gold", stat: { kind: "by", piece: "bishop" } },
  { id: "by-rook", name: "Captures with a rook", tier: "gold", stat: { kind: "by", piece: "rook" } },
  { id: "mates", name: "Checkmates", tier: "gold", stat: { kind: "mates" } },
  { id: "promotions", name: "Promotions", tier: "gold", stat: { kind: "promotions" } },
  { id: "by-queen", name: "Captures with the queen", tier: "platinum", stat: { kind: "by", piece: "queen" } },
  { id: "by-king", name: "Captures with the king", tier: "platinum", stat: { kind: "by", piece: "king" } },
  { id: "en-passant", name: "En passant", tier: "platinum", stat: { kind: "enPassant" } },
  { id: "underpromotions", name: "Underpromotions", tier: "platinum", stat: { kind: "underpromotions" } },
  { id: "bosses", name: "Bosses beaten", tier: "platinum", stat: { kind: "bosses" } },
];

/**
 * The 30 "X taken with Y" (Eric, Dec 16: "rooks captured with knight, or pawns captured with bishop... spread out across the tiers"): the
 * director's spread, a big piece taken by a small one rarer, so higher. Silver 13, Gold 11, Platinum 6.
 */
const TAKEN_WITH: readonly EtchingDef[] = [
  ...(["pawn", "knight", "bishop", "rook", "queen"] as const).map((b) => takenWith("silver", "pawn", b)),
  ...(["knight", "bishop", "rook", "queen"] as const).map((b) => takenWith("silver", "knight", b)),
  ...(["knight", "bishop", "rook", "queen"] as const).map((b) => takenWith("silver", "bishop", b)),
  takenWith("gold", "pawn", "king"),
  takenWith("gold", "knight", "pawn"),
  takenWith("gold", "knight", "king"),
  takenWith("gold", "bishop", "pawn"),
  takenWith("gold", "bishop", "king"),
  ...(["knight", "bishop", "rook", "queen"] as const).map((b) => takenWith("gold", "rook", b)),
  takenWith("gold", "queen", "rook"),
  takenWith("gold", "queen", "queen"),
  takenWith("platinum", "rook", "pawn"),
  takenWith("platinum", "rook", "king"),
  takenWith("platinum", "queen", "pawn"),
  takenWith("platinum", "queen", "knight"),
  takenWith("platinum", "queen", "bishop"),
  takenWith("platinum", "queen", "king"),
];

/** The 4 Transcendent (Eric, Dec 16: "queen's guard", "rook something", knight something...): one per piece, three counts each. */
const GRAND: readonly EtchingDef[] = [
  { id: "queens-guard", name: "Queen's Guard", tier: "transcendent", stat: { kind: "grand", piece: "queen" } },
  { id: "rooks-rampart", name: "Rook's Rampart", tier: "transcendent", stat: { kind: "grand", piece: "rook" } },
  { id: "knight-errant", name: "Knight Errant", tier: "transcendent", stat: { kind: "grand", piece: "knight" } },
  { id: "bishops-mitre", name: "Bishop's Mitre", tier: "transcendent", stat: { kind: "grand", piece: "bishop" } },
];

/** Every etching there is (52): the forge's pool and a crate's. Ids are stored on copies: never rename one. */
export const ETCHINGS: readonly EtchingDef[] = [...SINGLES, ...TAKEN_WITH, ...GRAND];
export const etchingDef = (id: string): EtchingDef | undefined => ETCHINGS.find((e) => e.id === id);

const plural = (p: Taken | "any") => (p === "any" ? "pieces" : `${p}s`);
/**
 * What an etching counts, in one line under its row on the Forge's reveal (Eric, Dec 17: "counts the number of knights captured while
 * wearing this item or something"). Kept short enough for one line on a phone.
 */
export function etchingWhat(stat: EtchStat): string {
  switch (stat.kind) {
    case "taken":
      return `Counts the ${plural(stat.piece)} you take while wearing it.`;
    case "by":
      return stat.piece === "king" ? "Counts your king's captures while wearing it." : `Counts your ${stat.piece}s' captures while wearing it.`;
    case "takenWith":
      return stat.by === "king"
        ? `Counts ${stat.taken}s your king takes while wearing it.`
        : `Counts ${stat.taken}s your ${stat.by}s take while wearing it.`;
    case "wins":
      return "Counts the games you win while wearing it.";
    case "mates":
      return "Counts your checkmates while wearing it.";
    case "promotions":
      return "Counts your promotions while wearing it.";
    case "underpromotions":
      return "Counts your underpromotions while wearing it.";
    case "enPassant":
      return "Counts your en passant captures while wearing it.";
    case "bosses":
      return "Counts the bosses you beat while wearing it.";
    case "grand":
      return `Counts your ${stat.piece}'s captures, moves and checks.`;
  }
}
/** A tier's pool (within a tier, each as likely). */
export const tierEtchings = (tier: EtchTier): EtchingDef[] => ETCHINGS.filter((e) => e.tier === tier);
/** Whether an etching is a Transcendent one (it takes all three forged slots and keeps three counts). */
export const isGrand = (id: string): boolean => etchingDef(id)?.tier === "transcendent";
export const isEtchTier = (x: unknown): x is EtchTier => typeof x === "string" && (ETCH_TIERS as readonly string[]).includes(x);

// ---------------- Which copies can take one ----------------

/** A copy as the forge sees it: its id, the crate it came from, whether it came through the top spin, and whether its owner is a resident. */
export interface ForgeCopy {
  id: string;
  crate: string;
  /** Won through the Transcendent (top) spin (items.fischer). */
  fischer?: boolean;
  /** Its owner is one of the residents (the always-on practice players we run). */
  resident?: boolean;
}

/** Why a copy can't take an etching (the forge's picker greys it with its line), the first that applies. */
export type ForgeBlock = "admin" | "resident" | "welcome" | "cup" | "board" | "tier";

/**
 * The forge's own list of copies that never take an etching (Eric, Dec 16: "some of them are noted as like welcome items, like the riders
 * that are all like gold colored. Those you can't use"), kept apart from trading's (core trades.ts) so the two can differ later: an admin
 * copy (never stored), a resident's copy, the Welcome Crate's items, a tutorial's free crate's (`isTutorialCopyCrate`) and every HunChess (gold) ride, the Weekly Cup chest's item.
 */
export const FORGE_EXCLUDED_CRATES: readonly string[] = [WELCOME_CRATE_ID, WELCOME_CHEST_ID, WEEKLY_CUP.chestCrate];

/**
 * The tier rule (the design: "Only Legendary and Mythic items, riders and top-spin items can be forged"): a Legendary or Mythic item, a
 * ride (every rider is Mythic today; listed so a cheaper ride would still count), a crate rider, or anything won through the top spin.
 */
export function forgeableKind(def: string, fischer = false): boolean {
  const d = itemDef(def);
  if (!d) return false;
  return d.tier === "legendary" || d.tier === "mythic" || d.slot === "ride" || CRATE_RIDES.includes(d.id) || fischer;
}

/** The first reason a copy can't be forged, or null when it can (`forgeable`). */
export function forgeBlock(def: string, copy: ForgeCopy): ForgeBlock | null {
  if (isAdminCopy(copy.id)) return "admin";
  if (copy.resident) return "resident";
  if (isHunchess(def) || copy.crate === WELCOME_CRATE_ID || copy.crate === WELCOME_CHEST_ID || isTutorialCopyCrate(copy.crate)) return "welcome";
  if (copy.crate === WEEKLY_CUP.chestCrate) return "cup";
  // (A board, Dec 19: it's never worn, so an etching on it would never count anything.)
  if (itemDef(def)?.slot === "board") return "board";
  if (!forgeableKind(def, copy.fischer)) return "tier";
  return null;
}

/** Whether a copy can take an etching: a forge's, or (the same check) a crate opening's roll for one. */
export const forgeable = (def: string, copy: ForgeCopy): boolean => forgeBlock(def, copy) === null;

// ---------------- Rolls ----------------

/** One of a list evenly, by one draw. */
const evenly = <T>(rng: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;

/** A Forge's tier (bought: rolled and stored by the server before it's shown, so a retry lands the same), by TRACKERS.tierOdds. */
export function rollForgeTier(rng: Rng): EtchTier {
  const odds = TRACKERS.tierOdds;
  let r = rng() * ETCH_TIERS.reduce((s, t) => s + odds[t], 0);
  for (const t of ETCH_TIERS) if ((r -= odds[t]) < 0) return t;
  return ETCH_TIERS[ETCH_TIERS.length - 1]!;
}

/**
 * The etching a tier gives on a copy: one of its pool evenly, never one the copy already has (`exclude`: every etching on it, the ones being
 * replaced too, so a replace never resets a count to the same etching). Null only if the tier has none left (it can't: a copy holds 4 at most).
 */
export function rollEtching(rng: Rng, tier: EtchTier, exclude: readonly string[] = []): string | null {
  const pool = tierEtchings(tier).filter((e) => !exclude.includes(e.id));
  return pool.length ? evenly(rng, pool).id : null;
}

/**
 * A crate opening's etching (the item's own, crate slot): TRACKERS.crateChance for a forgeable copy, its tier by the Forge's odds and its
 * etching evenly from that tier. Null: none (or a copy that can't take one). Three draws of `rng` when it rolls one, one when it doesn't.
 */
export function rollCrateEtching(rng: Rng, def: string, copy: ForgeCopy): { tier: EtchTier; etching: string } | null {
  if (!forgeable(def, copy)) return null;
  if (rng() >= TRACKERS.crateChance) return null;
  const tier = rollForgeTier(rng);
  const etching = rollEtching(rng, tier)!;
  return { tier, etching };
}

// ---------------- The Forge Crate (the Item Forger quest's, Dec 17) ----------------

/**
 * What the Forge Crate can hold (Eric, Dec 16 night: "a special crate that contains an item that is etchable ... it's literally any available
 * one ... No riders in that crate"): every Legendary and Mythic item the crates give (the Mythic Crate's list: the series crates' Legendary
 * and Mythic items), each as likely, never a ride and never one that can't be forged. The Mythic Crate's secret prize (the Banana Suit)
 * stays its own (director's call, Dec 17: docs/decisions/2026-12-17-item-forger-quest.md).
 */
export function forgeCrateItems(): string[] {
  return MYTHIC_CRATE.items.filter((def) => {
    const d = itemDef(def);
    return !!d && !isPrize(MYTHIC_CRATE, def) && d.slot !== "ride" && !CRATE_RIDES.includes(def) && forgeable(def, { id: "forge-crate-copy", crate: FORGE_CRATE_ID, fischer: false });
  });
}

/** The Forge Crate's item: one of forgeCrateItems evenly, its color by ITEM_COLORS' odds (a second for a two-color item), its purity by the bands. */
export function rollForgeCrate(rng: Rng): CrateRoll {
  const pool = forgeCrateItems();
  const def = evenly(rng, pool);
  const color = rollItemColor(rng);
  const roll: CrateRoll = { fischer: false, def, color, blemish: rollBlemish(rng), seed: Math.floor(rng() * 2 ** 31) };
  if (itemDef(def)?.colors === 2) roll.color2 = rollItemColor(rng);
  return roll;
}

/** A tier's share of the Forge (and of a crate etching's tier), out of 1. */
export const tierChance = (tier: EtchTier): number => TRACKERS.tierOdds[tier] / ETCH_TIERS.reduce((s, t) => s + TRACKERS.tierOdds[t], 0);
/** One etching's chance from a Forge (or a crate etching once there is one), on a copy with none: its tier's share, split evenly. */
export const etchingChance = (id: string): number => {
  const e = etchingDef(id);
  return e ? tierChance(e.tier) / tierEtchings(e.tier).length : 0;
};
/** A percentage as the odds panels write one (whole numbers bare, else up to two places: "25%", "0.5%"). */
const pct = (x: number) => `${Number((x * 100).toFixed(2))}%`;
/**
 * The odds panels' line on crate etchings (Dec 17: every crate's odds panel says what a forgeable item may come with), from the settings:
 * "Legendary and Mythic items, riders and top-spin items have a 25% chance of coming with an etching: Silver 60%, Gold 28%, Platinum 10%,
 * Transcendent 2%."
 */
export function crateEtchingOddsLine(): string {
  const tiers = ETCH_TIERS.map((t) => `${ETCH_TIER_NAMES[t]} ${pct(tierChance(t))}`).join(", ");
  return `Legendary and Mythic items, riders and top-spin items have a ${pct(TRACKERS.crateChance)} chance of coming with an etching: ${tiers}.`;
}

// ---------------- Slots ----------------

/** The crate's etching's slot (the item's own; never replaced). Forged ones take 1 and 2; a forged Transcendent takes 1 (and the rest). */
export const CRATE_SLOT = 0;
/** One etching on a copy, as the slot rules see it. */
export interface SlotEtching {
  id: string;
  etching: string;
  slot: number;
}

/** What a forge of a tier would do to a copy: go into a free slot, or replace one the player picks, or replace these (a confirm). */
export type ForgePlan = { kind: "free"; slot: number } | { kind: "pick"; options: string[] } | { kind: "replace"; replaces: string[]; slot: number };

/**
 * Where a forge of `tier` goes on a copy holding `on` (Eric, Dec 16): a single goes into a free forged slot (two at most); on a full item
 * (two forged singles) the player picks one to replace; over a forged Transcendent it replaces that. A Transcendent takes all three slots:
 * it replaces every forged etching there is (both singles, or another Transcendent). The crate's etching is never touched.
 */
export function planForge(on: readonly SlotEtching[], tier: EtchTier): ForgePlan {
  const forged = on.filter((e) => e.slot !== CRATE_SLOT).sort((a, b) => a.slot - b.slot);
  if (tier === "transcendent") return forged.length ? { kind: "replace", replaces: forged.map((e) => e.id), slot: 1 } : { kind: "free", slot: 1 };
  const grand = forged.find((e) => isGrand(e.etching));
  if (grand) return { kind: "replace", replaces: [grand.id], slot: 1 };
  if (forged.length < 2) return { kind: "free", slot: forged.some((e) => e.slot === 1) ? 2 : 1 };
  return { kind: "pick", options: forged.map((e) => e.id) };
}

/** A forge's placement, checked: the slot it takes and the etchings it replaces (gone, counts and all). */
export type ForgePlacement = { ok: true; slot: number; replaces: string[] } | { ok: false; why: "pick" | "changed" };

/**
 * Checks the player's `replace` (the etchings they agreed to lose; [] for none) against the plan for the copy as it is now: it must name
 * exactly what the plan replaces, or for a full item one of the two singles. Anything else is `changed` (the copy changed since they looked,
 * or a made-up list); a full item with no pick is `pick`.
 */
export function placeForge(on: readonly SlotEtching[], tier: EtchTier, replace: readonly string[]): ForgePlacement {
  const plan = planForge(on, tier);
  // (Each named once: a repeated name can't stand in for one the plan replaces. The review of #1441, L2.)
  const same = (a: readonly string[], b: readonly string[]) => new Set(a).size === a.length && a.length === b.length && a.every((x) => b.includes(x));
  if (plan.kind === "free") return replace.length ? { ok: false, why: "changed" } : { ok: true, slot: plan.slot, replaces: [] };
  if (plan.kind === "replace") return same(replace, plan.replaces) ? { ok: true, slot: plan.slot, replaces: plan.replaces } : { ok: false, why: "changed" };
  if (!replace.length) return { ok: false, why: "pick" };
  const one = replace.length === 1 ? on.find((e) => e.id === replace[0] && plan.options.includes(e.id)) : undefined;
  return one ? { ok: true, slot: one.slot, replaces: [one.id] } : { ok: false, why: "changed" };
}

/** Slots an item's etchings fill, as it shows them ("3/3", "4/3"): the crate's counts one, a forged Transcendent three, a forged single one. */
export const slotsUsed = (on: readonly Pick<SlotEtching, "etching" | "slot">[]): number =>
  on.reduce((n, e) => n + (e.slot === CRATE_SLOT ? 1 : isGrand(e.etching) ? TRACKERS.slots : 1), 0);

// ---------------- Counting ----------------

/** A piece by its chess.js letter. */
export type PieceLetter = "p" | "n" | "b" | "r" | "q" | "k";
const PIECE: Record<PieceLetter, Mover> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/**
 * One of the player's moves, read (the chess package's `etchMoves` makes these from a game's moves): the piece that moved, what it took,
 * what it promoted to, whether it took en passant or castled, which of the player's pieces give check once it's made (a discovered check's
 * piece, a double check's two), and whether it mated.
 */
export interface EtchMove {
  piece: PieceLetter;
  captured?: Exclude<PieceLetter, "k">;
  promotion?: Exclude<PieceLetter, "p" | "k">;
  enPassant?: boolean;
  /** Castled: the king moved, and its rook with it. */
  castle?: boolean;
  checkers?: readonly PieceLetter[];
  mate?: boolean;
}

/** Everything a game gave one player that any etching counts. */
export interface GameStats {
  /** Pieces taken, by what was taken. */
  taken: Record<Taken, number>;
  /** Captures, by the piece that took. */
  by: Record<Mover, number>;
  /** Captures, by what was taken and what took it ("rook:knight"). */
  takenWith: Record<string, number>;
  /** Moves, by the piece that moved (castling moves the king and its rook). */
  moves: Record<Mover, number>;
  /** Checks given, by the piece giving them. */
  checks: Record<Mover, number>;
  promotions: number;
  underpromotions: number;
  enPassant: number;
  mates: number;
  wins: number;
  bosses: number;
}

const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
/** A game's stats with nothing in them. */
export const emptyStats = (): GameStats => ({
  taken: zero(TAKEN),
  by: zero(MOVERS),
  takenWith: {},
  moves: zero(MOVERS),
  checks: zero(MOVERS),
  promotions: 0,
  underpromotions: 0,
  enPassant: 0,
  mates: 0,
  wins: 0,
  bosses: 0,
});

/**
 * One player's stats for a game: from their own moves (only the moves that were theirs: their side's in a 1 v 1, the crowd's move when it
 * was the one they voted for), whether they won, and whether they beat a boss.
 */
export function gameStats(moves: readonly EtchMove[], result: { won?: boolean; bossBeaten?: boolean } = {}): GameStats {
  const s = emptyStats();
  for (const m of moves) addMove(s, m);
  return withResult(s, result);
}

/** One more of the player's moves into their stats (a crowd's match adds each of their picks the crowd played, as it's played). */
export function addMove(s: GameStats, m: EtchMove): GameStats {
  const mover = PIECE[m.piece];
  if (!mover) return s;
  s.moves[mover]++;
  if (m.castle) s.moves.rook++;
  if (m.captured && PIECE[m.captured]) {
    const t = PIECE[m.captured] as Taken;
    s.taken[t]++;
    s.by[mover]++;
    s.takenWith[`${t}:${mover}`] = (s.takenWith[`${t}:${mover}`] ?? 0) + 1;
  }
  if (m.enPassant) s.enPassant++;
  if (m.promotion) {
    s.promotions++;
    if (m.promotion !== "q") s.underpromotions++;
  }
  for (const c of new Set(m.checkers ?? [])) if (PIECE[c]) s.checks[PIECE[c]]++;
  if (m.mate) s.mates++;
  return s;
}

/** A game's result on its stats: a win, a boss beaten (each counts once a game). A copy: the stats given are left as they are. */
export const withResult = (s: GameStats, result: { won?: boolean; bossBeaten?: boolean }): GameStats => ({ ...s, wins: result.won ? 1 : s.wins, bosses: result.bossBeaten ? 1 : s.bosses });

/** An etching's counts: `count` (a Transcendent's captures), and a Transcendent's `moves` and `checks` (0 for any other). */
export interface EtchCounts {
  count: number;
  moves: number;
  checks: number;
}

/** What a game adds to one etching. */
export function etchingCounts(id: string, s: GameStats): EtchCounts {
  const st = etchingDef(id)?.stat;
  const one = (count: number): EtchCounts => ({ count, moves: 0, checks: 0 });
  if (!st) return one(0);
  switch (st.kind) {
    case "taken":
      return one(st.piece === "any" ? TAKEN.reduce((n, t) => n + s.taken[t], 0) : s.taken[st.piece]);
    case "by":
      return one(s.by[st.piece]);
    case "takenWith":
      return one(s.takenWith[`${st.taken}:${st.by}`] ?? 0);
    case "wins":
      return one(s.wins);
    case "mates":
      return one(s.mates);
    case "promotions":
      return one(s.promotions);
    case "underpromotions":
      return one(s.underpromotions);
    case "enPassant":
      return one(s.enPassant);
    case "bosses":
      return one(s.bosses);
    case "grand":
      return { count: s.by[st.piece], moves: s.moves[st.piece], checks: s.checks[st.piece] };
  }
}

/** Whether a game's counts for an etching add anything (a row is kept only then). */
export const countsAny = (c: EtchCounts): boolean => c.count > 0 || c.moves > 0 || c.checks > 0;

/** The count for each kind of etching from a game: every etching id that the game added to, with what it added. */
export function gameEtchings(s: GameStats): Record<string, EtchCounts> {
  const out: Record<string, EtchCounts> = {};
  for (const e of ETCHINGS) {
    const c = etchingCounts(e.id, s);
    if (countsAny(c)) out[e.id] = c;
  }
  return out;
}

// ---------------- Who counts ----------------

/**
 * Whether a game counts toward etchings (the proposal's "What counts as your capture"): only a game the server recorded, against real
 * people, that rested on no one device's word, outside a private lobby, by an account that isn't banned. Fair play's pool and lock count as
 * anyone's (the director, Dec 17: no tell; a ban takes the counts back). Bots, solo games,
 * the Battle Tower, friends' lobbies and one-device games never count (two friends could feed each other captures; a device's word is
 * its own).
 */
export interface CountFacts {
  /** Recorded by our server from its own record of the moves (never a device's report). */
  serverRecorded: boolean;
  /** At least one other real person played (a human opponent, or a crowd); never a game against bots alone. */
  againstPeople: boolean;
  /** A private lobby (friends' or a code's): never. */
  privateLobby?: boolean;
  /** It rested on one device's word (unvouched; it pays as solo): never. */
  oneDevice?: boolean;
  /** The player is banned. */
  banned?: boolean;
}
export const gameCounts = (f: CountFacts): boolean => f.serverRecorded && f.againstPeople && !f.privateLobby && !f.oneDevice && !f.banned;

// ---------------- Round numbers ----------------

/** The highest round number (TRACKERS.roundCounts, then every roundEvery) a count passed or reached going from `from` to `to`; null: none. */
export function roundPassed(from: number, to: number): number | null {
  const every = Math.floor(to / TRACKERS.roundEvery) * TRACKERS.roundEvery;
  return [every, ...TRACKERS.roundCounts].filter((r) => r > from && r <= to).reduce<number | null>((best, r) => Math.max(best ?? 0, r), null);
}

/** One of an etching's counts as a line names it: which one (a Transcendent's), its total now, what the game added, a round number passed. */
export interface BestCount<E> {
  e: E;
  of: keyof EtchCounts;
  total: number;
  plus: number;
  round: number | null;
}

/**
 * A game's best count, for the end page's line (Dec 30), from each etching it added to (`e`: its counts now; `plus`: what the game added):
 * the highest round number passed, else the one that grew most, then the rarer tier, then the bigger total. A Transcendent is named by its
 * captures, else its checks; its moves only when nothing else grew (they'd win every game).
 */
export function bestCount<E extends EtchCounts & { tier: EtchTier }>(added: readonly { e: E; plus: EtchCounts }[]): BestCount<E> | null {
  const all = added.flatMap(({ e, plus }): BestCount<E>[] => {
    const of = plus.count > 0 ? "count" : plus.checks > 0 ? "checks" : plus.moves > 0 ? "moves" : null;
    return of ? [{ e, of, total: e[of], plus: plus[of], round: of === "moves" ? null : roundPassed(e[of] - plus[of], e[of]) }] : [];
  });
  const rank = (b: BestCount<E>) => [b.round ?? 0, b.of === "moves" ? 0 : 1, b.plus, ETCH_TIERS.indexOf(b.e.tier), b.total];
  return all.reduce<BestCount<E> | null>((best, b) => {
    if (!best) return b;
    const [x, y] = [rank(b), rank(best)];
    const i = x.findIndex((n, k) => n !== y[k]);
    return i >= 0 && x[i]! > y[i]! ? b : best;
  }, null);
}

// ---------------- In a 1 v 1: the pop and the tap view ----------------

/**
 * A worn copy's etching as both players of a 1 v 1 see it (Dec 17; the forged ones too since Dec 30): the slot its copy is worn in, which
 * etching, its tier and its counts when the game began (the server's totals; this game's moves are added on each device from the moves, and the server's write
 * at the end stays the truth). Sent with the players' looks only where scoresheets are open to that player.
 */
export interface WornEtching {
  slot: WornSlot;
  etching: string;
  tier: EtchTier;
  count: number;
  moves: number;
  checks: number;
}

/** A pop: a worn etching that a move just added to, with its total now (the count it shows) and what it says ("ROOKS TAKEN"). */
export interface EtchPop {
  slot: WornSlot;
  etching: string;
  tier: EtchTier;
  /** The words before the number, in capitals: the etching's name, and for a Transcendent which of its counts ("QUEEN'S GUARD CHECKS"). */
  words: string;
  total: number;
  /** The move took its count past a round number (`roundPassed`): it shows a touch grander. */
  round: boolean;
}

/** A worn etching's counts now: its counts when the game began plus what the player's moves so far (`sofar`) added. */
export function etchingNow(e: WornEtching, sofar: GameStats): EtchCounts {
  const add = etchingCounts(e.etching, sofar);
  return { count: e.count + add.count, moves: e.moves + add.moves, checks: e.checks + add.checks };
}

/**
 * The pops one move makes for its player (`worn`: their etchings; `move`: the move, read; `after`: their stats with it added): one for each
 * etching it added to that hasn't had its pops this game (TRACKERS.popsPerGame; Eric, Dec 30: once a game), or whose count it took past a
 * round number. Those first, then in the order worn. A Transcendent pops for a capture or a check by its piece, never for a plain move (its
 * piece moves most turns); a capture that also gives check pops its captures. A win and a boss beaten aren't moves: they count at the
 * game's end.
 */
export function etchPops(worn: readonly WornEtching[], move: EtchMove, after: GameStats): EtchPop[] {
  const one = gameStats([move]);
  const out: EtchPop[] = [];
  for (const e of worn) {
    const def = etchingDef(e.etching);
    if (!def) continue;
    const add = etchingCounts(e.etching, one);
    const of = add.count > 0 ? "count" : add.checks > 0 ? "checks" : null;
    if (!of) continue;
    const now = etchingNow(e, after);
    const sofar = etchingCounts(e.etching, after);
    const before = sofar.count - add.count + sofar.checks - add.checks;
    const round = roundPassed(now[of] - add[of], now[of]) !== null;
    if (before >= TRACKERS.popsPerGame && !round) continue;
    const name = def.name.toUpperCase();
    out.push({ slot: e.slot, etching: e.etching, tier: e.tier, words: def.stat.kind === "grand" ? `${name} ${of === "count" ? "CAPTURES" : "CHECKS"}` : name, total: now[of], round });
  }
  return out.sort((a, b) => Number(b.round) - Number(a.round));
}

// ---------------- Lines ----------------

/** Every line a player reads about forges and etchings from the server (docs/rules/writing.md). The screens' own come with them. */
export const FORGE_LINES = {
  off: "The blacksmith isn't open yet.",
  noForgeable: "You need a Legendary, Mythic, rider or top-spin item to etch.",
  noCrateBuying: "Etchings can't be bought with coins in your country.",
  noForge: "You don't have that etching anymore.",
  notYours: "That item isn't in your inventory anymore.",
  pick: "This item is full. Pick an etching to replace.",
  changed: "This item changed. Check it again.",
  block: {
    admin: "Admin copies can't be etched.",
    resident: "This item can't be etched.",
    welcome: "Welcome and tutorial items can't be etched.",
    cup: "The Weekly Cup's prize can't be etched.",
    board: "Boards can't be etched.",
    tier: "Only Legendary and Mythic items, riders and top-spin items can be etched.",
  } satisfies Record<ForgeBlock, string>,
} as const;

/** A tier's forge as players read it ("Gold etching"; the word "forge" is the code's alone, Dec 30). */
export const forgeName = (tier: EtchTier): string => `${ETCH_TIER_NAMES[tier]} etching`;
