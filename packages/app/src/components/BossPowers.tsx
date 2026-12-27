import { t as say } from "../i18n/index.ts";
import type { ComponentChildren } from "preact";
import { useContext, useLayoutEffect, useRef } from "preact/hooks";
import { BoardTurn, type QuarterTurn } from "../board-view.ts";
import { BOSS_BANNER, BOSS_POWERS, bossBannerMs, type PowerEventKind } from "@chessroyale/core";
import { KING_ATTACK, bannerLeadMs, bossRules, followSplats, mateMoments, powerFxMs, powerMomentMs, roadblockSquare, sideToMove, unfollowSplats } from "@chessroyale/chess";
import { bossKit, liveKit, type BossKit } from "../characters/kits.ts";
import { cueAt } from "../characters/power-art.ts";
import type { BossView } from "../game.ts";
import { BOINGO_UI, angleView, boingoDecor } from "./Boingo.tsx";
import { BIGBOY_UI } from "./BigBoy.tsx";
import { GINGER_UI } from "./Ginger.tsx";
import { GREX_UI, grexDecor } from "./Grex.tsx";
import type { PieceDecor } from "../board/types.ts";
import { HOLLOW_UI } from "./Hollow.tsx";
import { SAWYER_UI } from "./Sawyer.tsx";
import { PIG_UI } from "./Pig.tsx";
import { RECLUSE_UI } from "./Recluse.tsx";
import { ALFIL_UI } from "./Alfil.tsx";
import { HOPPER_UI } from "./Hopper.tsx";
import { SMUDGY_UI } from "./Smudgy.tsx";
import { MOO_UI } from "./Moo.tsx";
import { GARDENER_UI } from "./Gardener.tsx";
import { TIGER_UI } from "./Tiger.tsx";
import { FOLIO_UI } from "./Folio.tsx";
import { TIMBER_UI } from "./Timber.tsx";
import { DASH_UI } from "./Dash.tsx";
import { ZEBRA_UI } from "./Zebra.tsx";
import { CHANDY_UI } from "./Chandy.tsx";
import { BIRDIE_UI, birdieDecor } from "./Birdie.tsx";
import { santaDecor } from "../dungeon/holiday/SantaHats.tsx";
import { SANTA_UI, hatsShown } from "../dungeon/holiday/SantaSleigh.tsx";
import { SNOWMAN_UI } from "../dungeon/holiday/SnowmanPowers.tsx";
import { STRANGER_UI } from "./Stranger.tsx";
import { ITEM_MOMENT, itemShownBoard } from "./TowerItem.tsx";
import { DICE_CAST_MOMENT, DICE_MOMENT, DiceHover, diceDecor, diceShownBoard } from "./DiceBlock.tsx";
import { DiceHolds } from "./DiceCast.tsx";
import { onSquare, Cast, PowerBanner, kitLine, momentKey, rageWarn, ragePct, type BossUi, type Moment, type MomentProps, type MomentUi, type ShownBoard } from "./PowerParts.tsx";
import { CRITICAL, NORMAL, bossVoice, type Priority } from "../speech.tsx";
import { useFrameNow } from "./Countdown.tsx";
import { partOf, partsOf, sideOf } from "../boss-side.ts";
import { playTip, tipNow } from "../power-tips.ts";

/**
 * Boss powers on screen: what every player sees, from the battle's shared state (NetBoss.powers), so online everyone
 * sees the same ice, the same pie and the same moment at the same time. Each boss's own beats, moments and board layer
 * are in its file (Ginger.tsx, Boingo.tsx, Grex.tsx, Hollow.tsx, BigBoy.tsx, Sawyer.tsx, Pig.tsx, on the shapes in PowerParts.tsx); this
 * puts them together:
 *
 * - The board layer (PowerBoard): the boss's own layer (ice, the pie, fire, the dark, a toy block), drawn over the
 *   pieces, never taking a tap.
 * - The moments (momentsOf / PowerMoment): as the turn passes to the crowd, after the boss's move shows, each power
 *   that came with it plays in turn, in the God King's banner style (the boss on the left, the moment in the middle,
 *   the God King on the right), with its board effect. The crowd's clock starts after them.
 * - The rage meter (RageMeter) in the boss bar: it fills over the battle (faster as the boss loses material or the
 *   crowd gets ahead), glows as it nears full, flashes for the one-turn warning, and is gone once the ultimate is spent.
 */

