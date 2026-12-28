/**
 * What a boss character does, from the match state every player shares (the board, its history, the boss's last
 * move, the result): which animation plays, which loop it settles into, and the odd taunt. Everything here is a pure
 * function of that shared state, so online every player sees the same animation and the same line at the same
 * moment (but the entrance's line: said.ts), with nothing added to the protocol. Lines are picked by a hash of the moment (its key), not at random.
 */
import { called } from "./called.ts";
import { notTwice, onceFor } from "./said.ts";
import { fenAtPly, inCheck, type Base } from "@chessroyale/chess";

/**
 * The moments a boss reacts to. The last five are its powers (see power-art.ts): `power` its passive firing (a pie
 * thrown, a piece frozen, a tile set alight), `powerHit` the passive's payoff landing later (Grex: a piece burnt up
 * on its tile), `ultimateWarn` the one-turn warning, `ultimate` the ultimate itself, `ultimateHit` its payoff landing
 * later (Grex: the Roman candle's fireballs coming down). `bossBeat` doesn't produce those: the power rules say when
 * they happen; a kit names their animations and lines.
 */
export type Beat =
  | "entrance"
  | "idle"
  | "thinking"
  | "move"
  | "capture"
  | "hurt"
  | "check"
  | "smug"
  | "rattled"
  | "defeat"
  | "victory"
  | "strike"
  | "power"
  | "powerHit"
  | "ultimateWarn"
  | "ultimate"
  | "ultimateHit"
  // Hollow's (the Darkness boss): his first cover of the dark, claiming the dark side, a piece found or missed in his
  // test, the lights coming back.
  | "darkFirst"
  | "claim"
  | "found"
  | "missed"
  | "lightsBack"
  // Lights out's verdict as the lights come back (Eric, Oct 10): the crowd held the light, or he moves twice.
  | "lightsFind"
  | "lightsHeld"
  | "lightsFailed"
  // Hollow's taunt on a misplay (a wrong move into the dark, alone or in a crowd; Nov 5), at random, never the same twice running.
  | "misplay"
  // Big Boy's snack before move 1 (the crowd's pawn, eaten); his tower (Nov 18) at 3, 6 and 9 blocks, wobbling at 10, toppled by
  // your piece, and falling by itself.
  | "snack"
  | "stack3"
  | "stack6"
  | "stack9"
  | "wobble"
  | "toppleYours"
  | "toppleHis"
  // Sawyer's split pawn after his first move (that pawn sawn in two).
  | "split"
  // Sawyer's Saw Swap (Nov 20): his line as its moment begins, while he thinks (its animation is his `power`, the saw coming down).
  | "sawSwap"
  // Wrangler's long pull (his first move), the drag standing in for the test trigger's showdown, and his meter full
  // (Eric, Oct 13: "I've got you in my sights.", then his ready loop until he fires).
  | "pull"
  | "tug"
  | "ready"
  // Chub & Chirp's Carrot Patch race: a carrot he pulls, one you pull, his spin on 3 or 4 carrots, on 1 or 2, on none,
  // and his fifth carrot (the battle is his).
  | "carrotHis"
  | "carrotYours"
  | "spinBig"
  | "spinSmall"
  | "spinEmpty"
  | "carrotsAll"
  // Chub & Chirp's Pawn Bounce (Nov 22): your double-pushed pawn knocked back a square, before his move.
  | "pawnBounce"
  // Chub & Chirp's Turf (Nov 27): his hop-around (Chirp claims a square), and Double hop (his second move).
  | "turfHop"
  | "doubleHop"
  // Smudgy's hidden rook revealed by his move (the rules' moment `unmask`; not `strike`, the boss's periodic strike on a
  // piece), and the crowd taking it.
  | "camoStrike"
  | "rookTaken"
  // Moo & Moon's: the Moon filling up (a quarter, a half and three quarters of his ultimate's meter), the flurry of five
  // beams, and the daze after the Full Moon.
  | "wax"
  | "flurry"
  | "dazed"
  // Puddles', the hippo gardener's: the opening five seeds tossed, one seed (every 30 s), the watering's reactions (a piece grew,
  // a queen grew, nothing came up) and a killer plant that ate one of his own pieces.
  | "plantMany"
  | "plant"
  | "cheer"
  | "bigCheer"
  | "shrug"
  | "ownEaten"
  // Babur's, the circus tiger's: a new balloon on his pump, and a balloon popped (a landing's reactions are `cheer` and `bigCheer`).
  | "place"
  | "wince"
  // Bramble's: the net closing on what stepped in his comb (he's wild), himself again after the bite, and a comb nobody touched dried up.
  | "caught"
  | "sorry"
  | "dryUp"
  // Folio's: a marked piece folded, and its Revision (its Draft's mark is `power`, the Crease's warning `ultimateWarn`).
  | "fold"
  // Ginger's Super Freeze (Nov 18): his line as its moment begins, while he thinks.
  | "superFreeze"
  | "revision"
  // Timber's: a Gnaw with none of your pawns to eat (his drop is `power`, its landing `cheer` or `bigCheer`; the Gnaw `ultimate`).
  | "gnawNone"
  // Dash's: your time ran out (the timeout move played for you), his jab (his Clock Slap is `power`, Time Scramble `ultimate`).
  | "flag"
  // Don Dough's: your piece squashed his dough, a pawn of yours bouncing off gold (his drop is `power`, a rise `cheer` or `bigCheer`,
  // Gold Plate `ultimate`).
  | "squashed"
  | "clink"
  // A boss's attack on a king (its kit's `kingAttack`): the God King in his Last Stand, the crowd's king at its mate.
  | "kingAttack"
  // The same, said to a champion who is no king, where fewer than three of its own lines fit (`toChampion`).
  | "championAttack";
