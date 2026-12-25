/**
 * What the God King says while he watches the boss battle: a short line now and
 * then in a speech bubble beside him. Each moment of the game is a cue; a cue
 * has a few lines (picked at random, never the same line twice running) and a
 * kind (Eric, Oct 9, 2026: he talked too much, so only critical moments always
 * speak; the numbers are KING_SPEECH in settings.ts):
 * - critical: one opening line, a new danger to your queen or king, a mate
 *   threat, a queen taken either way, his own strikes and moves, his Last
 *   Stand, a boss's power. Always said (but a warning that still holds isn't
 *   repeated on the next move).
 * - remarks on a move (brilliant, good, bad, captures, a check given, the
 *   boss's slips): a low chance, and at most one every few moves.
 * - small talk (idle, the tap-me nudge, winning or losing): rests for several
 *   moves after any line, then gets a little likelier with each quiet move.
 * - reactions (Dec 23): his answer to a boss's power and his cheering, on your turn. champion-reacts.ts decides when; no line of them comes
 *   twice in a battle.
 * Each line then stays up for its time, and takes its turn, by the rule every
 * speaker shares (speech.tsx): a critical line cuts in on a remark or small
 * talk; anything else waits for the line before it.
 */

import { KING_SPEECH, type PowerEventKind } from "@chessroyale/core";
import { championVoice } from "./champion-on.ts";
import { t, type Key } from "./i18n/index.ts";
import { onlyNoise, type ChampionLines } from "./characters/champion-voices.ts";
import { KING_POWER_LINES } from "./characters/king-power-lines.ts";
import { applyMove, blunderCost, inCheck, legalMoves, pieceAt, queenInDanger, toSan, type BlunderCost } from "@chessroyale/chess";
import { CRITICAL, LOW, NORMAL, Voice, type Priority, type Spoken } from "./speech.tsx";
import { KING_VS_RECLUSE } from "./characters/recluse-lines.ts";

/** What a boss's power is to him (champion-reacts.ts, POWER_REACTS). */
export type PowerReact =
  /** No honest move: a piece moved, stolen, painted or hidden, or a move out of turn. */
  | "tricked"
  /** The power took a piece of ours. */
  | "hurt"
  /** Our clock. */
  | "rushed"
  /** Pieces of ours that can't move. */
  | "stuck"
  /** Squares or lines we can't use. */
  | "closed"
  /** Marked or started; it hasn't landed yet. */
  | "aimed"
  /** The boss gained a piece, a shield or strength. */
  | "stronger"
  /** It missed, ended or did little. */
  | "shrugged";
/** Cheering you on: ahead after winning a piece, a run of good moves, his army thin, the end in sight. */
export type CheerCue = "ahead" | "streak" | "thin" | "nearly";
export const REACT_CUES = ["tricked", "hurt", "rushed", "stuck", "closed", "aimed", "stronger", "shrugged", "ahead", "streak", "thin", "nearly"] as const satisfies readonly (PowerReact | CheerCue)[];
export type ReactCue = PowerReact | CheerCue;

export type KingCue =
  | ReactCue
  | "intro"
  | "idle"
  | "nudge"
  | "queenDanger"
  | "inCheck"
  | "greatMove"
  | "goodMove"
  | "badMove"
  | "crowdCapture"
  | "crowdCheck"
  | "bossCapture"
  | "bossBlunder"
  | "staggered"
  | "struck"
  | "kingPlays"
  | "winning"
  | "losing"
  | "spent"
  | "lastStand"
  | "lastWords"
  | "rise"
  | "blizzard"
  | "blizzardKing"
  | "blizzardOne"
  | "thaw"
  | "thawed"
  | "funhouse"
  | "showdown"
  // Moo & Moon's Full Moon (Nov 20).
  | "fullMoon"
  | "fireTile"
  | "mateThreat"
  | "queenLost"
  | "queenWon"
  | "foeIntro"
  | "foeBlocked"
  | "rushAsk"
  | "rushWell"
  // Don Dough's dough landing on the board (Nov 11).
  | "dough"
  // Chandy's Lock-on Shot aimed (Nov 24): at your queen, or at a rook.
  | "shotQueen"
  | "shotRook"
  // A Battle Tower floor's Crystal Ball asked for and refused, or no answer came (solo; the review of #1319): a tap never does nothing.
  | "ballNo";

