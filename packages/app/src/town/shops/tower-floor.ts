/**
 * The Battle Tower's floor room as a flow (PR 11b, Eric, Nov 19: "you walk into the battle tower, you talk to the clerk, you start a
 * match. After the round ends, it's like a victory or defeat screen ... And then it takes you back. And then you stand there and wait
 * in the room. And then the next, you go up whatever the elevator, you go to the next floor and then you continue on."). Pure: where
 * everyone stands, and when, as the floor's bosses come out of the elevator one after another and walk to their marks; the scene
 * (tower-scene.ts) draws it and the town (Town.tsx) walks you. Tested in packages/app/test/tower-floor.test.ts.
 */
import { CHALLENGE_FEEL } from "./challenge.ts";
import { t } from "../../i18n/index.ts";

/** Squares (a square's middle on its whole number): the room is 10 x 10, its battle circle's middle between columns and rows 4 and 5. */
export interface At {
  readonly c: number;
  readonly r: number;
}

export const TOWER_FLOOR_FEEL = {
  /** Just inside the way in this long (the room's fade-in, then a beat) before you walk to your mark (the challenge's). */
  insideMs: CHALLENGE_FEEL.insideMs,
  /** A square's walk, yours and the bosses' (the challenge's slow walk). */
  stepMs: CHALLENGE_FEEL.walkStepMs,
  /** The last half square onto your mark's middle (the challenge's). */
  settleMs: CHALLENGE_FEEL.settleMs,
  /** The first boss steps out of the elevator this long after you start walking; each next one this much later. */
  firstMs: 300,
  gapMs: 800,
  /** A boss shows in the elevator's doorway over this long (ms) as he steps out. */
  showMs: 250,
  /** The doors open this long before the first boss steps out, and close this long after the last one is clear of them. */
  doorsMs: 300,
  /** Everyone on their marks: this long, then the pieces come up on the board over `boardMs`, then held `holdMs` before the match. */
  beatMs: 400,
  boardMs: 450,
  holdMs: 600,
  /** Into the board (the town's own zoom on a door, on the room's canvas), then black, then the match. */
  zoomMs: 650,
  zoom: 2.4,
  /** A party's floor whose others aren't in yet: the zoom held this long, then back out to the whole room until they are. */
  zoomHoldMs: 600,
  /** That wait this long: a line in the room's corner says who it's for. */
  waitWordsMs: 2000,
  /**
   * The floor arrow to the next door (Eric, Nov 21: "a little like 3D blinking arrow ... right on the floor, right in front of the door"):
   * one blink this long (ms), dimmed to `arrowLow` and nudged `arrowNudge` squares toward the door at its middle; `arrowLen` squares long,
   * its head `arrowHead` wide and `arrowHeadLen` long, its shaft `arrowShaft` wide; its slab `arrowLift` squares thick.
   */
  arrowBlinkMs: 1000,
  arrowLow: 0.3,
  arrowNudge: 0.12,
  arrowLen: 1.3,
  arrowHead: 1.1,
  arrowHeadLen: 0.6,
  arrowShaft: 0.44,
  arrowLift: 0.16,
} as const;

/**
 * A boss's own entrance on a floor that is his alone (the Stranger's, every tenth floor; Eric, Nov 27: "he needs to come out of the
 * elevator still, and he should have a little special, like, 10-second thing where he walks out and the first thing he says is like
 * 'you must be pretty strong to have gotten this far' ... And then he says something cool, and then the fight starts ... he could draw
 * his blades right when the fight starts"), about 10 s from the room's first frame: he walks out slower than a floor's bosses do
 * (`stepMs` a square), stands a beat (`beatMs`), says his first line (`readMs` each, `gapMs` between), then his second, draws his
 * blades (`drawMs`, his own draw animation's length) and holds them (`readyMs`) as the pieces come up; then the match.
 */
export const STRANGER_ENTRANCE = { stepMs: 620, beatMs: 350, readMs: 3000, gapMs: 250, drawMs: 560, readyMs: 900 } as const;
/** The boss whose own entrance a floor plays: the Stranger on a floor of his alone; null: the floor's usual walk-in. */
export const ownEntrance = (bosses: readonly string[]): "stranger" | null => (bosses.length === 1 && bosses[0] === "stranger" ? "stranger" : null);