/** The loops it rests in between moments (`ready`: Wrangler's, his meter full). */
export type Loop = "idle" | "thinking" | "smug" | "rattled" | "defeat" | "victory" | "ready";

/** Where the battle is: the boss's entrance, the crowd's move, the boss thinking, its move, its strike, the end. */
/** Where the battle is. `timeUp`: lost on time, a boss's scene for it playing before the result (the Abominable Snowman's blizzard). */
export type Stage = "loading" | "intro" | "crowd" | "thinking" | "bossMove" | "strike" | "timeUp" | "over";

export interface BeatState {
  stage: Stage;
  fen: string;
  history: readonly string[];
  /** Where the position changed between moves (a piece Grex's fire destroyed): replays play from there. */
  bases?: readonly Base[];
  crowdSide: "w" | "b";
  lastMove: { captured?: string } | null;
  result?: "crowd" | "boss" | "draw" | null;
  victim?: string | null;
  /**
   * The board as the crowd sees it (Smudgy's hidden rook a pawn: camo.ts), for everything the character reads off a
   * position (its material, a check): his mood is never a tell. Default: the position as it is.
   */
  seen?: (fen: string) => string;
  /**
   * Wrangler's meter is full and he's waiting to fire (its fill, the same for everyone: his powers' `ready`): his line
   * once, then his ready loop where he'd rest in his mood.
   */
  ready?: number | null;
}

export interface BeatLines {
  /** A few short lines per moment, and the chance (0-1) a moment gets one at all. */
  lines: Partial<Record<Beat, readonly string[]>>;
  chance: Partial<Record<Beat, number>>;
}

