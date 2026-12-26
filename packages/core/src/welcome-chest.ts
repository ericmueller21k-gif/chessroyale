import { capsuleRoll } from "./champion-capsule.ts";
import { CRATES, FISCHER, ITEM_SLOTS, fischerOdds, itemChance, itemDef, rollCrate, type CrateDef, type CrateRoll, type ItemSlot } from "./crates.ts";
import type { Rng } from "./rng.ts";
import { WELCOME_CHEST } from "./settings.ts";
import { WELCOME_CHEST_ID } from "./welcome.ts";

/**
 * The Welcome Chest (Eric, Dec 23; docs/decisions/2026-12-23-welcome-chest.md): finishing all five tutorial parts gives it, once per account
 * ever. It opens right away and holds one random item for each slot, never a ride, none of them tradeable.
 *
 * Each slot is rolled as a crate of its own (`CrateDef`, so the roll, the odds and the pages are every crate's): the Beta Crate's strip and
 * Transcendent odds over the series crates' items for that slot, but none that come from one crate only (`only`: Spring's, Santa's) or are in WELCOME_CHEST.leaveOut. A slot
 * is in the chest once it has WELCOME_CHEST.minItems to draw from, so outfits and boards join when the series crates hold enough of them.
 *
 * One item is always Legendary or Mythic, and a random champion comes with them (Eric, Dec 26; docs/decisions/2026-12-26-welcome-chest-prizes.md).
 */
export interface ChestSlot extends CrateDef {
  slot: ItemSlot;
}

export const CHEST_TEXT = {
  name: "Welcome Chest",
  blurb: "Your prize for finishing every tutorial",
  /** The server's refusal of an open that isn't earned. */
  locked: "Finish all five tutorials to open your Welcome Chest.",
} as const;

/** The chest's slots over these crates, in the locker's order. */
export function chestSlots(crates: readonly CrateDef[] = CRATES): ChestSlot[] {
  const base = crates.find((c) => c.id === "beta-001")!;
  const pool = [...new Set(crates.filter((c) => !c.only).flatMap((c) => c.items))].filter((id) => !itemDef(id)!.only && !WELCOME_CHEST.leaveOut.includes(id));
  return [...ITEM_SLOTS, "board" as const]
    .filter((slot) => slot !== "ride")
    .map((slot) => ({
      id: WELCOME_CHEST_ID,
      slot,
      name: CHEST_TEXT.name,
      blurb: CHEST_TEXT.blurb,
      look: "hunchess" as const,
      strip: base.strip,
      items: pool.filter((id) => itemDef(id)!.slot === slot),
      fischer: base.fischer,
    }))
    .filter((s) => s.items.length >= WELCOME_CHEST.minItems);
}
export const CHEST_SLOTS: readonly ChestSlot[] = chestSlots();

/**
 * The sure item's roll: a crate that always lands on Transcendent, over every slot's items, so its tier comes by the crates' own odds and
 * then each item of that tier is as likely, whatever its slot. Null: switched off, or no slot holds a Legendary or a Mythic.
 */
export function chestSure(slots: readonly ChestSlot[] = CHEST_SLOTS): CrateDef | null {
  if (!WELCOME_CHEST.sureItem || !slots.length) return null;
  const { slot: _slot, ...base } = slots[0]!;
  const sure: CrateDef = { ...base, strip: [{ tier: FISCHER, weight: 100 }], items: slots.flatMap((s) => s.items) };
  return fischerOdds(sure).length ? sure : null;
}
const CHEST_SURE = chestSure();

/**
 * Opens the chest: one item a slot, in order. The sure item is rolled first and is its slot's; every other slot rolls its own odds, so more
 * than one can be Legendary or Mythic. The server's randomness only.
 */
export function rollChest(rng: Rng, sure: CrateDef | null = CHEST_SURE): CrateRoll[] {
  const first = sure && rollCrate(rng, sure);
  return CHEST_SLOTS.map((s) => (first && s.items.includes(first.def) ? first : rollCrate(rng, s)));
}

/** The exact chance (0 to 1) that a chest holds this item: as the sure item, or by its slot's own roll when the sure item is another slot's. */
export function chestChance(slot: ChestSlot, def: string, sure: CrateDef | null = CHEST_SURE): number {
  if (!sure) return itemChance(slot, def);
  const taken = slot.items.reduce((sum, d) => sum + itemChance(sure, d), 0);
  return itemChance(sure, def) + (1 - taken) * itemChance(slot, def);
}

/** The champions the chest can give (none: items only). */
export const chestChampions = (): readonly string[] => (WELCOME_CHEST.champion ? capsuleRoll() : []);