/**
 * His farewell (Eric, Nov 27: "when you beat the Stranger for the first time and it goes back to the lobby, I want him to still be there
 * ... until he stands there and says something like 'I hope you don't think that was my real strength', and then pauses for a second,
 * and then as he turns and walks out ... he goes down the other way, the way we exit, and right before he disappears at the door, he
 * says 'I'm looking forward to our next battle.'"), from the floor room's first frame, about 10 s: on the boss's mark from the start,
 * his first line (`leadMs` in, up `sayMs`), a beat (`beatMs`), he turns (`turnMs`: his figure flipped, as a turn), then walks round the
 * table's east side (`FAREWELL_PATH`, `stepMs` a square) to just inside the way down, says his second line as he gets there
 * (`ahead` before), and steps out through it, fading, over the line's last `outMs`. Reduced motion: he stands on his mark, says both
 * lines (`stillGapMs` between) and fades. Its lines: characters/stranger-lines.ts STRANGER_FAREWELL_LINES.
 */
export const STRANGER_FAREWELL = { leadMs: 500, sayMs: 2500, beatMs: 1000, turnMs: 250, stepMs: 380, ahead: 400, outMs: 700, stillGapMs: 600 } as const;
/**
 * His way out (squares): from the boss's mark round the table's east side (column 6.3: his figure whole in a phone's view), past your mark,
 * to where he says his last line, as near the way down as a phone shows him whole (its view ends about row 8.1); then a step on toward it
 * (`FAREWELL_OUT`), fading out as he takes it, gone before the view's edge.
 */
export const FAREWELL_PATH: readonly At[] = [
  { c: 4.5, r: 2.0 },
  { c: 6.3, r: 2.6 },
  { c: 6.3, r: 6.6 },
  { c: 5.3, r: 7.9 },
];
export const FAREWELL_OUT: At = { c: 5.05, r: 8.1 };
const PATH_LEN = FAREWELL_PATH.slice(1).reduce((n, p, i) => n + Math.hypot(p.c - FAREWELL_PATH[i]!.c, p.r - FAREWELL_PATH[i]!.r), 0);

/** His farewell's beats (ms from its start): each line from, to; the turn; the walk; the end (gone). */
export interface FarewellTimes {
  say: readonly (readonly [from: number, to: number])[];
  turn: number;
  walk: number;
  door: number;
  out: number;
  end: number;
}
export function farewellTimes(still: boolean, E = STRANGER_FAREWELL): FarewellTimes {
  const first = [E.leadMs, E.leadMs + E.sayMs] as const;
  if (still) {
    const from = first[1] + E.stillGapMs;
    const end = from + E.sayMs;
    return { say: [first, [from, end]], turn: end, walk: end, door: end, out: end - E.outMs, end };
  }
  const turn = first[1] + E.beatMs;
  const walk = turn + E.turnMs;
  const door = walk + PATH_LEN * E.stepMs;
  const from = door - E.ahead;
  const end = from + E.sayMs;
  return { say: [first, [from, end]], turn, walk, door, out: end - E.outMs, end };
}

/** What `whileShown` needs of the page (the document; a test's stand-in). */
export interface Shown {
  readonly hidden: boolean;
  addEventListener(type: "visibilitychange", f: () => void): void;
  removeEventListener(type: "visibilitychange", f: () => void): void;
}
/**
 * A scene that must be seen to its end (his farewell: the server clears it only once it has played, the review of #1079): `play` starts it
 * from its start and answers how to stop it. Played only while the page shows: hidden (another app, another tab), it stops; shown again,
 * it plays again from the start (a timer that runs on behind a hidden tab never ends it unseen). Answers how to stop watching (and it).
 */
export function whileShown(page: Shown, play: () => () => void): () => void {
  let stop: (() => void) | null = null;
  const look = () => {
    stop?.();
    stop = page.hidden ? null : play();
  };
  page.addEventListener("visibilitychange", look);
  look();
  return () => {
    page.removeEventListener("visibilitychange", look);
    stop?.();
    stop = null;
  };
}

