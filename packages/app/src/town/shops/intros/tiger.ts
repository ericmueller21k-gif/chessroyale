/**
 * Babur's intro (Dec 17), as data (shops/timeline.ts), on Birdie's light pattern: one prop beat that fits him. His balloon pump (the one
 * in his boss bar, characters/tiger-bar.ts TIGER_PUMP, at his figure's scale) stands where the table will be from the walk in. On the
 * marks a beat; he yawns his hello as he says his line; a pause; the pump blows a balloon up from a limp blob to a queen; it bobs a
 * beat; it swells too big and pops, and in its flash the park table, its board and its stools are there (the pump gone), and you both
 * hop back clear of the stools; the table a beat; his attack; the default flash and wipe, with a fire hoop's roar (his flame).
 */
import type { Character } from "../../../characters/sprite.ts";
import { TIGER_PUMP } from "../../../characters/tiger-bar.ts";
import { pumpAnim } from "../../../characters/tiger-names.ts";
import { CHALLENGE_FEEL, coverMs } from "../challenge.ts";
import { clipsOf, defineIntro, frameStart } from "../timeline.ts";
import { faceBeat, hopBack, lenOf, pauseBeat, tableBeat, tableIn } from "./common.ts";

const F = CHALLENGE_FEEL;
/** The balloon he blows up: a queen. */
const Q = "queen" as const;
/** The pump's animations the intro plays (only these are drawn as it loads): bare, the put, the three grows, the ready bob, the pop. */
const NAMES = [pumpAnim("bare", Q), pumpAnim("put", Q), pumpAnim("grow", Q, 2), pumpAnim("grow", Q, 3), pumpAnim("grow", Q, 4), pumpAnim("ready", Q), pumpAnim("pop", Q, 4)] as const;
const [BARE, PUT, GROW2, GROW3, GROW4, READY, POP] = NAMES;
export const INTRO_TIGER_PUMP: Character = { ...TIGER_PUMP, id: "tigerIntroPump", anims: Object.fromEntries(NAMES.map((n) => [n, TIGER_PUMP.anims[n]!])) };

const P = clipsOf(INTRO_TIGER_PUMP);
/** The limp balloon goes on (the put, to its last frame) and sits there a moment; then each grow in turn. */
const putMs = frameStart(P[PUT]!, P[PUT]!.ms.length - 1) + 140;
const grow2 = putMs;
const grow3 = grow2 + lenOf(P[GROW2]);
const grow4 = grow3 + lenOf(P[GROW3]);
const pumpMs = grow4 + lenOf(P[GROW4]);
/** The pop's flash (its "pop" cue's frame): the table is there from it; the pump is gone as the flash ends. */
const flash = frameStart(P[POP]!, "pop");
const flashEnd = flash + P[POP]!.ms[P[POP]!.cues.indexOf("pop")]!;

export const TIGER_INTRO = defineIntro({
  // (The pump after the table, so its flash shows over the table's top as it comes in.)
  props: { table: {}, board: {}, pump: { ch: INTRO_TIGER_PUMP, scale: "boss" } },
  cast: [{ actor: "pump", play: BARE, loop: true }],
  beats: [
    faceBeat(),
    { step: "line", ms: F.lineMs, acts: [{ actor: "line", for: F.lineMs }, { cue: "hello" }] },
    pauseBeat(),
    {
      step: "pump",
      ms: pumpMs,
      acts: [
        { actor: "pump", play: PUT },
        { actor: "pump", at: grow2, play: GROW2 },
        { actor: "pump", at: grow3, play: GROW3 },
        { actor: "pump", at: grow4, play: GROW4 },
      ],
    },
    { step: "ready", ms: F.gapMs, acts: [{ actor: "pump", play: READY, loop: true }] },
    { step: "pop", ms: flashEnd, acts: [{ actor: "pump", play: POP }, ...tableIn(flash), ...hopBack(flash), { actor: "pump", at: flashEnd, hide: true }] },
    tableBeat(),
    // (His transition is the default flash and wipe, not a storm: swinging `swingMs` until it has covered the screen.)
    { step: "swing", ms: Math.max(0, F.swingMs - coverMs(false)) },
  ],
  view: (c) => ({ pump: c.pump?.on ? { anim: c.pump.anim, frame: c.pump.frame } : null }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default TIGER_INTRO;
