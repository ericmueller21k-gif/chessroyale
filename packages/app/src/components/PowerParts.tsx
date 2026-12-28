import { t as say } from "../i18n/index.ts";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BoardTurn, type QuarterTurn } from "../board-view.ts";
import type { ComponentChildren, JSX } from "preact";
import type { ChandyMove, DiceRoll, PowerEvent, PowerEventKind, WaterGrowth } from "@chessroyale/core";
import { bossKit, facingOf, placeFacing, type BossKit } from "../characters/kits.ts";
import { mirrorFor } from "../characters/sprite-kit.ts";
import type { BossView } from "../game.ts";
import type { PieceDecor } from "../board/types.ts";
import type { Character } from "../characters/sprite.ts";
import { BossFace, drawnX, playInPlace } from "./BossCharacter.tsx";
import { BossEffect, BossMoment, frameImage, type BoardItem, type WarmStep } from "./BossEffect.tsx";
import { COMPUTER_LAYOUT } from "./MatchMenu.tsx";
import { bannerLength } from "./FightBanner.tsx";
import { squareXY } from "./GodKing.tsx";
import { Avatar } from "./Items.tsx";
import { pawnLook } from "../looks.ts";
import type { Priority } from "../speech.tsx";
import { play, type SoundName } from "../sound.ts";
import { media } from "../media";
import { notTwice } from "../characters/said.ts";
import { useStartDelay } from "./Timed.tsx";
import { ems } from "./Fit.tsx";

/**
 * The pieces every boss's powers on screen are built from, and the shape each boss's screen file fills in (BossUi):
 * its moments (a banner, the boss casting, the effect) and its layer over the board. Each boss's file
 * (components/<Boss>.tsx) uses these; BossPowers.tsx puts them together (and is what the screens import).
 */

/**
 * One power's moment on screen: when its own clock starts (ms, wall clock) and how long it takes from then; `lead`, how
 * long its banner is up before that (its banner shows a boss banner's whole length: bannerLeadMs in boss-timing.ts).
 */
export interface Moment {
  kind: PowerEventKind;
  key: string;
  at: number;
  ms: number;
  lead?: number;
  square?: string;
  /** A wave of fireballs: their squares, in the order they land; those that fizzled (the crowd's king stood there). */
  squares?: string[];
  fizzled?: string[];
  /** Birdie's train rode a line whose piece your move saved: nothing hit (Nov 24). */
  missed?: true;
  /** Birdie's train warned, or rode, a line with none of your pieces (Dec 13): nothing to save, nothing hit. */
  empty?: true;
  /** Hollow's first cover of the dark. */
  first?: true;
  /** Hollow's block of the dark: its size (2 or 3). */
  size?: number;
  /** Big Boy's tower: its height after this block (`stack`), or as it fell (`topple`). */
  height?: number;
  /** Grex's fireproof laugh: which of his lines (from the seed). */
  pick?: number;
  /** Wrangler's drag standing in for his showdown (none could be lined up). */
  ult?: true;
  /** Chub & Chirp's carrot pulled: by whom; his spin: his tier and the prize he got. */
  by?: "crowd" | "boss";
  tier?: number;
  prize?: string[];
  /** The hippo gardener's watering: what came up where, in the order it plays. */
  growth?: WaterGrowth[];
  /** Dash's clock fit: how many smacks; his flag on a time bank: its count toward the timeout limit (from 1). */
  count?: number;
  /** Don Dough's dough or gold piece: its kind (p, n, b, r, q). */
  shape?: string;
  /** Don Dough's opening comment: the library's name for your opening (none: his fallback). */
  opening?: string;
  /** Chandy's upgrade: the rifle's stage now, and the move it unlocked. */
  stage?: number;
  unlock?: ChandyMove;
  /** The Stranger's finisher: his held move (the board shows it from the kill: strangerBoard). */
  move?: string;
  /** A Battle Tower floor of several: the boss who cast it (his id), for its banner, his figure and his words (audit 2, finding 1). */
  boss?: string;
  /** A Battle Tower piece item's landing: which item (TowerItem.tsx). */
  item?: string;
  /** The Dice Block's moment: its roll as it landed (DiceBlock.tsx). */
  dice?: DiceRoll;
}