/** Him at `t` ms into his farewell: where (squares), how much shows (fading out at the door), walking, his turn (1 facing as before, -1 turned), his line up (null: none). */
export interface FarewellNow extends BossNow {
  face: number;
  line: number | null;
}
export function farewellAt(t: number, times: FarewellTimes, out: FarewellNow): FarewellNow {
  const line = times.say.findIndex(([from, to]) => t >= from && t < to);
  out.line = line < 0 ? null : line;
  out.a = t >= times.end ? 0 : t > times.out ? 1 - (t - times.out) / (times.end - times.out) : 1;
  out.walking = false;
  const m = FAREWELL_PATH[0]!;
  // (Reduced motion: on his mark throughout.)
  if (times.walk >= times.end) return Object.assign(out, { c: m.c, r: m.r, face: 1 });
  out.face = t < times.turn ? 1 : t >= times.walk ? -1 : Math.cos((Math.PI * (t - times.turn)) / (times.walk - times.turn));
  if (t < times.walk) return Object.assign(out, { c: m.c, r: m.r });
  if (t >= times.out) {
    // (Out through the way down as the line ends.)
    const d = FAREWELL_PATH[FAREWELL_PATH.length - 1]!;
    const u = Math.min(1, (t - times.out) / (times.end - times.out));
    return Object.assign(out, { c: d.c + (FAREWELL_OUT.c - d.c) * u, r: d.r + (FAREWELL_OUT.r - d.r) * u, walking: u < 1 });
  }
  let left = Math.min(PATH_LEN, (t - times.walk) / STRANGER_FAREWELL.stepMs);
  out.walking = left < PATH_LEN;
  for (let i = 1; i < FAREWELL_PATH.length; i++) {
    const a = FAREWELL_PATH[i - 1]!;
    const b = FAREWELL_PATH[i]!;
    const len = Math.hypot(b.c - a.c, b.r - a.r);
    if (left <= len || i === FAREWELL_PATH.length - 1) {
      const u = Math.min(1, left / len);
      return Object.assign(out, { c: a.c + (b.c - a.c) * u, r: a.r + (b.r - a.r) * u });
    }
    left -= len;
  }
  return out;
}

/** The table: on the battle circle's middle. */
export const FLOOR_TABLE: At = { c: 4.5, r: 4.5 };
/** Your mark (south of the table, facing it, as a challenge's "facing" layout): the square you walk to, and the half square on. */
export const FLOOR_YOU = { sq: { c: 4, r: 7 }, at: { c: 4.5, r: 7 } } as const;
/** Where a boss shows: in the elevator's doorway (the back wall's columns 4-5), just out of its doors. */
export const FLOOR_DOOR: At = { c: 4.5, r: 0.7 };

/** The bosses' marks on the far side of the table, in their turn order (1, 2 or 3, spread across it). */
export function bossMarks(n: number): At[] {
  if (n <= 1) return [{ c: 4.5, r: 2.0 }];
  if (n === 2)
    return [
      { c: 3.3, r: 2.2 },
      { c: 5.7, r: 2.2 },
    ];
  return [
    { c: 2.6, r: 2.6 },
    { c: 4.5, r: 2.0 },
    { c: 6.4, r: 2.6 },
  ];
}

/**
 * A party's others' marks (Nov 20: "everyone's pawn walks in in seat order"): round your side of the table, in the order they walk in
 * (seat order), and where they come in (the way in, below). None is nearer the camera than you: a computer's view ends at your row
 * (Dec 30: at rows 7.35 and 8.3 two were cut at the feet there, and the third wasn't in sight). East of you only out past his farewell's
 * way (`FAREWELL_PATH`), so the Stranger never walks through anyone.
 */
export const MATE_MARKS: readonly At[] = [
  { c: 3.2, r: 7.0 },
  { c: 1.9, r: 6.4 },
  { c: 7.1, r: 6.4 },
];
export const FLOOR_IN: At = { c: 4.5, r: 9.4 };

