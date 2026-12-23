/**
 * The champion reacts to the boss battle (Eric, Dec 23: "there should always be a few lines that like follow up with it … just being like
 * frustrated … after you've like kind of captured a piece and like you're starting to win, … positive reinforcement";
 * docs/decisions/2026-12-23-champions-react.md): an answer to each of a boss's powers, and cheering as you get closer to a win.
 *
 * - **Few kinds.** `POWER_REACTS` says what each power moment is to him (`PowerReact`); a new power without an entry doesn't compile. A
 *   power with a cue of its own (`"own"`: the blizzard, the showdown…) keeps it, and its turn has no other answer.
 * - **When.** The boss's screen notes his moments (`notePowers`); the champion answers on your turn, once the boss has said his line
 *   (`useChampionReacts`, in Play.tsx): never over a warning, a tip, a line of his own or the last seconds of your clock. An answer that
 *   can't come in time is dropped, but the clock's (`rushed`), which waits for a turn that has the time.
 * - **Cheering** (`cheerFor`): you win a piece and are ahead, a run of good moves, his army thin, the end in sight. The steps only go up.
 * - **Words or a gesture** (`Gesture`): a power's first use and every ultimate are always answered, any other use about every other time
 *   and mostly without words. A line never comes twice in a battle.
 * - **Pace:** KING_SPEECH.react in settings.ts. Fallen, he does neither.
 */
import { useEffect, useMemo } from "preact/hooks";
import { KING_SPEECH, type PowerEventKind } from "@chessroyale/core";
import { inCheck, materialOf, queenInDanger, sideToMove } from "@chessroyale/chess";
import { partOf } from "./boss-side.ts";
import type { BossView, GameView } from "./game.ts";
import type { Moment } from "./components/PowerParts.tsx";
import { REACT_CUES, crowdMoveCues, kingBattle, kingFallen, kingHeld, kingMoves, kingSay, kingTurn, kingVoice, mateThreatened, moveNumber, reactLines, type CheerCue, type PowerReact, type ReactCue } from "./godKing.ts";
import { gestureNow, type Gesture } from "./king-gesture.ts";
import { bossVoice } from "./speech.tsx";
import { testParams } from "./test-switches.ts";
import { tutorialOpen } from "./tutorial/open.ts";

/** What tells a moment that landed from one that did little. */
type Facts = Pick<Moment, "kind" | "square" | "squares" | "fizzled" | "missed" | "empty" | "shape" | "by" | "prize">;
/** `"own"`: it has a cue of its own (Boss.tsx, DashRush.tsx). Null: nothing to answer (said why beside it). */
type Answer = PowerReact | "own" | null;

