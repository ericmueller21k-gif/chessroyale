import { BIRDIE_CINEMATIC, BOSS_POWERS, MOO_CINEMATIC, bannerPlusMs, bossBannerMs, type BossState } from "@chessroyale/core";
import { gameEnd, sideToMove, type Base, type Capture } from "./rules.ts";
import { GINGER_FX, SUPER_FREEZE_BEATS } from "./bosses/ginger.ts";
import { BOINGO_FX } from "./bosses/boingo.ts";
import { FIRE_BURN_MS, GREX_FX } from "./bosses/grex.ts";
import { CLAIM_MS, HOLLOW_FX, HOLLOW_FX_EXTRA } from "./bosses/hollow.ts";
import { BIGBOY_FX, SNACK_MS } from "./bosses/bigboy.ts";
import { SANTA_FX, SANTA_MISSING } from "./bosses/santa.ts";
import { SNOWMAN_FX } from "./bosses/snowman.ts";
import { BRAMBLE_BEATS, BRAMBLE_FX } from "./bosses/bramble.ts";
import { SAW_SWAP, SAWYER_FX } from "./bosses/sawyer.ts";
import { PIG_FX } from "./bosses/pig.ts";
import { RECLUSE_FX } from "./bosses/recluse.ts";
import { ALFIL_FX } from "./bosses/alfil.ts";
import { HOPPER_FX } from "./bosses/hopper.ts";
import { SMUDGY_FX } from "./bosses/smudgy.ts";
import { MOO_FX } from "./bosses/moo.ts";
import { GARDENER_FX, waterMs } from "./bosses/gardener.ts";
import { HOOPS_BEATS, TIGER_FX } from "./bosses/tiger.ts";
import { FOLIO_FX } from "./bosses/folio.ts";
import { TIMBER_FX } from "./bosses/timber.ts";
import { DASH_FX } from "./bosses/dash.ts";
import { ZEBRA_FX } from "./bosses/zebra.ts";
import { CHANDY_FIRE_AT, CHANDY_FX } from "./bosses/chandy.ts";
import { BIRDIE_BEATS, BIRDIE_FX } from "./bosses/birdie.ts";
import { STRANGER_FX } from "./bosses/stranger.ts";
import { ITEM_BEATS, ITEM_FX } from "./tower-items.ts";
import { DICE_FX } from "./tower-dice.ts";
import { everyBossRules } from "./bosses/index.ts";
import type { HoldView } from "./bosses/base.ts";
// (Itself, for the bosses' own holds: BossRules.turnHoldMs reads its numbers through this, bossTurnHoldMs.)
import * as timing from "./boss-timing.ts";

/**
 * Boss battle timing shared by the lobby server and the solo game, so a screen
 * and the clock that ends it agree.
 *
 * The intro: the boss's card (with the opening roulette in a raid) over the
 * starting position, then the game so far replayed quickly from the start, one
 * move at a time, then a fighting-game "START!" banner (a boss's banner's length: bossBannerMs, the extra included).
 */
export const BOSS_INTRO = {
  cardMs: 2600,
  replayMs: 2400,
  minStepMs: 110,
  maxStepMs: 260,
  bannerGapMs: 250,
  get bannerMs(): number {
    return bossBannerMs();
  },
} as const;

/**
 * When each part of the intro happens (ms after it starts), for a game `plies` half-moves in. `claimed`: Hollow claims
 * the dark side after the card (`claimAt`), before "START!". `snack`: Big Boy eats the crowd's pawn then instead
 * (from `claimAt`, SNACK_MS). `sceneMs`: any other boss's own scene then, by its length (Santa's missing piece: openingSceneMs).
 */
export function bossIntroTimeline(plies: number, claimed = false, snack = false, sceneMs = 0) {
  const step = plies > 0 ? Math.max(BOSS_INTRO.minStepMs, Math.min(BOSS_INTRO.maxStepMs, BOSS_INTRO.replayMs / plies)) : 0;
  const replayAt = BOSS_INTRO.cardMs;
  const claimAt = replayAt + plies * step;
  const bannerAt = claimAt + (claimed ? CLAIM_MS : 0) + (snack ? SNACK_MS : 0) + sceneMs + BOSS_INTRO.bannerGapMs;
  return { step, replayAt, claimAt, bannerAt, total: bannerAt + BOSS_INTRO.bannerMs };
}

/** A boss's own scene in the intro after his card, by what his opening left in his state (Santa's missing piece), in ms; 0: none. */
export const openingSceneMs = (powers: { missing?: unknown } | null | undefined): number => (powers?.missing ? SANTA_MISSING.ms : 0);

/**
 * How long the boss's move stays on screen: longer when it takes your queen (QUEEN DOWN! and his roar; the banner's
 * extra, BANNER_PLUS_MS, on top, so your turn comes that much later and never under it).
 */
export function bossShowMs(lastMove: { captured?: string } | null | undefined, alone = false): number {
  // Alone (a solo boss raid), the game flows like any chess site: the boss's move animates and it's your turn,
  // unless it took your queen (its banner plays first).
  if (alone && lastMove?.captured !== "q") return BOSS_MOVE_ALONE_MS;
  return 1800 + (lastMove?.captured === "q" ? 1300 + bannerPlusMs() : 0);
}

