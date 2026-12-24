import { theChampion } from "../champion-on.ts";
import { useEffect, useState } from "preact/hooks";
import { ITEM_BEATS, landedAll } from "@chessroyale/chess";
import { DICE_ITEM, PIECE_ITEMS, isKingItem, isPieceItem, isTowerItem, towerItem, type KingItemId, type TowerItemId } from "@chessroyale/core";
import type { BossView, GameView } from "../game.ts";
import { t, type Key } from "../i18n/index.ts";
import { itemName, pieceWait } from "../tower-words.ts";
import { momentsOf } from "./BossPowers.tsx";
import { ItemPiece } from "./TowerItem.tsx";
import { TowerItemIcon } from "./TowerItemIcon.tsx";

/**
 * When the landing on screen now puts its piece down (ms, wall clock), or null: none playing. The chip stays greyed until then: the rules'
 * state has the item landed as its moment begins, and the screen shows it landing only as the piece comes down (LESSONS, "A storm that
 * showed before its scene": a layer drawn from the rules' state waits for its moment too).
 */
export function landsAt(boss: BossView, phase: GameView["phase"], landed: { at: number; square: string }): number | null {
  if (landed.at !== boss.crowdMoves || phase.kind !== "boss") return null;
  // (Landed as this turn began, with no moment playing now: while he still "thinks" over it (the step's engines; solo's match shows the
  // runner's state, the screen its snapshot from before), its moment is still to come. One the screen's own view has landed already
  // played before this screen: a party's first item while the second is weighed stays lit. The delta review of #1283, finding 2.)
  if (phase.thinking || phase.intro || !phase.until) return phase.boss.towerItems?.some((i) => i.landed?.at === landed.at && i.landed.square === landed.square) ? null : Infinity;
  // (Its own moment, by its square: a party's second item can land at the same turn's start, after the first. The review of #1283.)
  const m = momentsOf(boss, phase.until).find((x) => x.kind === "item" && x.square === landed.square);
  return m ? m.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs : null;
}

/** The Dice Block's chip until it's rolled: where you roll it. */
const diceWait = () => t("tower.rollFrom", { champion: theChampion() });
/** A menu item's chip until it's used (v2, Dec 7): where you use it. */
const useWait = () => t("tower.useFrom", { champion: theChampion() });

/** A row of the God King's menu under "Your items" (BossDock CommandMenu): the Dice Block's Roll, live on your turn, or an item's state. */
export interface ItemRow {
  id: string;
  label: string;
  note: string;
  off: boolean;
  dice?: true;
  /** An item used from the menu (v2, Dec 7; core KING_ITEMS): a tap uses it (GameView.useItem). */
  use?: true;
}

/** What each menu item does, as its row says while it can be used (v2, Dec 7). */
export const USE_NOTES: Readonly<Record<KingItemId, Key>> = {
  "extra-time": "tower.extraTimeUse",
  hush: "tower.hushUse",
  "extra-strike": "tower.extraStrikeUse",
  roadblock: "tower.roadblockUse",
  freeze: "tower.freezeUse",
  lullaby: "tower.lullabyUse",
  "crystal-ball": "tower.crystalBallUse",
};

/** Whether a menu item can be used now, from the screen's view (the server or the runner checks it again): its greyed reason, or null. */
export interface UseNow {
  /** Your turn, its clock running. */
  play: boolean;
  /** The God King has struck this move (Extra Strike waits for the next). */
  struck: boolean;
  /** Your pick is in (a party: picks can change until the turn resolves; solo never has one during play): the Crystal Ball waits. */
  picked: boolean;
}
function useNote(i: { item: string; used?: unknown; nothing?: true }, boss: Pick<BossView, "powers" | "side">, now: UseNow): { note: string; off: boolean } {
  if (i.used) return { note: t("tower.usedFloor"), off: true };
  if (!now.play) return { note: t("tower.waitTurn"), off: true };
  if (i.item === "extra-strike" && now.struck) return { note: t("tower.struck"), off: true };
  // (The room refuses the Crystal Ball once your pick is in (the review of #1319, m3).)
  if (i.item === "crystal-ball" && now.picked) return { note: t("tower.moveIn"), off: true };
  const bosses = boss.side?.bosses ?? [boss];
  if (i.item === "lullaby" && bosses.every((b) => !b.powers || ((b.powers.rage ?? 0) <= 0 && !b.powers.warned))) return { note: t("tower.metersEmpty"), off: true };
  // (Nothing of theirs to hold now: the view's `nothing`, the runner's useRefusal.)
  if (i.nothing && i.item === "freeze") return { note: t("tower.noFreeze"), off: true };
  if (i.nothing && i.item === "roadblock") return { note: t("tower.noBlock"), off: true };
  return { note: t(USE_NOTES[i.item as KingItemId]), off: false };
}

/**
 * Your items on this floor, in its order, as the God King's menu lists them (v2, Dec 7: "tapping on him should enable the entire menu";
 * nothing hidden): the Dice Block's Roll (`dice`: its row, BossDock's diceRow), and every other item's state, greyed (it can't be tapped):
 * a piece item's waiting words until it lands ("Wait: move 11."), then "Landed."; an item that acts as the floor begins, "On this floor.".
 * Yours only (`holder`); an item dropped before it landed (its holder gone) isn't listed.
 */
