import type { BossDef, PowerId } from "@chessroyale/core";

/**
 * Each boss power in a few words, for the boss menu's cards ("freezes a piece · Blizzard"): a power's name in Title Case
 * as everywhere (Freeze, Big Bounce, Lights Out), what it does in lower case. Keyed by every power there
 * is, so a new power without its words doesn't compile (Hollow's card read "undefined · undefined" when it was a plain
 * string table).
 */
export const POWER_WORDS: Record<PowerId, string> = {
  freeze: "freezes a piece",
  blizzard: "Blizzard",
  superfreeze: "Super Freeze",
  pie: "pies a square",
  funhouse: "Funhouse",
  sparkler: "sets squares alight",
  candle: "Roman Candle",
  dark: "darkens a square",
  lightsout: "Lights Out",
  blocks: "eats a pawn, Toy Blocks",
  bounce: "Big Bounce",
  cuts: "splits a pawn, Saw Cuts",
  boardsaw: "Board Saw",
  sawswap: "Saw Swap",
  drag: "lassos your pieces",
  showdown: "Showdown",
  nohelp: "no champion help",
  bullet: "Bullet",
  tusks: "fuses two pawns into an elephant",
  slam: "Mammoth Slam",
  leapfrog: "hops pawns over yours",
  carrotpatch: "Carrot Patch",
  pawnbounce: "Pawn Bounce",
  camouflage: "hides a rook among his pawns",
  repaint: "Repaint",
  moonbeam: "stuns a piece with a moonbeam",
  fullmoon: "Full Moon",
  seeds: "plants seeds as the clock runs",
  water: "Watering",
  balloons: "blows up balloons that land as his pieces",
  hoops: "Hoops",
  draft: "marks a piece to fold",
  crease: "Crease",
  revision: "Revision",
  scraps: "builds pieces from scraps as the clock runs",
  gnaw: "Gnaw",
  clockslap: "steals your time when he takes a piece, Clock Slap",
  scramble: "Time Scramble",
  rush: "Scramble Rush",
  clockfit: "taps his clock (a multi-hit)",
  popoff: "pops off, then hits his clock ten times",
  split: "saws a pawn in two",
  dough: "drops dough that rises into his pieces, Rising Dough",
  goldplate: "Gold Plate",
  lockon: "locks on to your pieces, his rifle grows, Lock-on",
  dodge: "Dodge",
  scatter: "Scatter Shot",
  beam: "Beam",
  shields: "Shields",
  rapidfire: "Rapid Fire",
  queenlock: "Lock-on Shot",
  train: "smashes a piece left on his line, The Train",
  fall: "The Fall",
  frostfire: "freezes your piece, then burns it, never his",
  storm: "Storm of Two Worlds",
  stack: "Big Top Tower",
  // (Santa's, the holiday dungeon's boss: no menu's card shows him, his dungeon starts his match.)
  naughtynice: "his nice pawn is safe until you take his naughty pawn",
  sleighride: "Sleigh Ride",
  snowball: "freezes a piece with a snowball",
  avalanche: "Avalanche",
  honey: "blows honey bubbles that can land as his pieces",
  honeycomb: "The Honeycomb",
};

/** A boss whose ultimates take turns (Boingo's, Dec 14): his second, after the one on his BOSS_ROSTER line. */
export const SECOND_ULTIMATE: Readonly<Partial<Record<string, PowerId>>> = { clown: "stack" };

/** The Stranger's ultimates by name (BATTLE_TOWER.soloUltimates' words), as their warnings name them. */
export const STRANGER_ULT_WORDS: Readonly<Record<string, string>> = { storm: POWER_WORDS.storm, gravity: "Gravity Well", soulblade: "Soul Blade" };

/**
 * A boss's card line for its powers: its passive, then its ultimate (two that take turns: both); empty for a boss without powers yet.
 * `won`: the Stranger's ultimates your tower climbs have won (Eric, Dec 17; unlocks.ts strangerUltsNow), each once a battle, so all of
 * them are named ("Storm of Two Worlds and Gravity Well"); none won, his passive alone.
 */
export function powersLine(boss: Pick<BossDef, "powers"> & { id?: string }, won?: readonly string[]): string {
  if (!boss.powers) return "";
  if (boss.id === "stranger" && won) {
    const names = won.map((u) => STRANGER_ULT_WORDS[u] ?? u);
    const ults = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
    return `${POWER_WORDS[boss.powers.passive]}${ults ? ` · ${ults}` : ""}`;
  }
  const second = boss.id ? SECOND_ULTIMATE[boss.id] : undefined;
  return `${POWER_WORDS[boss.powers.passive]} · ${POWER_WORDS[boss.powers.ultimate]}${second ? ` or ${POWER_WORDS[second]}` : ""}`;
}
