import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BOSS_ROSTER } from "@chessroyale/core";
import { beatLine, bossBeat, overBeat, type Beat, type BeatResult, type BeatState, type Stage } from "../characters/boss-beats.ts";
import { BOSS_KITS, artOf, bossKit, bossKitOf, liveKit, placeFacing, type BossKit } from "../characters/kits.ts";
import { growingRun } from "./RecluseChild.ts";
// (Every boss's screen, for his prewarm and reset; and Chandy's weapon screen and the Stranger's storm sheets, with no hook yet.)
import { ChandyLook, bossUi, everyBossUi, keepStranger, releaseStranger } from "./BossPowers.tsx";
import { figure, figureWakes, onResetBeats, setFigureRun, suit, wakeFigure } from "./boss-figure.ts";
import { bossUp } from "../characters/drawn.ts";
import { stanceAt } from "../characters/stance.ts";
import { type Anim, type Character, type Frame } from "../characters/sprite.ts";
import type { Facing } from "../characters/sprite-kit.ts";
import type { BossView, GameView, Phase } from "../game.ts";
import { play, warmSounds, type SoundName } from "../sound.ts";
import { cueHaptic } from "../haptics.ts";
import { EFFECTS, POWER_MOMENTS } from "../characters/power-art.ts";
// (Each frame's pixels from BossEffect's one cache, so what's drawn ahead there (prewarmSprite) is what's drawn here: Nov 14 review.)
import { LATE_CUE_MS, artSteps, frameImage, prewarmAnims, type WarmStep } from "./BossEffect.tsx";
import { coated } from "../characters/recluse.ts";
import { CRITICAL, LOW, NORMAL, VoiceBubble, bossVoice, holdMs, type Priority } from "../speech.tsx";
import { mateAttack, prewarmKingAttack } from "./KingAttack.tsx";
import { lightsId, syncLights } from "../characters/lights.ts";
import { seenFen } from "../camo.ts";
import { KING_REACH, SIDE_FEEL, SIDE_REACH, SIDE_SWING, sideSizes } from "../characters/side-size.ts";
import { championOn, championSteps, withChampion } from "../characters/champions.ts";
import { GOD_KING } from "../characters/god-king.ts";
import { foughtHere } from "../finisher.ts";
import { testSwitchesAllowed } from "../test-switches.ts";
import { media } from "../media";
import { COMPUTER_LAYOUT } from "./MatchMenu.tsx";
import { useMedia } from "./QuickChat.tsx";
import { usePane } from "../pane.ts";

/**
 * A raid boss as a character (if it has one: see characters/kits.ts), standing across the board from the God King: on a
 * phone at the left of the boss bar above the board (he's under the board on the right), on a computer by the board's
 * bottom-left corner (he's by its bottom-right, facing him: Eric, Oct 11). It never takes a tap (but Chandy's, whose tap
 * opens his weapon screen: ChandyWeapon.tsx) and never covers a piece.
 *
 * What it does comes from the shared match state (characters/boss-beats.ts): every player sees the same animation
 * and the same line. An animation plays once per moment, from when this device first saw the moment, so a new
 * screen mid-animation carries on rather than starting again; the loops run by the clock.
 *
 * Its text box beside it shows the boss's voice (speech.tsx): its reactions from here, its powers' lines from the boss
 * screen, each for its time and in turn, on every screen of the battle (and through its powers' moments, while it
 * stands at the board's corner).
 */

/** When each moment was first seen here. */
const started = new Map<string, number>();
const startOf = (key: string, now = Date.now()) => {
  let t = started.get(key);
  if (t === undefined) started.set(key, (t = now));
  return t;
};
/** Whether a moment has shown already (a boss who fell on the board, before his result's page: ResultDuo.tsx). */
export const beatSeen = (key: string): boolean => started.has(key);
/** Sounds already played: the phone and computer placements, or a new screen, never play one twice. */
const played = new Set<string>();

// A new battle forgets the moments seen and sounds played here, and each power's own state (boss-figure.ts, resetBeats).
onResetBeats(() => {
  started.clear();
  played.clear();
  inPlace.run = null;
  // (Each boss's screen's own state too: Moo's daze, Birdie's armor, Puddles' garden, Babur's show, the Hidden Boss's growing child.)
  for (const ui of everyBossUi()) ui.reset?.();
});
export { resetBeats, setFigureRun, setSuitAt, type FigureRun } from "./boss-figure.ts";

/** Whether a kit that changes its look (BossKit.suit: the Hidden Boss's final form) has it on at `now`. */
const suitOn = (kit: BossKit, now: number) => !!kit.suit && suit.at !== null && now >= suit.at;
/** The loop the figure rests in now, when a figure run is set (phase 2's `idle2`), else null. */
export const figureLoop = (): string | null => figure.run?.loop ?? null;
/** What a figure run shows at `now` (`plays`: one of its `anims`, not a loop it rests in), or null: none is set. */
function figureShowing(ch: Character, now: number): { anim: string; frame: number; tag: string; plays?: boolean } | null {
  const run = figure.run;
  if (!run) return null;
  const loopAt = (name: string, from: number) => {
    const a = ch.anims[name] ?? ch.anims.idle!;
    const total = length(a);
    const cycle = Math.floor(Math.max(0, now - from) / total);
    const frame = frameAt(a, now - from - cycle * total);
    return { anim: ch.anims[name] ? name : "idle", frame, tag: `fig:${name}:${cycle}:${frame}` };
  };
  if (now < run.since) return loopAt(run.before ?? run.loop, 0);
  let t = now - run.since;
  for (let i = 0; i < run.anims.length; i++) {
    const step = run.anims[i]!;
    const name = typeof step === "string" ? step : step.anim;
    const a = ch.anims[name];
    if (!a) continue;
    // (A loop for a set time: its frames by the time into it. A one-shot for a set time: played once, then held on its
    // last frame, its cues once.)
    const ms = typeof step === "string" ? length(a) : step.ms;
    if (t < ms) {
      const loops = typeof step !== "string" && a.loop;
      const frame = frameAt(a, loops ? t % length(a) : t);
      return { anim: name, frame, tag: `fig:${run.since}:${i}:${loops ? Math.floor(t / length(a)) : 0}:${frame}`, plays: true };
    }
    t -= ms;
  }
  return loopAt(run.loop, 0);
}

/**
 * A run of the boss's own animations played where it stands, over its beat (the Hidden Boss: his spellbook as his
 * ultimate comes, the book slammed shut as he mocks the God King's help): from `since`, each in turn, then its beat
 * again. Set by what plays it (a moment's view, the dock); read by its figure, which it wakes, in either place alike.
 */
/**
 * Where a run in place moves the figure in a phone's boss bar, `t` ms into it (Babur's hop along the bar to his pump and back): across
 * by `x` and up by `y` px, facing `face` (the way he goes: his drawing mirrored about his feet where it faces the other way). A computer's
 * figure stays where it is.
 */
export type FigureMove = (t: number) => { x: number; y: number; face: Facing };
const inPlace: { run: { key: string; since: number; anims: readonly string[]; move?: FigureMove; who?: string } | null } = { run: null };
/** Whether a boss figure's canvas is drawn mirrored now (its place's turn or a run's: styles.css `.bc-mirror`, `.bc-flip`). */
export const drawnMirrored = (cv: Element): boolean => new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0;

/**
 * Where a pixel of a boss figure's frame (a hand, its chest) is on the screen, with the figure drawn `mirrored` (about its feet) or not:
 * as drawn now unless asked (Nov 17: an effect from a hand lands where the hand is, whichever way the figure faces).
 */
export function figurePoint(cv: Element, ch: Character, x: number, y: number, mirrored = drawnMirrored(cv)): { x: number; y: number } {
  const r = cv.getBoundingClientRect();
  const k = r.width / ch.w;
  // (Its box as laid out, before a mirror: a mirror about its feet moves the box by twice their distance from its middle.)
  const left = drawnMirrored(cv) ? r.right - 2 * ch.foot[0] * k : r.left;
  return { x: left + drawnX(ch, x, mirrored) * k, y: r.top + y * (r.height / ch.h) };
}
/** Where column `x` of a figure's frame is drawn across its box (frame px), the figure `mirrored` about its feet or not: the one mirror every hand-tied effect uses (figurePoint, PowerParts.tsx casterPoint). */
export const drawnX = (ch: Character, x: number, mirrored: boolean): number => (mirrored ? 2 * ch.foot[0] - x : x);