// Each boss's file, for the screens.
export { FREEZE, BLIZZARD, THAW, MELT_MS, prewarmGinger, thawLine, thawOver } from "./Ginger.tsx";
export { PIE, FUNHOUSE, FUNHOUSE_LINES, SPIN, angleView, funhouseFlipAt, funhouseLine, funhouseView, spinOf } from "./Boingo.tsx";
export { BURN, CANDLE, CandlePips, FIREBALL, FireBurn, SPARK, candleShotPath, candleShotTimes, fireCountdown, fireballLandAt, shadowItems, shadowsAt } from "./Grex.tsx";
export { DARK, DarkCost, HOLLOW_CASTER, hollowCastFrom } from "./Hollow.tsx";
export { PowerBanner, type Moment } from "./PowerParts.tsx";
// (What the battle screen and the boss's figure still name a boss for, with no hook of its own yet: the timed steps (Lights out, the
// Rush, the Dodge), Big Boy's snack in the intro, the God King's words on a moment, Grex's burn line, Dash's gag, Don Dough's gold, the
// Hidden Boss's block, Chandy's weapon screen, the Stranger's storm sheets. The boss architecture's later phases give them hooks.)
export { SnackTime, snackPawnShown } from "./BigBoy.tsx";
export { SHOWDOWN_KING_AT } from "./Pig.tsx";
export { noteMooMoments } from "./Moo.tsx";
export { DashHangOn, hangOnAt } from "./Dash.tsx";
export { fireLine } from "./Grex.tsx";
export { ZEBRA_BEATS, zebraGold } from "./Zebra.tsx";
export { LightsDock, LightsOutLayer, lightsStatus } from "./LightsOut.tsx";
export { RushLayer, rushBoard, rushDock } from "./DashRush.tsx";
export { DodgeLayer, FIRE_AT as CHANDY_FIRE_AT, dodgeDock, dodgeFen } from "./Chandy.tsx";
export { ChandyLook } from "./ChandyWeapon.tsx";
export { keepStranger, releaseStranger } from "./Stranger.tsx";
export { kingBlocked } from "./Recluse.tsx";

/**
 * Every boss with powers on screen, by its BOSS_ROSTER id, in the screens' order: the order the board's fold reads (shownBoardOf,
 * joltOf), so it decides whose board shows when two bosses on a floor both answer (the old chain's order: Chandy's and the Stranger's
 * boards go under everyone's, so they come first; then Big Boy, Sawyer, Wrangler, Alfil, Chub & Chirp, Smudgy, Puddles, Folio, Timber,
 * Don Dough, Birdie, Dash's "Hang on", and Santa's Sleigh Ride last: the dungeon's boss is never on a floor with another).
 */
let bossUis: ReadonlyMap<string, BossUi> | null = null;
// (Made on first use, not as this file loads: a boss's own file can load first (its figure, BossCharacter, asks this file for his
// prewarm), before his sheet exists.)
const BOSS_UI = (): ReadonlyMap<string, BossUi> => (bossUis ??= new Map(([CHANDY_UI, STRANGER_UI, GINGER_UI, BOINGO_UI, GREX_UI, HOLLOW_UI, BIGBOY_UI, SAWYER_UI, PIG_UI, RECLUSE_UI, ALFIL_UI, HOPPER_UI, SMUDGY_UI, MOO_UI, GARDENER_UI, TIGER_UI, FOLIO_UI, TIMBER_UI, ZEBRA_UI, BIRDIE_UI, DASH_UI, SANTA_UI, SNOWMAN_UI] as BossUi[]).map((u) => [u.id, u])));
/** A boss's own UI (its moments, bar pieces, props); null without one. */
export const bossUi = (boss: Pick<BossView, "id"> | null | undefined): BossUi | null => (boss?.id ? (BOSS_UI().get(boss.id) ?? null) : null);
/** Every boss's screen, in the screens' order. */
export const everyBossUi = (): Iterable<BossUi> => BOSS_UI().values();
let ranks: ReadonlyMap<string, number> | null = null;
const RANK = (): ReadonlyMap<string, number> => (ranks ??= new Map([...BOSS_UI().keys()].map((id, i) => [id, i])));
/** The bosses on the side (each his own part), in the screens' order. */
const inOrder = (boss: BossView): BossView[] => {
  const parts = partsOf(boss);
  return parts.length < 2 ? parts : [...parts].sort((a, b) => (RANK().get(a.id ?? "") ?? -1) - (RANK().get(b.id ?? "") ?? -1));
};

/** His moments while he thinks, every boss's on the side (BossUi.turnMoments), each from his own part, named his on a floor of several. */
export const turnMomentsOf = (boss: BossView): Moment[] => partsOf(boss).flatMap((b) => (bossUi(b)?.turnMoments?.(b) ?? []).map((m) => (sideOf(boss) ? { ...m, boss: b.id } : m)));

/**
 * What the board shows now (BossUi.shownBoard): the bosses on the side asked in the screens' order. An answer `under` the rest (Chandy's,
 * the Stranger's) is the position the next ones start from (`fen`; `under` keeps its stillness, last move and eval bar's position); the first other answer
 * is `top`, and the fold stops there.
 */
export const shownBoardOf = (boss: BossView, moments: readonly Moment[], now: number, fen: string, orientation: "white" | "black"): { fen: string; under: ShownBoard | null; top: ShownBoard | null } =>
  foldShownBoard([(base: string) => itemShownBoard(moments, now, base, orientation), (base: string) => diceShownBoard(boss, moments, now, base), ...inOrder(boss).map((b) => (base: string) => bossUi(b)?.shownBoard?.({ boss: b, moments, now, fen: base, orientation }))], fen);

/** shownBoardOf's fold (its own, for its test): each boss's answer in turn, asked with the position so far. */
export function foldShownBoard(asks: readonly ((fen: string) => ShownBoard | null | undefined)[], fen: string): { fen: string; under: ShownBoard | null; top: ShownBoard | null } {
  let under = null as ShownBoard | null;
  let base = fen;
  for (const ask of asks) {
    const s = ask(base);
    if (!s) continue;
    if (!s.under) return { fen: base, under, top: s };
    under = { fen: s.fen, still: !!under?.still || !!s.still, lastMove: s.lastMove ?? under?.lastMove, evalFen: s.evalFen ?? under?.evalFen };
    base = s.fen;
  }
  return { fen: base, under, top: null };
}

