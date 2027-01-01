import { CARDS } from "@chessroyale/chess/rush";
/** Every hero card's name by its champion ("ninja" → "Ninja"), for the check that control-catalog.ts calls each champion what the game does. */
export const HEROES = new Map(CARDS.filter((c) => c.id.startsWith("hero-")).map((c) => [c.id.slice(5), c.name]));