/** Every power moment, and what it is to the champion. */
export const POWER_REACTS: Readonly<Record<PowerEventKind, Answer | ((m: Facts, boss?: BossView | null) => Answer)>> = {
  // (The ultimate it warns of is answered as it comes.)
  warn: null,
  rushWarn: null,
  // Ginger
  freeze: "stuck",
  superFreeze: "stuck",
  blizzard: "own",
  thaw: "own",
  // Boingo
  pie: "closed",
  funhouse: "own",
  spin: "tricked",
  stackResult: (m) => (m.square ? "hurt" : "shrugged"),
  // Grex
  spark: "aimed",
  candle: "aimed",
  fireball: "closed",
  fireproof: "stronger",
  // Hollow
  dark: "tricked",
  darkBlock: "tricked",
  extra: "tricked",
  // Big Boy
  block: "closed",
  stack: "closed",
  topple: "shrugged",
  bounce: "tricked",
  // Sawyer
  split: "stronger",
  cut: "closed",
  boardsaw: "tricked",
  sawSwap: "tricked",
  // Wrangler
  pull: "tricked",
  drag: "tricked",
  showdown: "own",
  // The Hidden Boss
  bullet: "rushed",
  bulletPlus: null, // (Time added to your clock.)
  // Alfil
  tusks: "aimed",
  fuse: "stronger",
  slam: "stuck",
  land: "shrugged",
  // Chub & Chirp
  hop: "tricked",
  pawnBounce: "tricked",
  turfHop: "tricked",
  doubleHop: "tricked",
  carrots: "aimed",
  carrot: (m) => (m.by === "crowd" ? "shrugged" : "stronger"),
  carrotSpin: (m) => (m.prize?.length ? "stronger" : "shrugged"),
  carrotWin: null, // (The battle is over.)
  // Smudgy
  camouflage: "tricked",
  unmask: "tricked",
  rookTaken: "shrugged",
  repaint: "tricked",
  // Moo & Moon
  moonbeam: "stuck",
  flurry: "stuck",
  fullMoon: "own",
  dazed: "shrugged",
  // Puddles
  plantMany: "aimed",
  plant: null, // (On his real-time meter, over anyone's turn.)
  water: null, // (His reaction to it, next, says how it went.)
  cheer: "stronger",
  bigCheer: "stronger",
  shrug: "shrugged",
  // Babur
  place: "aimed",
  balloonLand: "stronger",
  pop: "shrugged",
  balloonCheer: null, // (His reactions to the two above.)
  balloonBigCheer: null,
  wince: null,
  hoops: "closed",
  hoopsOut: "shrugged",
  // Folio
  draft: "aimed",
  fold: "stuck",
  creaseWarn: "aimed",
  crease: "closed",
  creaseEnd: "shrugged",
  revision: "tricked",
  // Timber
  build: "stronger",
  gnaw: (m) => (m.square ? "hurt" : "shrugged"),
  // Dash
  slap: "rushed",
  scramble: "rushed",
  flag: "rushed",
  clockFit: "rushed",
  popOff: "rushed",
  popOffFast: null, // (The second beats of the same skits.)
  hangOn: "rushed",
  hangOnFast: null,
  hangOnAlmost: null,
  hangOnSorry: null,
  rushExtra: "tricked",
  // Don Dough
  doughDrop: "own",
  doughRise: "stronger",
  doughSquash: "shrugged",
  goldPlate: "stronger",
  openingTalk: null, // (Talk, no power.)
  // Chandy
  lockOn: "aimed",
  upgrade: "stronger",
  scatterShot: "closed",
  beam: "closed",
  shields: "stronger",
  rapidFire: "stuck",
  queenAim: "own",
  queenShot: (m) => (m.fizzled?.length ? "shrugged" : "hurt"),
  dodge: null, // (His own scene, with the voices hushed.)
  dodgeWin: null,
  // Birdie
  trainSignal: (m) => (m.empty ? "shrugged" : "aimed"),
  trainSmash: (m) => (m.missed || m.empty || m.fizzled?.length ? "shrugged" : "hurt"),
  trainWin: null,
  birdieFall: "stronger",
  // The Stranger
  frostfire: "stuck",
  frostfireBurn: (m) => (m.shape && !m.fizzled?.length ? "hurt" : "shrugged"),
  finisher: "hurt",
  storm: "aimed",
  stormIce: (m) => (m.squares?.length ? "stuck" : "shrugged"),
  stormFire: (m) => (m.squares?.length ? "aimed" : "shrugged"),
  stormBurn: (_m, boss) => (boss?.powers?.stranger?.scorch?.burnt.some((x) => !x.spared) ? "hurt" : "shrugged"),
  gravity: "tricked",
  soulblade: "hurt",
  cyclone: "tricked",
  cyclonePoof: "shrugged",
  cycloneGone: "shrugged",
  // Santa and the Abominable Snowman
  sleigh: (m) => (m.empty ? "shrugged" : "stronger"),
  hats: null, // (On from the first move.)
  snowball: "stuck",
  avalanche: (m) => (m.squares?.length ? "stuck" : "shrugged"),
  // The Battle Tower's items are yours.
  item: null,
  dice: null,
  diceCast: null,
};

/** The ultimates (and what a watering brought): every one is answered, however often it comes. */
const ULTIMATES: ReadonlySet<PowerEventKind> = new Set([
  "superFreeze", "stackResult", "candle", "extra", "bounce", "boardsaw", "slam", "carrots", "repaint", "flurry", "cheer", "bigCheer", "shrug", "hoops",
  "crease", "gnaw", "scramble", "goldPlate", "birdieFall", "storm", "gravity", "soulblade", "sleigh", "avalanche", "bullet",
]);

/** What a power's moment is to the champion (`boss`: who cast it). */
export const reactTo = (m: Facts, boss?: BossView | null): Answer => {
  const a = POWER_REACTS[m.kind];
  return typeof a === "function" ? a(m, boss) : (a ?? null);
};

/** Several powers in one turn: an ultimate, else the first of these, is the one he answers. */
const RANK: readonly PowerReact[] = ["hurt", "tricked", "rushed", "stuck", "closed", "stronger", "aimed", "shrugged"];
const rankOf = (p: { cue: PowerReact; power: PowerEventKind }) => (ULTIMATES.has(p.power) ? -1 : RANK.indexOf(p.cue));
/** What he does in place of words: his sword raised, his sword pointed at them, or a wince. */
const GESTURE: Readonly<Record<ReactCue, Gesture>> = {
  tricked: "wince", hurt: "wince", rushed: "wince", stuck: "wince", closed: "wince", aimed: "point", stronger: "point", shrugged: "fist", ahead: "fist", streak: "fist", thin: "fist", nearly: "fist",
};
/** The steps to a win, in order. */
const STEPS: readonly CheerCue[] = ["ahead", "thin", "nearly"];