/** Which of a boss kit's moments a power's moment is (its animation and lines: characters/power-art.ts). */
export type KitMoment = "power" | "powerHit" | "ultimateWarn" | "ultimate" | "ultimateHit" | "plantMany" | "plant" | "cheer" | "bigCheer" | "shrug" | "place" | "wince" | "caught" | "sorry" | "dryUp" | "fold" | "revision" | "superFreeze";

/** What a moment's view gets: the moment, the clock, and the helpers every moment uses. */
export interface MomentProps {
  boss: BossView;
  moment: Moment;
  now: number;
  /** ms into the moment. */
  t: number;
  orientation: "white" | "black";
  side: "w" | "b";
  kit: BossKit | null;
  /**
   * The power's banner (the God King's cut-in style), from `from` ms into the moment (0: its start): its window in the
   * moment's beats is BOSS_BANNER.ms, or until `until` ms into the moment where the power itself starts sooner (it's
   * off the board by then, so nothing the power does plays under it). Since Oct 24 it shows a boss banner's whole
   * length (bossBannerMs): one from the start is up through the moment's `lead` too, before its clock starts; one later
   * in it grows in place. Every window is in POWER_BANNERS (boss-timing.ts; a test keeps them the same). Null outside.
   */
  banner: (text: string, sub?: string, tone?: string, until?: number, from?: number, by?: { label: string; face: ComponentChildren }) => JSX.Element | null;
  /**
   * The boss casting by the board's top-left corner, its animation's `hit` cue landing at `hitAt` (ms into the moment). `toward`: the
   * squares it acts on, for a kit that stands where it fits (BossKit.castFit: casterSide).
   */
  cast: (hit: string, hitAt: number, toward?: readonly string[]) => JSX.Element | null;
  /** The boss's animation for this moment, from its kit (e.g. freezeCast, pieThrow, check, blizzard, funhouse); null without one. */
  anim: () => string | null;
}

/** One kind of power moment on screen (a freeze, the warning, a wave of fireballs…). */
export interface MomentUi {
  /** Its place when several play in one turn (passives first, then the warning, then ultimates). */
  order: number;
  /** Which of the kit's moments it is. Left out: none (no animation or line of the kit's: Dash's screen-only clock tap). */
  kit?: KitMoment;
  /**
   * What it means for you, in the dock, only where no banner says it (a moment without a banner, or whose banner has no
   * line under its name). Left out: the dock keeps the turn's own line (the boss's move). Never the power's name: the
   * banner names it, and the boss's bubble is his character (DECISIONS.md, "Nothing said twice"). `t`: ms into the moment, for a
   * line that's only true from one of its beats on (Santa's ride: nothing moved until a rider has landed); null until then.
   */
  dock?: (m: Pick<Moment, "kind" | "squares" | "fizzled" | "shape" | "missed" | "count" | "empty" | "pick">, t?: number) => string | null;
  /** When what it puts on a square appears there (ms, wall clock); undefined: it puts nothing on that square. */
  appearAt?: (m: Moment, square: string, orientation: "white" | "black") => number | undefined;
  /** It plays on a screen of its own (the funhouse, his extra move, the Big Bounce) when this says so. */
  own?: (boss: BossView) => boolean;
  /** Its line, when the kit's lines for its moment aren't the whole story (Hollow's first cover of the dark). */
  line?: (kit: BossKit | null, m: Pick<Moment, "kind" | "key" | "first" | "pick" | "ult" | "by" | "tier" | "shape" | "opening" | "height">) => string | null;
  /** When the boss says its line (ms into the moment: as it begins unless given), into its voice (speech.tsx). */
  lineAt?: number;
  /**
   * A second line later in it (ms into the moment), said as `lineAt`'s is, with the same priority: the Stranger's Soul Blade, his line as he
   * lands by his piece and another as your rook falls (Dec 14). Left out: one line.
   */
  lineLater?: { at: number; line: (kit: BossKit | null, m: Pick<Moment, "kind" | "key" | "pick">) => string | null };
  /** How much its line matters (speech.tsx): an ultimate's cuts in on another line, anything else waits its turn. */
  priority?: (m: Pick<Moment, "kind" | "first">) => Priority;
  /** What it shows over the board (called as a function by PowerMoment, so the board's elements stay as they were). */
  view: (p: MomentProps) => ComponentChildren;
}

