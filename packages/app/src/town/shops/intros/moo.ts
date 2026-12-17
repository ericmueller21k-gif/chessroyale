/**
 * Moo & Moon's intro (Eric, Dec 17), as data (shops/timeline.ts): the hay table (the board's big stack, a bale seat either side) and the
 * cowbell hanging over it are there from the walk in, as his barn has them. You both walk on to your marks either side of it; a beat;
 * Moo moos as the Moon says his line; a pause. The little star pops out from behind the hay stack and zips up to the cowbell, smacks it
 * (the bell swings and clanks, dying away) and drops back down out of sight. The bell's mouth shines a beam of moonlight down onto the
 * stack and the board floats down it, UFO style, and settles on the hay; the beam goes out. The table a beat; his God King attack; the
 * default flash and wipe.
 */
import { CHALLENGE_FEEL } from "../challenge.ts";
import { SHOP_MOO_BELL_MOUTH, SHOP_MOO_COWBELL, SHOP_MOO_TABLE, SHOP_MOO_TABLE_PALETTE } from "../moo-art.ts";
import { INTRO_MOO_BEAM, INTRO_MOO_STAR } from "../moo-intro-art.ts";
import { TABLE_BOARD } from "../../houses/park.ts";
import { clipsOf, defineIntro } from "../timeline.ts";
import { faceBeat, lenOf, pauseBeat, swingBeat, tableBeat } from "./common.ts";

const F = CHALLENGE_FEEL;
const SQ = 37;
/** Its own timings (ms) and heights (squares over the battle spot). */
export const MOO_INTRO_FEEL = {
  /** The star's zip up to the bell, and its drop back down behind the stack after the smack (from `fallAt` into it). */
  upMs: 420,
  fallAt: 300,
  fallMs: 360,
  /** How high its foot goes (to the bell's side), and how far west of the bell's middle (it hits the bell's west side). */
  starUp: SHOP_MOO_BELL_MOUTH / SQ,
  starWest: 0.54,
  /** The board's float down the beam: from just under the bell's mouth onto the stack. */
  beamMs: 1600,
  boardFrom: (SHOP_MOO_BELL_MOUTH - TABLE_BOARD.top - 16) / SQ,
} as const;
const M = MOO_INTRO_FEEL;
const ring = lenOf(clipsOf(SHOP_MOO_COWBELL).ring);

export const MOO_INTRO = defineIntro({
  // (Drawn in this order with the table: the star first, so the hay stack hides it at its foot.)
  props: { star: { ch: INTRO_MOO_STAR }, table: {}, board: {}, beam: { ch: INTRO_MOO_BEAM }, bell: { ch: SHOP_MOO_COWBELL } },
  table: SHOP_MOO_TABLE,
  palette: SHOP_MOO_TABLE_PALETTE,
  stands: ["hay-table", "cowbell"],
  cast: [
    { actor: "table", show: true },
    { actor: "bell", play: "idle", frame: 0 },
  ],
  beats: [
    faceBeat(),
    { step: "line", ms: F.lineMs, acts: [{ actor: "line", for: F.lineMs }, { cue: "moo" }] },
    pauseBeat(),
    {
      step: "star",
      ms: M.upMs,
      acts: [{ actor: "star", play: "fly", loop: true, move: { to: { at: "table", dc: -M.starWest }, ms: M.upMs, ease: "smooth" }, lift: { from: 0, to: M.starUp, ms: M.upMs, ease: "smooth" } }, { cue: "zip" }],
    },
    {
      step: "smack",
      ms: ring,
      acts: [
        { actor: "star", play: "smack" },
        { actor: "bell", play: "ring" },
        { actor: "star", at: M.fallAt, play: "fly", loop: true, move: { to: "table", ms: M.fallMs, ease: "in" }, lift: { from: M.starUp, to: 0, ms: M.fallMs, ease: "in" } },
        { actor: "star", at: M.fallAt + M.fallMs, hide: true },
      ],
    },
    {
      step: "beam",
      ms: M.beamMs,
      acts: [
        { actor: "bell", play: "idle", frame: 0 },
        { actor: "beam", play: "on", loop: true },
        { actor: "board", show: true, lift: { from: M.boardFrom, to: 0, ms: M.beamMs, ease: "smooth" } },
        { cue: "beam" },
      ],
    },
    tableBeat([{ actor: "beam", hide: true }, { cue: "land" }]),
    swingBeat(),
  ],
  view: (c) => ({
    star: c.star?.on ? { anim: c.star.anim, lift: c.star.lift } : null,
    bell: c.bell?.anim ?? null,
    beam: !!c.beam?.on,
    board: !!c.board?.on,
    drop: c.board?.lift ?? 0,
  }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default MOO_INTRO;