export function itemRows(
  boss: Pick<BossView, "towerItems" | "crowdMoves" | "powers" | "side"> | null | undefined,
  holder: string | null,
  dice: { state: string; note: string } | null,
  now: UseNow = { play: false, struck: false, picked: false },
): ItemRow[] {
  return (boss?.towerItems ?? []).flatMap((i): ItemRow[] => {
    if (i.holder !== holder || i.gone || !isTowerItem(i.item)) return [];
    if (i.item === DICE_ITEM) return dice ? [{ id: i.item, label: t("tower.roll"), note: dice.note, off: dice.state !== "roll", dice: true as const }] : [];
    const def = towerItem(i.item);
    // (An item used from the menu: live on your turn, greyed with why.)
    if (isKingItem(i.item)) return [{ id: i.item, label: itemName({ id: i.item }), ...useNote(i, boss!, now), use: true as const }];
    // (Off this floor: Queen's Return on a climb that has had one (the review of #1318, m1).)
    if (i.off) return [{ id: i.item, label: itemName({ id: i.item }), note: t("tower.oneAClimbNote"), off: true }];
    // (The Pawn Pair between its two landings: one has landed, the next waits.)
    const note = i.landed
      ? isPieceItem(i.item) && !landedAll(i)
        ? t("tower.oneLanded", { wait: pieceWait(i.item, boss!.crowdMoves) })
        : t("tower.landedNote")
      : isPieceItem(i.item)
        ? t("tower.waitNote", { wait: pieceWait(i.item, boss!.crowdMoves) })
        : def.use === "start"
          ? t("tower.onFloorNote")
          : t("tower.soonNote");
    return [{ id: i.item, label: itemName({ id: i.item }), note, off: true }];
  });
}

/**
 * The items you carry into this floor, in the match's top bar (Eric's design: "the match's top bar shows the carried item, greyed until it
 * lands"; v2, Dec 7: up to 3, "each lit once used or landed, with the waiting words of the next one to land"). One item: its piece and
 * name, greyed with what it waits for now (pieceItemWait: its move, then its material) until it has landed (its moment's drop on screen),
 * then lit. Several: each one's small icon, lit as it lands (or, the Dice Block, as it's rolled), and the words of the first still to
 * land, so the line stays one line at 360 px. Yours only (`holder`: solo's "you", or your account on a party floor). Nothing when you
 * carry none. One size whatever it says (tower.css `.ti-chip`).
 */
export function TowerItemChip({ boss, holder, phase }: { boss: BossView; holder: string | null; phase: GameView["phase"] }) {
  const mine = (boss.towerItems ?? []).filter((i) => i.holder === holder && !i.gone && isTowerItem(i.item));
  // (Lit as its first landing comes down: the Pawn Pair's second, `lands`, finds it lit already.)
  const ats = mine.map((m) => (m.item !== DICE_ITEM && m.landed && !m.lands ? landsAt(boss, phase, m.landed) : null));
  const [, redraw] = useState(0);
  // (Each lit as its piece comes down: drawn again then, at the next one due.)
  const due = Math.min(...ats.filter((a): a is number => a !== null && a !== Infinity && a > Date.now()));
  useEffect(() => {
    if (!Number.isFinite(due)) return;
    const t = setTimeout(() => redraw((n) => n + 1), due - Date.now() + 16);
    return () => clearTimeout(t);
  }, [due]);
  if (!mine.length) return null;
  // (A menu item lit once used; a start item from the floor's start: v2, Dec 7.)
  const lit = mine.map((m, k) => (m.item === DICE_ITEM ? !!m.roll : !isPieceItem(m.item) ? !!m.used : !!m.landed && (ats[k] === null || Date.now() >= ats[k]!)));
  const words = (k: number) => {
    const id = mine[k]!.item;
    if (id === DICE_ITEM) return lit[k] ? t("tower.rolled") : diceWait();
    if (isKingItem(id)) return lit[k] ? t("tower.used") : useWait();
    if (!isPieceItem(id)) return t("tower.onFloor");
    if (mine[k]!.off) return t("tower.oneAClimb");
    return lit[k] ? t("tower.landed") : pieceWait(id, boss.crowdMoves);
  };
  // (The words: the first still to land's (one off this floor never will), or once all have, the last one's.)
  const next = mine.findIndex((m, k) => !lit[k] && !m.off);
  const shown = next >= 0 ? next : mine.length - 1;
  const id = mine[shown]!.item as TowerItemId;
  const one = mine.length === 1;
  // (A landed piece reads "landed" to a screen reader, as before v2.)
  const label = mine.map((m, k) => `${itemName({ id: m.item as TowerItemId })}: ${lit[k] && isPieceItem(m.item) ? t("tower.hasLanded") : words(k)}`).join(", ");
  return (
    <span data-tut="floor-item" data-tut-room="2 6" class={`ti-chip${lit[shown] ? " ti-landed" : ""}${one ? "" : " ti-many"}`} data-tower-item={id} data-landed={lit[shown] ? "1" : "0"} data-items={mine.length} role="status" aria-label={label}>
      {mine.map((m, k) =>
        !isPieceItem(m.item) ? (
          // (The Dice Block and every item that isn't a piece: its own icon, the shop's (Dec 7).)
          <span key={k} class={`ti-piece ${m.item === DICE_ITEM ? "ti-dice" : "ti-token"}${lit[k] ? "" : " ti-off"}`} data-item={m.item} aria-hidden="true">
            <TowerItemIcon id={m.item as TowerItemId} glow={false} />
          </span>
        ) : (
          <ItemPiece key={k} side={boss.crowdSide} piece={isPieceItem(m.item) ? PIECE_ITEMS[m.item] : "p"} class={lit[k] ? "" : "ti-off"} />
        ),
      )}
      <span class="ti-words">
        {one && <span class="ti-name">{itemName({ id })}</span>}
        <span class="ti-wait">{words(shown)}</span>
      </span>
    </span>
  );
}
