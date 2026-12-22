/**
 * What the holiday dungeon's minions say in a match (Eric's brief, Dec 17: "they need lines"): a few short lines for each of a boss
 * battle's moments (boss-beats.ts), in each one's own voice, and how often a moment gets one. Drafts for Eric to change.
 *
 * - The gingerbread man: a runner who is sure nobody can catch him.
 * - The little snowman: calm and slow, and a little worried about melting.
 * - The little reindeer: young, new to the game and glad to be asked to play.
 *
 * Every line fits the boss bar's bubble in two rows on a small phone (packages/app/test/boss-bar-lines.test.ts), and every moment has
 * at least three (docs/rules/eric.md, "Every boss moment has several lines"). A minion has no powers, so no power or ultimate lines.
 * `kingAttack` is what it says as it lands by the king for its attack (components/KingAttack.tsx), every time.
 */
import type { Beat } from "../../characters/boss-beats.ts";

type Lines = Partial<Record<Beat, readonly string[]>>;

export const GINGERBREAD_MAN_LINES: Lines = {
  entrance: ["You can't catch me!", "Fresh from the oven!", "Ready, set, run!"],
  move: ["Catch me if you can!", "Quick as a cookie!", "Off I run!"],
  capture: ["That one is mine!", "A crumb for my pocket!", "I snatched it!"],
  check: ["Check! Now you run!", "Check! Catch that!", "Your king can run too!"],
  hurt: ["Ow, my buttons!", "You nicked my icing!", "Hey, I needed that!"],
  thinking: ["Which way do I run?", "I think on my feet.", "Left, or right?"],
  smug: ["Too slow!", "I'm miles ahead!", "You'll never catch me!"],
  rattled: ["You're catching up!", "My legs feel soft!", "Please don't eat me!"],
  defeat: ["You caught me.", "I ran out of road.", "Caught, fair and square."],
  victory: ["Nobody catches me!", "I ran rings around you!", "Still free! Ha!"],
  strike: ["Tag! You're it!", "I caught your king!", "I was first!"],
  kingAttack: ["Tag! Tag! Tag!", "I'm too quick for a king!", "You can't tag me back!"],
  championAttack: ["You're it! Now chase me!", "Blink and I'm gone!", "Too slow! Try again!"],
};

export const LITTLE_SNOWMAN_LINES: Lines = {
  entrance: ["Play me before I melt!", "I've been standing here all day.", "Brr! A visitor!"],
  move: ["I'll roll this way.", "Nice and slow.", "There. That's settled."],
  capture: ["That one's snowed in!", "I'll keep it cold.", "I packed it away!"],
  check: ["Check! Mind the frost!", "Check! Don't slip!", "Your king looks cold!"],
  hurt: ["Ow, my carrot!", "You knocked my hat!", "That left a dent!"],
  thinking: ["I have all winter.", "Let me stand on it.", "There's no hurry."],
  smug: ["Cool as can be.", "I won't melt today!", "This is snow much fun!"],
  rattled: ["Is it warm in here?", "I'm starting to drip!", "Hold my hat on!"],
  defeat: ["I'm a puddle now.", "Well, I melted.", "See you next winter."],
  victory: ["I'm still standing!", "Not a drop melted!", "Winter wins!"],
  strike: ["You're snowed under!", "A snowball for the king!", "Stay right there!"],
  kingAttack: ["Snowball fight, your majesty!", "Here comes a cold one!", "I packed these myself!"],
  championAttack: ["Duck! Here comes another!", "Brr! That one had to sting!", "Snow day! All over you!"],
};

export const LITTLE_REINDEER_LINES: Lines = {
  entrance: ["Will you play with me?", "A game! At last!", "I've been practicing!"],
  move: ["Is this a good one?", "Here I go!", "I hopped over there!"],
  capture: ["I got one! Did you see?", "Is that mine to keep?", "I caught it myself!"],
  check: ["Check! Did I do it right?", "Check! I think!", "Look, I said check!"],
  hurt: ["Oh no, my piece!", "I liked that one!", "Ouch! Be gentle!"],
  thinking: ["Let me think.", "Um, where do I go?", "Don't tell me yet."],
  smug: ["I'm good at this!", "Hear my bell ring!", "I learned that myself!"],
  rattled: ["My knees are knocking!", "Please go easy!", "I'm not ready to lose!"],
  defeat: ["Good game. Play again?", "I'll practice more.", "You played so well."],
  victory: ["I won a game! Me!", "Wait till Santa hears!", "Ring the bell! I won!"],
  strike: ["I got the king!", "I did it by myself!", "That was my best move!"],
  kingAttack: ["Excuse me, your majesty!", "Look, I'm charging!", "Sorry! I have to do this!"],
  championAttack: ["Watch out! Here I come!", "Was that too hard? Sorry!", "My hooves are so fast!"],
};

/**
 * How often a moment gets a line (0 to 1): always as it comes in and as the match ends, often on a capture or a check, rarely on a
 * quiet move or while it thinks, so a minion never chatters over the game.
 */
export const MINION_CHANCE: Partial<Record<Beat, number>> = {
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
  kingAttack: 1,
};

/** What each says as you walk on after its match, by its roster id (boss-select.ts GOODBYE_LINES keeps the same rule: under 60 characters). */
export const MINION_GOODBYES: Readonly<Record<string, readonly string[]>> = {
  "gingerbread-man": ["Catch me again sometime!", "You ran a good race.", "I'll be faster next time!"],
  "little-snowman": ["Come back before spring.", "I'll be standing right here.", "Mind the ice on your way."],
  "little-reindeer": ["Thanks for playing with me!", "Will you come back and play?", "I'll practice for next time!"],
};
