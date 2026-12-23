import { CRATES, ITEM_SLOTS, itemDef, rollCrate, type CrateDef, type CrateRoll, type ItemSlot } from "./crates.ts";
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

/** Opens the chest: one item a slot, in order. The server's randomness only. */
export const rollChest = (rng: Rng): CrateRoll[] => CHEST_SLOTS.map((s) => rollCrate(rng, s));
