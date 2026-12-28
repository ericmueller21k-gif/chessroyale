/**
 * Effect sprites for the bosses' powers, for the board: pixel art in the characters' format (palettes, parts,
 * frames, cues), each frame exactly the area it covers, so placing one is sizing its canvas to a square (or the whole
 * board) with `image-rendering: pixelated`. See power-art.ts for the list and how each is meant to play.
 *
 * Colors may be see-through (`#rrggbbaa`): the ice over a frozen piece lets the piece show, the blizzard's haze
 * lets the board show.
 */
import type { Character } from "./sprite.ts";
import { BLIZZARD_SWEEP, FROST_HIT, ICE_BOLT, ICE_OVERLAY } from "./effects/ginger.ts";
import { SUPER_ICE } from "./effects/ginger-superice.ts";
import { PIE_FACE, PIE_FLY, PIE_FREEZE, PIE_HIT, PIE_SPLAT } from "./effects/boingo.ts";
import { CANDLE_SHOT, CANDLE_SHOTS, FIREBALL_FALL, FIRE_SHADOW, FIRE_TILE, PIECE_BURN, POP_HIT, SPARK_FLY } from "./effects/grex.ts";
import { BULB_STRAND, BULB_STRAND_WIDE, LIFE_STRAND, DARK_MISS, DARK_POUR, DARK_SQUARE, LASH_HIT, NIGHT_LABEL, NIGHT_SQUARE } from "./effects/hollow.ts";
import { BONK_HIT, BOUNCE_CRASH, BOUNCE_PUFF } from "./effects/bigboy.ts";
import { BLOCK_FLY, TOY_BLOCK, TOY_TOWER } from "./effects/bigboy-tower.ts";
import { BOARD_GAP, SAW_CRACK, SAW_CUT, SAW_HIT } from "./effects/sawyer.ts";
import { LASSO_HIT } from "./effects/pig.ts";
import { ANKUS_HIT } from "./effects/alfil.ts";
import { CARROT_FLY, CARROT_HIT, CARROT_ICON, CARROT_PATCH } from "./effects/hopper.ts";
import { BRUSH_STROKE, PAINT_DRIP, PAINT_FLY, PAINT_HIT, PAINT_SPLASH } from "./effects/smudgy.ts";
import { MOONBEAM, MOON_HIT, MOON_SCORCH } from "./effects/moo.ts";
import { GARDEN_PLANT, SEED_FLY, SEED_PLOP, WATER_HIT, WATER_SWEEP } from "./effects/gardener.ts";
import { BALLOON_FLY, BALLOON_HIT, BALLOON_LAND, HOOP_FLY, HOOP_RING } from "./effects/tiger.ts";
import { CREASE_EDGE, CREASE_PENCIL, FOLD_PAPER, INK_HIT, INK_LINE, INK_MARK, INK_STRIKE } from "./effects/folio.ts";
import { CHIP_HIT } from "./effects/timber.ts";
import { FLOUR_HIT } from "./effects/zebra.ts";
import { CLAW_HIT } from "./effects/dash.ts";
import { ZEBRA_DOUGH } from "./zebra-dough.ts";
import { GOLD_FX } from "./zebra-gold.ts";
import { CHANDY_FX, ZAP_HIT } from "./effects/chandy.ts";
import { BIRDIE_CROSSING, BIRDIE_SMASH, BUMP_HIT } from "./effects/birdie.ts";
import { HONEY_BORN, HONEY_FLY, HONEY_HIT, HONEY_LAND, HONEY_POP } from "./effects/bramble.ts";
import { HONEY_COMB, HONEY_LUMP, HONEY_NET } from "./effects/bramble-trap.ts";
import { CUT_HIT, STRANGER_SQUARE } from "./effects/stranger.ts";
import { PAGE_HIT } from "./effects/recluse.ts";
import { BIG_SNOW_HIT, CRUMB_HIT, HOOF_HIT, SNOW_HIT } from "../dungeon/holiday/effects.ts";
import { GIFT_HIT } from "../dungeon/holiday/santa-effects.ts";

// Each boss's effects are drawn in its own file (effects/<boss>.ts); what they share is in effects/common.ts.
export { BOARD_CELL, SQUARE } from "./effects/common.ts";
export { SHADOW_R } from "./effects/grex.ts";
export { NIGHT_TILES, STRIP_H, STRIP_W } from "./effects/hollow.ts";
export { CUT_SIDES, GAP_W, type CutSide } from "./effects/sawyer.ts";