/**
 * A boss figure's canvas box as it stands at rest in its place: drawn `mirrored` (about its feet, its place's turn: placeFacing) or not,
 * whichever way a run turns it this moment. What its place is measured from (his room beside the board, Babur's pump in front of him):
 * Babur's toss turns him to his pump for a moment, and his drawn box then stands 4 art px over, so a screen drawn mid-toss measured his
 * pump's place from it and put it in the taller bar (Nov 17, main's red tiger.spec).
 */
export function figureRestBox(cv: Element, ch: Character, mirrored: boolean): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
  const r = cv.getBoundingClientRect();
  const k = r.width / ch.w;
  // (Its box as laid out, before a mirror (figurePoint), then turned as its place turns it.)
  const laid = drawnMirrored(cv) ? r.right - 2 * ch.foot[0] * k : r.left;
  const left = mirrored ? laid + 2 * ch.foot[0] * k - r.width : laid;
  return { left, top: r.top, right: left + r.width, bottom: r.bottom, width: r.width, height: r.height };
}

/** `who`: the boss whose run it is (a cast's), so on a floor of several only his figure plays it (inPlaceRun); unnamed, any figure with its animations. */
export function playInPlace(key: string, anims: readonly string[], since = Date.now(), move?: FigureMove, who?: string) {
  if (inPlace.run?.key === key) return;
  inPlace.run = { key, since, anims, move, ...(who ? { who } : {}) };
  wakeFigure();
}
/**
 * The run in place a Battle Tower figure plays now (TowerBar.tsx Figure: a floor of several draws its own figures, not this file's), if it
 * is boss `name`'s: the animation and when it began, else null. A cast on a computer plays where the boss stands (PowerParts.tsx Cast), so
 * without this no boss's cast played on a shared floor's figures (Eric, Dec 10: Alfil's Slam "he didnt do the slam").
 */
export function inPlaceRun(ch: Character, name: string, now: number): { anim: string; since: number } | null {
  const run = inPlace.run;
  if (!run || now < run.since || (run.who && run.who !== name)) return null;
  let t = run.since;
  for (const a of run.anims) {
    const an = ch.anims[a];
    if (!an) continue;
    if (now < t + length(an)) return { anim: a, since: t };
    t += length(an);
  }
  return null;
}
/** Ends a run in place started with a key beginning `prefix`, if it's the one on (Dash's stall slam, cut short as your move goes in). */
export function stopInPlace(prefix: string) {
  if (!inPlace.run?.key.startsWith(prefix)) return;
  inPlace.run = null;
  wakeFigure();
}
/** What a run in place shows at `now`, or null once it's over (or before it starts). */
function inPlaceShowing(ch: Character, now: number): { anim: string; frame: number; tag: string } | null {
  const run = inPlace.run;
  if (!run || now < run.since) return null;
  let t = now - run.since;
  for (let i = 0; i < run.anims.length; i++) {
    const a = ch.anims[run.anims[i]!];
    if (!a) continue;
    if (t < length(a)) {
      const frame = frameAt(a, t);
      return { anim: run.anims[i]!, frame, tag: `${run.key}:${i}:${frame}` };
    }
    t -= length(a);
  }
  return null;
}

/** When the beat the figure is in ends, if it is a one-shot animation still to play (0: it rests in a loop). Either place notes the same. */
const beatEnds = { at: 0 };

/**
 * Whether the figure is in the middle of something now: a one-shot animation of its beat still playing, a run in place, or a power
 * moment (which hides it while the boss casts at the board's corner). The hippo's 30 s toss (components/Gardener.tsx) plays only when
 * it isn't: it never cuts another animation off.
 */
export function figureBusy(ch: Character, now = Date.now()): boolean {
  if (now < beatEnds.at || inPlaceShowing(ch, now) || figure.run) return true;
  return typeof document !== "undefined" && !!document.querySelector(".power-moment:not(.pm-stay)");
}


const length = (a: Anim) => a.frames.reduce((s, f) => s + f.ms, 0);

/** A screen frame (ms): how finely the resting figure looks ahead for its next picture, and the longest it sleeps without a look. */
const NAP_STEP_MS = 16;
const NAP_MAX_MS = 1000;

/** How finely `skippedFrames` looks between two drawings: every cued frame lasts over twice this (a unit test). */
export const SKIP_STEP_MS = 10;
/**
 * The frames the figure showed between its drawing at `from` and its drawing at `to` that neither drew, in order, each once: `at(t)`
 * says what it shows at `t`. A slow tick on a busy page jumps past a short frame (Smudgy's 60 ms `drip`, CI main Dec 2), and its cue's
 * sound would never play; looked up again over the gap, it plays a moment late. Only the last LATE_CUE_MS are looked at.
 */
export function skippedFrames(at: (t: number) => { anim: string; frame: number; tag: string }, from: number, to: number): { anim: string; frame: number; tag: string }[] {
  const out: { anim: string; frame: number; tag: string }[] = [];
  const end = at(to).tag;
  let last = at(from).tag;
  for (let t = Math.max(from, to - LATE_CUE_MS) + SKIP_STEP_MS; t < to; t += SKIP_STEP_MS) {
    const s = at(t);
    if (s.tag === last || s.tag === end) continue;
    last = s.tag;
    if (!out.some((o) => o.tag === s.tag)) out.push(s);
  }
  return out;
}
/**
 * Where a drawing looks back from for the frames it skipped (skippedFrames): the last drawing, or just before the start of a run in place
 * that drawing didn't know of yet (`seen`: the run's key it drew). A moment shown a slow frame after its start (Dash's pop-off as his
 * thinking screen comes, a busy page, Dec 21) starts its run in the past: from the last drawing only, its first smack was never heard.
 * Null (the figure's first drawing): no look.
 */
export function lookBackFrom(before: number | null, run: { key: string; since: number } | null, seen: string | null): number | null {
  if (before === null) return null;
  return run && run.key !== seen && run.since < before ? run.since - SKIP_STEP_MS : before;
}
function frameAt(a: Anim, t: number): number {
  let acc = 0;
  for (let i = 0; i < a.frames.length; i++) if (t < (acc += a.frames[i]!.ms)) return i;
  return a.frames.length - 1;
}

/** The figure's animation for a beat: its kit's pick from the moment (`shot`, BossKit.animOf), else its kit's for the beat, else its own name. */
export const beatShot = (kit: BossKit, beat: Pick<BeatResult, "anim" | "shot">): string => beat.shot ?? kit.anims[beat.anim] ?? beat.anim;

/** The animation a beat's loop plays in (`showing`): its kit's name for it, or his rest where he has no drawing for it. */
function loopAnim(kit: BossKit, loop: BeatResult["loop"]): string {
  const loopName = kit.loops?.[loop] ?? loop;
  const rest = kit.loops?.idle && kit.ch.anims[kit.loops.idle] ? kit.loops.idle : "idle";
  return kit.ch.anims[loopName] ? loopName : rest;
}

/** Every animation the result screen shows him in for this result (the battle's end beat: its moment, then its loop), as `showing`
 *  picks them: what the result row keeps room for (ResultDuo). A draw's smug look is Wrangler's taunt, his lasso out (Dec 5 flake). */
export function resultFigures(kit: BossKit, result: "crowd" | "boss" | "draw"): string[] {
  const b = overBeat(result);
  return [...new Set([beatShot(kit, b), loopAnim(kit, b.loop)])].filter((a) => kit.ch.anims[a]);
}

/**
 * His end beat for a result as a SpriteAnim plays it (`anim` once, then `then`; no `then`: its last frame held), picked as `showing`
 * picks it: the one rule for every end screen, the battle's (ResultDuo) and a tower floor's (EndScreen's lineup). A beaten boss plays
 * his defeat, a winner his victory, a draw his smug look, each by his kit's name for it or its own (Dec 17: the tower floor read only
 * the kit's names, so 15 bosses stood idle after every floor).
 */