/** A power's answer waiting for your turn: from the crowd move `turn` of its own match (two boards have one each). */
interface Pending {
  match: object;
  turn: number;
  cue: PowerReact;
  power: PowerEventKind;
}
/** One turn's reaction, decided as the turn begins. */
export interface Plan {
  cue: ReactCue;
  words: boolean;
  /** The power it answers, and the one the God King may have his own line for. */
  answers?: PowerEventKind;
  power?: PowerEventKind;
}

/** This battle so far. */
const fresh = () => ({
  battle: kingBattle(),
  pending: null as Pending | null,
  /** The turn a power's own cue speaks for, and when each match's boss's turn began. */
  owned: "",
  began: { match: null as object | null, turn: -1, at: 0 },
  /** The powers he has answered: each one's first use is always answered. */
  answered: new Set<PowerEventKind>(),
  lines: 0,
  gestures: 0,
  /** The crowd move of the last reaction. */
  at: -Infinity,
  /** Cheering: the highest step said, the good moves running (and the last one counted), the runs cheered, a piece won and not yet cheered. */
  step: -1,
  run: 0,
  counted: "",
  runs: 0,
  won: -Infinity,
  his: new WeakMap<object, number>(),
  plans: new Map<string, { plan: Plan | null; done: boolean }>(),
});
let state: ReturnType<typeof fresh> | null = null;
const battleNow = () => (state?.battle === kingBattle() ? state : (state = fresh()));

/** The boss's screen: his turn has begun, with the moments it shows now (called again as they change). */
export function notePowers(match: object, boss: BossView, moments: readonly Moment[], now = Date.now()) {
  const s = battleNow();
  const turn = boss.crowdMoves;
  if (s.began.match !== match || s.began.turn !== turn) s.began = { match, turn, at: now };
  for (const m of moments) {
    const cue = reactTo(m, partOf(boss, m.boss));
    if (cue === "own") s.owned = `${turn}`;
    else if (cue && (s.pending?.match !== match || s.pending.turn !== turn || rankOf({ cue, power: m.kind }) < rankOf(s.pending))) s.pending = { match, turn, cue, power: m.kind };
  }
}

/** Your move landed, `loss` points off the best (null: not known): the run of good moves goes on, or starts over (no praise in a game's first moves: `praiseFromMove`). */
export function noteMove(fen: string, loss: number | null) {
  const s = battleNow();
  if (s.counted === fen) return;
  s.counted = fen;
  s.run = loss !== null && loss <= KING_SPEECH.react.goodLoss && moveNumber(fen) >= KING_SPEECH.praiseFromMove ? s.run + 1 : 0;
}

/** Alone, with no reveal: his word on your move as it lands. */
export function sayMove(fen: string, played: string, loss: number | null) {
  noteMove(fen, loss);
  for (const c of crowdMoveCues(fen, played, loss)) if (kingSay(c.cue, c.key)) break;
}

/** How close you are to winning, as your turn begins (`ours`: your chances, if known). */
function cheerFor(s: ReturnType<typeof fresh>, match: object, fen: string, ours: number | undefined): CheerCue | null {
  const R = KING_SPEECH.react;
  // (`?cheer=thin`, a test switch: that cheer from your second move, whatever the board says.)
  const asked = testParams().get("cheer") as CheerCue | null;
  if (asked && REACT_CUES.includes(asked)) return kingMoves() > 1 ? asked : null;
  const side = sideToMove(fen);
  const his = materialOf(fen, side === "w" ? "b" : "w");
  const lead = materialOf(fen, side) - his;
  const before = s.his.get(match);
  s.his.set(match, his);
  if (before !== undefined && before - his >= R.wonPiece) s.won = kingMoves();
  if (ours !== undefined && ours < R.cheerFrom) return null;
  const step = his <= R.nearlyLeft && lead >= R.nearlyLead ? 2 : his <= R.thinLeft && lead >= R.thinLead ? 1 : lead >= R.aheadLead && kingMoves() - s.won <= 1 ? 0 : -1;
  // (A step once, the last one again after a while: a won ending can be long.)
  if (step > s.step || (step === 2 && s.step === 2 && kingMoves() - s.at >= R.nearlyAgainMoves)) return STEPS[step]!;
  if (step === 0 && s.step === 0) return "ahead";
  return s.run >= R.streak && s.runs < R.streaksMax && s.step < 2 ? "streak" : null;
}

/**
 * The reaction for the turn that begins in `fen` (the same answer however often it's asked): the power's answer first, else cheering.
 * A power's first use and every ultimate are always answered: in words, or with a gesture soon after another reaction or once the
 * battle's lines are used up. Any other use about every other time, mostly with a gesture. None in a turn with danger on your board.
 */
