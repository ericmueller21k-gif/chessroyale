/**
 * Chandy's lines (Nov 16; docs/decisions/2026-11-16-chandy-rules.md): **placeholders for Eric**, short, in a calm sniper's voice (a
 * special-ops alligator who waits, watches and never misses). His banners' words are in components/Chandy.tsx (CHANDY_WORDS), placeholders too.
 *
 * - `entrance`: his challenge as the battle begins; `power`: an upgrade of his rifle, said as its window shows; `powerHit`: a lock
 *   snapping on. Both stop once his rifle is whole (Eric, Dec 5: "he doesn't need to say locked anymore in any other quotes once he's
 *   upgraded all of his stuff"): no upgrade or lock comes then. His meter's moves have their own (CHANDY_SHOT_LINES).
 * - `ultimateWarn`: Dodge's warning; `ultimate`: Dodge.
 * - The rest are every boss's beats.
 */
import type { Beat } from "./boss-beats.ts";

export const CHANDY_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["You're already in my sights.", "Hold still. This won't take long."],
  move: ["Patience.", "Wind's still.", "Steady."],
  capture: ["Target down.", "Clean shot.", "Got it."],
  hurt: ["Hm. Missed that one.", "You moved. Rude."],
  strike: ["Clean shot.", "Target down.", "Right on the mark."],
  thinking: ["Lining it up…", "Breathe in. Breathe out."],
  check: ["Check. In my sights.", "Check. Don't twitch."],
  smug: ["Never miss.", "Right where I wanted you."],
  rattled: ["Stay calm. Stay calm.", "Who taught you to hide like that?"],
  power: ["Upgrade online.", "New toy."],
  powerHit: ["Locked.", "Got you marked."],
  ultimateWarn: ["Prepare yourself. You're in my sights.", "My scope is on you now.", "Lining up the shot. Run if you like."],
  ultimate: ["Dodge this.", "Let's see you move.", "Here it comes."],
  victory: ["Never miss. Never.", "Target eliminated."],
  defeat: ["You moved too fast…", "Out of ammo."],
};

/**
 * As a move of his meter's fires (scatter shot, beam, shields, rapid fire, the Lock-on Shot's aim and its shot): never an upgrade's or a
 * lock's words, which were wrong once his rifle was whole (Eric, Dec 5: "He said upgrade online, even though he already had all of his
 * upgrades"). Picked by the moment (components/Chandy.tsx).
 */
export const CHANDY_SHOT_LINES = ["Try this one.", "Weapons free.", "Watch this."] as const;

/**
 * His line as your mate is held for his Dodge (Eric, Nov 26: "he's says something like, I'm not I've got one last trick up my sleeve,
 * but something that's not that line"), in his speech box at his opening's `line` step (components/Chandy.tsx). The first is said
 * (Eric's pick, Nov 26); the other two were the options. Each in two sentences, typed in turn (a paced line, `mateLinePauseMs` between):
 * a phone's boss bar shows one at a time, each whole in its two rows (the line in one piece takes three at 320 px and was cut off, the
 * director's still, Nov 26); a computer's box shows the whole line.
 */
export const CHANDY_MATE_LINES = [
  ["Mate? Negative.", "One shot left in the chamber."],
  ["Pinned isn't finished.", "Final protocol: engage."],
  ["Down, not out.", "A sniper always saves one round."],
] as const satisfies readonly (readonly string[])[];