/** What a boss's layer over the board gets. */
export interface BoardLayerProps {
  boss: BossView;
  p: NonNullable<BossView["powers"]>;
  /** The position the board shows. */
  board: string;
  orientation: "white" | "black";
  /** The board's quarter turn (Boingo's funhouse): place squares with it (onSquare). */
  turn: QuarterTurn;
  moments: readonly Moment[];
  now: number;
  /** When a square's ice, pie, fire… appears during a moment (ms, wall clock); 0: it's simply there. */
  appearAt: (square: string) => number;
}

/** A boss's powers on screen: its moments by kind, its ultimate's name, and its layer over the board. */
export interface BossUi {
  /** Its BOSS_ROSTER id. */
  id: string;
  moments: Partial<Record<PowerEventKind, MomentUi>>;
  /** Its ultimate, as the rage warning names it, and when the warning says it comes ("Next turn" unless given). */
  ultimate: { name: string; when?: string; in?: (boss: BossView) => { name: string; when?: string } | null };
  /**
   * Its passive's own bar, in the boss bar's row under the rage meter (Hollow's bulbs, Puddles' Seeds); `moments`: the boss
   * screen's moments now. Nothing: no such row. (The rows sit under the name and its level, left aligned with them.)
   */
  bar?: (p: { boss: BossView; moments: () => Moment[] }) => ComponentChildren;
  /** Its ultimate's own piece beside the rage meter, in the same row (Moo's moon). Nothing: the rage meter alone. */
  ultBar?: (p: { boss: BossView; moments: () => Moment[] }) => ComponentChildren;
  /**
   * Its prop in the boss bar's free room at the right, under the status ("Strikes in 3 moves", "58 moves left"): a slot
   * of the bar's own size, positioned (`.boss-prop` is its containing block, nothing in it clips), nothing by default. A
   * test link's `?barslot=1` outlines it with a dashed line, so a screenshot shows the room.
   */
  barProp?: (p: { boss: BossView; moments: () => Moment[]; crowdMoved?: boolean }) => ComponentChildren;
  /**
   * A computer's lone boss bar from 1100 px (his figure beside the board): its barProp is drawn at his feet by the board's bottom-left
   * corner instead (BossSide's `.boss-side`; the bar's room left empty). Don Dough's oven timers (Eric, Nov 27).
   */
  sideProp?: boolean;
  /**
   * Its barProp is drawn in a Battle Tower floor's split bar too, in his own part (TowerBar; Babur's pump, Nov 20: his balloons
   * grow there as in his own bar). Left out: the split bar draws no prop for it.
   */
  towerProp?: boolean;
  /**
   * The dock's line for its turn when that turn brought no move to show (Alfil's fusion was his move: "Alfil spent his
   * move on the fusion."); null or left out: none.
   */
  noMove?: (boss: BossView) => string | null;
  /** Its layer over the board (PowerBoard): `under` goes beneath the board's power layer, `over` inside it. */
  board?: (p: BoardLayerProps) => { under?: ComponentChildren; over: ComponentChildren };
  /**
   * It never steps up to the board's corner to cast: every moment of its plays where it stands (`InPlace`, `pm-stay`), the RAGE
   * warning's too (Dash, Nov 3: his figure never covers a square).
   */
  inPlace?: boolean;
  /**
   * His moments while he thinks, at the start of his turn (Alfil's early landing, Moo's Full Moon, Birdie's train...), from his own
   * view (on a floor of several, his own part). Left out: none. The boss screen gathers every boss's (turnMomentsOf).
   */
  turnMoments?: (boss: BossView) => Moment[];
  /**
   * What the board shows while one of his moments plays, instead of the game's position (Big Boy's pieces in the air, Birdie's
   * train, Folio's Revision...); null: the position as it is. The boss screen asks every boss on the side in the screens' order and
   * takes the first answer (shownBoardOf), so that order decides who wins when two answer at once.
   */
  shownBoard?: (p: ShownProps) => ShownBoard | null;
  /** The board's jolt now (Big Boy's landings and crash, Sawyer's board saw, Alfil's Slam); null: none. The first boss's answer, in the screens' order. */
  jolt?: (p: { moments: readonly Moment[]; moment: Moment | null; now: number }) => "bump" | "crash" | null;
  /** His drawings made ahead, in idle slices, once his figure is up (`ch`: the figure drawn there; a phone's bar may have its own). */
  prewarm?: (ch: Character, boss: BossView) => void;
  /**
   * What his battle draws that isn't his figure's or his powers' animations, made ahead with them (BossEffect.tsx prewarmAnims, each
   * step a small one): on the Boss raid screen once he's picked, and as his battle starts. Tick's still in Dash's bar, the foreman's in Timber's.
   */
  warm?: () => WarmStep[];
  /** A new battle: his screen's own state forgotten (what he has shown, where his moments were). */
  reset?: () => void;
}