/** When each part of a floor's walk-in happens (ms from the room's first frame), for `n` bosses. Reduced motion: everyone on their marks. */
export interface FloorTimes {
  /** You start walking to your mark (and you're on it, settled). */
  youGo: number;
  youOn: number;
  /** Each boss steps out, and is on his mark. */
  bossGo: number[];
  bossOn: number[];
  /** The elevator's doors open and close round the bosses' coming out (open: `doorsOpen` <= t < `doorsShut`). */
  doorsOpen: number;
  doorsShut: number;
  /** The pieces start coming up on the board; the match starts (the zoom into the board). */
  board: number;
  go: number;
  /** A party's others (Nov 20): each starts walking in after you, one after another, and is on their mark. */
  mateGo: number[];
  mateOn: number[];
  /** A boss's own entrance (STRANGER_ENTRANCE): each of his lines from, to; his blades drawn from `draw`. None: the usual walk-in. */
  entrance?: { say: (readonly [from: number, to: number])[]; draw: number };
}

const dist = (a: At, b: At) => Math.hypot(a.c - b.c, a.r - b.r);

/** The floor's walk-in times: `youSteps`, the squares you walk from the way in to your mark. */
export function floorTimes(n: number, youSteps: number, still: boolean, F = TOWER_FLOOR_FEEL, mates = 0, own: "stranger" | null = null): FloorTimes {
  const marks = bossMarks(n);
  const them = MATE_MARKS.slice(0, Math.max(0, Math.min(mates, MATE_MARKS.length)));
  if (still) {
    // (Reduced motion: nobody walks; everyone stands on their marks as the room shows, and the pieces come up.)
    const board = F.insideMs;
    return { youGo: 0, youOn: 0, bossGo: marks.map(() => 0), bossOn: marks.map(() => 0), doorsOpen: 0, doorsShut: 0, board, go: board + F.boardMs + F.holdMs, mateGo: them.map(() => 0), mateOn: them.map(() => 0) };
  }
  const youGo = F.insideMs;
  const youOn = youGo + youSteps * F.stepMs + F.settleMs;
  const bossGo = marks.map((_, i) => youGo + F.firstMs + i * F.gapMs);
  const E = STRANGER_ENTRANCE;
  const bossOn = marks.map((m, i) => bossGo[i]! + dist(FLOOR_DOOR, m) * (own ? E.stepMs : F.stepMs));
  const doorsOpen = bossGo[0]! - F.doorsMs;
  // (Clear of the doors: a square out.)
  const doorsShut = bossGo[bossGo.length - 1]! + (own ? E.stepMs : F.stepMs) + F.doorsMs;
  // (Your party in after you, in seat order, one a step apart: Nov 20.)
  const mateGo = them.map((_, i) => youGo + (i + 1) * F.stepMs);
  const mateOn = them.map((m, i) => mateGo[i]! + dist(FLOOR_IN, m) * F.stepMs);
  const on = Math.max(youOn, ...bossOn, ...mateOn);
  if (own) {
    // (His two lines, one after the other, from everyone on their marks; then his blades as the pieces come up, and the match.)
    const first = on + E.beatMs;
    const second = first + E.readMs + E.gapMs;
    const draw = second + E.readMs + E.gapMs;
    return { youGo, youOn, bossGo, bossOn, doorsOpen, doorsShut, board: draw, go: draw + Math.max(E.drawMs + E.readyMs, F.boardMs + F.holdMs), mateGo, mateOn, entrance: { say: [[first, first + E.readMs], [second, second + E.readMs]], draw } };
  }
  const board = on + F.beatMs;
  return { youGo, youOn, bossGo, bossOn, doorsOpen, doorsShut, board, go: board + F.boardMs + F.holdMs, mateGo, mateOn };
}

/**
 * Party member `i` (of the others, in seat order) at `t` ms: below the way in until they set off, walking straight to their mark, then on
 * it. `times` null (back from a match, or reduced motion): on their mark.
 */
export function mateAt(i: number, times: FloorTimes | null, t: number, out: BossNow): BossNow {
  const m = MATE_MARKS[i] ?? MATE_MARKS[0]!;
  const go = times?.mateGo[i];
  const on = times?.mateOn[i];
  if (go === undefined || on === undefined || on <= go || t >= on) return Object.assign(out, { c: m.c, r: m.r, a: 1, walking: false });
  if (t < go) return Object.assign(out, { c: FLOOR_IN.c, r: FLOOR_IN.r, a: 0, walking: false });
  const u = (t - go) / (on - go);
  return Object.assign(out, { c: FLOOR_IN.c + (m.c - FLOOR_IN.c) * u, r: FLOOR_IN.r + (m.r - FLOOR_IN.r) * u, a: 1, walking: true });
}

