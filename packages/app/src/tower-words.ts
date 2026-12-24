import { isTowerItem, pieceItemWait, type PieceItemId, type ShopItemView, type TowerItemId, type TowerTier } from "@chessroyale/core";
import { TheChampion } from "./champion-on.ts";
import { t, type Key } from "./i18n/index.ts";

/**
 * The words of the seal's items (core TOWER_SHOP.items), by their id, in the language shown (`tower.extraPawn`, `tower.extraPawnLine`):
 * the shop's page, the God King's menu, the match's top bar and a landing's banner. An item without its words fails the typecheck, and
 * test/tower-words.test.ts holds the English to core's.
 */
type Camel<S extends string> = S extends `${infer A}-${infer B}` ? `${A}${Capitalize<Camel<B>>}` : S;
const key = (id: TowerItemId) => `tower.${id.replace(/-(.)/g, (_, c: string) => c.toUpperCase())}` as `tower.${Camel<TowerItemId>}`;

/** (An item this app doesn't know yet, from a newer server: the server's own words.) */
export const itemName = (i: { id: TowerItemId; name?: string }): string => (isTowerItem(i.id) ? t(key(i.id)) : (i.name ?? ""));
/** What it does; one about the God King names the champion in play. */
export const itemLine = (i: { id: TowerItemId; line?: string }): string => (isTowerItem(i.id) ? t(`${key(i.id)}Line`, { champion: TheChampion() }) : (i.line ?? ""));

/** A tier's word, as the shop shows it beside an item you can buy (core TIER_WORDS). */
export const TIER_WORD: Readonly<Record<TowerTier, Key>> = { common: "tower.common", uncommon: "tower.uncommon", rare: "tower.rare", "very-rare": "tower.veryRare" };

const NOTES: Readonly<Record<Exclude<ShopItemView["state"], "buy">, Key>> = {
  soon: "tower.soon",
  locked: "tower.unlocksAfter",
  carrying: "tower.handsFull",
  have: "tower.haveOne",
  noclimb: "tower.startFirst",
  busy: "tower.finishFirst",
  once: "tower.oneAClimb",
  short: "tower.notEnough",
};
/** Why an item is greyed (core itemNote, the server's words for the same), or null for one you can buy. */
export const itemNote = (i: Pick<ShopItemView, "state" | "unlockAfter">): string | null => (i.state === "buy" ? null : t(NOTES[i.state], { floor: i.unlockAfter }));

/** What a piece item that hasn't landed waits for now (core pieceItemWait): "Wait: move 11", "Wait: 2 pawns down". */
export function pieceWait(id: PieceItemId, crowdMoves: number): string {
  const w = pieceItemWait(id, crowdMoves);
  return w.for === "lost" ? t("tower.waitLost") : w.for === "move" ? t("tower.waitMove", { n: w.n }) : w.n === 1 ? t("tower.waitDownOne") : t("tower.waitDown", { n: w.n });
}