/** What a boss's shownBoard is asked with: his own view (his part on a floor of several), the screen's moments, its clock, the board so far. */
export interface ShownProps {
  boss: BossView;
  moments: readonly Moment[];
  now: number;
  /** The position the board shows so far (the game's, with the boards that go under every answer). */
  fen: string;
  orientation: "white" | "black";
}

/** What the board shows meanwhile (BossUi.shownBoard). */
export interface ShownBoard {
  fen: string;
  /**
   * The eval bar's position meanwhile, one the rules can read (the one before his moment, or `fen` where no piece is in the air). Left
   * out: the game's. The bar asks the rules about it, and a board drawn without its king took the screen down (the Storm, Dec 23).
   */
  evalFen?: string;
  /** The board's last-move mark meanwhile (null: none). Left out: the board's own. */
  lastMove?: string | null;
  /** The board doesn't animate its changes meanwhile (his moment draws them). */
  still?: boolean;
  /** The newest move isn't named yet, in the dock or the move list (Smudgy's reveal under the paint). */
  hush?: boolean;
  /** What the board draws on its pieces meanwhile, instead of the battle's own (Puddles' plants). */
  decor?: PieceDecor;
  /** A board under the rest (Chandy's queen lock, the Stranger's finisher; a hold of the board only, Sawyer's): the next answers start from it. */
  under?: boolean;
}

/**
 * A run of the boss's own animations where it stands (playInPlace), started once per moment (`runKey`) from `since`: for a
 * moment marked `pm-stay`, whose boss doesn't step up to the board's corner.
 */
export function InPlace({ runKey, anims, since, boss }: { runKey: string; anims: readonly string[]; since: number; /** Whose run (his name): on a floor of several only his figure plays it. */ boss?: string }) {
  useLayoutEffect(() => playInPlace(runKey, anims, since, undefined, boss), [runKey]);
  return null;
}

/** Whether the screen is a computer's (the boss stands by the board's bottom-left corner, not in a phone's bar). One query, read as it's drawn. */
const computer = typeof matchMedia === "function" ? matchMedia(media(COMPUTER_LAYOUT)) : null;
export const onComputer = () => !!computer?.matches;

/**
 * Which side of the board's top a boss casting on a phone stands on (BossKit.castFit): the side away from the middle of the squares it
 * acts on as they're drawn, so it faces them across the board (Eric, Dec 5: "if he's doing something with a piece on the left, but it's
 * on mobile, and he can't go to the left because there's no room, then he should be standing to the right where there's room and
 * pointing ... redrawing him so he faces the left"). None given: the left, as ever.
 */
export function casterSide(squares: readonly string[], orientation: "white" | "black"): "left" | "right" {
  if (!squares.length) return "left";
  const x = squares.reduce((sum, sq) => sum + squareXY(sq, orientation).x, 0) / squares.length;
  return x < 400 ? "right" : "left";
}

/**
 * The boss casting for a moment, its `anim` from `since` (timed so its cue lands on the effect). On a phone it steps up to the
 * board's top-left corner (`.pm-caster`, just under the bar where it stands; its usual spot empty meanwhile). On a computer it
 * casts where it stands, by the board's bottom-left corner, its words beside it (Eric, Nov 4: Hollow's darkness drew him at the
 * board's top-left, half off the window, his words left at the bottom: docs/decisions/2026-11-04-battle-desktop-fixes.md).
 * A kit that stands where it fits (BossKit.castFit; Chandy first, Dec 5) is drawn in its own frame's shape at its bar's size, whole over
 * the board's top on the side away from what it acts on (`toward`, casterSide), facing it: never squeezed into a box of another shape.
 */