/**
 * Boss powers' moments as the turn passes to the crowd, after the boss's move shows: how long each holds the screen
 * (ms). The crowd's clock starts after them, solo and online, so a power never costs anyone thinking time. A freeze
 * or a pie: its banner and the board effect; the warning: its banner over the full rage meter; the blizzard: its
 * banner, the sweep across the board and the God King's line (each thaw after it: its banner and the ice melting
 * away); the funhouse (a screen of its own, after the move he
 * plays for the crowd): the clown pogos onto the board, it turns upside down, he speaks and the move lands (each later
 * step, `spin`: its banner, then the board turns again); the Roman candle: Grex drops onto the board, slams the candle down and fires
 * its 24 shots (see the app's PowerMoment for the beats).
 */
export const POWER_FX = { warn: 1700, rushWarn: 1700, ...GINGER_FX, ...BOINGO_FX, ...GREX_FX, ...HOLLOW_FX, ...BIGBOY_FX, ...SAWYER_FX, ...PIG_FX, ...RECLUSE_FX, ...ALFIL_FX, ...HOPPER_FX, ...SMUDGY_FX, ...MOO_FX, ...GARDENER_FX, ...TIGER_FX, ...FOLIO_FX, ...TIMBER_FX, ...DASH_FX, ...ZEBRA_FX, ...CHANDY_FX, ...BIRDIE_FX, ...STRANGER_FX, ...ITEM_FX, ...DICE_FX, ...SANTA_FX, ...SNOWMAN_FX, ...BRAMBLE_FX } as const;

/** What a moment's length reads of its event: its kind, Hollow's first cover, the hippo gardener's watering's outcomes. */
type FxEvent = { kind: keyof typeof POWER_FX; first?: boolean; growth?: readonly { kind: string }[] };

/** How long one power's moment holds the screen (ms): its own beats, and the time its banner's extra adds (bannerWait). */
export const powerFxMs = (e: FxEvent): number => (POWER_FX[e.kind] ?? 0) + (POWER_FX_EXTRA[e.kind]?.(e) ?? 0) + bannerWaitMs(e.kind);

/**
 * Each power moment's banners, as its view on screen draws them (the app's PowerMoment `banner` calls; a unit test there
 * keeps the two the same): `[from, window]`, from `from` ms into the moment for `window` ms, the time its beats give it
 * (BOSS_BANNER.ms, or less where the power starts sooner). A moment left out has no banner.
 *
 * Every banner now shows a boss banner's whole length (bossBannerMs, the extra included; Eric, Oct 24), and nothing of
 * its power plays under it: a banner from the moment's start holds the moment's own clock at its start for the time it
 * gains (`lead`), so everything the moment does comes that much later; one later in it (BULLET!, DRAW!) grows in place,
 * the moment longer by whatever of it passes the moment's end (`tail`).
 */
export const POWER_BANNERS: Partial<Record<keyof typeof POWER_FX, readonly (readonly [from: number, window: number])[]>> = {
  warn: [[0, 1500]],
  // (A Battle Tower piece item's landing, Dec 5: its name until the piece drops.)
  item: [[0, ITEM_BEATS.dropAt]],
  freeze: [[0, 1500]],
  frostfire: [[0, 1500]],
  // (Ginger's SUPER FREEZE!, Nov 18: off the board as he starts charging.)
  superFreeze: [[0, SUPER_FREEZE_BEATS.chargeAt]],
  blizzard: [[0, 1300]],
  thaw: [[0, 1300]],
  pie: [[0, 1450]],
  funhouse: [[0, 1500]],
  // (Boingo's tower's verdict, Dec 14: off the board as his pie flies.)
  stackResult: [[0, 1450]],
  spin: [[0, 1300]],
  spark: [[0, 1450]],
  candle: [[0, 1500]],
  dark: [[0, 1250]],
  darkBlock: [[0, 1250]],
  extra: [[0, 1500]],
  block: [[0, 1450]],
  bounce: [[0, 1300]],
  sleigh: [[0, 1300]],
  // (The Abominable Snowman's, Dec 21: off the board as his snowball flies, and as the avalanche slides.)
  snowball: [[0, 1300]],
  avalanche: [[0, 1500]],
  split: [[0, 1300]],
  cut: [[0, 1500]],
  boardsaw: [[0, 1500]],
  // (Sawyer's SAW SWAP!, Nov 20: off the board as his saw comes down.)
  sawSwap: [[0, SAW_SWAP.bannerMs]],
  pull: [[0, 1300]],
  drag: [[0, 1300]],
  showdown: [
    [0, 1300],
    [4600, 1400],
  ],
  bullet: [[1850, 1500]],
  tusks: [[0, 1500]],
  slam: [[0, 1500]],
  hop: [[0, 720]],
  pawnBounce: [[0, 720]],
  // (Chub & Chirp's TURF HOP!, Nov 27: off the board as Chirp drops onto it. DOUBLE HOP!: as his second move lands, as TWICE!.)
  turfHop: [[0, 720]],
  doubleHop: [[0, 1500]],
  carrots: [[0, 1100]],
  // (Bramble's HONEYCOMB!, Dec 28: off the board as his honey spreads.)
  comb: [[0, BRAMBLE_BEATS.comb.spreadAt]],
  carrotWin: [[0, 1500]],
  camouflage: [[0, 1500]],
  repaint: [[0, 1500]],
  // (Babur's HOOPS!, Oct 24: after his move, off the board as his first hoop leaves his paw.)
  hoops: [[0, HOOPS_BEATS.throwsAt[0]]],
  // (Folio's DRAFT, FOLDED, CREASE! and REVISION, Oct 27: off the board as the ink lands, the paper folds over the piece, the board
  // folds, the moves are struck out. Its creaseEnd has none.)
  draft: [[0, 1500]],
  fold: [[0, 1500]],
  crease: [[0, 1500]],
  revision: [[0, 1500]],
  // (Timber's GNAW!, Nov 1: off the board as his teeth set off for your pawn. His drop has none.)
  gnaw: [[0, 1500]],
  // (Dash's TIME SCRAMBLE!, Nov 3: off the board as he tosses his clock up. His slap and his flag have none.)
  scramble: [[0, 1500]],
  // (His extra move after a failed Scramble Rush: "TWICE!", as Hollow's. His clock fit has none. The Rush's warning: the warning's.)
  rushExtra: [[0, 1500]],
  rushWarn: [[0, 1500]],
  // (Don Dough's GOLD PLATE!, Nov 11: over his cast's stirring, off the board before his first stroke gilds the piece. His dough has
  // none.)
  goldPlate: [[0, 1500]],
  // (Chandy's meter's moves, Nov 16: off the board as he fires. His locks, the upgrade window, the queen lock's shot and Dodge have
  // none.)
  scatterShot: [[0, CHANDY_FIRE_AT]],
  beam: [[0, CHANDY_FIRE_AT]],
  shields: [[0, CHANDY_FIRE_AT]],
  rapidFire: [[0, CHANDY_FIRE_AT]],
  queenAim: [[0, CHANDY_FIRE_AT]],
  // (Birdie's END OF THE LINE!, Nov 23: his train on your king, off the board before it leaves. His warning, his train on any other
  // piece and his fall have none: the crossing, the ride and the cutscene say it.)
  trainWin: [[0, 1500]],
  // (The Stranger's STORM OF TWO WORLDS!, Nov 27: the whole banner before his leap, none of it over his landing and his swords: it
  // covered the board's middle, where he lands: its window in the moment's own clock is its first millisecond, as its view draws it.
  // His storm's turns and its burn have none: the dock says them.)
  storm: [[0, 1]],
  // (His GRAVITY WELL!, Dec 10: the whole banner before its scene, as his storm's.)
  gravity: [[0, 1]],
  // (His SOUL BLADE!, Dec 14: the whole banner before its scene, as Gravity Well's.)
  soulblade: [[0, 1]],
  // (His CYCLONE!, Dec 13: the whole banner before its scene, as Gravity Well's. A fake's poof and the fakes vanishing have none: his
  // line and the dock say them.)
  cyclone: [[0, 1]],
};