/**
 * The position the eval bar reads: the one the shown board names, else the `game`'s, never the drawn board on its own. The bar asks the
 * rules about it, and a drawn board can lack a king (thrown in the air by the Storm, Dec 23).
 */
export const evalFenOf = (shown: { under: ShownBoard | null; top: ShownBoard | null }, game: string): string => shown.top?.evalFen ?? shown.under?.evalFen ?? game;

/** The board's jolt now (BossUi.jolt): the first boss's answer, in the screens' order; null: none. */
export function joltOf(boss: BossView, moments: readonly Moment[], moment: Moment | null, now: number): "bump" | "crash" | null {
  for (const b of inOrder(boss)) {
    const j = bossUi(b)?.jolt?.({ moments, moment, now });
    if (j) return j;
  }
  return null;
}
/** The kinds of power moment a boss has (its file's), for the power tips' table test. */
export const bossMomentKinds = (id: string): PowerEventKind[] => Object.keys(BOSS_UI().get(id)?.moments ?? {}) as PowerEventKind[];

/** The rage warning, the same for every boss: the meter full, its ultimate coming. */
export const WARN: MomentUi = {
  order: 1,
  kit: "ultimateWarn",
  view: (p: MomentProps) => {
    const ui = bossUi(p.boss);
    // (Warned as it comes, this very turn: "Now".)
    const pw = p.boss.powers;
    const now = !!pw && pw.ultAt !== null && pw.ultAt === pw.turn;
    // (A boss whose moments all play where it stands, Dash: its warning too, never at the board's corner.)
    // (A boss whose ultimate changes by the battle, the Stranger's Gravity Well: this battle's.)
    const ult = ui?.ultimate.in?.(p.boss) ?? ui?.ultimate;
    return rageWarn(p, ult?.name ?? say("boss.itsUltimate"), now ? say("boss.now") : ult?.when, !!ui?.inPlace);
  },
};

const NOT_DRAWN: MomentUi = { order: 90, view: () => null };

/** Every kind of power moment, from the bosses' files: a power without one doesn't compile. */
let momentUis: Record<PowerEventKind, MomentUi> | null = null;
// (Made on first use, as BOSS_UI.)
const MOMENT_UI = (): Record<PowerEventKind, MomentUi> => (momentUis ??= {
  warn: WARN,
  ...GINGER_UI.moments,
  ...BOINGO_UI.moments,
  ...GREX_UI.moments,
  ...HOLLOW_UI.moments,
  ...BIGBOY_UI.moments,
  ...SAWYER_UI.moments,
  ...PIG_UI.moments,
  ...RECLUSE_UI.moments,
  ...ALFIL_UI.moments,
  ...HOPPER_UI.moments,
  ...SMUDGY_UI.moments,
  ...MOO_UI.moments,
  ...GARDENER_UI.moments,
  ...TIGER_UI.moments,
  ...FOLIO_UI.moments,
  ...TIMBER_UI.moments,
  ...DASH_UI.moments,
  ...ZEBRA_UI.moments,
  ...CHANDY_UI.moments,
  ...BIRDIE_UI.moments,
  ...STRANGER_UI.moments,
  ...SANTA_UI.moments,
  ...SNOWMAN_UI.moments,
  // (Bramble's draw nothing until his art is wired in; nobody meets him before then.)
  honeyLand: NOT_DRAWN,
  honeyPop: NOT_DRAWN,
  comb: NOT_DRAWN,
  combSeal: NOT_DRAWN,
  combEat: NOT_DRAWN,
  combWipe: NOT_DRAWN,
  combDry: NOT_DRAWN,
  // (A Battle Tower piece item's landing, Dec 5: not a boss's power; TowerItem.tsx.)
  item: ITEM_MOMENT,
  // (The Dice Block's roll landing, Dec 6: a piece, or a boss move cast for you; DiceBlock.tsx.)
  dice: DICE_MOMENT,
  diceCast: DICE_CAST_MOMENT,
});

/** Whether moments of this kind play on a screen of their own when theirs is the last thing that happened (MomentUi.own). */
export const ownKind = (kind: PowerEventKind): boolean => !!MOMENT_UI()[kind]?.own;

/** The moments that play on a screen of their own, in the order they're looked for. */
let ownKinds: PowerEventKind[] | null = null;
const OWN = (): PowerEventKind[] => (ownKinds ??= (Object.keys(MOMENT_UI()) as PowerEventKind[]).filter((k) => MOMENT_UI()[k].own));

/**
 * The moments a boss screen plays, ending at `until` (the screen's end: the crowd's clock starts then), one after
 * another. The funhouse has a screen of its own (after the move he plays for the crowd); so do Hollow's extra move and
 * Big Boy's Big Bounce; the rest come after the boss's move, as the turn passes to the crowd. A moment whose banner
 * shows longer than its beats give it (Oct 24: every banner a boss banner's whole length) starts its own clock (`at`)
 * that much later (`lead`, bannerLeadMs), its banner up meanwhile: everything it does comes after.
 */
