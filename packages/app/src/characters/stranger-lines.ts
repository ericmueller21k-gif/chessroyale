/**
 * The Stranger's lines (Eric, Nov 27): he's from another world and wants to get home (said plainly, never whining); this world's
 * chess is beneath him, so he's hunting its strongest player, and he can sense someone strong hidden here (never named). Chess is
 * chess everywhere: no line says it's played differently here. Calm, short, unamused.
 *
 * - `entrance`: his challenge as the battle begins; `power`: his twin-tip cast, said as the tips meet; `powerHit`: a square struck.
 * - `ultimateWarn`, `ultimate`: kept short for whatever his rules make his ultimate.
 * - The rest are every boss's beats.
 */
import type { Beat } from "./boss-beats.ts";

export const STRANGER_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["Strange place. Show me your strongest.", "Someone strong lives here. Is it you?", "Passing through. Make it worth it."],
  move: ["Hm.", "Is that all?", "Go on."],
  capture: ["Taken. Next.", "That's the best this world has?", "You left it open."],
  hurt: ["Not bad. For this place.", "Hm. A spark of something.", "A sharper strike than I expected."],
  strike: ["Down.", "Fallen.", "Gone."],
  thinking: ["Even the air is wrong here.", "Something strong hides here.", "My way home is past the best."],
  check: ["Check. I expected more.", "Check. Is this your best?", "Check. Are you hiding anything?"],
  smug: ["Back home, children play better.", "This is the strength of your world?", "Smaller than I feared."],
  rattled: ["Wait. That was real skill.", "So this world has teeth after all.", "My path is blurring. Why?"],
  power: ["Fire, then ice.", "Burn, and freeze.", "Ice first. The fire follows.", "Fire, then ice, and then nothing."],
  powerHit: ["Frozen. Then gone.", "You can't outrun it.", "The ring closes around you."],
  ultimateWarn: ["Enough. Let me show you my world.", "You've earned a look at my world.", "Now you'll see where I come from."],
  ultimate: ["Both blades are for you.", "Two blades. Stand still.", "This ends it.", "Let my blades carry you home."],
  victory: ["Not you, then. I'll keep looking.", "Still not the one I came for.", "You were only a step toward home."],
  defeat: ["So the strength I felt was you.", "Hm. This world isn't so small after all.", "Strange. I wasn't meant to lose here."],
};

/**
 * His line for Gravity Well, as his hands go out over the board (Eric, Dec 10; components/Stranger.tsx): his world's pull, in his voice.
 * Placeholders for Eric, as his others began.
 */
export const STRANGER_WELL_LINES = ["My world pulls harder than yours.", "Closer. All of you.", "The well wants you. Step in."] as const;

/**
 * His lines for Soul Blade (Eric, Dec 13; components/Stranger.tsx): as he lands by his own piece (STRANGER_BLADE_LINES), and as your rook
 * shatters (STRANGER_BLADE_FALL_LINES). Never the same one twice running (soulLine). Placeholders for Eric, as his others began.
 */
export const STRANGER_BLADE_LINES = ["Give me your strength.", "Become part of my blade.", "Your strength is mine now.", "A small price for a sharper blade."] as const;
export const STRANGER_BLADE_FALL_LINES = ["Your rook is gone.", "That trade favors me.", "Your tower crumbles.", "That rook was holding you together."] as const;

/**
 * His line for the Cyclone, as the three pieces fly out of his twister (Eric, Dec 13; components/Stranger.tsx). Placeholders for Eric.
 */
export const STRANGER_CYCLONE_LINES = ["Which one is me?", "Guess well.", "Only one of them is real.", "Find the true one, if you can."] as const;

/**
 * His line when you take a fake (Eric, Dec 13: "he says something like 'not that one', or 'close' ... a couple variations"), as it
 * vanishes in its poof. Which one: the event's pick, from the seed, the same on every screen.
 */
export const STRANGER_POOF_LINES = ["Not that one.", "Close, but no.", "That was only my shadow.", "That was only the wind."] as const;

/**
 * How many times he has met you by this floor (Eric, Dec 13: "every time you see him, he needs to have new lines ... different things for
 * the first 5 times you see him"). He meets you on every tenth floor: floor 10 is the 1st meeting, floor 50 the 5th, and from the 6th on
 * (floors 60 to 90) he uses the 5th set. Returns the index into the sets below (0 to 4).
 */
export function strangerMeeting(floor: number): number {
  return Math.max(0, Math.min(4, Math.floor(floor / 10) - 1));
}

/**
 * His entrance on a Battle Tower floor of his own (Eric, Nov 27: "he walks out and the first thing he says is like 'you must be pretty
 * strong to have gotten this far' or something. And then he says something cool, and then the fight starts"): out of the elevator, the
 * first, then the second, then his blades (town/shops/tower-floor.ts STRANGER_ENTRANCE). The floor room's alone, never a battle's beat.
 * One pair per meeting (strangerMeeting); the first pair is the one from Nov 27.
 */
export const STRANGER_FLOOR_LINES = [
  ["You climbed this far. You must be strong.", "I crossed worlds for a real fight. Be one."],
  ["You again? I was expecting someone else.", "No matter. I learned a new trick since then."],
  ["I was hoping I'd run into you again.", "Show me how much you've grown."],
  ["Back again? You don't give up.", "Good. Neither do I."],
  ["You again. I knew you'd come.", "This time I'm ready for you."],
] as const;

/**
 * His farewell in the floor room the first time he's beaten (Eric, Nov 27: "he would still be there until he stands there and says
 * something like 'I hope you don't think that was my real strength' ... and right before he disappears at the door, he says 'I'm looking
 * forward to our next battle.'"): the first on his mark, the second at the way down (town/shops/tower-floor.ts STRANGER_FAREWELL).
 * One pair per meeting (strangerMeeting), as with the greeting.
 */
export const STRANGER_FAREWELL_LINES = [
  ["Don't think that was my real strength.", "I look forward to our next battle."],
  ["So the first time wasn't luck.", "Next time I won't hold back."],
  ["You keep getting stronger, and so do I.", "Keep climbing. I'll be waiting."],
  ["This is starting to feel personal.", "I'll see you on the next floor."],
  ["You've earned my respect.", "But I'll be stronger the next time we meet."],
] as const;