/** How long a moment's own clock holds at its start while its banner shows longer (ms; 0 without one from its start). */
export function bannerLeadMs(kind: string): number {
  const b = POWER_BANNERS[kind as keyof typeof POWER_FX]?.find(([from]) => from === 0);
  return b ? Math.max(0, bossBannerMs() - b[1]) : 0;
}

/** How much a moment's banners add to it in all (ms): the hold at its start (bannerLeadMs) and any later banner's end past it. */
export function bannerWaitMs(kind: string): number {
  const all = POWER_BANNERS[kind as keyof typeof POWER_FX];
  if (!all) return 0;
  const base = POWER_FX[kind as keyof typeof POWER_FX] ?? 0;
  const tail = Math.max(0, ...all.filter(([from]) => from > 0).map(([from]) => from + bossBannerMs() - base));
  return bannerLeadMs(kind) + tail;
}

/**
 * A moment that can hold longer, the extra ms by its kind: Hollow's first cover of the dark; the hippo gardener's
 * watering, as long as what came up takes to play (waterMs).
 */
const POWER_FX_EXTRA: Partial<Record<keyof typeof POWER_FX, (e: FxEvent) => number>> = {
  ...HOLLOW_FX_EXTRA,
  water: (e) => waterMs((e.growth ?? []) as Parameters<typeof waterMs>[0]) - GARDENER_FX.water,
};

/** How long a turn's power moments take, one after another. */
export function powerMomentMs(events: readonly FxEvent[] | null | undefined): number {
  return (events ?? []).reduce((t, e) => t + powerFxMs(e), 0);
}

/**
 * The God King acting from his spot by the board (Eric, Oct 9, 2026), ms after he starts: he raises his sword where he
 * stands (`raiseAt`), his cut-in banner plays (`cutAt`, for `cutMs`: 2.5 s, and everything after it a second later,
 * since every banner got a second longer, Eric, Oct 15), then his bolt leaves the blade for the piece he
 * moves (`boltAt`; the move plays at `moveAt`), or a bolt and a slash land on the boss's king three times (`slashAt`).
 * He lowers his sword at `lowerAt` (a move) or `strikeLowerAt` (a strike). The reveal where he plays the move lasts
 * `moveMs` longer (solo and online); a strike stops the clock for settings.kingStrikeMs, which covers it.
 */
export const KING_COMMAND = {
  raiseAt: 0,
  cutAt: 300,
  // (Oct 24: the cut-in BANNER_PLUS_MS longer, and everything after it that much later.)
  get cutMs(): number {
    return 2500 + bannerPlusMs();
  },
  get boltAt(): number {
    return 3000 + bannerPlusMs();
  },
  get moveAt(): number {
    return 3350 + bannerPlusMs();
  },
  get lowerAt(): number {
    return 3900 + bannerPlusMs();
  },
  get slashAt(): readonly number[] {
    return [3050, 3500, 3950].map((t) => t + bannerPlusMs());
  },
  get strikeLowerAt(): number {
    return 4400 + bannerPlusMs();
  },
  get moveMs(): number {
    return 2700 + bannerPlusMs();
  },
} as const;

/**
 * The old way, kept for later behind settings.kingOnBoard: summoned onto your king's square. Bolts converge, a beam,
 * he appears (`appearAt`), raises his sword with his cut-in (`raiseAt`), bolts the piece (`boltAt`; it moves at
 * `moveAt`, walking with a king move) or slashes the boss's king (`slashAt`), and holy light takes him off at the
 * end. The reveal lasts `moveMs` longer; a strike stops the clock for `strikeMs`. (Off, so not given Oct 24's extra:
 * whoever turns it on again adds it, as KING_COMMAND has.)
 */