export function momentsOf(boss: BossView, until: number): Moment[] {
  const p = boss.powers;
  if (!p || !until || !p.events.length) return [];
  const asks = ownAsks(boss);
  const only = OWN().find((k) => asks.some((b) => MOMENT_UI()[k].own!(b))) ?? null;
  // (A moment this app doesn't know, from a newer server, is passed over rather than read: Oct 17, Alfil's.)
  const list = p.events.filter((e) => MOMENT_UI()[e.kind] && (only ? e.kind === only : !MOMENT_UI()[e.kind].own)).sort((a, b) => MOMENT_UI()[a.kind].order - MOMENT_UI()[b.kind].order);
  let t = until - powerMomentMs(list);
  // (A Dice Block's landing met again on this turn gets its count in its key, so each one's sounds and line play: a party's members can
  // each roll theirs on one turn (Dec 10). The events are the same on every screen, so each screen counts the same. Only the dice's: a
  // boss's repeats keep their one key, as they always have.)
  const seen = new Map<string, number>();
  return list.map((e) => {
    // (Chub & Chirp's carrots: one pulled by each side in one turn, two moments.)
    const lead = bannerLeadMs(e.kind);
    const base = momentKey(e.boss ?? boss.id, e);
    const n = e.kind === "dice" || e.kind === "diceCast" ? (seen.get(base) ?? 0) : 0;
    seen.set(base, n + 1);
    const m: Moment = { kind: e.kind, key: n ? `${base}#${n}` : base, at: t + lead, ms: powerFxMs(e) - lead, ...(lead ? { lead } : {}), ...(e.square ? { square: e.square } : {}), ...(e.squares ? { squares: e.squares } : {}), ...(e.fizzled ? { fizzled: e.fizzled } : {}), ...(e.missed ? { missed: true as const } : {}), ...(e.empty ? { empty: true as const } : {}), ...(e.first ? { first: true as const } : {}), ...(e.size ? { size: e.size } : {}), ...(e.height ? { height: e.height } : {}), ...(e.pick !== undefined ? { pick: e.pick } : {}), ...(e.ult ? { ult: true as const } : {}), ...(e.by ? { by: e.by } : {}), ...(e.tier !== undefined ? { tier: e.tier } : {}), ...(e.prize ? { prize: e.prize } : {}), ...(e.growth ? { growth: e.growth } : {}), ...((e.kind === "clockFit" || e.kind === "flag") && e.count ? { count: e.count } : {}), ...(e.shape ? { shape: e.shape } : {}), ...(e.opening ? { opening: e.opening } : {}), ...(e.stage !== undefined ? { stage: e.stage } : {}), ...(e.unlock ? { unlock: e.unlock } : {}), ...(e.item ? { item: e.item } : {}), ...(e.dice ? { dice: e.dice } : {}), ...(e.boss ? { boss: e.boss } : {}) };
    t += lead + m.ms;
    return m;
  });
}

/**
 * Each boss as a moment's own-screen check reads him (MomentUi.own: "the last thing that happened is mine"). Alone: the boss. On a floor
 * of several: each boss's own part with only his own events, over the view's shared fields (the tower's items). The view lists every
 * boss's events, the one in focus first, so the side's last event is often another boss's. Big Boy's tower step every turn hid Alfil's
 * Mammoth Slam that way (Eric, Dec 10: "elephant ulted and didnt even do the animation").
 */
function ownAsks(boss: BossView): BossView[] {
  if (!sideOf(boss)) return [boss];
  return partsOf(boss).map((b) => ({ ...boss, ...b, powers: b.powers && { ...b.powers, events: b.powers.events.filter((e) => e.boss === b.id) } }) as BossView);
}

/**
 * At the boss's mate (its attack on the crowd's king to come): the moments that still play, ending as the screen's last
 * KING_ATTACK.mateHoldMs begins (the attack from KING_ATTACK.mateAt into it): only Chub & Chirp's fifth carrot's, the
 * pull and his win (mateMoments); none for any other mate.
 */
export const mateMomentsOf = (boss: BossView, until: number): Moment[] => (mateMoments(boss.powers?.events).length ? momentsOf(boss, until - KING_ATTACK.mateHoldMs) : []);

/** The dock's line for the boss's turn when it brought no move to show (BossUi.noMove: Alfil's fusion); null otherwise. */
export const noMoveLine = (boss: BossView): string | null => bossUi(boss)?.noMove?.(boss) ?? null;

/** The moment playing at `now`, if any (its banner's hold before its own clock, `lead`, included). */
export const momentAt = (moments: readonly Moment[], now: number) => moments.find((m) => now >= m.at - (m.lead ?? 0) && now < m.at + m.ms) ?? null;

/**
 * The board as the crowd sees it: from its own side, or (in Boingo's funhouse) turned: upside down (the other side's
 * orientation), or a quarter turn either way (Board's `turn`). Older servers send only `flipped`.
 */
export function crowdView(boss: Pick<BossView, "powers"> | null | undefined, side: "w" | "b"): { orientation: "white" | "black"; turn: QuarterTurn } {
  const p = boss?.powers;
  return angleView(p?.angle ?? (p?.flipped ? 180 : 0), side);
}


// ---------------- The board layer ----------------