export interface BeatResult {
  /** The animation to play once (or the loop itself, when nothing happened). */
  anim: Beat;
  /** The loop to settle into afterwards. */
  loop: Loop;
  /** The moment, the same for every player: an animation plays once per key, and the line is picked from it. */
  key: string;
  /**
   * Whether the moment may have a line (its chance still decides, by the key). The line itself is picked only where it will be said,
   * `beatLine` in BossCharacter's say effect: a quiet move or a running figure picking it unsaid would move "the line it said last"
   * (said.ts `notTwice`) to a line nobody heard. Review of #1509, Dec 18.
   */
  talks: boolean;
  /**
   * The figure's animation for it when its kit picks one from the moment (BossKit.animOf: the Stranger's slash by the move, his block
   * for a piece of his taken); undefined: the kit's `anims` for the beat, else the beat's own name.
   */
  shot?: string;
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
/** Material on the board for one side (pawns 1, minor pieces 3, rooks 5, queens 9). */
export function material(fen: string, side: "w" | "b"): number {
  let total = 0;
  for (const c of fen.split(" ")[0]!) {
    const v = VALUE[c.toLowerCase()];
    if (v && (c === c.toUpperCase()) === (side === "w")) total += v;
  }
  return total;
}

/**
 * The boss's mood from the material on the board, its lead in pawns: smug 3 or more ahead, rattled 3 or more
 * behind. (Material, not the engine's eval: every device computes its own eval, a moment apart and not always
 * the same, while the board is shared exactly.)
 */
export function mood(fen: string, crowdSide: "w" | "b"): "idle" | "smug" | "rattled" {
  const lead = material(fen, crowdSide === "w" ? "b" : "w") - material(fen, crowdSide);
  return lead >= 3 ? "smug" : lead <= -3 ? "rattled" : "idle";
}

/** FNV-1a: a small, stable hash of a string. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const toOthers = new WeakMap<readonly string[], Partial<Record<"majesty" | "other", readonly string[]>>>();
/**
 * What a boss says as it attacks the champion in play in the Last Stand: only the God King is called king, and only he and the God Queen
 * majesty (called.ts). For another, its lines without those words, and its `championAttack` where that leaves fewer than three.
 * The same list each time (said.ts `notTwice` remembers by it).
 */
function toChampion(cfg: BeatLines): readonly string[] | undefined {
  const all = cfg.lines.kingAttack;
  const who = called();
  if (!all || who === "king") return all;
  let made = toOthers.get(all);
  if (!made) toOthers.set(all, (made = {}));
  const fit = all.filter((l) => !(who === "majesty" ? /\bking\b/i : /\b(king|majesty)\b/i).test(l));
  return (made[who] ??= fit.length < 3 ? [...fit, ...(cfg.lines.championAttack ?? [])] : fit);
}

/** The line for a moment, or none: the key decides both whether it speaks and which line, the same everywhere (its entrance: of the lines not yet said this visit, characters/said.ts). */
export function pickLine(cfg: BeatLines, beat: Beat, key: string): string | null {
  // (KingAttack.tsx's key: `laststand:` is the champion's Last Stand; at a mate, `mate:`, the line is to the king piece and stays.)
  const lines = beat === "kingAttack" && key.startsWith("laststand:") ? toChampion(cfg) : cfg.lines[beat];
  if (!lines?.length) return null;
  const h = hash(key);
  if ((h % 1000) / 1000 >= (cfg.chance[beat] ?? 0)) return null;
  // (Its entrance: a line not yet said this visit, in the town, its building or the select stage, picked once for the moment; all
  // said, the one said longest ago, so a battle never starts silent. Eric, Dec 5: "he should only say that once". characters/said.ts.)
  if (beat === "entrance") return onceFor(`${key}|${lines[0]}`, lines, (left) => left[(h >>> 10) % left.length]!, true);
  // (Any other beat: by the moment's key, but never the line this beat said last. Eric, Dec 13. characters/said.ts `notTwice`.)
  return notTwice(lines, `${beat}|${key}`, h >>> 10);
}

/** A beat's line, or none: picked (and remembered as the one its moment said last) only when it will be said. */
export const beatLine = (cfg: BeatLines, beat: Pick<BeatResult, "anim" | "key" | "talks">): string | null => (beat.talks ? pickLine(cfg, beat.anim, beat.key) : null);

/** The position before the last move (or null at the start). */
function before(history: readonly string[], back = 1, bases?: readonly Base[]): string | null {
  return history.length >= back ? fenAtPly(history, history.length - back, bases) : null;
}

/** The battle's end: his defeat on your win, his victory on your loss, his smug look then his rest on a draw (no line). One source for the
 *  beat and for the result screen's room for the figures it shows (ResultDuo, `resultFigures`). */
export function overBeat(r: "crowd" | "boss" | "draw"): { anim: Beat; loop: Loop; key: string; line: boolean } {
  return r === "crowd" ? { anim: "defeat", loop: "defeat", key: "over:crowd", line: true } : r === "boss" ? { anim: "victory", loop: "victory", key: "over:boss", line: true } : { anim: "smug", loop: "idle", key: "over:draw", line: false };
}

export function bossBeat(cfg: BeatLines, s: BeatState): BeatResult {
  const ply = s.history.length;
  const bossSide = s.crowdSide === "w" ? "b" : "w";
  const see = s.seen ?? ((f: string) => f);
  const fen = see(s.fen);
  const now = mood(fen, s.crowdSide);
  const out = (anim: Beat, loop: Loop, key: string, talks = true): BeatResult => ({ anim, loop, key, talks });
  // (Lost on time, his scene playing (the Abominable Snowman's blizzard): his ultimate's roar, then his victory's loop; its line is the
  // scene's own (SnowmanTimeUp.tsx), so none here. His victory's beat and line come with the result after it.)
  if (s.stage === "timeUp") return out("ultimate", "victory", "timeUp", false);
  if (s.stage === "over" || s.result) {
    const o = overBeat(s.result ?? "draw");
    return out(o.anim, o.loop, o.key, o.line);
  }
  // (Its brain loading, before the intro: at rest, no line.)
  if (s.stage === "loading") return out("idle", "idle", "loading", false);
  if (s.stage === "intro") return out("entrance", "idle", `intro:${ply}`);
  if (s.stage === "strike") return out("strike", now, `strike:${ply}:${s.victim ?? ""}`);
  if (s.stage === "thinking") {
    // The crowd just moved: did it take one of the boss's pieces? (Not when the board has just gone back past it: Folio's
    // Revision crossed out its own move and the crowd's, a base that goes back, `from`; the board it compares would be its move's,
    // a promotion of its own crossed out reading as a piece it lost.)
    const rewound = !!s.bases?.some((b) => b.ply === ply && b.from !== undefined);
    const prev = rewound ? null : before(s.history, 1, s.bases);
    const took = prev !== null && material(fen, bossSide) < material(see(prev), bossSide);
    return took ? out("hurt", "thinking", `hurt:${ply}`) : out("thinking", "thinking", `think:${ply}`);
  }
  const ready = s.ready !== undefined && s.ready !== null;
  if (s.stage === "bossMove") {
    const anim: Beat = inCheck(fen) ? "check" : s.lastMove?.captured ? "capture" : "move";
    return out(anim, ready ? "ready" : now, `${anim}:${ply}`);
  }
  // (Wrangler's meter full: his line once a fill, his ready loop until he fires.)
  if (ready) return out("ready", "ready", `ready:${s.ready}`);
  // The crowd's move: the boss's mood. It says something only when the mood has just changed.
  const prev = before(s.history, 2, s.bases);
  const changed = now !== "idle" && (prev === null || mood(see(prev), s.crowdSide) !== now);
  return out(now, now, `mood:${now}:${ply}`, changed);
}