export const KING_SUMMON = {
  appearAt: 1300,
  raiseAt: 1550,
  cutAt: 1550,
  cutMs: 2500,
  boltAt: 4250,
  moveAt: 4600,
  slashAt: [4300, 4750, 5200] as readonly number[],
  strikeMs: 6900,
  moveMs: 6400,
} as const;

/** How much longer the reveal lasts when the God King plays the move. */
export const kingMoveMs = (s: { kingOnBoard?: boolean }): number => (s.kingOnBoard ? KING_SUMMON.moveMs : KING_COMMAND.moveMs);
/** How long the clock stands still while the God King strikes the boss (his cut-in's extra, BANNER_PLUS_MS, included). */
export const kingStrikeMs = (s: { kingOnBoard?: boolean; kingStrikeMs: number }): number => (s.kingOnBoard ? KING_SUMMON.strikeMs : s.kingStrikeMs + bannerPlusMs());

/** Alone: how long the boss's move shows before your turn (the piece's slide, and a beat). */
export const BOSS_MOVE_ALONE_MS = 450;

/** What queenSlain reads: the sides, the crowd's turn, Big Boy's last bounce, the turn's events, and the board's moves and capture records (a boss's view). */
export interface QueenSlainView {
  /** The boss's id (Dash never thinks: BOSS_POWERS.dashThinkMs). */
  id?: string;
  crowdSide: "w" | "b";
  crowdMoves: number;
  powers?: { bounce?: { at: number } | null; hop?: { at: number } | null; pawnBounce?: { at: number } | null; events?: readonly { kind: string }[]; fusion?: { at: number; why?: string } | null; revision?: { at: number } | null } | null;
  board: { history: readonly string[]; bases?: readonly Base[] | null; captures?: readonly Capture[] | null };
}

/**
 * The capture the board's newest move made, from its record (BoardState.captures, written as the move was played; Eric,
 * Nov 5: never read off the board), or null: it took nothing, a Revision crossed it out, or no move has been played.
 */
export function newestCapture(board: { history: readonly string[]; captures?: readonly Capture[] | null }): Capture | null {
  const c = board.captures?.at(-1);
  return c && c.ply === board.history.length ? c : null;
}

/**
 * What a boss's turn can begin with before his move (Alfil's cast and Slam, each its own screen; his fusion that found
 * no square, no screen): once one has played, the turn's thinking is a second one. (His fusion that landed was his
 * move, as the crowd's turn began: not one of these.)
 */
// (The Stranger's Soul Blade, Dec 14: the same, a step of his before his move. Santa's Sleigh Ride, Dec 18: the same.)
const HIS_TURN_STEPS: readonly string[] = ["tusks", "slam", "soulblade", "sleigh"];
const hisStepPlayed = (boss: { crowdMoves: number; powers?: { events?: readonly { kind: string }[]; fusion?: { at: number; why?: string } | null } | null }): boolean =>
  !!boss.powers?.events?.some((e) => HIS_TURN_STEPS.includes(e.kind)) || (boss.powers?.fusion?.at === boss.crowdMoves && boss.powers.fusion.why === "nowhere");

/**
 * The crowd's move has just taken the boss's queen: "QUEEN SLAIN!" plays while he thinks, and he thinks at least as
 * long (bossThinkMs). Read from the capture record of the board's newest move (newestCapture; a Revision that crossed
 * the move out removed it), never from the board. Only the crowd's own capture of his queen (never his capture of
 * yours: Hollow thinks again after his own move for his extra move). For the clock, only the thinking straight after
 * it waits for the banner: once Big Boy's Big Bounce, one of Alfil's steps (his cast, the fusion, the Slam) or the
 * hopper's hop or Pawn Bounce has played between that move and his (his turn's second thinking, the same newest move), the banner has
 * shown (the app shows each once: battle-banners.ts), so that thinking is its usual length.
 */
export function queenSlain(boss: QueenSlainView): boolean {
  const c = newestCapture(boss.board);
  if (!c || boss.powers?.bounce?.at === boss.crowdMoves || boss.powers?.hop?.at === boss.crowdMoves || boss.powers?.pawnBounce?.at === boss.crowdMoves || hisStepPlayed(boss)) return false;
  // (The Stranger's Cyclone: a fake taken isn't his queen. Its poof plays instead: cyclonePoof, his turn's own moment.)
  if (boss.powers?.events?.some((e) => e.kind === "cyclonePoof")) return false;
  return c.piece === "q" && c.side === boss.crowdSide && c.color !== boss.crowdSide;
}

/**
 * The boss thinks for at least this long; longer when the crowd has just taken its queen (queenSlain: your banner
 * plays first, and a beat after it), when Grex's fire has just burnt (`burnt`: it plays first), or when something of
 * the boss's own played after the crowd's move (`afterMs`: Alfil's pieces coming down early, landedEarly).
 */
export function bossThinkMs(boss: QueenSlainView, burnt = false, afterMs = 0): number {
  return Math.max(queenSlain(boss) ? bossBannerMs() + 500 : boss.id === "dash" ? BOSS_POWERS.dashThinkMs : 1200, burnt ? FIRE_BURN_MS : 0, afterMs);
}

/** Moo's Full Moon came at the start of his turn (as the crowd's move just played landed: its `fullMoon` among this turn's events). */
const fullMoonNow = (boss: { powers?: { events?: readonly { kind: string }[] } | null } | null | undefined): boolean =>
  !!boss?.powers?.events?.some((e) => e.kind === "fullMoon");