export function Cast({ boss, anim, since, now, then = "idle", runKey, class: cls = "", style, toward = [], orientation = "white" }: { boss: string; anim: string; since: number; now: number; then?: string; runKey: string; class?: string; style?: Record<string, string>; toward?: readonly string[]; orientation?: "white" | "black" }) {
  if (onComputer()) return <InPlace runKey={runKey} anims={[anim]} since={since} boss={boss} />;
  if (now < since) return null;
  const kit = bossKit(boss);
  if (kit?.castFit) {
    const side = casterSide(toward, orientation);
    const flip = mirrorFor(facingOf(kit, kit.ch), side === "left" ? "right" : "left");
    const fit = { "--pm-w": String(kit.ch.w), "--pm-h": String(kit.ch.h), "--pm-fy": String(kit.ch.foot[1]), "--pm-scale": String(kit.barScale ?? 1) };
    return (
      <span class={`pm-caster pm-fit pm-${side} ${cls}${flip ? " pm-mirror" : ""}`} data-side={side} style={{ ...style, ...fit }}>
        <BossMoment boss={boss} anim={anim} since={since} then={then} />
      </span>
    );
  }
  // (Facing the board, as everywhere it stands (Nov 17, kits.ts `placeFacing`): a drawing that faces away mirrored about its feet, so
  // its feet stay on the corner and what it throws leaves the hand that's drawn: casterPoint.)
  const mirror = !!kit && placeFacing(kit, kit.ch, "caster").mirror;
  // (Its frame's shape and its feet, its bar's size and how far in from its frame's left its drawing starts as it's turned: the corner's box
  // is worked out from them, styles.css `.pm-caster`. Eric, Dec 5: docs/decisions/2026-12-05-boss-room-every-size.md.)
  const fit = kit
    ? {
        "--pm-w": String(kit.ch.w),
        "--pm-h": String(kit.ch.h),
        "--pm-fx": `${(100 * kit.ch.foot[0]) / kit.ch.w}%`,
        "--pm-foot": String(kit.ch.foot[0]),
        "--pm-fy": String(kit.ch.foot[1]),
        "--pm-scale": String(kit.barScale ?? 1),
        "--pm-dl": String(castLeft(kit.ch, [anim, then], mirror)),
      }
    : {};
  return (
    <span class={`pm-caster ${cls}${mirror ? " pm-mirror" : ""}`} style={{ ...style, ...fit }}>
      <BossMoment boss={boss} anim={anim} since={since} then={then} />
    </span>
  );
}

/**
 * How far right `Cast` nudges a corner box `left` % in and `width` % wide (of the board) so its drawing starts inside the window, as CSS
 * (styles.css `.pm-caster`'s margin, the same sum): a throw that leaves from a point in a hand-set box (Hollow's darkness from his
 * chest) starts that much further right too.
 */
export function casterNudge(boss: string, anims: readonly string[], left: number, width: number): string {
  const kit = bossKit(boss);
  const dl = kit ? castLeft(kit.ch, anims, placeFacing(kit, kit.ch, "caster").mirror) : 1;
  return `max(0%, -1 * ((100vw - 100%) / 2 + ${left}% + ${dl} * ${width}%))`;
}

/**
 * How far in from its frame's left a figure's drawing starts in any frame of `anims`, a share of its frame's width, turned about its feet
 * (`mirror`) as `Cast` turns it: the corner keeps that drawing inside the board's left edge (styles.css `.pm-caster`). Once a figure.
 */
const lefts = new Map<string, number>();
export function castLeft(ch: Character, anims: readonly string[], mirror: boolean): number {
  const key = `${ch.id}|${anims.join(",")}|${mirror ? 1 : 0}`;
  let at = lefts.get(key);
  if (at !== undefined) return at;
  let left = ch.w, right = -1;
  if (typeof ImageData !== "undefined")
    for (const a of anims)
      for (const f of ch.anims[a]?.frames ?? []) {
        const d = frameImage(ch, f).data;
        for (let y = 0; y < ch.h; y++)
          for (let x = 0; x < ch.w; x++)
            if (d[(y * ch.w + x) * 4 + 3]) {
              if (x < left) left = x;
              if (x > right) right = x;
            }
      }
  at = right < 0 ? 0 : (mirror ? 2 * ch.foot[0] - (right + 1) : left) / ch.w;
  lefts.set(key, at);
  return at;
}

