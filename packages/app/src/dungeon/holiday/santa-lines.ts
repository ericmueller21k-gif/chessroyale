/**
 * What Santa says in his match (Eric's brief, Dec 17: the holiday dungeon's boss): a few short lines for each of a boss battle's
 * moments (boss-beats.ts), and how often a moment gets one. Drafts for Eric to change.
 *
 * His voice (Eric, Dec 19: "the theme for him is kind of dark ... prepares you for more of like a serious fight"): cold, unhurried
 * and sure of himself. He has watched chess for longer than anyone has kept count and doesn't care for visitors. His bag, his list
 * and his sleigh are still his, and he speaks of them as threats. He never laughs, never says "Ho, ho" or "Merry Christmas", and
 * never raises his voice, so no line ends in an exclamation mark. He is curt when he loses. No line says that nobody has beaten or
 * pressed him before: he can be met again (the review of Dec 19). His figure matches it: a cold stare and a slow nod where a boss
 * would laugh, a thin closed smile where one would grin (characters/santa.ts).
 *
 * Every line fits the boss bar's bubble in two rows on a small phone (packages/app/test/boss-bar-lines.test.ts), and every moment has
 * at least three (docs/rules/eric.md, "Every boss moment has several lines"). `ultimateWarn` is his Ultimate Sleigh Ride coming
 * (his meter full), `ultimate` what he says as he takes the reins. His naughty and nice pawns have no moment of their own, so no line. `kingAttack` is what he says as he lands by the king for his attack
 * (components/KingAttack.tsx), every time.
 */
import type { Beat } from "../../characters/boss-beats.ts";

export const SANTA_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["You came a long way to lose.", "Nobody asked you to come here.", "Sit down. This won't take long."],
  move: ["I have played this move before.", "This move was on my list.", "I decided this long ago."],
  capture: ["That one goes in my bag.", "I keep what I take.", "You won't see that piece again."],
  check: ["Check. Your king looks cold.", "Check. The storm warned you.", "Check. Run while you can."],
  hurt: ["You will pay for that one.", "I felt that. I'll remember it.", "I was not done with that piece."],
  thinking: ["I am checking my list.", "I have seen this game before.", "Be quiet while I think."],
  smug: ["You are on the naughty list.", "I have beaten better players.", "This ends the way it always does."],
  rattled: ["You are pushing me too far.", "That was not on my list.", "You play better than I heard."],
  defeat: ["You earned it. Now go home.", "Not many have done that.", "Take your win and leave."],
  victory: ["Walk back the way you came.", "I told you to turn back.", "You were not ready for me."],
  strike: ["This one is for your king.", "I brought your king a gift.", "Your king should open this."],
  kingAttack: ["I brought these for your king.", "Every one of these is for you.", "My bag is never empty."],
  championAttack: ["I saved the heaviest for you.", "Each gift has your name on it.", "One more gift for you."],
  ultimateWarn: ["I can hear my sleigh coming.", "My reindeer know the way here.", "The sleigh is nearly here."],
  ultimate: ["Get on. We are leaving.", "I am taking the reins now.", "The sleigh does not wait.", "Hold on. I won't slow down."],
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
  ultimateWarn: 1,
  ultimate: 1,
};

/** What he says as you walk on after his match, by his roster id (boss-select.ts GOODBYE_LINES keeps the same rule: under 60 characters). */
export const SANTA_GOODBYES: Readonly<Record<string, readonly string[]>> = {
  santa: ["Don't come back up this path.", "Tell the others what you saw here.", "Shut the door behind you. The cold gets in."],
};

/**
 * His missing piece, the scene before "START!" (Eric's brief, Dec 17; SantaMissing.tsx beside this file). `ask`: what he says as he
 * sees one of his pawns is gone, before he reaches into his bag. `verdict`: what he says once the knight or bishop he threw has
 * landed; `then`: what he adds straight after one of them (a verdict in two parts, each its own bubble). The first of `ask`, the
 * first three of `verdict` and its second part are Eric's own words; the rest are drafts for him. Every part fits the bubble in two
 * rows, as his other lines do (packages/app/test/dungeon-santa.test.ts).
 */
export const SANTA_MISSING_LINES = {
  ask: ["Oh, where's that missing piece?", "I am one piece short.", "Someone has taken my pawn.", "One of mine is missing."] as readonly string[],
  verdict: ["Yep, that looks right.", "Yep, seems legit to me.", "Oh, I don't have time to fix that.", "That will have to do."] as readonly string[],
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