/**
 * How long after his thinking screen comes his Full Moon's cinematic starts: when the crowd's move that brought it also took his
 * queen, after QUEEN SLAIN! and its beat (the same wait bossThinkMs gives the banner alone; review of #776, #3), else at once.
 */
export const fullMoonLeadMs = (boss: QueenSlainView): number => (fullMoonNow(boss) && queenSlain(boss) ? bossBannerMs() + 500 : 0);

/**
 * Moo's Full Moon came at the start of his turn: his cinematic plays before his move, so his thinking lasts at least as long
 * (the ms; 0: none): QUEEN SLAIN! first if his queen just fell (fullMoonLeadMs), the cinematic, and a margin after it
 * (MOO_CINEMATIC.tailPadMs: a late frame or a slow connection never cuts its end). The same in solo and on the server.
 */
export const fullMoonMs = (boss: QueenSlainView): number => (fullMoonNow(boss) ? fullMoonLeadMs(boss) + POWER_FX.fullMoon + MOO_CINEMATIC.tailPadMs : 0);

/**
 * Don Dough's moments at the start of his turn (as the crowd's move just played landed: a `doughRise` or `doughSquash` marked
 * `by` the crowd, or his `goldPlate`, among this turn's events): they play while he thinks, so his thinking lasts at least as long (the ms; 0: none).
 */
export const zebraTurnMs = (boss: { powers?: { events?: readonly { kind: string; by?: string }[] } | null } | null | undefined): number =>
  powerMomentMs((boss?.powers?.events ?? []).filter((e): e is { kind: "doughRise" | "doughSquash" | "goldPlate" } => e.kind === "goldPlate" || ((e.kind === "doughRise" || e.kind === "doughSquash") && e.by === "crowd")));

/**
 * Big Boy's tower your move just knocked over (a `topple` by the crowd among this turn's events, Nov 18): it falls while he thinks,
 * so his thinking lasts at least as long (the ms; 0: none). Once his Big Bounce has come after it, nothing more: it played in the
 * thinking before the bounce. The same in solo and on the server.
 */
export const bigboyTurnMs = (boss: { powers?: { events?: readonly { kind: string; by?: string }[] } | null } | null | undefined): number => {
  const ev = boss?.powers?.events ?? [];
  const i = ev.findIndex((e) => e.kind === "topple" && e.by === "crowd");
  return i >= 0 && !ev.slice(i + 1).some((e) => e.kind === "bounce") ? POWER_FX.topple : 0;
};

/**
 * Chandy's moments while he thinks (the queen lock's shot as his turn begins; a taught capture's lock, on the piece each of his first
 * captures takes, chandy.teachCaptures, marked as that move is about to show: the server holds the move for it, bossMoveMoment): his thinking lasts at least as long (the
 * ms; 0: none).
 */
export const chandyTurnMs = (boss: { powers?: { events?: readonly { kind: string; first?: boolean }[] } | null } | null | undefined): number =>
  powerMomentMs((boss?.powers?.events ?? []).filter((e): e is { kind: "lockOn" | "queenShot" } => e.kind === "queenShot" || (e.kind === "lockOn" && !!e.first)));

/** Ginger's Super Freeze came at the start of his turn (as the crowd's move just played landed: its `superFreeze` among this turn's events). */
const superFreezeNow = (boss: { powers?: { events?: readonly { kind: string }[] } | null } | null | undefined): boolean =>
  !!boss?.powers?.events?.some((e) => e.kind === "superFreeze");

/**
 * How long after his thinking screen comes his Super Freeze's moment starts: when the crowd's move that brought it also took his
 * queen, after QUEEN SLAIN! and its beat (as Moo's Full Moon: fullMoonLeadMs), else at once.
 */
export const superFreezeLeadMs = (boss: QueenSlainView): number => (superFreezeNow(boss) && queenSlain(boss) ? bossBannerMs() + 500 : 0);

/**
 * Ginger's Super Freeze at the start of his turn (Nov 18): it plays while he thinks, so his thinking lasts at least as long (the ms;
 * 0: none): QUEEN SLAIN! first if his queen just fell (superFreezeLeadMs), the moment (its banner's hold included) and a margin after
 * it (MOO_CINEMATIC.tailPadMs, the same margin: a late frame or a slow connection never cuts its end). The same in solo and online.
 */
export const gingerTurnMs = (boss: QueenSlainView): number =>
  superFreezeNow(boss) ? superFreezeLeadMs(boss) + powerMomentMs((boss.powers?.events ?? []).filter((e): e is { kind: "superFreeze" } => e.kind === "superFreeze")) + MOO_CINEMATIC.tailPadMs : 0;

/**
 * Folio's moments at the start of its turn (as the crowd's move just played landed: a `fold` or a `revision` among this
 * turn's events): they play while it thinks, so its thinking lasts at least as long (the ms; 0: none).
 */
export const folioTurnMs = (boss: { powers?: { events?: readonly { kind: string }[] } | null } | null | undefined): number =>
  powerMomentMs((boss?.powers?.events ?? []).filter((e): e is { kind: "fold" | "revision" } => e.kind === "fold" || e.kind === "revision"));

/** Sawyer's Saw Swap came at the start of his turn (as the crowd's check landed: its `sawSwap` among this turn's events). */
const sawSwapNow = (boss: { powers?: { events?: readonly { kind: string }[] } | null } | null | undefined): boolean => !!boss?.powers?.events?.some((e) => e.kind === "sawSwap");