export const KING_LINES: Record<KingCue, readonly string[]> = {
  // One of these as the battle begins (Eric, Oct 9: one opening line, from a much bigger pool).
  intro: [
    "My blade is yours. Tap me when it counts.",
    "A boss? I've toppled taller towers.",
    "Steel's ready. Say the word.",
    "I'll be watching. Call me if it gets ugly.",
    "Another tyrant on a borrowed throne. Let's take it back.",
    "Stand tall. Kings bow to no beast.",
    "Sixty-four squares, and not one of them is theirs.",
    "Ready the pawns. Glory starts small.",
    "Everyone is afraid at first. Move anyway.",
    "Let's give the bards something to sing about.",
    "Hold the center, and hold your nerve.",
    "My sword remembers every boss it has met.",
    "Courage. I fight beside you.",
    "Every crowd needs a champion. Today, I'm yours.",
    "Think twice, move once. I'll guard the rest.",
    "Light the torches. We march.",
    "Watch your queen. She's worth more than a crown.",
    "The board is set. Let the reckoning begin.",
    "A good opening is half a crown.",
    "I've waited all day for a worthy fight.",
    "Show me the king you can be.",
    "This throne has a squatter. Evict it.",
    "Patience and steel. That's how bosses fall.",
    "Raise your banners. This one ends on our terms.",
  ],
  idle: ["I'm ready when you are.", "My sword grows restless.", "Think like a king.", "Take your time. Not too much.", "I've seen this kind of position before…"],
  nudge: ["Need a hand? Tap me.", "I'm right here if you need me.", "Say the word and I'll strike."],
  queenDanger: ["Your queen is under attack!", "Guard the queen!", "Eyes on your queen. She's in danger!", "They're after your queen. Move her or shield her!"],
  inCheck: ["Your king's in check! Answer it.", "Check! Shield the king.", "Eyes up, your king is under the gun!"],
  greatMove: ["Masterful! Even I'd play that.", "A move worthy of a crown!", "Brilliant. The boss trembles."],
  goodMove: ["Well struck!", "A fine move.", "Now that's a plan.", "Keep that pressure on."],
  badMove: ["Hm. We'll recover.", "Steady… no more gifts.", "That one hurt. Regroup.", "Careful, the boss smells blood."],
  crowdCapture: ["Spoils of war!", "One less piece to worry about.", "Into the bag it goes!"],
  crowdCheck: ["Check! Make it squirm.", "Their king is running. Chase it!", "Keep the pressure on. They're cornered!"],
  bossCapture: ["A loss, not the war.", "It bites back. Stay sharp.", "Avenge that piece!"],
  bossBlunder: ["The boss blundered! Pounce!", "A gift from the enemy. Take it!", "It slipped. Make it pay.", "It's reeling! Want me to finish it?", "A blunder! Find the punishing move."],
  staggered: ["My strike still rings in its ears!", "See? It stumbles.", "It reels. Strike while it's dazed!"],
  struck: ["That'll rattle it.", "That one was for our pawns!", "Feel my steel, tyrant!", "My blade has found its mark."],
  kingPlays: ["Watch and learn.", "Leave this one to me.", "My turn. Watch the board.", "Let me steady this one."],
  winning: ["The tide is ours.", "Victory is close. Don't get careless.", "We have the upper hand. Hold it.", "Every square we take is a step closer."],
  losing: ["Dark days. I'm here if you need me.", "We're behind. A charge might turn it.", "We've taken a hit. Stand firm.", "This stretch is hard. We'll get through it."],
  spent: ["My strength is spent. The rest is yours.", "No charges left. I believe in you.", "Every charge is gone. Battle on.", "The tank is empty. Your moves now."],
  // His Last Stand: one of these in its banner (lastStandLine), his last words as he falls, and his return.
  lastStand: ["Fall back! This blow is mine.", "Not while I stand!", "Fall back! I'll hold them here!", "Go! I'll take it from here."],
  lastWords: ["Finish… it… for me.", "Tell the crown I held the line.", "Go on. The throne is yours to win."],
  rise: ["A god does not stay down.", "Up again. The fight goes on.", "I rise for the last time, and for you."],
  // A boss's powers: after the blizzard (one random piece left free: the queen, the king, or another; Eric, Oct 11),
  // as it thaws (Oct 12: more of ours free next turn, then the ice gone), after the funhouse.
  blizzard: [
    "Looks like our queen withstood the storm!",
    "Frozen solid, all but our queen. She's ready.",
    "Ice everywhere, yet the queen still stands!",
    "That storm couldn't touch our queen.",
  ],
  blizzardKing: ["Frozen solid! Only our king can move, for now.", "The storm spared the king alone. Steady, Majesty.", "Locked in ice. Only the king stirs.", "The king alone is free. Steady now."],
  blizzardOne: ["The storm left us one piece. Make it count!", "All frozen but one, for now. Use it well.", "One of ours broke free of the ice!", "Only one piece moves. The cracked ice goes next."],
  thaw: ["The ice is cracking! More of ours can move.", "A thaw! Our pieces stir again.", "Some of ours are free. The rest soon.", "The ice breaks! Back into battle.", "A thaw! Our ranks return."],
  thawed: ["The ice is gone. To arms, all of you!", "Thawed out! Every piece is ours again.", "The storm has passed. Full strength!"],
  funhouse: ["Upside down? Shake it off!", "That clown played our move! We'll fix it.", "He moved for us? Fine. We'll take it from here.", "Lights and tricks! Hold your ground."],
  // Wrangler's showdown, at its "DRAW!": the crowd must take one of his two or three, and at least one is a trap (the best one only keeps the game about level).
  showdown: ["A duel we must take. Choose the right one!", "At least one duel's a trap. Choose well!", "Our next move is a duel. Pick well!"],
  // Moo & Moon's Full Moon, as its cinematic ends (Eric, Nov 20: "his strength just ... has a massive strength increase ... I can sense
  // like his strength is nearly matching mine ... indicating that it's like clearly so players can know"): he plays his very best now.
  fullMoon: ["His strength surges with the moon! Every move counts now.", "I sense his power nearly matching mine. Be on your guard!", "The moon made him mighty. He plays his very best now!", "Moonlight, hold steady. We'll see it through."],
  // A mate threatened against us (as our move begins), and a queen taken, either way.
  mateThreat: ["Mate is near! Shield the king.", "It threatens mate. Look again!", "Danger at the gate. Guard the king!"],
  queenLost: ["Our queen has fallen. Fight on!", "The queen! She'll be avenged.", "They took the queen. Hold the line."],
  queenWon: ["Their queen falls!", "The tyrant's queen is ours!", "Down goes the queen. Press on!"],
  // The Hidden Boss (characters/recluse-lines.ts, every line of his fight in one table): his opening line in this fight,
  // and his help tried and blocked (it doesn't work against him). From the phase change on he stays greyed in his place
  // and says nothing.
  foeIntro: KING_VS_RECLUSE.intro,
  foeBlocked: KING_VS_RECLUSE.blocked,
  // Grex: the first time a piece of ours steps onto a burning tile (once a match).
  fireTile: [
    "Careful on that tile, don't stand there too long!",
    "That square's burning! Don't linger.",
    "Hot ground! Step off before it flares.",
    "There's fire underfoot. Move soon!",
  ],
  // Don Dough's lump landing on the board (Nov 11): once a drop.
  dough: ["Squash it before it rises!", "Squash it before it grows!", "Press it flat before it rises."],
  // Chandy's Lock-on Shot, as its aim shows (Eric, Nov 24: "the god king should say something about like, you know, move your queen
  // behind safety"). The round follows its target down whatever file it ends on, so the way out is a piece in front of it (his words
  // say so: never "out of the line"). Quiet when no move of yours can put one there.
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "That rifle's on our queen. Get her behind a pawn!", "Lock-on! Block the line to our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "That rifle's on our rook. Get it behind a pawn!", "Lock-on! Block the line to our rook!"],
  // Dash's Scramble Rush (Eric, Nov 6): after his sweep, and the crowd putting enough of the pieces back. Said whether he has
  // fallen or not (his Last Stand spent): the test needs his word.
  rushAsk: ["Put the pieces back where they came from. Hurry!", "Every piece to its own square. Quickly now!", "You saw the board. Set it right, fast!"],
  rushWell: ["Well remembered!", "Every piece home. Well done!", "Sharp eyes! The board is ours again."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball sleeps for now.", "No ball today. Trust the board."],
  // His answers to a boss's powers (Dec 23, champion-reacts.ts). Each has to be true of every power of its kind, and names no boss: a tower
  // floor has several. A power's own line of his is in characters/king-power-lines.ts.
  tricked: [
    "Oh, for the love of me!",
    "A cheap trick. I have seen better.",
    "That was no honest move!",
    "Cheating, in front of a god?",
    "Is anyone reading the rules?",
    "I will remember that insult.",
  ],
  hurt: [
    "I liked that one!",
    "That one will be avenged!",
    "Grr. That was one of mine.",
    "They will answer for that.",
    "The bards will sing of that soldier.",
    "Oh, now I'm angry.",
  ],
  rushed: [
    "Breathe. A god is never late.",
    "Now the clock is a weapon too? Coward.",
    "Hands off our clock!",
    "Let it tick. Play your move.",
    "Haste is for thieves and squires.",
    "Move quickly, and don't panic.",
  ],
  stuck: [
    "Stand firm. This will pass.",
    "We move what we can. Onward!",
    "Nobody told me we could cheat.",
    "I have been stuck in worse places.",
    "Fine. We fight with the rest.",
    "Hold on, brave one. We'll be back.",
  ],
  closed: [
    "Blocked? Then we go around.",
    "I was going to stand there!",
    "Fewer squares, so choose well.",
    "A wall can't stop a good plan.",
    "Whose board is this? Ours!",
    "There is always another road.",
  ],
  aimed: [
    "I do not like the look of that.",
    "I see what you are planning, tyrant.",
    "Trouble is coming. Be ready for it.",
    "Something is brewing. I can smell it.",
    "Keep one eye on that.",
    "They haven't hit us yet.",
  ],
  stronger: [
    "So the tyrant wants more. Good.",
    "More for them? More glory for us.",
    "The higher they climb, the longer the fall.",
    "They grow. So does my temper.",
    "Hmph. I was stronger at breakfast.",
    "Then we strike harder.",
  ],
  shrugged: [
    "Ha! Is that all?",
    "My cape hits harder than that.",
    "All that noise for nothing.",
    "We still stand. Let them worry.",
    "I barely felt a breeze.",
    "It passes. We remain.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We are ahead. Keep it up!",
    "That's the way. Take another!",
    "You fight like a king today.",
    "The scales tip our way.",
    "Good. Now press, and do not rush.",
    "One more like that!",
  ],
  streak: [
    "Move after move, you've got this.",
    "You're in fine form. Keep going!",
    "I could watch this all day.",
    "Steady hands. Keep them steady.",
    "Not one bad move. Keep it up!",
  ],
  thin: [
    "Look how few are left. Keep going!",
    "Their ranks are thin. Press on!",
    "That army is running out of soldiers.",
    "They can't hold much longer.",
    "That throne room is nearly empty.",
  ],
  nearly: [
    "So close now. Finish it well.",
    "I can see the crown from here!",
    "One last push. Stay calm.",
    "The win is near. Stay sharp.",
    "Do not blink now. It's almost won.",
    "I can almost hear the crowd.",
  ],
};

/** The lines he says now: the champion's own (characters/champion-voices.ts), else these. */
export const kingLines = (): ChampionLines => championVoice().lines ?? KING_LINES;

/**
 * Each cue's kind: critical cues always speak; remarks and small talk (`paced`) roll KING_SPEECH.chance. A `lead` always
 * speaks too, but a critical line cuts in on it. A `react` is paced by champion-reacts.ts.
 */
type Kind = "critical" | "lead" | "remark" | "paced" | "info" | "react";
const KIND: Record<KingCue, Kind> = {
  intro: "critical",
  idle: "paced",
  nudge: "paced",
  queenDanger: "critical",
  inCheck: "critical",
  mateThreat: "critical",
  queenLost: "critical",
  queenWon: "critical",
  greatMove: "remark",
  goodMove: "remark",
  badMove: "remark",
  crowdCapture: "remark",
  crowdCheck: "remark",
  bossCapture: "remark",
  bossBlunder: "remark",
  staggered: "remark",
  struck: "critical",
  kingPlays: "critical",
  winning: "paced",
  losing: "paced",
  spent: "info",
  ballNo: "critical",
  lastStand: "critical",
  lastWords: "critical",
  rise: "critical",
  blizzard: "critical",
  blizzardKing: "critical",
  blizzardOne: "critical",
  thaw: "critical",
  thawed: "critical",
  funhouse: "critical",
  showdown: "critical",
  fullMoon: "critical",
  fireTile: "critical",
  foeIntro: "critical",
  foeBlocked: "critical",
  rushAsk: "critical",
  rushWell: "critical",
  dough: "critical",
  shotQueen: "critical",
  shotRook: "critical",
  tricked: "react",
  hurt: "react",
  rushed: "react",
  stuck: "react",
  closed: "react",
  aimed: "react",
  stronger: "react",
  shrugged: "react",
  ahead: "react",
  streak: "react",
  thin: "react",
  nearly: "react",
};

/**
 * Whether each cue tells the player what to do, or why something can't be done. A silly champion's are subtitled with the God King's words
 * (`kingWords`); his other cues are reactions, which need none. A new cue has to be put on one side, for every silly champion at once.
 */
const TEACHING: Record<KingCue, boolean> = {
  nudge: true, queenDanger: true, inCheck: true, mateThreat: true, bossBlunder: true, spent: true, ballNo: true, foeIntro: true,
  foeBlocked: true, blizzard: true, blizzardKing: true, blizzardOne: true, thaw: true, thawed: true, showdown: true,
  fullMoon: true, fireTile: true, dough: true, shotQueen: true, shotRook: true, rushAsk: true,
  intro: false, idle: false, queenLost: false, queenWon: false, greatMove: false, goodMove: false, badMove: false,
  crowdCapture: false, crowdCheck: false, bossCapture: false, staggered: false, struck: false, kingPlays: false, winning: false,
  losing: false, lastStand: false, lastWords: false, rise: false, funhouse: false, rushWell: false,
  tricked: false, hurt: false, rushed: false, stuck: false, closed: false, aimed: false, stronger: false, shrugged: false, ahead: false, streak: false,
  thin: false, nearly: false,
};
export const TEACHES: ReadonlySet<KingCue> = new Set((Object.keys(TEACHING) as KingCue[]).filter((c) => TEACHING[c]));

/** How much each kind of line matters to his voice: critical cuts in; a remark waits its turn ahead of small talk. */
const PRIORITY: Record<Kind, Priority> = { critical: CRITICAL, lead: NORMAL, remark: NORMAL, react: NORMAL, paced: LOW, info: LOW };

/** His voice: one line at a time, each for its time (speech.tsx); his bubble in the dock draws from it (useVoice). */
export const kingVoice = new Voice(false, "sayKing", kingWords);
let lastAt = 0;
let quietMoves = 0;
/** Crowd moves so far, and the move of the last remark. */
let moveNo = 0;
let remarkAt = -Infinity;
/** He has fallen (his Last Stand): silent for the rest of the battle, but for his last words and his return. */
let fallen = false;
export function setKingFallen(on: boolean) {
  fallen = on;
}
export const kingFallen = () => fallen;

/**
 * A power tip's exchange (power-tips.ts) is his word for its moment (Nov 24: no double talk): his other lines are held until his part
 * of it is over, but for those that answer your own call or his fall (`THROUGH_HOLD`). `battle`: a new number at each reset, so a tip
 * is decided once a battle.
 */
let heldUntil = 0;
let battle = 0;
/** His other lines held until `until` (set again as the tip goes on: once his part is said, to the end of its time). */
export function holdKing(until: number) {
  heldUntil = until;
}
export const kingBattle = () => battle;
/** A tip's exchange is under way. */
export const kingHeld = (now = Date.now()) => now < heldUntil;
/** Crowd moves so far this battle (both boards' on two). */
export const kingMoves = () => moveNo;
const THROUGH_HOLD: ReadonlySet<KingCue> = new Set(["struck", "kingPlays", "lastStand", "lastWords", "rise", "rushAsk", "rushWell", "ballNo"]);

/** A small, stable hash (FNV-1a): the same pick on every screen. */
const hash = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The line in his Last Stand's banner: the same on every screen for the same move. */
export function lastStandLine(seed: string): string {
  const lines = kingLines().lastStand;
  return lines[hash(seed) % lines.length]!;
}

const isSilly = () => onlyNoise(championVoice());
/** The longest noise over a subtitle: one row of his bubble on a phone or a computer. */
export const NOISE_CHARS = 16;
/** A silly champion's short noises for `cue`: his lines' opening sentences, as many as `NOISE_CHARS` takes (a line whose first is longer has none). */
export const sillyNoises = (lines: ChampionLines, cue: KingCue): string[] =>
  (lines[cue] ?? []).flatMap((line) => {
    let out = "";
    for (const s of line.match(/\S.*?(?:[.!?…]+(?=\s|$)|$)/gu) ?? []) {
      const next = out ? `${out} ${s}` : s;
      if (next.length > NOISE_CHARS) break;
      out = next;
    }
    return out || [];
  });
/** His shortest noise of all. */
export const shortestNoise = (lines: ChampionLines): string => [...TEACHES].flatMap((c) => sillyNoises(lines, c)).reduce((a, b) => (b.length < a.length ? b : a));

/**
 * What the champion makes of a line said into his voice. A silly champion never speaks English (Eric, Dec 21): a line that isn't one of
 * his own (a power tip's, a Freeze item's, a cue in `TEACHES`) is a short noise of his, the God King's words its subtitle. The noise is
 * from his own lines for that cue, or his nudges for a tip; `short`, his shortest, for where that one doesn't fit (SpeechBox). Every
 * other champion says it as it is.
 */
function kingWords(text: string, key: string): { text: string; sub?: string; short?: string } {
  if (!isSilly() || Object.values(kingLines()).some((lines) => lines.includes(text))) return { text };
  const cue = (Object.keys(KING_LINES) as KingCue[]).find((c) => KING_LINES[c].includes(text));
  const noises = sillyNoises(kingLines(), cue ?? "nudge");
  return { text: noises[(cue ? KING_LINES[cue].indexOf(text) : hash(key)) % noises.length]!, sub: text, short: shortestNoise(kingLines()) };
}
const turns = new Set<string>();

/** A new move for the crowd (`key` names it, so a screen drawn twice counts once): one more quiet move. */
export function kingTurn(key: string) {
  if (turns.has(key)) return;
  turns.add(key);
  if (turns.size > 300) turns.clear();
  quietMoves++;
  moveNo++;
}
const lastLine = new Map<KingCue, string>();
const spoken = new Set<string>();
/** The reactions said this battle: none comes twice. */
const reacted = new Set<string>();

const unsaid = (all: readonly string[] = []) => all.filter((l) => !reacted.has(l));
/** His own lines for one power not said yet this battle. */
const ownLines = (power: PowerEventKind) => unsaid((kingLines() === KING_LINES ? KING_POWER_LINES : championVoice().powers)?.[power]);
export const ownLineLeft = (power: PowerEventKind): boolean => ownLines(power).length > 0;
/** What the champion can still say for a reaction this battle: his own line for the `power`, if he has one, else the kind's; none: a gesture. */
export function reactLines(cue: KingCue, power?: PowerEventKind): string[] {
  const own = power ? ownLines(power) : [];
  return own.length ? own : unsaid(kingLines()[cue]);
}

/**
 * Says a line for `cue` (unless the dice, a recent line or a repeat of `key`
 * say otherwise). `key` names the moment, so a screen drawn twice speaks once.
 * `power`: the power a reaction answers; the champion's own line for it comes before the kind's.
 */
export function kingSay(cue: KingCue, key: string, now = Date.now(), rng: () => number = Math.random, power?: PowerEventKind): string | null {
  // Fallen, he stays silent (Eric, Oct 9: the blizzard's word too), but for his last words and his return.
  // (Dash's Scramble Rush: his word with it, fallen or not.)
  if (fallen && cue !== "lastWords" && cue !== "rise" && cue !== "rushAsk" && cue !== "rushWell") return null;
  // (A power tip's exchange is his word just now.)
  if (now < heldUntil && !THROUGH_HOLD.has(cue)) return null;
  if (spoken.has(key)) return null;
  spoken.add(key);
  if (spoken.size > 300) spoken.clear();
  const kind = KIND[cue];
  if (kind !== "critical" && kind !== "lead" && kind !== "react") {
    if (now - lastAt < KING_SPEECH.quietMs) return null;
    if (kind === "remark" && moveNo - remarkAt < KING_SPEECH.remarkGapMoves) return null;
    const base = KING_SPEECH.chance[cue] ?? 0;
    const chance = kind === "paced" ? Math.min(1, base + KING_SPEECH.perQuietMove * Math.max(0, quietMoves - KING_SPEECH.restMoves)) : base;
    if (rng() >= chance) return null;
  }
  // (A silly champion's line that teaches: the God King's words, which his voice subtitles, `kingWords`.)
  const lines = (TEACHES.has(cue) && isSilly() ? KING_LINES : kingLines())[cue] ?? [];
  const options = kind === "react" ? reactLines(cue, power) : lines.length > 1 ? lines.filter((l) => l !== lastLine.get(cue)) : lines;
  // (A champion with no line for it, or none left this battle.)
  if (!options.length) return null;
  const text = options[Math.floor(rng() * options.length)]!;
  lastLine.set(cue, text);
  if (kind === "react") reacted.add(text);
  kingVoice.say(text, key, PRIORITY[kind], now);
  lastAt = now;
  quietMoves = 0;
  if (kind === "remark" || kind === "react") remarkAt = moveNo;
  return text;
}

/**
 * The line on screen right now, if any, and when it started. Every screen of a
 * turn draws its own God King; they all show the same line from the same moment,
 * so a screen change carries on where the bubble was instead of starting over.
 */
export function kingLine(now = Date.now()): Spoken | null {
  return kingVoice.line(now);
}

/** For tests: forget everything said. */
export function resetKingSpeech() {
  kingVoice.reset();
  fallen = false;
  heldUntil = 0;
  battle++;
  lastAt = 0;
  quietMoves = 0;
  moveNo = 0;
  remarkAt = -Infinity;
  lastLine.clear();
  spoken.clear();
  reacted.clear();
  turns.clear();
}

/**
 * The God King's word on the crowd's move once it lands: the boss's queen taken (always), how good it was (points lost
 * against the best move; praise only from the game's move KING_SPEECH.praiseFromMove), a check, a capture.
 */
export function crowdMoveCues(fen: string, played: string, loss: number | null): { cue: KingCue; key: string }[] {
  const key = `crowd-${fen}`;
  const out: { cue: KingCue; key: string }[] = [];
  const took = pieceAt(fen, played.slice(2, 4));
  if (took?.type === "q") out.push({ cue: "queenWon", key });
  if (loss !== null && loss >= 12) out.push({ cue: "badMove", key });
  if (inCheck(applyMove(fen, played))) out.push({ cue: "crowdCheck", key });
  if (took) out.push({ cue: "crowdCapture", key });
  // (No praise in a game's first moves: KING_SPEECH.praiseFromMove, the move's number in the game.)
  const praise = loss !== null && moveNumber(fen) >= KING_SPEECH.praiseFromMove;
  if (praise && loss <= 1) out.push({ cue: "greatMove", key });
  else if (praise && loss <= 4) out.push({ cue: "goodMove", key });
  return out;
}

/** The number of the move about to be played in `fen` (its full-move field: 1 for either side's first move). */
export const moveNumber = (fen: string): number => Number(fen.split(" ")[5]) || 1;

/** The side to move in `fen` (the crowd, as its move begins) is threatened with mate in one: if it passed, the other side could mate. */
export function mateThreatened(fen: string): boolean {
  if (inCheck(fen)) return false;
  const parts = fen.split(" ");
  // The same position with the other side to move (no en passant): can it mate at once?
  const passed = [parts[0], parts[1] === "w" ? "b" : "w", parts[2], "-", "0", parts[5] ?? "1"].join(" ");
  try {
    return legalMoves(passed).some((m) => {
      const after = applyMove(passed, m);
      return inCheck(after) && legalMoves(after).length === 0;
    });
  } catch {
    return false;
  }
}

/**
 * What he might say as the crowd's move begins (the play screen), most important first: his strike, a new danger
 * (your queen attacked, your king in check, a mate threatened: each only when it wasn't so at the crowd's last move,
 * `prevFen`), his opening line, out of charges, how it's going, the nudge, small talk. `ours`: the crowd's chances.
 */
export function turnCues(s: { fen: string; side: "w" | "b"; charges: number; ply: number; ours?: number; struckAt?: number; prevFen?: string; noHelp?: boolean; reacts?: boolean }): { cue: KingCue; key: string }[] {
  const { fen, side, prevFen } = s;
  const out: { cue: KingCue; key: string }[] = [];
  if (s.struckAt) out.push({ cue: "struck", key: `struck-${s.struckAt}` });
  if (queenInDanger(fen, side) && !(prevFen && queenInDanger(prevFen, side))) out.push({ cue: "queenDanger", key: `queen-${fen}` });
  if (inCheck(fen) && !(prevFen && inCheck(prevFen))) out.push({ cue: "inCheck", key: `check-${fen}` });
  if (mateThreatened(fen) && !(prevFen && mateThreatened(prevFen))) out.push({ cue: "mateThreat", key: `mate-${fen}` });
  // (A boss his help doesn't work against, the Hidden Boss: his own opening line, and nothing about calling him.)
  out.push({ cue: s.noHelp ? "foeIntro" : "intro", key: "intro" });
  if (s.charges <= 0 && !s.noHelp) out.push({ cue: "spent", key: "spent" });
  // (He's about to react this turn, champion-reacts.ts: no small talk before it.)
  if (s.reacts) return out;
  if (s.ours !== undefined) {
    if (s.ours >= 0.85) out.push({ cue: "winning", key: `winning-${fen}` });
    else if (s.ours <= 0.15 && !s.noHelp) out.push({ cue: "losing", key: `losing-${fen}` });
  }
  if (s.charges > 0 && s.ply >= 6 && !s.noHelp) out.push({ cue: "nudge", key: `nudge-${Math.floor(s.ply / 12)}` });
  out.push({ cue: "idle", key: `idle-${fen}` });
  return out;
}

/** His word on the boss's move: your queen taken (always; its banner plays too), then his strike's effect, a capture. */
export function bossMoveCues(fen: string, move: { captured?: string | null; staggered?: boolean }): { cue: KingCue; key: string }[] {
  const key = `boss-${fen}`;
  const out: { cue: KingCue; key: string }[] = [];
  if (move.captured === "q") out.push({ cue: "queenLost", key });
  if (move.staggered) out.push({ cue: "staggered", key });
  if (move.captured && move.captured !== "q") out.push({ cue: "bossCapture", key });
  return out;
}

/** The Last Stand's record, as far as the words need it. */
export interface StandFacts {
  move: string;
  reply?: string;
  mateIn?: number;
  before?: number;
  after?: number;
}

type Taken = Extract<BlunderCost, { kind: "piece" }>["piece"];
const LOSES: Record<Taken, Key> = { n: "boss.blunderLoses.n", b: "boss.blunderLoses.b", r: "boss.blunderLoses.r", q: "boss.blunderLoses.q" };
const WINS: Record<Taken, Key> = { n: "boss.replyWins.n", b: "boss.replyWins.b", r: "boss.replyWins.r", q: "boss.replyWins.q" };
const pct = (x: number) => Math.round(x * 100);
/** The crowd's chances before and after the blunder, in percent, if known. */
export const chancesOf = (s: StandFacts): { from: number; to: number } | null => (s.before !== undefined && s.after !== undefined ? { from: pct(s.before), to: pct(s.after) } : null);

/** What the blunder cost (from the boss's best reply and any mate it allows), for the words below. */
export function standCost(fen: string, s: StandFacts): BlunderCost {
  return blunderCost(fen, s.move, s.reply, s.mateIn);
}

/**
 * The Last Stand's warning and results card, in plain words instead of numbers: "loses your knight", "allows
 * mate", or (the boss's reply wins nothing a player could name) "your chances 52% → 9%".
 */
export function blunderWords(fen: string, s: StandFacts): string {
  const c = standCost(fen, s);
  if (c.kind === "piece") return t(LOSES[c.piece]);
  if (c.kind === "mate") return t("boss.blunderMate");
  const chances = chancesOf(s);
  return chances ? t("boss.blunderChances", chances) : t("boss.blunderAway");
}

/** The crowd's chances before and after the blunder ("52% → 9%"), if known. */
export function chancesWords(s: StandFacts): string | null {
  const chances = chancesOf(s);
  return chances && t("boss.chancesChange", chances);
}

/** The boss's best reply to the blunder (SAN) and what it wins: "wins your knight", "checkmate", "mate in 3" or nothing. */
export function replyWords(fen: string, s: StandFacts): { san: string; note: string } | null {
  if (!s.reply) return null;
  const after = applyMove(fen, s.move);
  let san: string;
  try {
    san = toSan(after, s.reply);
  } catch {
    return null;
  }
  const c = standCost(fen, s);
  const note = c.kind === "piece" ? t(WINS[c.piece]) : c.kind === "mate" ? (c.in === 1 ? t("boss.replyCheckmate") : t("boss.replyMateIn", { n: c.in })) : "";
  return { san, note };
}

/** "Move 7: Nb5??" (or "Move 7: …Nb5??" for Black): the blunder as the results card names it. */
export function blunderLabel(fen: string, move: string): string {
  const [, side, , , , full] = fen.split(" ");
  return t("boss.blunderMove", { n: full ?? "1", move: `${side === "b" ? "…" : ""}${toSan(fen, move)}` });
}

export const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
