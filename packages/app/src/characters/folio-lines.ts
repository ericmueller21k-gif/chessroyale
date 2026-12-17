/**
 * Folio's lines (the director's, Oct 26, used as written: docs/decisions/2026-10-27-folio-rules.md). A paper crane folded
 * from a page of handwriting: calm, honest, a little unsettling. It tells you the truth, but it never takes anything back
 * for you. Its first line per event the director's (Oct 26); the rest added Dec 5 so no beat says one line twice in a game or a
 * visit (Eric: "he says the same line like 4 times ... He needs more lines"; docs/decisions/2026-12-05-banners-and-lines-once.md).
 * The wiring lane puts them in its kit (kits.ts) as its beats. "It" everywhere, never "he".
 *
 * - `entrance`: as its battle begins (its town and select lines: SELECT_LINES in boss-select.ts; its building's: shops/challenge.ts).
 * - `power`: its Draft's ink mark (the rules' `draft`).
 * - `fold`: a marked piece folded (`fold`).
 * - `ultimateWarn`: the Crease's warning (`warn`, with its line shown: `creaseWarn`); said once, not again for the line.
 * - `revision`: its Revision (`revision`).
 * - `victory`, `defeat`: the battle's end.
 */
import type { Beat } from "./boss-beats.ts";

export const FOLIO_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: [
    "Every game's a draft. Write one?",
    "I'll be honest with you all game.",
    "Write carefully. I keep every page.",
    "Fold a corner. I'll wait.",
    "I read every move twice. Go ahead.",
  ],
  power: ["I'll be honest: that piece is next.", "That one's marked. I won't hide it.", "A little ink. You know what it means.", "The ink is dry. Watch that piece."],
  fold: ["Folded. It'll keep.", "Creased flat. It can rest a while.", "Tucked away for now."],
  ultimateWarn: ["Mind the crease.", "The page is about to fold.", "See the pencil? It folds there."],
  revision: ["Let me write that again.", "Neither of us meant that. Once more.", "Crossed out. We'll try that line again."],
  victory: ["Well played. Keep the crane.", "Every fold landed just right.", "A fine draft. It ends here."],
  defeat: ["Lovely prose. I'll fold this away.", "Crumpled. Smooth it out and try again.", "A rough draft. It can be rewritten."],
};
