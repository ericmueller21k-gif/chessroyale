/**
 * The shop's sign pawn facing left (Dec 17; shoppenguin.ts): his frames mirrored, his sign moved across but not mirrored, so it still
 * reads "SALE". A sheet of its own (scripts/bake-sidekicks.ts bakes every file here), drawn by the street when he walks or stands facing
 * left, in place of mirroring his right-facing picture.
 */
import type { Character } from "../sprite.ts";
import { shopPenguinLeft } from "./shoppenguin.ts";

export const sidekickShopPenguinLeft: Character = shopPenguinLeft();