/**
 * How long after his thinking screen comes his Saw Swap's moment starts: when the crowd's check that brought it also took his queen,
 * after QUEEN SLAIN! and its beat (as Ginger's Super Freeze: superFreezeLeadMs), else at once.
 */
export const sawSwapLeadMs = (boss: QueenSlainView): number => (sawSwapNow(boss) && queenSlain(boss) ? bossBannerMs() + 500 : 0);

/**
 * Sawyer's Saw Swap at the start of his turn (Nov 20): it plays while he thinks, so his thinking lasts at least as long (the ms; 0:
 * none): QUEEN SLAIN! first if his queen just fell (sawSwapLeadMs), the moment (its banner's hold included) and a margin after it
 * (MOO_CINEMATIC.tailPadMs, as Ginger's Super Freeze: a late frame or a slow connection never cuts its end before his move shows). The
 * same in solo and on the server.
 */
export const sawyerTurnMs = (boss: QueenSlainView): number => (sawSwapNow(boss) ? sawSwapLeadMs(boss) + powerFxMs({ kind: "sawSwap" }) + MOO_CINEMATIC.tailPadMs : 0);

/** Birdie's train or his fall came at the start of his turn (as the crowd's move just played landed: among this turn's events). */
const BIRDIE_TURN = ["trainSmash", "trainWin", "birdieFall"] as const;
const birdieTurnEvents = (boss: { powers?: { events?: readonly { kind: string }[] } | null } | null | undefined) =>
  (boss?.powers?.events ?? []).filter((e): e is { kind: (typeof BIRDIE_TURN)[number] } => (BIRDIE_TURN as readonly string[]).includes(e.kind));

/**
 * How long after his thinking screen comes Birdie's train (or his fall) starts: when the crowd's move that brought it also took his
 * queen, after QUEEN SLAIN! and its beat (as Moo's Full Moon: fullMoonLeadMs), else at once.
 */
export const birdieLeadMs = (boss: QueenSlainView): number => (birdieTurnEvents(boss).length && queenSlain(boss) ? bossBannerMs() + 500 : 0);

/**
 * Birdie's moments at the start of his turn (Nov 23): his train's ride (a smash, a sparing, or your king) and his fall's cutscene, in
 * that order, play while he thinks, so his thinking lasts at least as long (the ms; 0: none): QUEEN SLAIN! first if his queen just fell
 * (birdieLeadMs), the moments (a banner's hold included) and a margin after them (BIRDIE_CINEMATIC.tailPadMs). The same in solo and on
 * the server.
 */
export const birdieTurnMs = (boss: QueenSlainView): number => {
  const ev = birdieTurnEvents(boss);
  return ev.length ? birdieLeadMs(boss) + powerMomentMs(ev) + BIRDIE_CINEMATIC.tailPadMs : 0;
};

/**
 * Birdie's moments at the start of his turn laid out as his screen plays them (Birdie.tsx's birdieTurnMoments: QUEEN SLAIN! first, his
 * ride, then his fall, each after its banner's lead): each one's kind and start, ms from his thinking's start. None: [].
 */
export function birdieTurnLayout(boss: QueenSlainView): { kind: string; at: number }[] {
  const turn = (boss.powers as { turn?: number } | null | undefined)?.turn;
  const ev = birdieTurnEvents(boss).filter((e) => (e as { turn?: number }).turn === turn);
  let t = birdieLeadMs(boss);
  return [...ev]
    .sort((a, b) => Number(a.kind === "birdieFall") - Number(b.kind === "birdieFall"))
    .map((e) => {
      const lead = bannerLeadMs(e.kind);
      const at = t + lead;
      t = at + powerFxMs(e) - lead;
      return { kind: e.kind, at };
    });
}

/** When his fall's train hits him this turn (his music's drop: BIRDIE_ULT), ms from his thinking's start; null: no fall this turn. */
export function birdieImpactMs(boss: QueenSlainView): number | null {
  const fall = birdieTurnLayout(boss).find((m) => m.kind === "birdieFall");
  return fall ? fall.at + BIRDIE_BEATS.fall.impactAt : null;
}

/**
 * The beats of Birdie's moments at the start of his turn that his screen shows by the clock alone (ms from his thinking's start): each
 * moment's start, his ride's crossing and return, his fall's line, its drop in his spot, its scene, its approach, the impact (his music's
 * drop), the hit, his stand and its end. Solo keeps by these (SoloMatch.moment: a reload carries on from the last one shown). None: [].
 */
export function birdieTurnBeats(boss: QueenSlainView): number[] {
  const f = BIRDIE_BEATS.fall;
  const r = BIRDIE_BEATS.ride;
  return birdieTurnLayout(boss).flatMap((m) => [0, ...(m.kind === "birdieFall" ? [f.lineAt, f.fallAt, f.cutAt, f.approachAt, f.impactAt, f.hitAt, f.holdAt, f.total] : [r.rideAt, r.backAt, r.total])].map((x) => m.at + x));
}

/**
 * A power won the battle at the start of his turn (Birdie's train on your king: `trainWin` among this turn's events): the board holds
 * this long, its moments playing as he thinks, before the result (solo and online); 0: none.
 */
export const powerWinShowMs = (boss: QueenSlainView): number => (boss.powers?.events?.some((e) => e.kind === "trainWin") ? birdieTurnMs(boss) : 0);

