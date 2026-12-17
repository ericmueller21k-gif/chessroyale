/**
 * Dash's lines (Nov 3; docs/decisions/2026-11-03-dash.md): a lanky, cocky cheetah who tries way too hard to talk like the
 * younger crowd (Eric, Nov 3: "Yo, this game is chopped, bro", broski, cuz) and doesn't quite pull it off; a sneaker
 * hustler, always eyeing your shoes. Friendly-cocky, never mean. The director's draft (Nov 3, Eric liked the direction) merged
 * with the art session's (scripts/boss-art/out/blitz-lines-draft.md on claude/boss-art), two or three a moment, short enough
 * for the bubble. His name is always Dash.
 *
 * - `power`: his Clock Slap (the rules' `slap`: a capture of his stole your time); `capture`: his capture as it lands (a short
 *   one, seldom: his slap's line comes as your turn begins).
 * - `ultimateWarn`: Time Scramble's warning; `ultimate`: Time Scramble (`scramble`); `flag`: your time ran out, the timeout move
 *   played for you (`flag`).
 * - `thinking`: he never thinks (his moves come at once): what he says while you do.
 * - The rest are every boss's beats.
 */
import type { Beat } from "./boss-beats.ts";

export const DASH_LINES: Partial<Record<Beat, readonly string[]>> = {
  entrance: ["Yo yo yo! Dash in the building, fam!", "Sup, cuz. Ready to get cooked?", "Bet. Let's run it, broski."],
  move: ["Speed, baby.", "Too easy, bro.", "Ayo, what size? Asking for a friend."],
  capture: ["That piece? Chopped. Fully chopped.", "Sheesh!", "Bye bye, piece. Lowkey tragic."],
  power: ["Yoink! That time's mine now, cuz.", "Sheesh! Clock slap, baby!", "W in the chat. W on my clock.", "Clock's mine, fam. Hands off."],
  hurt: ["Yo, that's lowkey rude.", "Okay, okay. W for you, cuz. Small W.", "Oof, that one hurt my feelings, bro."],
  strike: ["Yoink!", "Too slow, cuz!", "Quick smack, cuz. Stay mad."],
  thinking: ["Bro, I already know my move. No cap.", "Clock's ticking, broski. Tick tock.", "Yo, where'd you cop those kicks, broski?"],
  check: ["Check, broski. It's giving… checkmate.", "Check! Bussin. Is that the word?", "Check, cuz. Getting you out of here."],
  smug: ["Chopped, bro. Chopped.", "Main character? Kinda, yeah.", "Real quick: you wanna try these on?"],
  rattled: ["Not sweating. It's just humid.", "Deadass did not see that coming.", "Okay, that's not chill, bro."],
  ultimateWarn: ["Speed run, broski! Let's gooo!", "Lace up, cuz. This is gonna be quick.", "Clock's about to get real short."],
  // (No seconds named: since Nov 26 the first Time Scramble is 5 s a move, the second 3 s; the banner says which.)
  ultimate: ["Short clock, cuz. Skrrt!", "Tick tock, my guy. Tick tock.", "Skrrt! Clock's ticking, bro.", "Hold up, watch the fast lane!"],
  flag: ["Too slow, cuz! I picked one for you.", "No cap, you need Cheetahs.", "Bro moved like he's in flip-flops."],
  victory: ["Too fast, bro! Built different!", "W! Big W! Hashtag no cap.", "W in the chat. Shoes are 20% off, broski."],
  defeat: ["GG, cuz. Lowkey you're goated.", "I'm cooked. Bro, I'm so cooked.", "Fam, I'm bronze in this game now."],
  // His attack on a king (the God King's Last Stand after your blunder, and his mate).
  kingAttack: ["Too slow, my guy! Swipe, swipe, swipe!", "Blunder tax, broski. Paid in full.", "Zoom zoom! That one's on you, cuz."],
};

/**
 * Dash v2's and v3's clock lines (Eric, Nov 6 and Nov 7; docs/decisions/2026-11-06-dash-v2.md, 2026-11-07-dash-clock.md), in his voice:
 * - `DASH_FIT_LINES`: the clock multi-hit (every 4 or 5 of his moves, 5 quick smacks): always a line, a quirk about the clock
 *   (Eric's: "bet you had one of these"; how fast he is; he just loves that clock);
 * - `DASH_POPOFF_LINES`: the pop-off's first beat (3 smacks): "I gotta pop off for a second, bro";
 * - `DASH_LOVE_LINES`: the pop-off's second beat (10 fast smacks): he says again how much he loves that clock.
 * - his Scramble Rush: its warning a turn ahead (`warn`, with RAGE!, "Next turn: Scramble Rush"; Eric, Nov 6: "hope you were
 *   watching"), as the sweep ends (`done`), a piece put down one square off (`close`) or further (`far`), and the crowd too few
 *   back, as he moves again (`fail`). The God King's are his (godKing.ts: rushAsk, rushWell).
 * Every line is at most DASH_LINE_MAX characters (the 2-row bubble; the longest of the old lines is 45; dash-clock.test.ts).
 */
