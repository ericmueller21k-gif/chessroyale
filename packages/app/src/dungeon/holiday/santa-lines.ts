/**
 * What Santa says in his match (Eric's brief, Dec 17: the holiday dungeon's boss): a few short lines for each of a boss battle's
 * moments (boss-beats.ts), and how often a moment gets one. Drafts for Eric to change.
 *
 * His voice: big, jolly and sure of himself, with his bag, his list and his reindeer never far from his mind. He is kind when he
 * loses.
 *
 * Every line fits the boss bar's bubble in two rows on a small phone (packages/app/test/boss-bar-lines.test.ts), and every moment has
 * at least three (docs/rules/eric.md, "Every boss moment has several lines"). He has no powers yet, so no power or ultimate lines:
 * those come with each power's own change. `kingAttack` is what he says as he lands by the king for his attack
 * (components/KingAttack.tsx), every time.
 */
import type { Beat } from "../../characters/boss-beats.ts";

export const SANTA_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["Ho, ho, ho! A visitor!", "Look who made it this far!", "Merry Christmas! Shall we play?"],
  move: ["Here comes a little gift.", "There, wrapped and ready.", "Down the chimney it goes."],
  capture: ["That one goes in my bag!", "Into the sack with you!", "Ho, ho! Thank you kindly!"],
  check: ["Check! Ho, ho, ho!", "Check! Were you watching?", "Check! Mind your king!"],
  hurt: ["Oof! Right in the belly!", "That one stung, I admit.", "Careful! I liked that piece!"],
  thinking: ["Let me check my list.", "Now, who has been naughty?", "I'm checking it twice."],
  smug: ["You're on the naughty list!", "Ho, ho, ho! Too easy!", "I do this every year!"],
  rattled: ["Oh dear, my sleigh is late!", "Someone has been practicing!", "Where are my reindeer?"],
  defeat: ["Well played. You earned it.", "Ho, ho. You beat Santa!", "You're on the nice list now."],
  victory: ["Merry Christmas to me!", "Ho, ho, ho! Try again!", "Better luck next year!"],
  strike: ["A present for your king!", "Special delivery!", "Ho, ho! That one landed!"],
  kingAttack: ["Presents for the king!", "One for you, and one more!", "I brought plenty for you!"],
};

/**
 * How often a moment gets a line (0 to 1): always as he comes in and as the match ends, often on a capture or a check, rarely on a
 * quiet move or while he thinks, so he never talks over the game.
 */
export const SANTA_CHANCE: Partial<Record<Beat, number>> = {
  entrance: 1,
  move: 0.12,
  capture: 0.55,
  check: 0.75,
  hurt: 0.5,
  thinking: 0.08,
  smug: 0.7,
  rattled: 0.7,
  defeat: 1,
  victory: 1,
  strike: 0.8,
  kingAttack: 1,
};

/** What he says as you walk on after his match, by his roster id (boss-select.ts GOODBYE_LINES keeps the same rule: under 60 characters). */
export const SANTA_GOODBYES: Readonly<Record<string, readonly string[]>> = {
  santa: ["Merry Christmas to all!", "Come back next Christmas!", "Mind the chimney on your way out."],
};

/**
 * His missing piece, the scene before "START!" (Eric's brief, Dec 17; SantaMissing.tsx beside this file). `ask`: what he says as he
 * sees one of his pawns is gone, before he reaches into his bag. `verdict`: what he says once the knight or bishop he threw has
 * landed; `then`: what he adds straight after one of them (a verdict in two parts, each its own bubble). The first of `ask`, the
 * first three of `verdict` and its second part are Eric's own words; the rest are drafts for him. Every part fits the bubble in two
 * rows, as his other lines do (packages/app/test/dungeon-santa.test.ts).
 */
export const SANTA_MISSING_LINES = {
  ask: ["Oh, where's that missing piece?", "Hm. I'm one piece short.", "Now, where did that pawn go?", "One of mine is missing!"] as readonly string[],
  verdict: ["Yep, that looks right.", "Yep, seems legit to me.", "Oh, I don't have time to fix that.", "Close enough. Ho, ho, ho!"] as readonly string[],
  then: { "Oh, I don't have time to fix that.": "I've got Christmas to take care of." } as Readonly<Record<string, string>>,
} as const;

/**
 * What he says in the token maze once he has drawn the blizzard into his hands and stands in front of you, before his fight starts
 * (Eric, Dec 19: "something sort of like dark after he like clears the snow from the screen, and then something about chess ... he's
 * seen how chess is played everywhere in the world ... then maybe like a dark line after that, because like the theme for him is kind
 * of dark ... prepares you for more of like a serious fight"). A line a bubble, in this order. Drafts for Eric to change.
 */
export const SANTA_ARRIVAL: readonly string[] = [
  "The storm turns most people back. I let it, because I don't care for visitors.",
  "I have watched chess played in every home in the world, for longer than anyone has kept count.",
  "Nobody has ever walked back down this path with a win. Come closer and find out why.",
];

/**
 * The maze's own line at the top while he arrives (the maze's words, not his, in his arrival's dark tone): `seen` from his "!" until
 * the snow is in his hands, before anyone can tell who it is, and `speaks` while he says his lines. (The box was an empty dark bar
 * for those 13 seconds: the director's browser check, Dec 19.) Drafts for Eric to change.
 */
export const SANTA_ARRIVAL_NOTES = { seen: "Someone is standing in the snow ahead.", speaks: "Santa Claus has been waiting at the end of this path." } as const;