/**
 * What plays while the boss thinks, at the start of his turn (his Full Moon, Birdie's train, Alfil's early landing...): the ms his
 * thinking lasts at least for it, every boss's own BossRules.turnHoldMs summed (0: nothing). The one sum, solo's and the server's:
 * `view` his view, `state` his state as the server keeps it (solo hands the view again; each boss reads the one the server always gave him).
 * His turn holds once (Nov 30): it plays from his turn's first thinking (a step's, or his move's), so a later thinking of the same turn
 * (his move after a bounce, a hop, Alfil's cast) waits only what's left of it: `since`, the ms since that first thinking began (0: this
 * is it). Solo and online alike (turnHoldSince's anchor).
 */
export function bossTurnHoldMs(view: HoldView, state: BossState | HoldView = view, since = 0): number {
  let ms = 0;
  for (const r of everyBossRules()) ms += r.turnHoldMs?.(view, state, timing) ?? 0;
  return Math.max(0, ms - since);
}

/**
 * The key of his turn, for its hold's anchor (bossTurnHoldMs's `since`): one per turn of his, a new form's turns their own. Solo and
 * the server keep `{ key, at }` from his turn's first thinking, and every later thinking with the same key reads `since` from it.
 */
export const turnHoldKey = (view: { startMove: number; crowdMoves: number }): string => `${view.startMove}:${view.crowdMoves}`;

/**
 * Alfil's Slam: its pieces came down early after the crowd's move just played (he had a mate in one only while they
 * were up): their landing plays before his turn goes on (the ms his first thinking waits for it; 0: none, or a step of
 * his has played since).
 */
export const landedEarlyMs = (boss: { crowdMoves: number; powers?: { landed?: { early?: true; at: number } | null; events?: readonly { kind: string }[]; fusion?: { at: number; why?: string } | null } | null } | null | undefined): number =>
  boss?.powers?.landed?.early && boss.powers.landed.at === boss.crowdMoves && !hisStepPlayed(boss) ? POWER_FX.land : 0;

/**
 * The God King's Last Stand, beat by beat (ms after the crowd's disastrous move lands on the board). The reveal
 * where it happens lasts lastStandMs() longer, solo and online; the next move's clock only starts after it, so
 * nobody loses any time.
 *
 * 0. The warning (`warnMs` long): a red "??" badge pops on the piece's square (`badgeAt`), the square pulses red,
 *    a danger sting plays, the eval bar plunges to the crowd's chances after the move, and the dock says in plain
 *    words what it loses ("?? Blunder: Nb5 / Loses your knight").
 * 1. Everything freezes (`freezeAt`): the board goes cold and gray, under a dark red pulse.
 * 2. He leaps up out of the dock (`leapAt`), out of view, and crashes down onto the piece's square (`fallAt`,
 *    landing at `crashAt`): a dark red shockwave, dust, the board shakes.
 * 3. The "LAST STAND" cut-in with his battle-worn portrait and one of his lines (`bannerAt`, for `bannerMs`).
 * 4. The piece slides back to the square it came from (`slideAt`); he stands alone where it was. The eval bar
 *    goes back to what it was before the move.
 * 5. The blow meant for it: `slashes` rapid slashes, one every `slashEveryMs` from `slashAt`, each with a red
 *    damage number; his armor cracks (`crackAt`), grunts of agony, a few stylized red drops.
 * 6. He staggers (`staggerAt`), collapses (`collapseAt`) and fades from the board (`fadeAt`, for `fadeMs`);
 *    his fallen figure lies in the dock from then on, with his last words (and his leftover charges, as power-ups).
 * 7. At `endMs` the reveal ends: the crowd picks again with a fresh clock.
 *
 * Beats 1 to 7 are as they were before the warning, all `warnMs` later. Since Oct 15 (Eric: every banner a second
 * longer) the cut-in holds 3.1 s, not 2.1, and beats 4 to 7 come a second later, so it still ends before the slide.
 * Since Oct 24 the cut-in holds BANNER_PLUS_MS longer again, and beats 4 to 7 come that much later (`later`).
 */
const LS_WARN_MS = 1300;
const after = (ms: number) => LS_WARN_MS + ms;
const later = (ms: number) => after(ms) + bannerPlusMs();
/**
 * With a boss whose character has a `kingAttack` (KING_ATTACKERS; Hollow, Eric, Oct 10), beat 5 is the boss's attack:
 * from `attackAt` (just as the piece starts sliding back) he drops in beside the God King and lashes him
 * (KING_ATTACK: the blows land on its lashes, `lastStandAttackHits`), then leaps off as the God King staggers. The
 * Last Stand lasts no longer: the attack fits between the slide and the stagger.
 */
export const LAST_STAND = {
  badgeAt: 80,
  warnMs: LS_WARN_MS,
  freezeAt: after(250),
  leapAt: after(650),
  fallAt: after(1150),
  crashAt: after(1400),
  bannerAt: after(1950),
  get bannerMs(): number {
    return 3100 + bannerPlusMs();
  },
  get slideAt(): number {
    return later(5150);
  },
  get slashAt(): number {
    return later(5650);
  },
  slashes: 25,
  slashEveryMs: 80,
  get attackAt(): number {
    return later(5250);
  },
  get crackAt(): readonly number[] {
    return [later(6050), later(6650), later(7250)];
  },
  get staggerAt(): number {
    return later(7800);
  },
  get collapseAt(): number {
    return later(8250);
  },
  get fadeAt(): number {
    return later(8800);
  },
  fadeMs: 500,
  get endMs(): number {
    return later(9600);
  },
} as const;

/** How much longer the reveal lasts when the God King makes his Last Stand (ms). */
export const lastStandMs = (): number => LAST_STAND.endMs;

/**
 * The damage numbers on his Last Stand's slashes: `count` of them, 6 to 14 each, the same on every screen for
 * the same move (seeded by it).
 */
