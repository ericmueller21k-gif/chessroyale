/**
 * What the Abominable Snowman says (the Holiday Dungeon's mini boss: abominable-snowman.ts), written to docs/rules/writing.md: whole,
 * plain sentences in his own voice, with a chess pun now and then. Three for each moment, as a minion has, one picked at random.
 * - `spot`: he has seen you, before his match starts.
 * - `beaten`: you tap him after you have beaten him.
 * First drafts for the director's writing check.
 */
export const ABOMINABLE_SNOWMAN_LINES: { readonly spot: readonly string[]; readonly beaten: readonly string[] } = {
  spot: [
    "Nobody gets near the gold present while I'm standing here.",
    "I've guarded this present all winter, and I'm not going to blunder it now.",
    "You're a long way from home, little pawn. Let's see you get past me.",
  ],
  beaten: [
    "Good game. Nobody has beaten me since the first snow.",
    "That checkmate made my ears ring, and I'm wearing earmuffs.",
    "You play better than anyone else who has come this way.",
  ],
};