export function overShots(kit: BossKit, result: "crowd" | "boss" | "draw"): { anim: string; then?: string } {
  const b = overBeat(result);
  const shotName = beatShot(kit, b);
  const shot = kit.ch.anims[shotName];
  const loop = loopAnim(kit, b.loop);
  // (No drawing for it, or one that loops: straight to the beat's loop, as `showing`.)
  if (!shot || shot.loop) return { anim: loop, then: loop };
  // (A one-shot named as its loop holds its last frame, unless its kit names a loop of its own for it, as `showing`.)
  return { anim: shotName, then: !shot.loop && shotName === b.loop && !kit.loops?.[b.loop] ? undefined : loop };
}

/** The figure he's left in on an end screen once his end beat has played (`overShots`): his soles there are your pawn's line. */
export const restsIn = (kit: BossKit, result: "crowd" | "boss" | "draw"): string => {
  const { anim, then } = overShots(kit, result);
  return then ?? anim;
};

/** What shows at `now`: the moment's animation once (from `since`), then its loop (by the clock), or its last frame held. */
export function showing(kit: BossKit, beat: Pick<BeatResult, "anim" | "loop" | "key" | "shot">, now: number, since: number): { anim: string; frame: number; tag: string } {
  const shotName = beatShot(kit, beat);
  const shot = kit.ch.anims[shotName];
  // (A one-shot named as its loop holds its last frame, unless its kit names a loop of its own for it: beaten, Big Boy's defeatLoop.)
  if (shot && !shot.loop && (now - since < length(shot) || (shotName === beat.loop && !kit.loops?.[beat.loop]))) {
    const frame = frameAt(shot, now - since);
    return { anim: shotName, frame, tag: `${beat.key}:${frame}` };
  }
  // (A loop by another name in its kit: the Hidden Boss beaten slumps in his collapseLoop.) A loop the character has no drawing for
  // (Chandy's thinking, smug, victory) rests in the kit's own idle: at his figure's stage or powered up as he is (stagedKit, poweredKit),
  // never the plain one (Eric, Dec 5: "the upgraded gun should be persistent through all of his animations").
  const loopName = kit.loops?.[beat.loop] ?? beat.loop;
  const name = loopAnim(kit, beat.loop);
  const loop = kit.ch.anims[name]!;
  const total = length(loop);
  // (A kit's own loop for the beat after its one-shot (a silent victoryLoop, Big Boy's defeatLoop) starts at its frame 0 when the
  // one-shot ends, so the figure goes on from the shot's last frame without a jump; counted from `since`, the same on every device. Idle
  // and every other loop keep the clock's phase: two devices in it agree whenever the beat began.)
  const after = shot && !shot.loop && beat.loop !== "idle" && name === kit.loops?.[beat.loop];
  const t = after ? now - since - length(shot) : now;
  const cycle = Math.floor(t / total);
  const frame = frameAt(loop, t - cycle * total);
  return { anim: name, frame, tag: `${loopName}:${cycle}:${frame}` };
}

/** How much a reaction's line matters (speech.tsx): the battle's start and end over the rest, which wait their turn. */
// (Wrangler's ready line ("I've got you in my sights." and its others): his only tell before his showdown, so it doesn't lapse behind a moment's line.)
const BEAT_PRIORITY: Partial<Record<Beat, Priority>> = { entrance: NORMAL, ready: NORMAL, defeat: CRITICAL, victory: CRITICAL };

/**
 * The battle's result as his figure plays it: the board's (a mate, the clock, his last carrot: finishBossBattle), else the result
 * screen's. A resign, or being removed for being away, Boss alone, sets only the screen's (`bossResult`: his win): the runner keeps no
 * result for a battle not played out, or the record would count it seen through (matchFeats' `survived`). Without this his figure read
 * the board's alone and played a draw's look on a resign (Dec 17).
 */
export function bossOver(phase: Phase, boss: Pick<BossView, "result">): "crowd" | "boss" | "draw" | null {
  return boss.result ?? (phase.kind === "results" ? (phase.bossResult ?? null) : null);
}

/** Where the battle is, from the screen's phase. */
export function bossStage(phase: Phase, boss: BossView): Stage {
  // (Lost on time, his scene before the result: BossRules.timeUpMs.)
  if (phase.kind === "boss" && phase.timeUp) return "timeUp";
  if (boss.result || phase.kind === "results") return "over";
  // (The loading step before the intro: the boss at rest, saying nothing; its entrance is the intro's.)
  if (phase.kind === "boss") return phase.loading ? "loading" : phase.intro ? "intro" : boss.justKilled ? "strike" : phase.thinking || phase.lights ? "thinking" : "bossMove";
  return "crowd";
}

/** Whether this battle's boss has a character (else the screens keep its emoji). */
export const hasCharacter = (match: GameView) => !!bossKit(match.boss?.name);

/** `stands`: beaten, he stands at rest until your champion's finisher has struck him (ResultDuo.tsx). */
export function BossCharacter({ match, place, stands = false }: { match: GameView; place: "bar" | "side" | "results"; stands?: boolean }) {
  const boss = match.boss;
  if (match.phase.kind !== "results") foughtHere(match);
  // (Beaten with his phase change next (the Hidden Boss's `toPhase2`): his cutscene comes 1.8 s in and hushes him, so his fall's mumbling
  // only ever flashed its first line in his bar before it: none then (Eric, Nov 16: "get rid of that line").)
  const p = match.phase;
  const mute = p.kind === "boss" && !!p.fall && !!p.toPhase2;
  // (Chandy: a tap on him opens his weapon screen, his figure's only tap; ChandyWeapon.tsx.)
  const look = boss?.id === "chandy" && place !== "results" ? <ChandyLook match={match} place={place} /> : null;
  return boss && bossKitOf(boss) ? (
    <Character boss={boss} stage={stands ? "loading" : bossStage(match.phase, boss)} result={stands ? null : bossOver(p, boss)} place={place} muteFall={mute} yourTurn={p.kind === "play"}>
      {look}
    </Character>
  ) : null;
}