/**
 * Where a pixel of a boss's frame (a paw, a hand) is on the board as it casts at the board's top-left corner on a phone (`Cast`), in % of
 * the board's width: `box` is its `.pm-caster` box (% of the board: its CSS left, top and width), its figure turned as `Cast` turns it
 * (the same mirror as figurePoint's: drawnX). So a carrot or a hoop leaves the paw that's drawn, turned or not (Nov 17).
 */
export function casterPoint(kit: BossKit, box: { left: number; top: number; width: number }, x: number, y: number): { x: number; y: number } {
  const k = box.width / kit.ch.w;
  return { x: box.left + drawnX(kit.ch, x, placeFacing(kit, kit.ch, "caster").mirror) * k, y: box.top + y * k };
}

export const at = (square: string, orientation: "white" | "black", turn: QuarterTurn = 0) => {
  const { x, y } = squareXY(square, orientation, turn);
  return { left: `${(x - 50) / 8}%`, top: `${(y - 50) / 8}%` };
};
/**
 * A square's column and row on the board's own squares (eighths of --board-size: exactly on it at any size); on a turned
 * board (`turn`: BoardTurn), where it's drawn.
 */
export const onSquare = (square: string, orientation: "white" | "black", turn: QuarterTurn = 0) => {
  const { x, y } = squareXY(square, orientation, turn);
  return { "--sq-x": String((x - 50) / 100), "--sq-y": String((y - 50) / 100) };
};

/**
 * When each fire tile's current stage began on this device (the first time it was seen at it): the step up (spread2,
 * spread3) plays from then. A screen drawn again carries on; it doesn't start over.
 */
const stageSeen = new Map<string, number>();
export function stageSince(key: string, now: number): number {
  let t = stageSeen.get(key);
  if (t === undefined) {
    t = now;
    stageSeen.set(key, t);
    if (stageSeen.size > 200) stageSeen.delete(stageSeen.keys().next().value!);
  }
  return t;
}

/**
 * The rage meter's number, 0-100 (full once the one-turn warning has come or the ultimate is on its turn; empty while its
 * effect runs), or null when the boss shows no meter now (none, or the battle is over). One function for the meter and for
 * Moo's moon beside it, so they never say two things.
 */
export function ragePct(boss: Pick<BossView, "powers" | "result">): number | null {
  const p = boss.powers;
  if (!p || p.rage === null || boss.result) return null;
  const now = p.ultAt !== null && !p.paused;
  return p.warned || now ? 100 : Math.round((p.rage ?? 0) * 100);
}

export const PIECE_WORD: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** A small, stable hash, for picking a line the same everywhere. */
export const hash = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/**
 * The rage warning on screen (every boss's: BossPowers.tsx's WARN; Dash's Scramble Rush's too): RAGE!, "Next turn: <its name>",
 * and the boss's warning cast, at the board's corner or where it stands (`inPlace`).
 */
export function rageWarn({ moment, banner, cast, anim }: MomentProps, name: string, when = say("boss.nextTurn"), inPlace = false) {
  const a = inPlace ? anim() : null;
  return (
    <div class={`power-moment pm-warn${inPlace ? " pm-stay" : ""}`}>
      {banner(say("boss.rage"), say("boss.rageComes", { when, name }), "rage")}
      {inPlace ? a && <InPlace runKey={moment.key} anims={[a]} since={moment.at} /> : cast("", 0)}
    </div>
  );
}

/** A line from a boss kit's lines for one of its moments, picked by the moment's key (the same everywhere); null without one. */
export function kitLine(kit: BossKit | null, moment: KitMoment, key: string): string | null {
  const lines = (kit?.lines as Partial<Record<string, readonly string[]>> | undefined)?.[moment];
  return lines?.length ? notTwice(lines, key, hash(key)) : null;
}

/**
 * Something flying from the boss's corner of the board (its top-left) to a square: the ice bolt (pointed at its
 * target) or the pie (tumbling), over `ms`. `fromSquare`: from that square instead, on every screen (Boingo's pie splitting
 * off a piece's face onto the squares behind it); `bit`: a small piece of it (half the size).
 */