/** Every effect sprite, by name. */
export const EFFECT_SPRITES = {
  iceOverlay: ICE_OVERLAY,
  iceBolt: ICE_BOLT,
  blizzardSweep: BLIZZARD_SWEEP,
  superIce: SUPER_ICE,
  pieSplat: PIE_SPLAT,
  pieFly: PIE_FLY,
  pieFreeze: PIE_FREEZE,
  fireTile: FIRE_TILE,
  pieceBurn: PIECE_BURN,
  sparkFly: SPARK_FLY,
  candleShot: CANDLE_SHOT,
  fireballFall: FIREBALL_FALL,
  candleShots: CANDLE_SHOTS,
  fireShadow: FIRE_SHADOW,
  darkSquare: DARK_SQUARE,
  darkPour: DARK_POUR,
  darkMiss: DARK_MISS,
  bulbStrand: BULB_STRAND,
  bulbStrandWide: BULB_STRAND_WIDE,
  lifeStrand: LIFE_STRAND,
  nightSquare: NIGHT_SQUARE,
  nightLabel: NIGHT_LABEL,
  lashHit: LASH_HIT,
  toyBlock: TOY_BLOCK,
  toyTower: TOY_TOWER,
  blockFly: BLOCK_FLY,
  bouncePuff: BOUNCE_PUFF,
  bounceCrash: BOUNCE_CRASH,
  sawCut: SAW_CUT,
  sawCrack: SAW_CRACK,
  boardGap: BOARD_GAP,
  ankusHit: ANKUS_HIT,
  sawHit: SAW_HIT,
  chipHit: CHIP_HIT,
  flourHit: FLOUR_HIT,
  clawHit: CLAW_HIT,
  zebraDough: ZEBRA_DOUGH,
  goldFx: GOLD_FX,
  lassoHit: LASSO_HIT,
  pieHit: PIE_HIT,
  pieFace: PIE_FACE,
  bonkHit: BONK_HIT,
  frostHit: FROST_HIT,
  popHit: POP_HIT,
  carrotPatch: CARROT_PATCH,
  carrotFly: CARROT_FLY,
  carrotHit: CARROT_HIT,
  carrotIcon: CARROT_ICON,
  paintSplash: PAINT_SPLASH,
  paintDrip: PAINT_DRIP,
  brushStroke: BRUSH_STROKE,
  paintFly: PAINT_FLY,
  paintHit: PAINT_HIT,
  moonbeam: MOONBEAM,
  moonScorch: MOON_SCORCH,
  moonHit: MOON_HIT,
  seedFly: SEED_FLY,
  seedPlop: SEED_PLOP,
  waterSweep: WATER_SWEEP,
  gardenPlant: GARDEN_PLANT,
  waterHit: WATER_HIT,
  balloonFly: BALLOON_FLY,
  balloonLand: BALLOON_LAND,
  hoopFly: HOOP_FLY,
  hoopRing: HOOP_RING,
  balloonHit: BALLOON_HIT,
  inkMark: INK_MARK,
  inkLine: INK_LINE,
  foldPaper: FOLD_PAPER,
  creaseEdge: CREASE_EDGE,
  creasePencil: CREASE_PENCIL,
  inkStrike: INK_STRIKE,
  inkHit: INK_HIT,
  // Chandy's (effects/chandy.ts; his rules wire them in their own job).
  chandyCrosshair: CHANDY_FX.CROSSHAIR,
  chandyScatter: CHANDY_FX.SCATTER_MARK,
  chandyScatterBurst: CHANDY_FX.SCATTER_BURST,
  chandyBeam: CHANDY_FX.BEAM_TILE,
  chandyShield: CHANDY_FX.SHIELD,
  chandyDizzy: CHANDY_FX.DIZZY,
  chandyQueenAim: CHANDY_FX.QUEEN_AIM,
  chandyRound: CHANDY_FX.PIERCING_ROUND,
  chandyShatter: CHANDY_FX.SHATTER,
  chandyDodgeRow: CHANDY_FX.DODGE_ROW,
  chandyDodgeCol: CHANDY_FX.DODGE_COL,
  chandyDodgeKing: CHANDY_FX.DODGE_KING,
  // Birdie's (effects/birdie.ts): the crossing on his warned line, and his train's smash.
  birdieCrossing: BIRDIE_CROSSING,
  birdieSmash: BIRDIE_SMASH,
  // Bramble's (effects/bramble.ts, effects/bramble-trap.ts): his bubble, his comb, its net and the lump round what it caught.
  honeyBorn: HONEY_BORN,
  honeyFly: HONEY_FLY,
  honeyPop: HONEY_POP,
  honeyLand: HONEY_LAND,
  honeyComb: HONEY_COMB,
  honeyNet: HONEY_NET,
  honeyLump: HONEY_LUMP,
  honeyHit: HONEY_HIT,
  // The Stranger's (effects/stranger.ts; his rules wire it in their own job): a square struck by fire and ice.
  strangerSquare: STRANGER_SQUARE,
  // Their attacks on a king (Nov 28): Chandy's shots, Birdie's train bumps, the Stranger's cuts.
  zapHit: ZAP_HIT,
  bumpHit: BUMP_HIT,
  cutHit: CUT_HIT,
  // The Hidden Boss's (Dec 17): his book slammed on the king.
  pageHit: PAGE_HIT,
  // (The holiday dungeon's minions' hits on a king: dungeon/holiday/effects.ts.)
  snowHit: SNOW_HIT,
  crumbHit: CRUMB_HIT,
  hoofHit: HOOF_HIT,
  // (The Abominable Snowman's, Dec 21: his big snowball bursting.)
  bigSnowHit: BIG_SNOW_HIT,
  // (Santa's: a present bursting open on a king. dungeon/holiday/santa-effects.ts.)
  giftHit: GIFT_HIT,
} as const satisfies Record<string, Character>;