/** When a square's ice, pie or fire appears during a moment (ms, wall clock); 0: it's simply there. */
function appearAt(square: string, moments: readonly Moment[], orientation: "white" | "black"): number {
  for (const m of moments) {
    const t = MOMENT_UI()[m.kind].appearAt?.(m, square, orientation);
    if (t !== undefined) return t;
  }
  return 0;
}

/** The boss's powers over the board (its own layer: BossUi.board), under any banner; never takes a tap. */
export function PowerBoard({ boss, orientation, moments = [], now = Date.now(), fen }: { boss: BossView; orientation: "white" | "black"; moments?: readonly Moment[]; now?: number; fen?: string }) {
  const p = boss.powers;
  if (!p) return null;
  const board = fen ?? boss.board.fen;
  const turn = useContext(BoardTurn);
  const layer = bossUi(boss)?.board?.({ boss, p, board, orientation, turn, moments, now, appearAt: (square) => appearAt(square, moments, orientation) }) ?? null;
  return (
    <>
      {layer?.under}
      <div class="power-board" aria-hidden="true">
        {layer?.over}
      </div>
    </>
  );
}

/**
 * The Battle Tower's items over the board: the Dice Block's cube while its roll is weighed (DiceBlock.tsx), a hold's marks on his pieces,
 * each its own boss's (DiceCast.tsx), and Roadblock's barrier. Drawn once, from the view's top level, where the floor's items are: a
 * screen draws PowerBoard once a boss, and on a floor of several each boss's part carries none (Eric's floor, Dec 9: Babur and Chub &
 * Chirp, nothing of the Dice Block drawn on the board; docs/decisions/2026-12-09-dice-cast-on-board.md).
 */
export function ItemBoard({ boss, orientation, moments = [], now = Date.now() }: { boss: BossView; orientation: "white" | "black"; moments?: readonly Moment[]; now?: number }) {
  const turn = useContext(BoardTurn);
  if (!boss.towerItems?.length) return null;
  return (
    <>
      <DiceHover boss={boss} moments={moments} />
      <DiceHolds boss={boss} moments={moments} now={now} orientation={orientation} />
      <RoadblockMark boss={boss} orientation={orientation} turn={turn} />
    </>
  );
}

/** The Roadblock item's barrier on its square while it bars the bosses' move (v2, Dec 7; chess tower-dice.ts roadblockSquare). */
function RoadblockMark({ boss, orientation, turn }: { boss: BossView; orientation: "white" | "black"; turn: QuarterTurn }) {
  const sq = roadblockSquare(boss.towerItems, boss.crowdMoves, sideToMove(boss.board.fen) !== boss.crowdSide);
  if (!sq) return null;
  return (
    <div class="power-board" aria-hidden="true">
      <span class="tw-roadblock" style={onSquare(sq, orientation, turn)} data-square={sq} />
    </div>
  );
}

/**
 * The boss's own piece in the boss bar, from the boss screen's moments ending at `until`: its passive's bar under the rage
 * meter (`bar`: Hollow's bulbs, Puddles' Seeds), its ultimate's piece beside the rage meter (`ult`: Moo's moon) or its prop
 * in the free room at the right (`prop`; none yet). Through the boss's turn on its screen it draws itself every frame (the
 * strip relights as his darkness lands): the header around it draws only now and then (useStillKey).
 */
export function BossBarExtra({ boss, until = 0, part = "bar", crowdMoved = false }: { boss: BossView; until?: number; part?: "bar" | "ult" | "prop" | "towerProp" | "cardProp" | "side"; crowdMoved?: boolean }) {
  const ui = bossUi(boss);
  // (`crowdMoved`: the crowd's move is in, being judged, and not yet in the view; a prop that counts moves can show it already. `side`:
  // a lone boss's prop at his feet on a computer, BossUi.sideProp.)
  // (`towerProp`: a computer's tower floor of several, his prop by his figure where it's drawn there: BossUi.towerProp. `cardProp`: every
  // other bar prop, in his card of the split bar: TowerBar.)
  const draw = part === "ult" ? ui?.ultBar : part === "prop" ? ui?.barProp : part === "side" ? (ui?.sideProp ? ui.barProp : undefined) : part === "towerProp" ? (ui?.towerProp ? ui.barProp : undefined) : part === "cardProp" ? (ui?.towerProp ? undefined : ui?.barProp) : ui?.bar;
  useFrameNow(!!draw && !!until);
  return draw?.({ boss, moments: () => momentsOf(boss, until), crowdMoved }) ?? null;
}

// ---------------- The moments ----------------

/** The boss's line for a power's moment (its kit's), the same on every screen; null without one. */
export function powerLine(kit: BossKit | null, m: Pick<Moment, "kind" | "key" | "first" | "pick" | "ult" | "by" | "tier" | "shape" | "opening" | "height">): string | null {
  const ui = MOMENT_UI()[m.kind];
  return ui.line ? ui.line(kit, m) : ui.kit ? kitLine(kit, ui.kit, m.key) : null;
}

/**
 * What a power's moment means for you, for the dock, where no banner says it; null otherwise (the dock keeps the turn's
 * own line). The banner names the power; the boss's bubble is his character.
 */
export function dockLine(m: Pick<Moment, "kind" | "squares" | "fizzled" | "shape" | "missed" | "count" | "empty" | "pick">, t?: number): string | null {
  return MOMENT_UI()[m.kind].dock?.(m, t) ?? null;
}