/** A boss now: where he stands (squares), how much of him shows (0-1: stepping out of the doorway), whether he's walking. */
export interface BossNow {
  c: number;
  r: number;
  a: number;
  walking: boolean;
}

/** Boss `i` of `n` at `t` ms (the floor's times): in the doorway, walking straight to his mark, then on it. Before he steps out: unseen. */
export function bossAt(i: number, n: number, t: number, times: FloorTimes, out: BossNow, F = TOWER_FLOOR_FEEL): BossNow {
  const m = bossMarks(n)[i]!;
  const go = times.bossGo[i]!;
  const on = times.bossOn[i]!;
  if (on <= go || t >= on) return Object.assign(out, { c: m.c, r: m.r, a: 1, walking: false });
  if (t < go) return Object.assign(out, { c: FLOOR_DOOR.c, r: FLOOR_DOOR.r, a: 0, walking: false });
  const u = (t - go) / (on - go);
  return Object.assign(out, { c: FLOOR_DOOR.c + (m.c - FLOOR_DOOR.c) * u, r: FLOOR_DOOR.r + (m.r - FLOOR_DOOR.r) * u, a: Math.min(1, (t - go) / F.showMs), walking: true });
}

/** How far the pieces have come up on the board at `t` (0-1). */
export const piecesAt = (t: number, times: FloorTimes, F = TOWER_FLOOR_FEEL): number => Math.max(0, Math.min(1, (t - times.board) / F.boardMs));

/**
 * The floor room's state (the town's): `fight`, the floor's bosses walking in to a match; `won`, back after a floor the climb goes on from
 * (a win, or a loss, draw or counted leave with a life spent: Nov 20), the elevator open to the next floor; `out`, back after the run ended
 * (a loss with no life left, or the top), the elevator shut: down to the lobby.
 */
export type FloorMode = "fight" | "won" | "out";

/**
 * The floor arrow (Nov 21): after a floor, on the floor right in front of the door you go through next, pointing at it: the elevator, up
 * to the next floor (`won`), or the way down to the lobby (`out`: the run over, the elevator shut). Its middle (squares) and which way it
 * points along the rows (-1 north, to the back wall; 1 south). None during a fight. Gone as you go through: the room goes with you.
 */
export interface FloorArrow {
  readonly to: "top" | "front";
  readonly c: number;
  readonly r: number;
  readonly dir: -1 | 1;
}
const ARROW_UP: FloorArrow = { to: "top", c: 4.5, r: 1.3, dir: -1 };
const ARROW_DOWN: FloorArrow = { to: "front", c: 4.5, r: 7.8, dir: 1 };
export const floorArrow = (mode: FloorMode): FloorArrow | null => (mode === "won" ? ARROW_UP : mode === "out" ? ARROW_DOWN : null);
/** The arrow's blink at `t` ms (from the room's first frame): how opaque it is, and how far (squares) it's nudged toward the door. Into `out`. */
export function arrowBlink(t: number, still: boolean, out: { a: number; nudge: number }, F = TOWER_FLOOR_FEEL): { a: number; nudge: number } {
  // (Reduced motion: held, full.)
  const u = still ? 0 : 0.5 - 0.5 * Math.cos((2 * Math.PI * Math.max(0, t)) / F.arrowBlinkMs);
  out.a = 1 - (1 - F.arrowLow) * u;
  out.nudge = F.arrowNudge * u;
  return out;
}

/** Under the floor room's ways out while his farewell plays (greyed until he's gone: Nov 30). */
export const BYE_WAIT = "tower.byeWait";
/** The elevator's card in the floor room: up to the next floor once a floor's won; shut otherwise (greyed, nothing hidden). */
export function upWords(mode: FloorMode, floor: number): { word: string; on: boolean; note: string | null } {
  if (mode === "won") return { word: t("tower.upTo", { floor: floor + 1 }), on: true, note: null };
  return { word: t("tower.up"), on: false, note: t(mode === "out" ? "tower.runOver" : "tower.winFirst") };
}
