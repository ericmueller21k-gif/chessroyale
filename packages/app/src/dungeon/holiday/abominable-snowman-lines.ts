/**
 * What the Abominable Snowman says (the Holiday Dungeon's mini boss: abominable-snowman.ts), written to docs/rules/writing.md: whole,
 * plain sentences in his own voice, with a chess pun now and then. Three for each moment, as a minion has, one picked at random.
 * - `spot`: he has seen you, before his match starts.
 * - `beaten`: you tap him after you have beaten him.
 * Checked against docs/rules/writing.md by their writer (the director, Dec 18).
 */
import type { Beat } from "../../characters/boss-beats.ts";

export const ABOMINABLE_SNOWMAN_LINES: { readonly spot: readonly string[]; readonly beaten: readonly string[] } = {
  spot: [
    "Nobody gets near the golden present while I'm standing here.",
    "I've guarded this present all winter, and I'm not going to blunder it now.",
    "You're a long way from home, little pawn. Let's see you get past me.",
  ],
  beaten: [
    "Good game. Nobody has beaten me since the first snow.",
    "That checkmate made my ears ring, and I'm wearing earmuffs.",
    "You play better than anyone else who has come this way.",
  ],
};

/**
 * What he says in his match: three short lines for each of a boss battle's moments (characters/boss-beats.ts), as the three minions
 * have (docs/rules/eric.md, "Every boss moment has several lines"). Each fits the boss bar's bubble in two rows on a small phone
 * (packages/app/test/boss-bar-lines.test.ts: 20 characters a row, words whole). His powers' lines (Dec 21) are his Snowball's (`power`),
 * the Avalanche's warning (`ultimateWarn`) and the Avalanche's (`ultimate`).
 */
export const ABOMINABLE_SNOWMAN_BATTLE_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["Nobody gets my present!", "You woke me up for this?", "I guard this present."],
  move: ["I'll stomp over here.", "One big step for me.", "Make room for my piece."],
  capture: ["That one is mine now!", "I'll sit on that one.", "Into my pile it goes!"],
  check: ["Check! Now you shiver!", "Check! Guard your king!", "Check! I saw it first!"],
  hurt: ["Ow! That was my piece!", "Hey, I was using that!", "You bumped my earmuffs!"],
  thinking: ["Quiet. I'm thinking.", "Give me a minute.", "I think slowly, but well."],
  smug: ["I'm bigger and better!", "You can't get past me.", "I haven't lost all winter!"],
  rattled: ["My fur is standing up!", "This wasn't the plan!", "Don't tell Santa!"],
  // (Said on every win: a device's and a held one too, so none says the present is yours. The review of #1587, N4.)
  defeat: ["You got past me this time.", "I need a long nap now.", "Good game, little pawn."],
  victory: ["The present stays here!", "Nobody gets past me!", "Try again next winter!"],
  strike: ["I caught your king!", "Your king met my foot!", "That was one big stomp!"],
  // (His powers, Dec 21: the Snowball, the Avalanche's warning, the Avalanche.)
  power: ["Catch this snowball!", "Stay put and chill!", "Have a snowball!"],
  ultimateWarn: ["Do you hear a rumble?", "The snow is moving!", "Look up the hill!"],
  ultimate: ["Avalanche! Stay put!", "Here comes the snow!", "Everybody freeze!"],
};

/**
 * His line as his clock runs out (Eric, Dec 21: "he freezes all your pieces left at once in a blizzard and says an epic line about frozen
 * forever or something"; SnowmanTimeUp.tsx), once your pieces have frozen and before they shatter: one of these, by the battle's last
 * position. Four, as a power's announce has (docs/rules/eric.md, "Every boss moment has several lines"); each fits the bar's bubble in two
 * rows on a small phone (boss-bar-lines.test.ts).
 */
export const ABOMINABLE_SNOWMAN_TIMEUP_LINES: readonly string[] = [
  "Time's up! You're frozen forever!",
  "Winter always wins. Freeze forever!",
  "Out of time! Now you freeze forever!",
  "Stay still. Stay frozen. Forever!",
];

/**
 * How often a moment gets a line (0 to 1), the minions' own numbers: always as he comes in and as the match ends, often on a capture
 * or a check, rarely on a quiet move or while he thinks, so he never talks over the game.
 */
export const ABOMINABLE_SNOWMAN_CHANCE: Partial<Record<Beat, number>> = {
  entrance: 1,
  move: 0.1,
  capture: 0.5,
  check: 0.7,
  hurt: 0.5,
  thinking: 0.06,
  smug: 0.7,
  rattled: 0.7,
  defeat: 1,
  victory: 1,
  strike: 0.8,
  power: 0.6,
  ultimateWarn: 1,
  ultimate: 1,
};

/** What he says as you walk on after his match (characters/boss-select.ts GOODBYE_LINES keeps the rule: under 60 characters). */
export const ABOMINABLE_SNOWMAN_GOODBYES: readonly string[] = ["Take good care of that present.", "Tell the others I let you win.", "I'm going back to sleep now."];