/** When the boss says a moment's line (ms into it). */
export const momentLineAt = (m: Pick<Moment, "kind">): number => MOMENT_UI()[m.kind].lineAt ?? 0;

/** How much a moment's line matters: an ultimate's cuts in on another line; a passive's or the warning's waits its turn. */
export function momentPriority(m: Pick<Moment, "kind" | "first">): Priority {
  const ui = MOMENT_UI()[m.kind];
  return ui.priority?.(m) ?? (ui.kit === "ultimate" ? CRITICAL : NORMAL);
}

/**
 * Every power moment's line, said into the boss's voice as the moment reaches it (each kind's `lineAt`): its text box
 * shows it for its time and in turn (speech.tsx), through the rest of the boss's turn and into the crowd's, on every
 * screen. The one place a boss's power lines are said, so a new boss's are too.
 */
export function useMomentSpeech(boss: BossView, moments: readonly Moment[], now: number) {
  const due = moments.filter((m) => now >= m.at + momentLineAt(m));
  // (A moment's second line, later in it (MomentUi.lineLater: Soul Blade's as your rook falls), once it's due.)
  const later = moments.filter((m) => {
    const l = MOMENT_UI()[m.kind].lineLater;
    return !!l && now >= m.at + l.at;
  });
  const last = `${due.at(-1)?.key ?? ""}|${later.at(-1)?.key ?? ""}`;
  useLayoutEffect(() => {
    // (Each moment's line once: the voice ignores a moment said again.)
    // (Its time runs from when this device says it, as a boss's animations do: a busy frame never eats into it.)
    // (A long line comes in parts that each fit the bar's two rows, "\n" between them (Don Dough's): said one after another.)
    // (A floor of several: in the words of the boss who cast it, keyed by his id, so his own bubble says it: TowerBar speakerOf.)
    // (A power tip, the first time you see a power and now and then after (power-tips.ts): its exchange in place of the line.)
    for (const m of due) {
      const by = partOf(boss, m.boss);
      const key = `${by.id}:${boss.startMove}:${m.key}`;
      const tip = by.id ? tipNow(by.id, m) : null;
      // (The line is picked even when a tip (this device's alone) says something else in its place: its pick is the one this moment's
      // pool gave last on every device that saw it (said.ts `notTwice`), so the next moment's line stays the same everywhere.)
      const line = powerLine(bossKit(by.name), m);
      if (tip) playTip(tip, key);
      else (line ?? "").split("\n").forEach((part, i) => bossVoice.say(part, `${key}${i ? `:${i}` : ""}`, momentPriority(m)));
    }
    for (const m of later) {
      const by = partOf(boss, m.boss);
      const line = MOMENT_UI()[m.kind].lineLater!.line(bossKit(by.name), m);
      if (line) bossVoice.say(line, `${by.id}:${boss.startMove}:${m.key}:later`, momentPriority(m));
    }
  }, [last]);
}

/** The boss who cast a moment: his own part of the view on a floor of several (its banner's face, his figure), else the boss. */
export const casterOf = (boss: BossView, m: Pick<Moment, "boss"> | null | undefined): BossView => partOf(boss, m?.boss);

/** The boss's animation for a power's moment, from its kit (e.g. freezeCast, pieThrow, check, blizzard, funhouse). */
const kitAnim = (kit: BossKit | null, kind: PowerEventKind) => {
  const k = MOMENT_UI()[kind].kit;
  const name = k && kit?.anims[k];
  return name && kit!.ch.anims[name] ? name : null;
};

/**
 * The moment playing now, over the board: its banner (boss left, moment middle, God King right), the boss stepping up
 * to the board's corner to cast (its kit's moment, timed so its hit lands on the effect), and its effect (each kind's
 * view, from its boss's file). The ice and the pie themselves are the board layer's (PowerBoard), timed to land with
 * the effect.
 */
export function PowerMoment({ boss: inView, moment, now: wall, orientation, side }: { boss: BossView; moment: Moment | null; now: number; orientation: "white" | "black"; side: "w" | "b" }) {
  if (!moment) return null;
  // (A floor of several: the boss who cast it, his banner, his figure casting and his own powers: audit 2, finding 1.)
  const boss = casterOf(inView, moment);
  // (Its banner's hold, `lead`, before its own clock: the moment drawn as at its start, its banner up.)
  const now = Math.max(wall, moment.at);
  const t = now - moment.at;
  const shown = bossBannerMs();
  // (Moo's Full Moon: his moments' animations are powered while it lasts.)
  const plain = bossKit(boss.name);
  const kit = plain ? liveKit(plain, boss, now, "bossMove") : plain;
  // Every banner a boss banner's whole length (Oct 24): one from the moment's start from its hold (`lead`) to the end of
  // its window in the moment's beats (POWER_BANNERS in boss-timing.ts: bannerLeadMs makes up the rest); one later in it
  // (BULLET!, DRAW!) in place, the moment longer by whatever passes its end (bannerWaitMs).
  const banner = (text: string, sub?: string, tone = "", until = Infinity, from = 0, by?: { label: string; face: ComponentChildren }) => {
    const ms = Math.min(BOSS_BANNER.ms, until - from);
    const on = from === 0 ? wall >= moment.at - (moment.lead ?? 0) && t < ms : t >= from && t < from + shown;
    return on ? <PowerBanner key={moment.key} boss={boss} side={side} text={text} sub={sub} tone={tone} ms={shown} by={by} /> : null;
  };
  /** The boss casting (by the board's top-left corner on a phone, where it stands on a computer: Cast), its animation's `hit` cue landing at `hitAt` (ms into the moment). */
  const cast = (hit: string, hitAt: number, toward?: readonly string[]) => {
    const anim = kitAnim(kit, moment.kind);
    if (!anim) return null;
    const a = kit!.ch.anims[anim]!;
    const since = moment.at + hitAt - (cueAt(a, hit) ?? 0);
    // (After its cast, its idle at its figure's stage, as it's drawn now: never the plain one, Chandy's bare rifle.)
    return <Cast boss={boss.name} anim={anim} since={since} now={now} then={kit!.loops?.idle && kit!.ch.anims[kit!.loops.idle] ? kit!.loops.idle : "idle"} runKey={`${moment.key}:cast`} class={`pm-by-${kit!.ch.id}`} toward={toward} orientation={orientation} />;
  };
  return MOMENT_UI()[moment.kind].view({ boss, moment, now, t, orientation, side, kit, banner, cast, anim: () => kitAnim(kit, moment.kind) });
}

