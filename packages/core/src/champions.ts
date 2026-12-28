/**
 * Buying a random champion in a random color (Eric, Dec 21: "you should just buy ... it's totally random"; docs/areas/shop.md, "Champions").
 * The champion is drawn evenly from those you don't have in every color (Eric, Dec 28: "equal for all of them"), then his color, from the
 * ones of his you don't have, by `CHROMAS`' weights: you never get the same champion and color twice. Which champions are
 * in the roll is one setting, `SHOP.champions.roll`. The God King is everyone's, so he's never in it. The server rolls (accounts' champions.ts).
 */
import { CHROMAS, isChroma, type ChampionColors, type ChromaId } from "./crates.ts";
import type { Rng } from "./rng.ts";
import { SHOP, SNOWMAN_PRIZE } from "./settings.ts";
import { shopPrice } from "./shop.ts";

/** A champion (an app ChampionId) in one of his colors: what a buy gives. `noTrade`: never tradeable, as a free one (a bought one isn't marked). */
export interface ChampionCopy {
  champion: string;
  chroma: ChromaId;
  noTrade?: true;
}
/**
 * The champion you wear: in a chroma you own of his, or `chroma` null for his own look, which comes with any of them, and in which of that
 * look's two colorings (Eric, Dec 21: "you can just tap to swap it"). The side you play never changes it.
 */
export interface ChampionWorn {
  champion: string;
  chroma: ChromaId | null;
  colors: ChampionColors;
}
/** An account's champions: the colors it owns, in the order it got them, and the one it wears (null: the God King). */
export interface ChampionsState {
  owned: ChampionCopy[];
  on: ChampionWorn | null;
}

/** A random champion's price in coins. `SHOP_FREE` doesn't apply: it always costs its coins, as a crate does. */
export const championPrice = (): number => shopPrice(SHOP.champions.price);

/** A champion and color as one stored id ("ninja:opal"): the ledger's asset. */
export const championAsset = (c: ChampionCopy): string => `${c.champion}:${c.chroma}`;
export function championOfAsset(id: string): ChampionCopy | null {
  const [champion, chroma, more] = id.split(":");
  return champion && isChroma(chroma) && more === undefined ? { champion, chroma } : null;
}

const has = (owned: readonly ChampionCopy[], champion: string, chroma: ChromaId) => owned.some((o) => o.champion === champion && o.chroma === chroma);

/**
 * What a buy can give you now, each with its weight: every champion in the roll in every color you don't have. A champion's weights add up
 * to 1 however many of his colors are left, so each is as likely as the next. Empty: you have them all.
 */
export const championPool = (owned: readonly ChampionCopy[], roll: readonly string[] = SHOP.champions.roll): (ChampionCopy & { weight: number })[] =>
  [...new Set(roll)].flatMap((champion) => {
    const left = CHROMAS.filter((c) => !has(owned, champion, c.id));
    const all = left.reduce((s, c) => s + c.weight, 0);
    return left.map((c) => ({ champion, chroma: c.id, weight: c.weight / all }));
  });

/** One roll: a champion evenly, then one of his colors you don't have by its weight, as one draw from the pool. */
export function rollChampion(rng: Rng, owned: readonly ChampionCopy[], roll: readonly string[] = SHOP.champions.roll): ChampionCopy | null {
  const pool = championPool(owned, roll);
  let at = rng() * pool.reduce((s, p) => s + p.weight, 0);
  const got = pool.find((p) => (at -= p.weight) < 0) ?? pool.at(-1);
  return got ? { champion: got.champion, chroma: got.chroma } : null;
}

/** The exact odds (0 to 1) of your next buy: each champion in the roll and each color, a champion or color you have all of at 0. */
export function championOdds(owned: readonly ChampionCopy[] = [], roll: readonly string[] = SHOP.champions.roll) {
  const pool = championPool(owned, roll);
  const total = pool.reduce((s, p) => s + p.weight, 0);
  const share = (mine: (p: (typeof pool)[number]) => boolean) => (total ? pool.filter(mine).reduce((s, p) => s + p.weight, 0) / total : 0);
  return {
    champions: [...new Set(roll)].map((id) => ({ id, chance: share((p) => p.champion === id) })),
    chromas: CHROMAS.map((c) => ({ id: c.id, name: c.name, chance: share((p) => p.chroma === c.id) })),
  };
}

/**
 * What the odds window said, just before you got it, for the color of the one you got (0 to 1): its opening shows it. `owned`: yours, in the
 * order you got them, with it (and any since: a capsule's opening watched again later) or without it yet.
 */
export function chanceOfColor(got: ChampionCopy, owned: readonly ChampionCopy[], roll: readonly string[]): number {
  const at = owned.findIndex((o) => championAsset(o) === championAsset(got));
  return championOdds(at < 0 ? owned : owned.slice(0, at), roll).chromas.find((c) => c.id === got.chroma)?.chance ?? 0;
}

/** Whether you may wear this: a champion you own in that chroma, or his own look once you own him in any. */
export const ownsChampion = (owned: readonly ChampionCopy[], champion: string, chroma: ChromaId | null): boolean =>
  chroma ? has(owned, champion, chroma) : owned.some((o) => o.champion === champion);

/**
 * Whether a list of champions shows this one to an account: one that's a prize (SNOWMAN_PRIZE.champion) only to an account that has him in
 * any color, and to an admin, so nobody is told of him before they win him.
 */
export const championShown = (owned: readonly ChampionCopy[], champion: string, admin = false): boolean => champion !== SNOWMAN_PRIZE.champion || admin || ownsChampion(owned, champion, null);

/**
 * Whether a champion you own may be traded (trades.ts has no champions yet: anything that ever moves one between accounts asks this first).
 * None may for now: a bought one is a Shop buy other than a crate, as the Handbook says, and one marked `noTrade` (a free one) never will.
 */
export const championTradeable = (_c: ChampionCopy): boolean => false;

export const CHAMPION_LINES = {
  all: "You have every champion in every color.",
  soon: "Champions aren't on sale yet.",
  notYours: "You don't have that champion in that color.",
  noBuying: "Champions can't be bought with coins in your country.",
  again: "You never get the same champion and color twice, so the odds change as you collect.",
  /** Bought, but newer than the page that's open (left open over an update): it can't be drawn until a reload. */
  reload: "Reload to see your new champion.",
  /** The opening's file didn't come, so no buy was sent. */
  noOpening: "Check your connection, reload the page and try again. No coins were spent.",
} as const;