export function planReact(match: object, turn: number, fen: string, ours: number | undefined, rng: () => number = Math.random): Plan | null {
  const s = battleNow();
  const had = s.plans.get(fen);
  if (had) return had.done ? null : had.plan;
  kingTurn(fen);
  const R = KING_SPEECH.react;
  const cheer = cheerFor(s, match, fen, ours);
  const p = s.pending;
  // (A power's answer is for the turn after it; the clock's waits a few, as Time Scramble's own turns have no time for one.)
  const live = p?.match === match && turn - p.turn <= (p.cue === "rushed" ? R.rushedWaitMoves : 0) ? p : null;
  const soon = kingMoves() - s.at < R.gapMoves;
  const first = !!live && !s.answered.has(live.power);
  const must = first || (!!live && ULTIMATES.has(live.power));
  const answer = live && (must || (!soon && rng() < R.repeatChance)) ? live : null;
  if (live && !answer) s.pending = null;
  const cue = answer?.cue ?? (live || soon ? null : cheer);
  const danger = () => inCheck(fen) || queenInDanger(fen, sideToMove(fen)) || mateThreatened(fen);
  let plan: Plan | null = null;
  if (cue && s.owned !== `${turn}` && !kingFallen() && !danger()) {
    const step = STEPS.indexOf(cue as CheerCue);
    const fresh = answer ? first : cue === "streak" ? !s.runs : step > s.step;
    // (His own line for a power is about it landing: a miss gets one of its kind's.)
    const power = answer && !(cue === "shrugged" && typeof POWER_REACTS[answer.power] === "function") ? answer.power : undefined;
    const words = !soon && reactLines(cue, power).length > 0 && s.lines < R.linesMax && (fresh || rng() < R.repeatWords);
    if (words || must || s.gestures < R.gesturesMax) plan = { cue, words, ...(answer ? { answers: answer.power, power } : {}) };
  }
  s.plans.set(fen, { plan, done: false });
  return plan;
}

/** He reacts now: his line, or the gesture. */
export function doReact(plan: Plan, fen: string, now = Date.now(), rng: () => number = Math.random): "line" | "gesture" {
  const s = battleNow();
  const p = s.plans.get(fen);
  if (p) p.done = true;
  s.at = kingMoves();
  s.pending = null;
  const i = STEPS.indexOf(plan.cue as CheerCue);
  if (i >= 0) s.step = i;
  else if (plan.cue === "streak") s.runs++, (s.run = 0);
  if (plan.answers) s.answered.add(plan.answers);
  if (plan.words && kingSay(plan.cue, `react-${fen}`, now, rng, plan.power)) {
    s.lines++;
    return "line";
  }
  s.gestures++;
  gestureNow(GESTURE[plan.cue], now);
  return "gesture";
}

/**
 * Whether he may react now: the boss's words and his own are over, he hasn't spoken since the boss's turn began (his warning, his word
 * on a queen or a power, a tip) nor just before it, and your clock has the time.
 */
export function mayReact(now: number, clockLeft: number | null): "yes" | "wait" | "no" {
  const R = KING_SPEECH.react;
  if (kingFallen() || kingVoice.lastSaid >= battleNow().began.at) return "no";
  if (clockLeft !== null && clockLeft < R.clockMs) return "no";
  return bossVoice.silent(now) && kingVoice.silent(now) && !kingHeld(now) && now - kingVoice.lastSaid >= KING_SPEECH.quietMs ? "yes" : "wait";
}

const LOOK_MS = 200;
/**
 * On your turn (Play.tsx): the turn's reaction, if it has one, so that small talk leaves it the room; it plays itself once it may, within
 * `waitMs` of the turn's start. `fen`: the board you see. `on`: it's your turn to move, on the board as it is now.
 */
export function useChampionReacts(match: GameView, s: { fen: string; on: boolean; ours?: number; startsAt: number; deadline: number }): Plan | null {
  const boss = match.boss;
  const plan = useMemo(() => (boss && s.on && !match.scripted && !tutorialOpen() ? planReact(match, boss.crowdMoves, s.fen, s.ours) : null), [s.fen, s.on]);
  useEffect(() => {
    if (!plan) return;
    const R = KING_SPEECH.react;
    const from = Math.max(Date.now(), s.startsAt);
    let clear = 0;
    const timer = setInterval(() => {
      const now = Date.now();
      if (now < from) return;
      const may = mayReact(now, s.deadline > 0 ? s.deadline - now : null);
      if (may === "no" || now - from > R.waitMs) return clearInterval(timer);
      if (may === "wait") return void (clear = 0);
      clear ||= now;
      if (now - clear < R.afterMs) return;
      clearInterval(timer);
      doReact(plan, s.fen, now);
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [plan, s.deadline]);
  return plan;
}