/** Where a flight leaves on a computer (the board 800 across): the board's left edge, at the standing boss's hands. */
const SIDE_FROM = { x: -16, y: 680 } as const;
/** Where it leaves on a phone: the boss's corner of the board, its top-left (Cast). */
const CORNER_FROM = { x: 60, y: 30 } as const;
/** Where something the boss throws leaves from, as he's drawn on this screen (Cast): for a flight drawn outside `Flight` (Santa's piece). */
export const flightFrom = (): { x: number; y: number } => (onComputer() ? SIDE_FROM : CORNER_FROM);
export function Flight({ name, anim, square, orientation, since, ms, aim = false, from: fromPct, fromNudge, fromSquare, bit = false }: { name: "iceBolt" | "pieFly" | "sparkFly" | "darkPour" | "blockFly"; anim?: string; square: string; orientation: "white" | "black"; since: number; ms: number; aim?: boolean; from?: { x: number; y: number }; /** `from`'s box nudged right as `Cast` nudges it (casterNudge), as CSS. */ fromNudge?: string; fromSquare?: string; bit?: boolean }) {
  const turn = useContext(BoardTurn);
  const delay = useStartDelay(since);
  const { x, y } = squareXY(square, orientation, turn);
  // (From the boss's corner of the board; Hollow's darkness from the void in his chest, given in % of the board. On a computer from
  // where the boss stands, by the board's bottom-left corner: Cast.)
  const inBox = !fromSquare && !onComputer() && !!fromPct;
  const from = fromSquare ? squareXY(fromSquare, orientation, turn) : onComputer() ? SIDE_FROM : fromPct ? { x: fromPct.x * 8, y: fromPct.y * 8 } : CORNER_FROM;
  const angle = (Math.atan2(y - from.y, x - from.x) * 180) / Math.PI;
  const style: Record<string, string> = {
    left: inBox && fromNudge ? `calc(${(from.x - 50) / 8}% + ${fromNudge})` : `${(from.x - 50) / 8}%`,
    top: `${(from.y - 50) / 8}%`,
    "--fx": `${(x - 50) / 8}%`,
    "--fy": `${(y - 50) / 8}%`,
    animationDuration: `${ms}ms`,
    animationDelay: `${delay}ms`,
    ...(aim ? { rotate: `${angle}deg` } : {}),
  };
  return (
    <span class={`pw-flight ${name}${bit ? " bit" : ""}`} style={style}>
      <BossEffect name={name} anim={anim} since={since} />
    </span>
  );
}

/**
 * The power banner's type (Eric, Nov 29: "the ones on the left win out completely ... the style for all of the text on the left ...
 * just with the proper alignment"): the cut-in's own faces, as before Nov 28: the title in the heavy italic (`.fb-text`: Inter's Black
 * Italic, bundled since Dec 5, the face the stills he picked drew; no iPhone has Arial Black), the name
 * in the pixel face (`.kc-label`), the line in capitals; kept from Nov 28: centered, the title's lines one size, at most two. Sizes
 * in cqw (hundredths of the board's width: styles.css, `.power-cut`), so the fit needs no layout.
 */
export const BANNER_FONT = '"Banner Inter", "Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif';
/** The name's face (styles.css `.kc-label`). */
export const NAME_FONT = '"Press Start 2P", ui-monospace, monospace';
/** The words' share of the banner (cqw): between the boss's portrait and your pawn (styles.css, `.power-cut .kc-words`). */
const ROOM = 42;
/** The title's size when it fits (cqw), and the name's (`.kc-label`'s own). */
const TITLE_MAX = 8;
const NAME_MAX = 2.6;

const bannerEms = (text: string, weight: string, spacing: number, face: string = BANNER_FONT) => ems(text, weight, spacing, face);

/**
 * The banner's fit: the title on one line or two (split at the space that makes its longer line shortest), every line one size,
 * the size that fits its longest line in the words' share (never above TITLE_MAX); the name on one line, smaller only if it must.
 * (Before: each word wrapped on its own and the longest one sized the title, so "STORM OF TWO WORLDS!" took three ragged lines.)
 */
export function fitBanner(text: string, name: string, measure: (text: string, weight: string, spacing: number, face?: string) => number = bannerEms): { lines: string[]; size: number; nameSize: number } {
  // (Margin: the letters' stroke and shadow.)
  const wide = (line: string) => measure(line, "italic 900", 0.02) + 0.15;
  const words = text.split(" ");
  let lines = [text];
  let longest = wide(text);
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const w = Math.max(...two.map(wide));
    if (w < longest && longest * TITLE_MAX > ROOM) [lines, longest] = [two, w];
  }
  const size = Math.min(TITLE_MAX, ROOM / longest);
  const nameSize = Math.min(NAME_MAX, ROOM / (measure(name, "400", 0.06, NAME_FONT) + 0.3));
  return { lines, size: Math.floor(size * 100) / 100, nameSize: Math.floor(nameSize * 100) / 100 };
}