export function lastStandHits(seed: string, count: number = LAST_STAND.slashes): number[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ (i + 1);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    out.push(6 + ((h >>> 0) % 9));
  }
  return out;
}

/**
 * A boss's attack on a king (its character's `kingAttack` moment), ms after it starts: the same beats for every boss
 * that has one, so the God King's frames, the hit numbers, the sounds and the server's clock agree. His shadow grows
 * and he drops in beside the king (`landAt`), winds up, then lashes it `lashes` times, the first at `lashAt` and one
 * every `lashEveryMs` (a hit each: a "−N" pops off the king), cackles, leaps off at `leaveAt` and is gone at `ms`.
 *
 * Where it plays: the God King's Last Stand (from LAST_STAND.attackAt, on the God King: the blow meant for the piece)
 * and the boss's mate (from `mateAt` after its move shows, on the crowd's king, which flickers at each lash, then
 * topples at the last (`toppleAt`, for `toppleMs`) and fades into the dark; the result waits `mateHoldMs` in all).
 */
export const KING_ATTACK = {
  landAt: 470,
  lashAt: 560,
  lashes: 10,
  lashEveryMs: 170,
  leaveAt: 2380,
  ms: 2780,
  mateAt: 600,
  toppleAt: 2180,
  toppleMs: 600,
  mateHoldMs: 600 + 2780 + 500,
} as const;

/** When each of the attack's lashes lands, ms after it starts. */
export const kingAttackHits = (): number[] => Array.from({ length: KING_ATTACK.lashes }, (_, i) => KING_ATTACK.lashAt + i * KING_ATTACK.lashEveryMs);

/** The Last Stand's blows when a boss attacks the God King: its lashes, ms after the crowd's move lands. */
export const lastStandAttackHits = (): number[] => kingAttackHits().map((t) => LAST_STAND.attackAt + t);

/**
 * The bosses whose character has a `kingAttack` (the app's BOSS_KITS: a unit test keeps the two the same), by
 * BOSS_ROSTER id, in the kits' order. Hollow first (Eric, Oct 10: to try it before the others get theirs); Alfil's ankus
 * jabs (Oct 17); Boingo's pies, Sawyer's saw and Wrangler's lasso (Eric, Oct 18); Ginger's cane, Grex's Roman
 * candle and Big Boy's lollipop (Eric, Oct 18); Chub & Chirp's carrots (Oct 18); Smudgy's paint (Oct 19); Moo & Moon's moonbeams (Oct 20); Puddles' hose (Oct 23); Babur's balloons (Oct 24); Folio's ink (Oct 27); Timber's hammer and plank (Nov 2); Dash's claws (Nov 6); Don Dough's bread rifle (Nov 11); Bramble's wand (Dec 27): every playable boss but the Hidden Boss.
 * Last, the holiday dungeon's minions (Dec 18): the gingerbread man's tags, the little snowman's snowballs, the little reindeer's charge.
 * And the dungeon's boss (Dec 18): Santa's presents from his bag.
 */
export const KING_ATTACKERS: readonly string[] = ["clown", "gingerbread", "grex", "hollow", "bigboy", "sawyer", "pig", "alfil", "hopper", "smudgy", "moo", "gardener", "tiger", "folio", "timber", "dash", "zebra", "bramble", "gingerbread-man", "little-snowman", "little-reindeer", "abominable-snowman", "santa"];
export const hasKingAttack = (bossId: string | null | undefined): boolean => !!bossId && KING_ATTACKERS.includes(bossId);

/** The crowd is checkmated on this board (the boss's move mated it). */
export const crowdMated = (fen: string, crowdSide: "w" | "b"): boolean => sideToMove(fen) === crowdSide && gameEnd(fen, []) === "checkmate";

/** The boss's attack on the crowd's king plays now: its move has mated the crowd, and its character has the attack. */
export const mateAttackDue = (boss: { id?: string; crowdSide: "w" | "b"; board: { fen: string }; result?: string | null } | null | undefined): boolean =>
  !!boss && hasKingAttack(boss.id) && crowdMated(boss.board.fen, boss.crowdSide);

/**
 * At a mate, the moments that still play, before the boss's attack on the king: only Chub & Chirp's fifth carrot's (the
 * pull and his win: the runner sets up no other power once the board's game is over, and his win's events are that
 * turn's alone). Any other events then are left out, as before.
 */
export const mateMoments = <E extends { kind: string }>(events: readonly E[] | null | undefined): readonly E[] => (events?.some((e) => e.kind === "carrotWin") ? events : []);

/**
 * How long the boss's move holds the screen before the crowd's turn (or the result), solo and online: its move (and its
 * banner if it took the queen), then its powers' moments; at a mate, its attack on the crowd's king if it has one, which
 * the result waits for. No power's moment comes with a mate, but for his fifth carrot's (`mateMoments`): the move, the
 * pull and his win, then the attack (`mateHoldMs` after the moments), then the result. Nor with a draw on his move: the
 * runner clears the turn's events, all played already (preparePowers), so his move alone holds the screen.
 */
export function bossTurnShowMs(view: { id?: string; crowdSide: "w" | "b"; board: { fen: string }; lastMove?: { captured?: string } | null; powers?: { events: readonly { kind: keyof typeof POWER_FX; first?: boolean }[] } } | null | undefined, alone = false): number {
  if (mateAttackDue(view)) {
    const first = mateMoments(view?.powers?.events);
    return (first.length ? bossShowMs(view?.lastMove, alone) + powerMomentMs(first) : 0) + KING_ATTACK.mateHoldMs;
  }
  return bossShowMs(view?.lastMove, alone) + powerMomentMs(view?.powers?.events);
}
