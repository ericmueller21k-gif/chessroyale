/**
 * Puddles' intro (Dec 17; Eric: every boss its own intro in its building, "not just the default one where they walk up to the board"),
 * as data (shops/timeline.ts), as light as Birdie's and built from his own board art (characters/effects/gardener.ts, the seeds and the
 * sprout of his powers) and his own sounds (characters/gardener-sounds.ts): on the marks a beat; his line, with his hello; a pause; he
 * tosses a seed onto the circle between you (it tumbles over in an arc from his side), it plops in and sinks, a sprout heaves up out of
 * the soil and stands a moment; a bud swells on it and pops, and from its pop his table and board are there (what grows) and you both
 * hop back clear of the stools; the table a beat; his attack (his jet); the default flash and wipe, his splash. The seed and the plant
 * are drawn at his town figure's pixels (`scale: "boss"`), so they keep their size against him.
 */
import { GARDEN_PLANT, SEED_FLY, SEED_PLOP } from "../../../characters/effects/gardener.ts";
import type { Character } from "../../../characters/sprite.ts";
import { CHALLENGE_FEEL, coverMs } from "../challenge.ts";
import { clipsOf, defineIntro, frameStart } from "../timeline.ts";
import { faceBeat, hopBack, lenOf, pauseBeat, tableBeat, tableIn } from "./common.ts";

const F = CHALLENGE_FEEL;
const K = F.gardener;
/** His plant with only the two animations the intro plays (only these are drawn as it loads): the sprout and the bud. */
export const INTRO_GARDEN_PLANT: Character = { ...GARDEN_PLANT, id: "gardenerIntroPlant", anims: { sprout: GARDEN_PLANT.anims.sprout!, bud: GARDEN_PLANT.anims.bud! } };
const P = clipsOf(INTRO_GARDEN_PLANT);
/** The bud's pop: the table is there from it. */
const popAt = frameStart(P.bud!, "pop");

export const GARDENER_INTRO = defineIntro({
  // (The plant after the table, so the bud's pop shows over the table's top as it comes in.)
  props: { seed: { ch: SEED_FLY, scale: "boss" }, plop: { ch: SEED_PLOP, scale: "boss" }, table: {}, board: {}, plant: { ch: INTRO_GARDEN_PLANT, scale: "boss" } },
  beats: [
    faceBeat(),
    { step: "line", ms: F.lineMs, acts: [{ actor: "line", for: F.lineMs }, { cue: "hello" }] },
    pauseBeat(),
    {
      step: "toss",
      ms: K.tossMs,
      acts: [
        { actor: "seed", play: "fly", loop: true, move: { from: "bossStool", to: "table", ms: K.tossMs, hop: K.tossArc }, lift: { from: K.handUp, to: 0, ms: K.tossMs, ease: "in" } },
        { cue: "toss" },
      ],
    },
    { step: "plop", ms: lenOf(clipsOf(SEED_PLOP).plop), acts: [{ actor: "seed", hide: true }, { actor: "plop", play: "plop" }] },
    { step: "sprout", ms: lenOf(P.sprout) + F.gapMs, acts: [{ actor: "plop", hide: true }, { actor: "plant", play: "sprout" }] },
    { step: "bud", ms: lenOf(P.bud), acts: [{ actor: "plant", play: "bud" }, ...tableIn(popAt), ...hopBack(popAt)] },
    tableBeat(),
    // (His attack, swung until the default flash and wipe have covered the screen: the default's own swing.)
    { step: "swing", ms: Math.max(0, F.swingMs - coverMs(false)) },
  ],
  view: (c) => ({ plant: c.plant?.on && !c.plant.ended ? { anim: c.plant.anim, frame: c.plant.frame } : null, seed: !!c.seed?.on, table: !!c.table?.on }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default GARDENER_INTRO;