export const DASH_LINE_MAX = 48;
export const DASH_FIT_LINES: readonly string[] = [
  "Nothing beats that click. I love this clock.",
  "Best sound in the world, bro.",
  "Click click! Sorry, it's a whole vibe.",
  "My guy, listen to that. Pure music.",
  "Can't help it, cuz. This clock is my therapy.",
  "Bet you had one of these, cuz.",
  "Bet you never owned a clock this cool.",
  "Ask me how fast my clock is. Go on.",
  "Bet you can't hit it like that, broski.",
  "Smack, smack, smack. Pure clock energy.",
  "One hand on the clock. Speed is a lifestyle.",
  "Every move gets a smack. That's the rule.",
  "Clock check! Still bussin, still fast.",
  "Tick tock, tap tap. Respect the clock.",
  "Bro, these buttons are so satisfying.",
];
export const DASH_POPOFF_LINES: readonly string[] = [
  "Gotta pop off for a sec, bro.",
  "Hold up, I gotta pop off for a sec.",
  "Scuse me, broski. I gotta pop off real quick.",
];
export const DASH_LOVE_LINES: readonly string[] = [
  "Nothing beats this clock. Nothing, bro.",
  "I love this clock so much, cuz.",
  "Real talk, this clock is my best friend.",
];
export const DASH_RUSH_LINES = {
  warn: ["Hope you were watching.", "Eyes on the board, bro. Trust me.", "Take a good look, cuz. Real good.", "Memorize it, my guy. No cap."],
  done: ["Hope I wasn't too quick for you.", "Blink and you missed it, broski.", "Too fast? My bad, cuz. Not really."],
  close: ["Close, but not quite!", "So close, cuz! Almost had you.", "Right there, but not quite, bro."],
  far: ["Not even close.", "Way off, my guy.", "Not even in the same zip code."],
  fail: ["Guess I'll move again. Clearly you weren't paying attention.", "My turn again, bro. Rules are rules.", "Nah, that's not it. I'll take another one, cuz."],
} as const;

/**
 * His stall skit (Eric, Nov 17; placeholders for Eric): `slam`, slamming his clock 20 s into your move (a fast-talking cheetah who
 * hates waiting); `brag`, as his fake second move lands (how slow you are, he can't wait); `jk`, laughing as he takes it back.
 * One of each a skit, from the battle's start and the move (the same on every screen).
 */
export const DASH_STALL_LINES = {
  slam: ["Bro, I've aged three years. MOVE!", "Cuz, I could've played ten games by now!", "Fam, my fur's going gray over here. Hurry up!"],
  brag: ["Too slow, broski! I'm just gonna go again.", "You snooze, you lose, fam. My move. Again.", "Can't wait all day, cuz. I'll take your turn."],
  jk: ["Nahh, jk bro! Put it back, put it back.", "Nahh, I'm playin', fam! Your move.", "Jk, jk! Bro, your FACE though."],
} as const;

/**
 * His "Hang on" (Eric, Nov 26, his words; the second pop-off's place): one line a beat, in order: as he starts (your piece goes
 * back), as he goes super fast, near the end, and as he gives your time back (Eric's "Sorry about that, bro, I'll give you your
 * time back", shortened to fit the two-row bubble: DASH_LINE_MAX).
 */
export const DASH_HANG_ON_LINES = {
  start: ["Hang on, one second.", "Hold up, bro. Be right back.", "One sec, cuz. Don't move."],
  cheetah: ["Time for cheetah speed!", "Cheetah mode, activate!", "Watch me go, fam!"],
  almost: ["Almost done, bro.", "Nearly there, cuz.", "Last few seconds, bro."],
  sorry: ["Sorry about that, bro. Here's your time back.", "My bad, cuz. Your time's back.", "Ugh, my fault. Clock's yours again."],
} as const;

/** His lying-down clock tap (Eric, Nov 17): a bored line as he lies down by your clock (placeholders for Eric). */
export const DASH_TAP_LINES: readonly string[] = ["Take your time. I'll just lie here.", "Wake me up when you move, bro.", "Comfy down here, cuz. No rush. Kinda rush."];
/** His clock tap, your move in before he was down (Eric, Nov 17: "simply have him say something like 'ayy homie relax it's a just a joke'"; placeholder). */
export const DASH_TAP_JOKE_LINES: readonly string[] = ["Ayy homie, relax, it's just a joke.", "Ha, relax, cuz. Just messing.", "Ayy homie, chill. Kidding, fam."];
/** His clock tap, still no move DASH_TAP.boredMs after he lay down (Eric, Nov 17: "bro I'm not moving till you do"; placeholder). */
export const DASH_TAP_BORED_LINES: readonly string[] = ["Bro, I'm not moving till you do.", "Zzz… oh, you're back? Move, bro.", "Still waiting here, cuz. Tick tock."];

/** How often each moment speaks: every boss's beats, his slap, his scramble and your flag always. */
export const DASH_CHANCE: Partial<Record<Beat, number>> = {
  entrance: 1,
  move: 0.12,
  capture: 0.25,
  check: 0.75,
  hurt: 0.6,
  thinking: 0.3,
  smug: 0.8,
  rattled: 0.8,
  defeat: 1,
  victory: 1,
  strike: 0.8,
  power: 1,
  ultimateWarn: 1,
  ultimate: 1,
  flag: 1,
  kingAttack: 1,
};