// ---------------- The rage meter ----------------

/**
 * The boss bar's rage meter: it fills over the battle (faster as the boss loses material, the crowd gets ahead on the
 * judged eval or the God King strikes the boss), glows as it nears full, flashes for the one-turn warning, is full on
 * the ultimate's turn, then empties and stays empty (dimmed, paused) while the ultimate's effect runs, and fills again
 * for the next one (Eric, Oct 11: several a battle). A boss capped at a few a battle that keeps its meter shown (Timber: two,
 * Nov 2) has it empty and dimmed after the last, for the rest of the battle.
 */
export function RageMeter({ boss, floor = false }: { boss: BossView; /** A Battle Tower floor: its words say "floor" (no ultimate there, none more on it). */ floor?: boolean }): ComponentChildren {
  const p = boss.powers;
  const bar = useRef<HTMLElement>(null);
  const show = !!p && p.rage !== null && !boss.result;
  // (Warned, it's full: the test switch can bring the ultimate before the meter is. Older servers: null once spent.)
  // (Chandy's: dimmed until his rifle is whole, nothing gathering before: D9.)
  const locked = !!p?.chandy?.rageLocked;
  const paused = !!p?.paused || locked;
  // (Spent: the last ultimate a battle allows has come and the meter stays, empty and dimmed: Timber's after his second Gnaw.)
  const rules = bossRules(boss);
  // (Or every ultimate a Battle Tower floor of three allows him has come, ultMax: one each, whoever he is.)
  const capped = p?.ultMax !== undefined && (p.ults ?? 0) >= p.ultMax;
  const spent = paused && (capped || (!!rules?.spentMeterShown && (p?.ults ?? 0) >= (rules?.ultimateMax ?? (rules?.ultimateOnce ? 1 : Infinity))));
  // (No ultimate this battle, a Battle Tower floor's Wrangler: empty and dimmed all battle, as a spent meter.)
  const off = !!p?.noUlt;
  const now = !!p && p.ultAt !== null && !paused;
  const pct = ragePct(boss) ?? 0;
  // The meter only drops when an ultimate empties it: from what this device last showed, it holds a moment (the screen
  // it drops on is a busy first frame: a slide would be half over before it's seen), then slides down on the page's
  // own clock, carried on by whichever screen draws it next, however soon the next turn comes (a screen change or a
  // slow first frame mustn't make it jump).
  const key = `${boss.id}:${boss.startMove}`;
  const t = performance.now();
  const last = show ? meterShown.get(key) : undefined;
  let drain = last?.drain && t - last.drain.start < RAGE_DRAIN.ms ? last.drain : null;
  if (!drain && last && pct < last.pct - 1) drain = { from: last.pct, start: t + RAGE_DRAIN.holdMs };
  if (show) {
    meterShown.set(key, { pct, drain });
    if (meterShown.size > 20) meterShown.delete(meterShown.keys().next().value!);
  }
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el || !drain || typeof el.animate !== "function") return;
    const a = el.animate([{ width: `${drain.from}%` }, { width: `${pct}%` }], { duration: RAGE_DRAIN.ms, easing: "ease-in-out", fill: "both" });
    a.startTime = drain.start;
    return () => a.cancel();
  }, [drain?.start, pct, show]);
  if (!show) return null;
  const glow = pct >= BOSS_POWERS.rageGlowFrom * 100;
  // (Off the tower, a battle with no ultimate or its last come (the Stranger's in Boss Battle, Dec 17: the ones your climbs have won) says
  // "this battle".)
  const offWords = say(floor ? "boss.rageTowerNone" : "boss.rageNone");
  const cappedWords = say(floor ? "boss.rageFloorOver" : "boss.rageOver");
  return (
    <span
      data-tut="rage"
      class={`rage-meter${glow ? " glow" : ""}${p!.warned ? " warned" : ""}${now ? " now" : ""}${paused ? " paused" : ""}`}
      role="meter"
      data-ult-off={off ? "" : undefined}
      aria-label={off ? offWords : spent ? (capped ? cappedWords : say("boss.rageOver")) : locked ? say("boss.rageUnlocks") : paused ? say("boss.ragePaused") : say("boss.ragePct", { pct })}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      title={off ? offWords : spent ? (capped ? cappedWords : say("boss.rageOver")) : say(locked ? "boss.rageUnlocks" : paused ? "boss.ragePausedTitle" : "boss.rageTitle")}
    >
      {/* (No width transition while it slides down: a transition would override the slide.) */}
      <i ref={bar} style={drain ? { width: `${pct}%`, transition: "none" } : { width: `${pct}%` }} />
    </span>
  );
}

