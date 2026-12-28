/**
 * Bramble's lines (docs/decisions/2026-12-27-bramble-wired.md), as the brief wrote them: slow, friendly and polite, and all about his honey,
 * until somebody steps in it. None says his name.
 *
 * - `power`: a bubble blown, said rarely; `cheer`: it landed; `bigCheer`: it landed a rook; `wince`: it popped.
 * - `ultimate`: his comb laid; `caught`: the net closes and he's wild; `sorry`: himself again after the bite; `dryUp`: nobody was caught.
 * - The rest are every boss's beats.
 */
import type { Beat } from "./boss-beats.ts";

export const BRAMBLE_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["Oh, hello! Don't mind the honey.", "I brought plenty of honey. It's all mine, though.", "Hi there. Is this spot sticky? It is now."],
  place: ["Dip, and one big, slow breath…", "Every bubble comes out different.", "I hope this one holds."],
  move: ["Slowly does it.", "Paw here, I think.", "There. That felt nice.", "Easy now."],
  capture: ["Sorry! Well, a little sorry.", "That one's mine now, like the honey.", "Scooped right up."],
  hurt: ["Ow! Watch the jar!", "Hey! I wasn't done with that.", "Careful! You'll spill it."],
  strike: ["Big paw, coming down!", "One good whack.", "Bears can do this too, you know."],
  thinking: ["Let me lick my paw and think.", "Hmm. This is a sticky one.", "I think best with a snack."],
  check: ["Check. Sorry, your majesty.", "Check! That's a sticky spot.", "Check. Watch your king, please."],
  smug: ["This is going down smooth.", "Sweet. Very sweet.", "I could do this all winter."],
  rattled: ["Oh boy. Oh no.", "The jar is shaking. No, that's me.", "I need honey. Right now."],
  ultimateWarn: ["Do you smell honey? I smell honey.", "I'm getting very hungry…", "That growl was my belly. Excuse me."],
  ultimate: ["Watch your step. It's very sticky.", "That's a lot of honey. Please stay off it.", "Look, but don't touch. I mean it.", "All of that is my honey. Walk around it."],
  caught: ["MY HONEY!", "MINE!", "WHO TOUCHED IT?"],
  sorry: ["Oh no. Did I do that?", "Excuse me. I get that way about honey.", "…Anyway. Whose move is it?"],
  dryUp: ["Nobody touched it? How polite.", "It dried up. What a waste of honey.", "Aw. I was hoping somebody would slip."],
  cheer: ["It held! It held!", "A real one! Look at it!", "Fresh from the jar."],
  bigCheer: ["A rook! I blew a whole rook!", "That's my biggest bubble ever!", "Look at the size of that one!"],
  wince: ["Pop. They do that.", "Aw. I liked that one.", "There's more where that came from."],
  victory: ["Good game. Honey for everyone! Well, for me.", "I won? I won! Snack time.", "That was fun. Now I need a nap."],
  defeat: ["At least I still have my jar.", "You were too good. No honey for me today.", "Good game. Wake me up in spring."],
  // His attack on a king (kits.ts `kingAttack`): the God King's Last Stand and a mate of his own.
  kingAttack: ["Sorry, your majesty! Big paws!", "Hold still. There's honey on your crown.", "This won't take long, sir."],
  championAttack: ["Hold still. You've got honey on you!", "Sorry! Big paws, coming through!", "One bear hug, coming up."],
};

/** How often a line comes (Babur's numbers); his own moments: the comb and the catch every time, a pop 0.4, a bubble blown 0.15. */
export const BRAMBLE_CHANCE: Partial<Record<Beat, number>> = {
  entrance: 1, move: 0.12, capture: 0.6, check: 0.75, hurt: 0.6, thinking: 0.08, smug: 0.8, rattled: 0.8, defeat: 1, victory: 1, strike: 0.8, kingAttack: 1,
  place: 0.15, cheer: 0.6, bigCheer: 1, wince: 0.4,
  ultimateWarn: 1, ultimate: 1, caught: 1, sorry: 0.8, dryUp: 1,
};