function Character({ boss, stage, result, place, muteFall, yourTurn = false, children }: { boss: BossView; stage: Stage; result: "crowd" | "boss" | "draw" | null; place: "bar" | "side" | "results"; muteFall?: boolean; yourTurn?: boolean; children?: ComponentChildren }) {
  const pane = usePane();
  // (A form of its own: the Hidden Boss's child, his growing figure; his age followed by a figure run, RecluseChild.ts.)
  const full = bossKitOf(boss);
  useLayoutEffect(() => {
    const run = growingRun(boss);
    if (run) setFigureRun(run);
  }, [boss.form, boss.formStep, boss.result]);
  // (A phone's boss bar may have a drawing of its own: the Hidden Boss's bust, with the same animations.)
  const kit = useMemo(() => (full && place === "bar" && full.bar ? { ...full, ch: full.bar } : full), [full, place]);
  // This battle's lights (Hollow's bulbs), for everything of his drawn from now on.
  syncLights(boss);
  const beat = useMemo(
    () =>
      kit &&
      (() => {
        const state: BeatState = {
          stage,
          fen: boss.board.fen,
          seen: seenFen,
          history: boss.board.history,
          bases: boss.board.bases,
          crowdSide: boss.crowdSide,
          lastMove: boss.lastMove,
          result,
          victim: boss.justKilled,
          // (Wrangler's meter full: his line once, then his ready loop until he fires.)
          ready: boss.powers?.ready ?? null,
        };
        const b = bossBeat(kit, state);
        // (A kit that picks the animation from the moment: the Stranger's slashes, block and flourish.)
        const shot = kit.animOf?.(b, state);
        return shot && kit.ch.anims[shot] ? { ...b, shot } : b;
      })(),
    [kit, stage, boss.board.fen, boss.board.history.length, result, boss.justKilled, boss.powers?.ready],
  );
  const since = beat ? startOf(beat.key) : 0;
  // (When this beat's one-shot ends, for figureBusy.)
  const shot = kit && beat ? kit.ch.anims[beatShot(kit, beat)] : undefined;
  beatEnds.at = shot && !shot.loop ? since + length(shot) : 0;
  // (The Stranger's storm sheets let go once his battle's screen has closed: not as a phase draws it again, keepStranger. One figure of
  // his at a time today (one Character per boss); two at once would need a count here, or one's release would let the other's sheets go.)
  useEffect(() => {
    if (kit?.ch.id !== "stranger") return;
    keepStranger();
    return () => releaseStranger();
  }, [kit?.ch.id]);
  // His sounds and his powers' made ahead, in idle moments, so a first play never stalls a slow phone. (The Boss Battle screen asks
  // first, for the boss picked there: prewarmBoss. Here they're only those not asked yet, a raid's or a random pick's.)
  useEffect(() => {
    if (!kit) return;
    const fx = powerEffects(kit);
    // (By the boss's own name: the Hidden Boss's bust and his child form have others, and he's one boss.)
    bossUp(boss.name);
    warmSounds(bossSounds(kit));
    // His moves and his powers' effects are made when first read (sprite.ts lazyAnim), their parts painted when first drawn
    // (lazyParts): both done here first, in quiet slices, so what follows draws ahead from them without building a boss in one stall.
    // Then what else his battle draws (BossUi.warm), and the God King as he's summoned (his figure, his sword's tip): Dec 11 review.
    const chs = [kit.ch, ...(full && full.ch !== kit.ch ? [full.ch] : []), ...new Set(fx.map((e) => EFFECTS[e].ch))];
    return prewarmAnims([...artSteps(chs), ...(bossUi(boss)?.warm?.() ?? []), ...championSteps(artSteps([championOn().ch])), () => void withChampion((c) => c.tip.point)], () => {
      // (His powers' own drawings too, his BossUi.prewarm: Big Boy's bounce, Sawyer's split, Birdie's train...)
      bossUi(boss)?.prewarm?.(kit.ch, boss);
      // (Its attack on a king too: the God King's Last Stand, or its mate.)
      prewarmKingAttack(kit.ch.name);
    });
  }, [kit]);
  // A recolor from the battle's state (Big Boy's black pawn), read as it's drawn.
  const lookRef = useRef<() => string>(() => "");
  lookRef.current = () => (kit?.lookOf ? kit.lookOf(boss) : undefined) ?? "";
  // What the figure is drawn from each frame: the boss's state and the stage (Moo's Full Moon: powered up; read as it's drawn).
  const nowRef = useRef({ boss, stage, yourTurn });
  nowRef.current = { boss, stage, yourTurn };
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  // When the figure was last drawn (`at`) and until when that picture is what it shows (`to`: past `at` while it sleeps), kept across a
  // new beat's effect: the frames after `to` still count (skippedFrames). Null before its first drawing.
  const drawn = useRef<{ at: number; to: number } | null>(null);
  // Looks again now (the effect below's `draw`), for a render that changes the picture without a new beat.
  const look = useRef<(() => void) | null>(null);
  // The run in place the last drawing knew of (its key), kept the same way: lookBackFrom.
  const runSeen = useRef<string | null>(null);
  // Drawn before the paint (no empty first frame), then whenever the picture changes. While he rests in a loop it sleeps until the next
  // picture is due, as the God King's does (GodKing.tsx): asking for every frame kept the browser a frame or more behind, and a tap on a
  // phone took two to three times as long to show (Dec 22). While anything plays (his entrance, a wince, a power, a run) it looks every frame.
  useLayoutEffect(() => {
    if (!kit || !beat || !cv.current) return;
    const g = cv.current.getContext("2d");
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = "";
    let moved = "";
    // (A new beat's picture is due from the moment it began, however long the last one would have stayed.)
    if (drawn.current) drawn.current.to = Math.min(drawn.current.to, since > drawn.current.at ? since : Date.now());
    const shot = kit.ch.anims[beatShot(kit, beat)];
    const shotEnds = since + (shot ? length(shot) : 0);
    // (A figure whose height changes with what's drawn, the Hidden Boss's child growing up: his words stand on the top of the drawing
    // shown now, set as its animation changes (BossKit.heads); the tallest of them for one not listed.)
    let head = -1;
    // (Which way he faces where he stands (placeFacing): a run that moves him turns him the way he goes, `bc-flip` against his place's turn.)
    const stand = placeFacing(full ?? kit, kit.ch, place).faces;
    const tallest = kit.heads ? Math.max(...Object.values(kit.heads)) : 0;
    /** What the figure shows at `now`: a run in place, a figure run, else its beat (and Moo's rest between). */
    const pick = (now: number) => {
      // (A run of its own animations in place, over its beat, while one lasts: the Hidden Boss's spellbook, his slam.)
      // (Moo's Full Moon: every animation of his is its powered-up twin while it lasts.)
      const live = liveKit(kit, nowRef.current.boss, now, nowRef.current.stage);
      const own = inPlaceShowing(kit.ch, now);
      const run = own ? null : figureShowing(kit.ch, now);
      let s = own ?? run ?? showing(live, beat, now, since);
      // (Moo at rest: his idle, then now and then the sit and back: stance.ts. Never over a moment, which has settled into its
      // idle first, and never powered up.)
      if (kit.rest && live === kit && !figure.run && s.anim === (kit.loops?.idle ?? "idle")) {
        const rest = stanceAt(kit.ch, kit.rest, now - since - (shot && !shot.loop ? length(shot) : 0));
        if (rest) s = rest;
      }
      // (Something plays: a run, or a one-shot but for the beat's own holding its last frame.)
      const plays = !!own || !!run?.plays || (!kit.ch.anims[s.anim]!.loop && !(s.anim === beatShot(kit, beat) && now >= shotEnds));
      return { s, own, plays };
    };
    /** The picture at `now` as far as time alone changes it (a render looks again for the rest: his recolor, his lights). */
    const due = (now: number) => {
      const { s, plays } = pick(now);
      return `${plays}:${s.anim}:${s.frame}:${suitOn(kit, now)}`;
    };
    /** A frame's cue played once (by its tag): its sound and its haptic. */
    const cue = (s: { anim: string; frame: number; tag: string }) => {
      const c = kit.ch.anims[s.anim]?.frames[s.frame]?.cue;
      if (!c) return;
      // (A cue whose sound comes from the battle: Birdie's train run by how far his piece went, BossKit.cueSound.)
      const pickSound = kit.cueSound?.(c, nowRef.current.boss, nowRef.current.yourTurn, s.anim);
      const sound = pickSound !== null ? (pickSound ?? kit.sounds[c]) : undefined;
      if (sound && !played.has(s.tag)) {
        played.add(s.tag);
        play(sound);
        cueHaptic(kit.ch.id, s.anim, c);
        // (Said as an event too, so a test counts each cue heard: one a slow tick jumped past never shows in data-cue, Dec 21.)
        box.current?.dispatchEvent(new CustomEvent("bc-cue", { bubbles: true, detail: { anim: s.anim, cue: c } }));
      }
    };
    const draw = () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      const now = Date.now();
      // The frames a slow tick jumped past since the last drawing (a busy page skips Smudgy's 60 ms `drip`) still play their cues, a
      // moment late rather than never (skippedFrames; the phone's cast does the same: BossEffect framesSince).
      // (A run in place begun before the last drawing that it didn't know of: from the run's start, lookBackFrom.)
      const before = lookBackFrom(drawn.current && Math.min(now, drawn.current.to), inPlace.run, runSeen.current);
      runSeen.current = inPlace.run?.key ?? null;
      // (A tick on time can't jump a whole cued frame, every one longer than two steps: no look then.)
      if (before !== null && now - before > 2 * SKIP_STEP_MS) for (const f of skippedFrames((t) => pick(t).s, before, now)) cue(f);
      const { s, own, plays } = pick(now);
      // (A run that moves or turns the figure: Babur's hop along a phone's bar to his pump, his toss to it on a computer.)
      const mv = own && inPlace.run?.move ? inPlace.run.move(now - inPlace.run.since) : null;
      const moveId = mv ? `${Math.round(mv.x)},${Math.round(mv.y)},${mv.face}` : "";
      if (moveId !== moved && box.current) {
        moved = moveId;
        box.current.style.translate = mv && (mv.x || mv.y) ? `${Math.round(mv.x)}px ${Math.round(mv.y)}px` : "";
        const turn = !!mv && stand !== "front" && stand !== mv.face;
        box.current.classList.toggle("bc-flip", turn);
        box.current.dataset.faces = turn ? mv!.face : stand;
      }
      const colors = lookRef.current();
      // (The Hidden Boss in his final form from his transformation on: the same frames, worn; each frame's number turns his helix.)
      const suitNow = suitOn(kit, now);
      const id = `${s.anim}:${s.frame}:${colors}:${lightsId()}:${suitNow ? "suit" : ""}`;
      if (kit.heads) {
        const h = kit.heads[s.anim] ?? tallest;
        if (h !== head && box.current) {
          head = h;
          box.current.style.setProperty("--bc-head", String(h));
        }
      }
      if (id !== last) {
        last = id;
        const art = kit.ch.anims[s.anim]!.frames[s.frame]!;
        const frame = suitNow ? coated(art, s.frame) : art;
        g?.putImageData(frameImage(kit.ch, frame, colors), 0, 0);
        box.current?.setAttribute("data-anim", s.anim);
        box.current?.toggleAttribute("data-suit", suitNow);
        // (Each frame's number and cue, so a test counts a clock smack by its own click, not by timing.)
        box.current?.setAttribute("data-frame", String(s.frame));
        box.current?.setAttribute("data-cue", frame.cue ?? "");
        box.current?.setAttribute("data-look", colors);
        cue(s);
      }
      drawn.current = { at: now, to: now };
      if (plays) return void (raf = requestAnimationFrame(draw));
      const is = due(now);
      let nap = NAP_STEP_MS;
      while (nap < NAP_MAX_MS && due(now + nap) === is) nap += NAP_STEP_MS;
      // (Woken a screen frame early, then on the frame itself, so the change lands on its paint.)
      nap -= NAP_STEP_MS;
      drawn.current.to = now + nap;
      timer = setTimeout(() => (raf = requestAnimationFrame(draw)), nap);
    };
    /** Something set outside a render changed what shows (boss-figure.ts): drawn on the next frame, as it was when every frame looked. */
    const wake = () => {
      if (drawn.current) drawn.current.to = Math.min(drawn.current.to, Date.now() - NAP_STEP_MS);
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    draw();
    look.current = draw;
    figureWakes.add(wake);
    return () => {
      look.current = null;
      figureWakes.delete(wake);
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [kit, beat?.key, beat?.anim, beat?.loop, since]);
  // (Every render looks again: the battle's state may change his picture, or when the next is due, with no new beat (Moo's Full Moon,
  // Big Boy's side, Hollow's lights). Nothing is drawn if it's the same.)
  useLayoutEffect(() => look.current?.());
  // Its line for this moment goes into its voice: it waits its turn and stays up its time, whatever the screen does
  // next (the boss's turn ends, a power's moment begins). A move that brings a power's moment says nothing of its
  // own: the moment's line is what the boss says that turn.
  // (Nor does its mate when it attacks the crowd's king: the attack's line is its word then.)
  // A test hook (test switches only), as `sayBoss`: `bossFigure(loop)` sets a figure whose height changes (BossKit.heads) resting in
  // that loop, so a check can measure his words over his head at each of the Hidden Boss's ages (e2e/recluse.spec.ts).
  useEffect(() => {
    if (kit?.heads && testSwitchesAllowed()) (globalThis as { bossFigure?: (loop: string) => void }).bossFigure = (loop) => setFigureRun({ since: Date.now(), anims: [], loop, talks: true });
    // (And `bossRun(anim)` starts a run in place, so a check can time its first picture from his rest: e2e/boss-character.spec.ts.)
    if (kit && testSwitchesAllowed()) (globalThis as { bossRun?: (anim: string) => void }).bossRun = (anim) => playInPlace(`test:${Date.now()}`, [anim]);
  }, [kit]);
  const quiet = quietMove(stage, boss);
  useLayoutEffect(() => {
    if (!kit || !beat || quiet || (figure.run && !figure.run.talks)) return;
    // (A line of its own for the moment, from the battle, over its kit's: the Hidden Boss's "Best by test." Its kit's line is picked
    // only here, where it will be said: one picked unsaid would become "the line it said last" (said.ts `notTwice`), so the next could
    // repeat the last one heard. Every condition above comes from the shared battle, so devices stay in step. Review of #1509.)
    const said = kit.lineOf?.(beat.anim, boss) ?? beatLine(kit, beat);
    // (The result's line is his alone since Nov 9: the God King no longer answers it there, so no hold for him.)
    if (said) bossVoice.say(said, `${boss.id}:${boss.startMove}:${beat.key}`, BEAT_PRIORITY[beat.anim] ?? LOW);
  }, [beat?.key]);
  // Beaten: its fall lines (the Hidden Boss's mumbling), one after another once its defeat's animation is over, each
  // as the last one goes; carried on by whichever screen draws it next (the result screen), from the same moment.
  const fallAt = useMemo(() => {
    if (!kit?.fall?.length || beat?.anim !== "defeat" || figure.run || muteFall) return null;
    const shot = kit.ch.anims[kit.anims.defeat ?? "defeat"];
    let t = since + (shot && !shot.loop ? length(shot) : 0);
    return kit.fall.map((text) => {
      const at = t;
      t += holdMs(text) + 150;
      return { text, at };
    });
  }, [kit, beat?.key, since, muteFall]);
  useEffect(() => {
    if (!fallAt) return;
    const timers = fallAt.map(({ text, at }, i) => setTimeout(() => bossVoice.say(text, `${boss.id}:${boss.startMove}:fall:${i}`, NORMAL), Math.max(0, at - Date.now())));
    return () => timers.forEach(clearTimeout);
  }, [fallAt]);
  if (!kit || !beat) return null;
  const { ch } = kit;
  // (Which way he faces here: toward the board and his foe, his drawing mirrored about his feet where it faces the other way; kits.ts.)
  const facing = placeFacing(full ?? kit, ch, place);
  // (A phone's bar: his size and his drawing's shift in the box (kits.ts barScale, barShift; styles.css). Full size and no shift otherwise.)
  const barSize = place === "bar" ? { "--bc-scale": kit.barScale ?? 1, "--bc-shift": kit.barShift ?? 0 } : {};
  return (
    <div ref={box} class={`boss-char place-${place} ch-${ch.id}${kit.tall ? " tall" : ""}${kit.wide ? " wide" : ""}${kit.heads ? " bc-heads" : ""}${facing.mirror ? " bc-mirror" : ""}`} data-anim={beat.anim} data-faces={facing.faces} data-ch={ch.id} aria-hidden="true" style={{ "--bc-w": ch.w, "--bc-h": ch.h, "--bc-fx": ch.foot[0], "--bc-fy": ch.foot[1], ...barSize }}>
      <canvas ref={cv} class="boss-char-sprite" width={ch.w} height={ch.h} />
      {/* Its words: a pixel text box beside it that types itself out and fades at the end (like the God King's). In the
          boss bar, the bar holds them instead, in its name's room (BossBar): never over its status or the board. Beside the board, placed
          by his head (speech-place.ts: above it where there's room, Eric, Dec 2); on the results, centered above him (its CSS, Nov 7). */}
      {place !== "bar" && <VoiceBubble voice={bossVoice} class="bc-bubble" speaker={place === "side" && !pane ? ".boss-char-sprite" : undefined} mine={pane ? (k) => k.startsWith(`${boss.id}:`) : undefined} />}
      {children}
    </div>
  );
}

/** A boss's portrait (head and shoulders, from its drawing), for banners and its entrance card; else its emoji. */
/**
 * A boss's name with his small portrait, where a line used to put his emoji (Eric, Nov 5: "it should say Wrangler there or a
 * small picture of him or both"): "[portrait] Wrangler plays d4". `The ` is left off the name, as the banners do.
 */
/**
 * The boss's move says nothing of its own (its move, capture or check line): a power's moment comes with it (the moment's line is
 * the boss's word that turn), or its mate attacks the crowd's king.
 */
export function quietMove(stage: Stage, boss: BossView): boolean {
  return stage === "bossMove" && (!!boss.powers?.events.length || mateAttack(boss));
}

export function BossTag({ boss, live = true }: { boss: Pick<BossView, "name" | "icon">; /** His face as he looks now (BossFace's `live`): a battle's lines, where it's used (Results' is a boss without a character). */ live?: boolean }) {
  return (
    <span class="boss-tag">
      <BossFace boss={boss} class="boss-tag-face" label="" live={live} />
      {/* (In the dock, his name is left out first where the line doesn't fit, his face says who: DockWords.tsx.) */}
      <span class="dk-long">{boss.name.replace(/^The /, "")}</span>
    </span>
  );
}

/**
 * The drawing a boss's small face follows as he looks now (his phone's bar's bust: his age, his final form), or null for his portrait, drawn
 * once. Only `live` (inside a battle): his look is module state (`suit`, `figure`) that only the next battle clears, so a face on a menu
 * after a fight that reached phase 2 showed his final form, each with its own frame loop (#712's review).
 */
export const faceBust = (kit: BossKit, live: boolean) => (live && kit.barFace && kit.bar) || null;

/** His bust's look now (BossFace's `live`: the loop his figure rests in, his final form), for a kit with a `barFace`; else null. */
function liveLook(kit: BossKit, now: number): { anim: string; on: boolean; id: string } | null {
  const bust = faceBust(kit, true);
  if (!bust) return null;
  const loop = figureLoop();
  const anim = loop && bust.anims[loop] ? loop : kit.portrait.anim;
  const on = suitOn(kit, now);
  return { anim, on, id: `${anim}:${on}` };
}
/** Draws that look's bust into `g` (the bar's face, cut to `barFace`). */
function drawLook(g: CanvasRenderingContext2D, kit: BossKit, look: { anim: string; on: boolean }) {
  const bust = kit.bar!;
  const f = kit.barFace!;
  const p = kit.portrait;
  const i = look.anim === p.anim ? p.frame : 0;
  const drawn = bust.anims[look.anim]!.frames[i]!;
  g.putImageData(frameImage(bust, look.on ? coated(drawn, i) : drawn), -f.x, -f.y, f.x, f.y, f.w, f.h);
}

/** Each look's bust as an image address, made once (`ch.id:anim:suit`). */
const lookUrls = new Map<string, string>();
function liveFaceNow(kit: BossKit): { url: string; id: string } | null {
  const look = liveLook(kit, Date.now());
  if (!look || typeof document === "undefined") return null;
  const key = `${kit.ch.id}:${look.id}`;
  let url = lookUrls.get(key);
  if (!url) {
    const cv = document.createElement("canvas");
    cv.width = kit.barFace!.w;
    cv.height = kit.barFace!.h;
    const g = cv.getContext("2d");
    if (!g) return null;
    drawLook(g, kit, look);
    url = cv.toDataURL();
    lookUrls.set(key, url);
  }
  return { url, id: look.id };
}
/**
 * The boss's face as the bar draws it now (BossFace `live`), as an image address for the Moves list's rows (one image each, the same
 * address, and one loop for the whole list: never a canvas or a loop per row). Null for a boss whose look doesn't change in a battle:
 * the rows keep `bossPortraitUrl`.
 */
export function useLiveFace(boss: Pick<BossView, "name" | "icon"> & { form?: BossView["form"] }): { url: string; id: string } | null {
  const kit = bossKitOf(boss);
  const [face, setFace] = useState(() => (kit ? liveFaceNow(kit) : null));
  useLayoutEffect(() => {
    if (!kit || !faceBust(kit, true)) return void setFace(null);
    let raf = 0;
    const tick = () => {
      const now = liveFaceNow(kit);
      setFace((o) => (o?.url === now?.url ? o : now));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [kit]);
  return face;
}

export function BossFace({ boss, class: cls = "", label, live = false }: { boss: Pick<BossView, "name" | "icon"> & { form?: BossView["form"] }; class?: string; /** Its name for a screen reader (the boss's own unless given; "": none, its button names it). */ label?: string; /** Inside a battle (its bar, its lines): his look as it is now, for a boss whose look changes in it (BossKit.barFace). Elsewhere his portrait: the battle's state (his age, his suit) is the last battle's until the next begins (#712's review). */ live?: boolean }) {
  // (In a form of its own, that form's face: the Hidden Boss's child.)
  const kit = bossKitOf(boss);
  const cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = kit && cv.current?.getContext("2d");
    if (!kit || !g) return;
    const p = kit.portrait;
    const bust = faceBust(kit, live);
    if (!kit.barFace || !bust) {
      const art = artOf(kit);
      g.putImageData(frameImage(art, art.anims[p.anim]!.frames[p.frame]!), -p.x, -p.y, p.x, p.y, p.w, p.h);
      return;
    }
    // (A look that changes in the battle (the Hidden Boss's age, his final form): the bust as the phone's bar draws it, the loop his figure rests
    // in and his final form, read each frame and drawn again when either changes. Eric's computer showed the 9-year-old at 20, Nov 14.)
    let raf = 0;
    let last = "";
    const draw = () => {
      const look = liveLook(kit, Date.now())!;
      if (look.id !== last) {
        last = look.id;
        drawLook(g, kit, look);
        cv.current?.setAttribute("data-face", look.id);
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [kit, live]);
  // (A boss with no drawing shows nothing here: no emoji stands in for a boss, Eric, Nov 5; BossTag says his name.)
  if (!kit) return null;
  const size = (faceBust(kit, live) && kit.barFace) || kit.portrait;
  return <canvas ref={cv} class={`boss-portrait ${cls}`} width={size.w} height={size.h} {...(label === "" ? { "aria-hidden": "true" } : { role: "img", "aria-label": label ?? boss.name })} />;
}

/**
 * What to make ahead of a screen of bosses (their art is made the first time it's read: sprite.ts lazyAnim; prewarmAnims
 * makes it in quiet slices): every boss's portrait animation (the select tiles, the stage, the faces), and one boss's
 * whole figure and his phone's bar.
 */
export const portraitAnims = (): Anim[] => Object.values(BOSS_KITS).flatMap((k) => artOf(k).anims[k.portrait.anim] ?? []);
/** A boss's powers' effects (POWER_MOMENTS): their drawings and sounds, made ahead with his. */
const powerEffects = (kit: BossKit) => {
  const m = POWER_MOMENTS[kit.ch.name];
  return m ? [m.power, m.ultimate, m.powerHit, m.ultimateHit, ...Object.values(m.more ?? {})].flatMap((x) => x?.effects ?? []) : [];
};
/** His sounds and his powers' (synthesized ones are made ahead in the sound worker: warmSounds). */
export const bossSounds = (kit: BossKit): SoundName[] => [...Object.values(kit.sounds), ...powerEffects(kit).flatMap((e) => Object.values(EFFECTS[e].sounds))];
export const bossAnims = (name: string | undefined): WarmStep[] => {
  const kit = bossKit(name);
  return kit ? [...artSteps([kit.ch, ...(kit.bar ? [kit.bar] : [])]), ...(bossUi(BOSS_ROSTER.find((b) => b.name === name))?.warm?.() ?? [])] : [];
};

/** A boss's portrait as an image address, made once per boss (the move list's rows: one small image each, not a canvas each). */
const portraitUrls = new Map<string, string | null>();
export function bossPortraitUrl(name: string): string | null {
  let url = portraitUrls.get(name);
  if (url !== undefined) return url;
  url = null;
  const kit = bossKit(name);
  if (kit && typeof document !== "undefined") {
    const p = kit.portrait;
    const cv = document.createElement("canvas");
    cv.width = p.w;
    cv.height = p.h;
    const g = cv.getContext("2d");
    if (g) {
      const art = artOf(kit);
      g.putImageData(frameImage(art, art.anims[p.anim]!.frames[p.frame]!), -p.x, -p.y, p.x, p.y, p.w, p.h);
      url = cv.toDataURL();
    }
  }
  portraitUrls.set(name, url);
  return url;
}

/**
 * A boss with a character, on a computer: standing by the board's bottom-left corner, facing the God King across the
 * board (by its bottom-right). Goes first in a screen's `.board-row`; on a phone it's empty (the boss bar has him: only the figure that
 * shows is mounted, so a hidden one never animates). A tablet turned over swaps the two, each carrying on from when its moment began.
 */
export function BossSide({ match, children }: { match: GameView; children?: ComponentChildren }) {
  const el = useRef<HTMLDivElement>(null);
  const name = match.boss?.name;
  const here = useMedia(COMPUTER_LAYOUT);
  // Its size and the God King's by the room beside the board (characters/side-size.ts): measured as it's first drawn and as the window
  // changes, never per frame.
  useLayoutEffect(() => {
    if (!name) return;
    return watchSides(el.current, () => fitSides(el.current, name));
  }, [name, here]);
  if (!hasCharacter(match)) return null;
  return (
    <div ref={el} class="boss-side">
      {here && <BossCharacter match={match} place="side" />}
      {children}
    </div>
  );
}

/**
 * Runs `fit` now, on a resize, and whenever what it measures changes size after it's drawn (Eric, Dec 7: on a Battle Tower floor's first
 * screen the God King was sized before his figure and your pawn had laid out, 1.7 where 1.45 fit, and ran past the window's right edge
 * until the next screen): the board, the dock's figures and the screen, watched by one ResizeObserver, a fit at most once a frame (never
 * inside the observer's own callback, so its writes don't loop it). And once more as soon as the page is together, before it's drawn: the
 * side menu round it takes its labels after this (FrontMenu.tsx useMenuLabels), which moves the board 76 px (Jan 2: at 1920 px your pawn and
 * the champion were drawn at 1.7, then snapped to the 1.55 that fits). Answers the cleanup.
 */
export function watchSides(el: HTMLElement | null, fit: () => void): () => void {
  fit();
  let on = true;
  queueMicrotask(() => on && fit());
  let raf = 0;
  const soon = () => {
    if (!raf) raf = requestAnimationFrame(() => ((raf = 0), fit()));
  };
  addEventListener("resize", soon);
  const screen = el?.closest(".screen");
  const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(soon);
  const watched = new Set<Element>();
  const watch = () => {
    if (!ro || !screen) return;
    for (const e of screen.querySelectorAll(":scope, .board-row .board-wrap, :scope > .boss-dock, :scope > .boss-dock > .gk-unit, :scope > .boss-dock > .you-pawn"))
      if (!watched.has(e)) watched.add(e), ro.observe(e);
  };
  watch();
  // (The dock's figures may come in after the side: watched as they do, for the screen's first second.)
  const late = [200, 600, 1200].map((ms) => setTimeout(() => (watch(), soon()), ms));
  return () => {
    on = false;
    removeEventListener("resize", soon);
    ro?.disconnect();
    late.forEach(clearTimeout);
    cancelAnimationFrame(raf);
  };
}

/**
 * From 900 to 1099 px he stands at 1× and the window keeps room left of the board for a drawing 44 sprite px out from his box's middle
 * (Sawyer's; styles.css `--bs-reach`). `--bs-head`: how much further his own drawing reaches out, at rest and where each beat ends
 * (SIDE_REACH, turned as he stands, and moved as his box moves it: Timber's and Folio's `--bc-shift`), so every boss is whole in the
 * window there (Eric, Dec 5: Timber's saw was 9 px past the left edge of a tablet held across; docs/decisions/2026-12-05-boss-room-every-size.md).
 * Worked out from his drawing, no number per boss. Elsewhere none.
 */
function sideHead(side: HTMLElement, name: string, at: CSSStyleDeclaration) {
  // (The window first: on a phone, reading his box forced the new screen's whole layout inside the render's own task. Dec 11.)
  if (!matchMedia(media(COMPUTER_LAYOUT)).matches) return void at.removeProperty("--bs-head");
  const kit = bossKit(name);
  const box = side.querySelector(".boss-char")?.getBoundingClientRect();
  const sprite = side.querySelector(".boss-char-sprite");
  const drawn = kit ? SIDE_REACH[kit.ch.id] : undefined;
  if (!kit || !box?.width || !sprite || !drawn) return void at.removeProperty("--bs-head");
  const mirror = placeFacing(kit, kit.ch, "side").mirror;
  const cv = figureRestBox(sprite, kit.ch, mirror);
  const sx = cv.width / kit.ch.w;
  if (!sx) return void at.removeProperty("--bs-head");
  const feetX = mirror ? cv.right - kit.ch.foot[0] * sx : cv.left + kit.ch.foot[0] * sx;
  const out = (mirror ? drawn[2] : drawn[0]) * sx - (feetX - (box.left + box.width / 2));
  at.setProperty("--bs-head", `${Math.max(0, Math.ceil(out - 44 * sx))}px`);
}

/** The left and right edges of the boxes round `el` that cut what passes them (an `overflow` other than visible), as far as the page's. */
export function clipEdges(el: Element): { left: number; right: number } {
  const out = { left: -Infinity, right: Infinity };
  for (let e = el.parentElement; e && e !== document.documentElement && e !== document.body; e = e.parentElement) {
    const cs = getComputedStyle(e);
    if (cs.overflowX === "visible") continue;
    const b = e.getBoundingClientRect();
    out.left = Math.max(out.left, b.left);
    out.right = Math.min(out.right, b.right);
  }
  return out;
}

/** Where the figures beside the board are sized (styles.css reads `--side-s` and `--king-k` there): from 1100 px wide, and a computer (a mouse) from 900. */
// (A computer window from 900 px too, Dec 8: the director's call on Eric's "what is this device where it would have this scaling?" at
// 900 × 700: the board gives up width so the boss stands at his real size there, in his own column. docs/decisions/2026-12-08-tower-side-panel.md.)
export const SIDES = "(min-width: 1100px) and (min-height: 600px), (min-width: 900px) and (min-height: 600px) and (hover: hover) and (pointer: fine)";
/** From 1100 px; from 900 px on a computer only with the boss's column (`.tower-space`: Boss alone, a tower floor). A raid there keeps 1x. */
export const WIDE_SIDES = "(min-width: 1100px) and (min-height: 600px)";
export const sidesOn = (wide = matchMedia(media(WIDE_SIDES)).matches, sides = matchMedia(media(SIDES)).matches): boolean => sides && (wide || !!document.querySelector(".arena > .tower-space"));
/** How far a boss's drawing reaches left of, right of and over his feet as he stands beside the board (sprite px at 1×; null: no drawing). */
export function sideReach(name: string): { left: number; right: number; up: number } | null {
  const kit = bossKit(name);
  const r = kit && SIDE_REACH[kit.ch.id];
  if (!r) return null;
  return placeFacing(kit, kit.ch, "side").mirror ? { left: r[2], right: r[0], up: r[1] } : { left: r[0], right: r[2], up: r[1] };
}

/**
 * The figures' sizes and places on this screen for the room beside its board (sideSizes): `--side-s` (the boss's size), `--side-d` (his
 * box's middle, px left of his anchor), `--side-room` (the room his words open into, from his box's right edge to the side menu's), `--king-k`
 * (the God King's and your pawn's size) and `--first-d` (the middle of the first figure right of the board, px right of the dock's edge).
 * Removed where they don't apply (a phone, 900 to 1099 px).
 * Set on the arena around the screen, which stays as the battle's screens take turns (yours, his), not on the screen: each new screen
 * draws its figures and their words already at their size and place. (Eric, Nov 15: set on each new screen, by its own layout effect,
 * they came after the words' box had fitted itself, at the default size and place; then the figure moved and the box went under the
 * menu.)
 */
export function fitSides(side: HTMLElement | null, name: string, turntable = false) {
  const screen = side?.closest<HTMLElement>(".screen");
  // (One board of a two-board match: he stands in the column left of it, at the size he has in a fight of his own: two-boards.css.)
  if (!side || !screen || screen.classList.contains("tb-one")) return;
  const vars = ["--side-s", "--side-d", "--side-lift", "--side-room", "--king-k", "--first-d", "--king-room"];
  const at = (screen.closest<HTMLElement>(".arena") ?? screen).style;
  if (!sidesOn()) {
    for (const v of vars) at.removeProperty(v);
    sideHead(side, name, at);
    return;
  }
  at.removeProperty("--bs-head");
  const rect = (e: Element | null | undefined) => {
    const b = e?.getBoundingClientRect();
    return b?.width ? b : null;
  };
  const wrap = rect(screen.querySelector(".board-row .board-wrap"));
  // (How far his drawing reaches, at rest and where each beat ends (SIDE_REACH), from his feet in his frame's box as it stands now,
  // whichever frame is showing: his entrance may be mid-drop.)
  const kit = bossKit(name);
  const drawn = kit ? SIDE_REACH[kit.ch.id] : undefined;
  const now = (v: string, d: number) => parseFloat(at.getPropertyValue(v)) || d;
  // (A floor of several's turntable (TowerSide): no lone figure to measure; the boss to move stood on the board's foot at today's size,
  // since the one size is the same whoever stands there (sideSizes), so his front place is a lone boss's size.)
  const virtual = turntable && wrap && kit && drawn ? { s: now("--side-s", 2), x: wrap.left - 200 } : null;
  const box = virtual ? { left: virtual.x - 1, width: 2 } : rect(side.querySelector(".boss-char"));
  const sprite = side.querySelector(".boss-char-sprite");
  if (!wrap || !box || (!sprite && !virtual) || !kit || !drawn) return;
  // (Mirrored to face the board (placeFacing), his reach toward it is what he reaches behind him as drawn. His box as he stands there,
  // not as a run turns him for a moment: figureRestBox.)
  const mirror = placeFacing(kit, kit.ch, "side").mirror;
  const cv = virtual
    ? { left: virtual.x - kit.ch.foot[0] * virtual.s, right: virtual.x + (kit.ch.w - kit.ch.foot[0]) * virtual.s, top: wrap.bottom - kit.ch.foot[1] * virtual.s, width: kit.ch.w * virtual.s }
    : figureRestBox(sprite!, kit.ch, mirror);
  if (!cv.width) return;
  const reach = mirror ? ([drawn[2], drawn[1], drawn[0], drawn[3]] as const) : drawn;
  const sx = cv.width / kit.ch.w;
  // (Turned, the side he held behind him faces the board: his swings that way (SIDE_SWING: Timber's 44 when he moves, against his rest's
  // 38) are held within `over` as his rest is. An unturned figure keeps the place it had.)
  const swing = mirror ? Math.max(0, (SIDE_SWING[kit.ch.id]?.[0] ?? 0) - reach[2]) * sx : 0;
  // (His feet on the page: a mirror about them keeps them where they are, while his frame's box turns round them.)
  const feetX = mirror ? cv.right - kit.ch.foot[0] * sx : cv.left + kit.ch.foot[0] * sx;
  const s = now("--side-s", 2);
  const k = now("--king-k", 1);
  const anchor = side.getBoundingClientRect().left;
  // (The board's edge on his side: the eval bar's, where it shows.)
  const left = rect(screen.querySelector(".board-row > .eval-bar"))?.left ?? wrap.left;
  // Right of the board: your pawn (Boss alone), else the God King; the drawings of both (his frame is wider than his drawing).
  const dock = screen.querySelector(":scope > .boss-dock");
  const unit = dock?.querySelector(":scope > .gk-unit");
  const pawn = rect(dock?.querySelector(":scope > .you-pawn"));
  const art = rect(dock?.querySelector(":scope > .you-pawn .you-pawn-bob"));
  const king = rect(unit?.querySelector(".gk-canvas"));
  const kx = king ? king.width / GOD_KING.w : 0;
  let right: { mid: number; inner: number; outer: number; over: boolean } | null = null;
  if (unit && king) {
    const kingRight = king.left + (GOD_KING.foot[0] + KING_REACH[2]) * kx;
    const first = pawn ?? unit.getBoundingClientRect();
    const mid = first.left + first.width / 2;
    // (Your pawn's box is its inner edge, a hair wider than its drawing; the God King alone keeps his box off the board.)
    right = pawn && art ? { mid, inner: pawn.left, outer: Math.max(kingRight, art.left + art.width * (0.5 + SIDE_FEEL.pawnHalf)), over: true } : { mid, inner: first.left, outer: kingRight, over: false };
  }
  const space = rect(document.querySelector(".tower-space"));
  // (Right of the board the room ends at the window's edge, or at a chat beside the board's corner, or at the edge of a box round the
  // screen that cuts what passes it (Dec 8: `.gm-main` cut the God King's cape 37 px inside a 1920 px window while he was sized to it).)
  const chat = rect(screen.querySelector(":scope > .under-board"));
  const cut = clipEdges(screen);
  const place = sideSizes(
    {
      board: wrap.width,
      boardLeft: left,
      boardRight: wrap.right,
      boardBottom: wrap.bottom,
      leftLimit: Math.max(space?.left ?? screen.getBoundingClientRect().left, cut.left),
      rightLimit: Math.min(document.documentElement.clientWidth, cut.right, chat && chat.left > wrap.right ? chat.left : Infinity),
      s,
      bossLeft: feetX - reach[0] * sx,
      bossRight: feetX + reach[2] * sx,
      bossTop: cv.top + (kit.ch.foot[1] - reach[1]) * sx,
      bossMid: box.left + box.width / 2,
      bossSwing: swing,
      k,
      right,
      fixed: !!dock?.classList.contains("dk-party"),
      // (A raid's boss stands over its scoreboard's edge, where he was: no empty column beside the board for him to grow into.)
      bossFixed: !space,
    },
    undefined,
    kit.ch.id,
  );
  at.setProperty("--side-s", String(place.s));
  at.setProperty("--king-k", String(place.k));
  if (place.bossMid === null || virtual) {
    at.removeProperty("--side-d");
    at.removeProperty("--side-lift");
    at.removeProperty("--side-room");
  } else {
    at.setProperty("--side-d", `${Math.round((anchor - place.bossMid) * 10) / 10}px`);
    // His words open left from his box's right edge (styles.css, `.place-side .bc-bubble`): as wide as the room from there to the side
    // menu's edge (or his column's), less the margin, so a long line wraps inside it and the box never needs moving into view.
    const menu = rect(document.querySelector(".gm-frame > .fd-side"));
    const from = Math.max(space?.left ?? screen.getBoundingClientRect().left, menu && menu.right < innerWidth / 2 ? menu.right : 0);
    at.setProperty("--side-room", `${Math.floor(place.bossMid + 24 * place.s - from - SIDE_FEEL.margin)}px`);
    // Over the board's edge, the few pixels his drawing has under his feet (SIDE_REACH's down) would lie over the dock's row under the
    // board: he stands that much higher there.
    const row = rect(dock?.querySelector(":scope > .boss-dock-main"));
    const overRow = place.bossMid + (feetX + reach[2] * sx - (box.left + box.width / 2)) * (place.s / s) > (row?.left ?? Infinity);
    const under = reach[3] * place.s;
    const lift = row && overRow ? Math.max(0, Math.ceil(wrap.bottom + under - row.top + 1)) : 0;
    at.setProperty("--side-lift", `${lift}px`);
  }
  const edge = dock?.getBoundingClientRect().right;
  if (place.firstMid === null || edge === undefined) {
    at.removeProperty("--first-d");
    at.removeProperty("--king-room");
    return;
  }
  at.setProperty("--first-d", `${Math.round((place.firstMid - edge) * 10) / 10}px`);
  // (The room his words and his menu open into: from his box's left edge (and their 4 px in) to the window's, less the margin.)
  const kingLeft = place.firstMid + (pawn ? 60 : -60) * place.k;
  at.setProperty("--king-room", `${Math.floor(screen.getBoundingClientRect().right - SIDE_FEEL.margin - kingLeft - 4)}px`);
}