/** As an ultimate comes, the meter stays where it was for `holdMs` from its first showing, then empties over `ms`. */
export const RAGE_DRAIN = { holdMs: 400, ms: 900 } as const;
/** What each battle's meter last showed on this device, and its slide down while one runs (from `start`, page time). */
const meterShown = new Map<string, { pct: number; drain: { from: number; start: number } | null }>();

/** Several bosses' marks on the pieces at once (Boingo's splats, Grex's char): each one's class and drawing. */
export function joinDecor(...all: (PieceDecor | undefined)[]): PieceDecor | undefined {
  const on = all.filter((d): d is PieceDecor => !!d);
  if (on.length < 2) return on[0];
  return {
    key: on.map((d) => d.key).join("|"),
    of: (square, code) => {
      const parts = on.map((d) => d.of(square, code)).filter((x) => !!x);
      return parts.length ? { cls: parts.map((x) => x!.cls).filter(Boolean).join(" "), kids: parts.map((x) => x!.kids) } : null;
    },
  };
}

/**
 * The marks a boss battle draws on the crowd's pieces (Boingo's splats, Grex's char), for every screen that draws its board
 * (your move's, the boss's, the crowd's): one function, so no screen misses one (Nov 20: Grex's char was drawn only on the
 * boss's screen at first, and went as your move began). `moments`, `now`: the boss's screen's (the pie's hit); `burnt`, `since`:
 * the fire after the crowd's move, as that screen shows it (a charred piece burning keeps its look until it comes off, one just
 * charred takes it as its flames die). `pending`: your move already on the board while it's scored (the position after it), the
 * marks following it as the rules will. `reveal`: the crowd's reveal, which shows the move about to be played (`played`: on the
 * board now) while the state already counts it and the fire after it: the marks as they stood before the fire (the review of
 * Nov 20: the char showed seconds before its flames), and before the move until it's played (backBeforeFire, unfollowSplats).
 */
export function battleDecor(
  boss: BossView | null | undefined,
  o: {
    moments?: readonly Moment[];
    now?: number;
    burnt?: Parameters<typeof grexDecor>[1];
    since?: number;
    pending?: { move: string; fen: string } | null;
    reveal?: { move: string; fenBefore: string; played: boolean } | null;
  } = {},
): PieceDecor | undefined {
  if (!boss) return undefined;
  const { moments = [], now = 0, burnt = [], since = 0, pending = null, reveal = null } = o;
  const part = (id: string): BossView => {
    let b = partOf(boss, id);
    if (reveal) b = backBeforeFire(b);
    const p = b.powers;
    if (!p || (!p.splats?.length && !p.charred?.length)) return b;
    if (reveal && !reveal.played) return { ...b, powers: { ...p, splats: p.splats && unfollowSplats(p.splats, reveal.move, reveal.fenBefore), charred: p.charred && unfollowSplats(p.charred, reveal.move, reveal.fenBefore) } };
    if (!pending) return b;
    const follow = <M extends { square: string; piece: string; n: number }>(m: M[] | undefined) => (m?.length ? followSplats(m, pending.move, pending.fen, b.crowdSide) : m);
    return { ...b, powers: { ...p, splats: follow(p.splats), charred: follow(p.charred) } };
  };
  // (The Dice Block's holds on his pieces, the side's, from the view's top level: DiceBlock.tsx. Santa's two hats: dungeon/holiday/SantaHats.tsx; where his Sleigh Ride has them meanwhile: SantaSleigh.tsx.)
  return joinDecor(boingoDecor(part("clown"), moments, now), grexDecor(part("grex"), burnt, since, now), birdieDecor(part("birdie"), moments, now), santaDecor(part("santa"), hatsShown(part("santa"), moments, now)), diceDecor(boss, moments, now));
}

/**
 * Grex's char marks as they stood after the crowd's last move, before its fire (the state's are after it): a mark the fire
 * added or added to is one less (gone at none), and a charred piece the fire burnt has its mark back.
 */
export function backBeforeFire(b: BossView): BossView {
  const p = b.powers;
  const fired = (p?.burnt ?? []).filter((e) => e.turn === b.crowdMoves && (e.charred || (e.piece && (e.hits ?? 0) > 1)));
  if (!p || !fired.length) return b;
  const charred = (p.charred ?? []).flatMap((m) => (!fired.some((e) => e.charred && e.square === m.square) ? [m] : m.n > 1 ? [{ ...m, n: m.n - 1 }] : []));
  for (const e of fired) if (e.piece) charred.push({ square: e.square, piece: e.piece, n: e.hits! - 1 });
  return { ...b, powers: { ...p, charred } };
}
