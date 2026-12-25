/**
 * Timber's lines (Nov 1; docs/decisions/2026-11-01-timber.md): a cheerful, proud beaver builder, gruff when you get the
 * better of him, who loves wood and a job done right. Plain words, a little carpentry in them.
 *
 * - `power`: a piece of his dropped on the board (the rules' `build`); `cheer`, `bigCheer`: as it lands (a queen: the big one).
 * - `ultimateWarn`: the Gnaw's warning; `ultimate`: the Gnaw (`gnaw`); `gnawNone`: a Gnaw with none of your pawns to eat.
 * - The rest are every boss's beats.
 */
import type { Beat } from "./boss-beats.ts";

export const TIMBER_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["Hard hats on. We're building today.", "I built this board. Now I'll win on it.", "Got wood? I've got plenty."],
  move: ["Square and level.", "Nice and plumb.", "Tap, tap. There."],
  capture: ["Into the scrap pile!", "That'll make good kindling.", "Scrap! Two more for the bench."],
  hurt: ["Hey! That was load-bearing!", "I just sanded that one!", "You knocked my hat crooked."],
  strike: ["Whack!", "Measure that!", "Bonk! Watch the nail!"],
  thinking: ["Hmm. Let me sight along it.", "Where does this plank go…", "Hmm. Is it level? Let me see."],
  check: ["Check. Built that myself.", "Check. Your king's on shaky ground.", "Check. That king needs a brace."],
  smug: ["Not one loose nail in it.", "Not a single crooked nail.", "Solid as an oak. Nice and tight."],
  rattled: ["Who's knocking down my scaffolding?!", "This wasn't in the blueprints!", "Who loosened my screws?!"],
  power: ["Fresh off the bench!", "Hot off the workbench!", "One more for the crew.", "Fresh cut, just for you."],
  cheer: ["Good wood, that.", "Square and solid.", "Nice grain. Real nice."],
  bigCheer: ["A queen! I carved her myself!", "Twelve scraps of pure craftsmanship!", "A queen! Gold-leaf worthy!"],
  ultimateWarn: ["I'm getting hungry…", "My teeth itch.", "My teeth are nice and sharp."],
  ultimate: ["Chomp chomp chomp!", "Pawn wood. My favorite.", "Nom. Good grain.", "Chomp, chomp! Right on the board."],
  gnawNone: ["No pawns? Hmph. I'll chew on my pencil.", "Nothing to gnaw? Fine.", "Nothing to chew! Well, fine."],
  victory: ["Job done. Clean up your sawdust.", "Built to win.", "Built, sanded, done."],
  defeat: ["My hat… my tools… my whole workshop…", "Back to the drawing board.", "Lost my hat. Lost the game."],
};

/** How often each moment speaks: every boss's beats, his drop and his Gnaw always. */
export const TIMBER_CHANCE: Partial<Record<Beat, number>> = {
  entrance: 1,
  move: 0.12,
  capture: 0.6,
  check: 0.75,
  hurt: 0.6,
  thinking: 0.08,
  smug: 0.8,
  rattled: 0.8,
  defeat: 1,
  victory: 1,
  strike: 0.8,
  power: 1,
  cheer: 1,
  bigCheer: 1,
  ultimateWarn: 1,
  ultimate: 1,
  gnawNone: 1,
};
