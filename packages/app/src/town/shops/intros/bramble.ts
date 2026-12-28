/**
 * Bramble's intro (Dec 28), as data (shops/timeline.ts), as Birdie's: the stump table with its two stools is the battle spot, standing there
 * from the walk in (shops/bramble-art.ts SHOP_BRAMBLE_TABLE, its flat top and board the renderer's: the "top" prop). You both walk on to your
 * marks either side of it; he hums as he says his line; a pause; the pieces pop onto the board; the table a beat; his God King attack; the
 * default flash and wipe.
 */
import { CHALLENGE_FEEL } from "../challenge.ts";
import { SHOP_BRAMBLE_TABLE, SHOP_BRAMBLE_TABLE_PALETTE } from "../bramble-art.ts";
import { defineIntro } from "../timeline.ts";
import { faceBeat, pauseBeat, swingBeat, tableBeat } from "./common.ts";

const F = CHALLENGE_FEEL;

export const BRAMBLE_INTRO = defineIntro({
  props: { table: {}, top: {}, board: {} },
  table: SHOP_BRAMBLE_TABLE,
  palette: SHOP_BRAMBLE_TABLE_PALETTE,
  stands: ["stump-table"],
  cast: [{ actor: "table", show: true }, { actor: "top", show: true }],
  beats: [
    faceBeat(),
    { step: "line", ms: F.lineMs, acts: [{ actor: "line", for: F.lineMs }, { cue: "hello" }] },
    pauseBeat(),
    { step: "board", ms: F.gapMs, acts: [{ actor: "board", show: true }, { cue: "table" }] },
    tableBeat(),
    swingBeat(),
  ],
  view: (c) => ({ board: !!c.board?.on, table: !!c.table?.on }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default BRAMBLE_INTRO;