/**
 * The power's banner: the God King's cut-in style, the boss on the left and your pawn on the right; off the board by
 * `ms` (BOSS_BANNER.ms, or sooner where the power starts sooner: PowerMoment's `banner`).
 */
export function PowerBanner({ boss, side, text, sub, tone = "", ms, by }: { boss: BossView; side: "w" | "b"; text: string; sub?: string; tone?: string; ms: number; by?: { label: string; face: ComponentChildren } }) {
  // (`by`: a banner that isn't a boss's power (a Battle Tower item's landing): its own label and face on the left.)
  const name = by?.label ?? boss.name.replace(/^The /, "");
  // (Fitted again once the faces have loaded, where a battle opens before they have: measured in the fallback until then. Asked with the
  // words: a face's Cyrillic is a file of its own, and without them only the Latin one is asked about.)
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    const faces = [[`italic 900 10px ${BANNER_FONT}`, text], [`400 10px ${NAME_FONT}`, name]].filter(([f, words]) => !document.fonts.check(f!, words));
    if (faces.length) void Promise.all(faces.map(([f, words]) => document.fonts.load(f!, words))).then(() => setLoaded((n) => n + 1), () => undefined);
  }, [text, name]);
  const fit = useMemo(() => fitBanner(text, name), [text, name, loaded]);
  return (
    <div class={`fight-banner king-cut power-cut ${tone}`} style={bannerLength(ms)} role="alert" aria-label={sub ? `${by ? by.label : boss.name}: ${text} ${sub}` : `${by ? by.label : boss.name}: ${text}`}>
      <div class="fb-flash" />
      <div class="fb-band">
        <div class="fb-lines" />
        <span class="kc-portrait pc-boss">{by ? by.face : <BossFace boss={boss} />}</span>
        <span class="fb-words kc-words">
          <span class="kc-label" style={{ fontSize: `${fit.nameSize}cqw` }}>{name}</span>
          <span class="fb-text kc-text" style={{ fontSize: `${fit.size}cqw` }}>
            {/* (A space between the lines, so its text reads as the whole title.) */}
            {fit.lines.map((line, i) => [i > 0 ? " " : null, <span key={i} class="kc-line">{line}</span>])}
          </span>
          {sub && <span class="fb-sub">{sub}</span>}
        </span>
        {/* (Your own pawn, as your profile has it: the God King keeps his banner only for his save, LastStand.tsx.) */}
        <span class="kc-target pc-pawn">
          <Avatar look={pawnLook({ id: "", isYou: true, isBot: false }).look} side={side} />
        </span>
      </div>
    </div>
  );
}

/**
 * Plays a sound once per key when `now` reaches `at` (a layout effect: heard as it's seen, whatever the screen does
 * next), through the mute switch: a beat of a power on the board that no sprite's cue plays (Wrangler's yanks, Alfil's
 * pieces landing).
 */
const played = new Set<string>();
export function SoundAt({ id, at, now, sound }: { id: string; at: number; now: number; sound: SoundName }) {
  const due = now >= at && now < at + 1500;
  useLayoutEffect(() => {
    if (!due || played.has(id)) return;
    played.add(id);
    if (played.size > 200) played.delete(played.values().next().value!);
    play(sound);
  }, [due]);
  return null;
}

export type { BoardItem };

const DOUGH_KINDS = new Set<string>(["doughDrop", "doughRise", "doughSquash"]);
/**
 * A moment's key (its line's pick and the voice's dedupe): the boss, the kind, the turn, who caused it; for Don Dough's dough also
 * its square, since two lumps can rise (or be squashed) on one move.
 */
export const momentKey = (bossId: string | undefined, e: Pick<PowerEvent, "kind" | "turn" | "by" | "square">): string =>
  `${bossId}:${e.kind}:${e.turn}${DOUGH_KINDS.has(e.kind) && e.square ? `:${e.square}` : ""}${e.by ? `:${e.by}` : ""}`;
