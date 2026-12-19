/**
 * Sawyer's intro (Dec 17; the boss rooms' plan, stills/PLAN.md §2), as data (shops/timeline.ts), in his woodshed: you both on your
 * marks; a beat; he runs his tape measure out across the floor from his mark to yours (`tape`) and says his line, "Measure twice, cut
 * once." (`line`, the tape held out); it snaps back into its case (`snap`); he revs his saw (`rev`, his own animation, characters/
 * sawyer.ts); the table pops in where the tape lay and you both hop back clear of its stools (`pop`); the table a beat; then his wipe,
 * a column of his big blades spinning across the screen ahead of the sawdust (sawyer-intro-art.ts). No God King attack: the blades
 * are his. It deliberately isn't a log made into a table, which is Timber's.
 */
import { SAWYER } from "../../../characters/sawyer.ts";
import { CHALLENGE_FEEL } from "../challenge.ts";
import { INTRO_SAWYER_FRONT, INTRO_SAWYER_STORM, INTRO_SAWYER_TAPE } from "../sawyer-intro-art.ts";
import { clipsOf, defineIntro, type Place } from "../timeline.ts";
import { faceBeat, hopBack, lenOf, lineBeat, tableBeat, tableIn } from "./common.ts";

const F = CHALLENGE_FEEL;
/** His moves: his town figure (BOSS_ART.sawyer) with only the rev, so only its frames are drawn as the intro loads. */
const MOVES = { ...SAWYER, anims: { idle: SAWYER.anims.idle!, rev: SAWYER.anims.rev! } };
const TAPE = clipsOf(INTRO_SAWYER_TAPE);
/** The tape's case at his mark (its foot his), the tape run east to yours. */
const HIS_MARK: Place = { at: "table", dc: -F.standOff.across };

export const SAWYER_INTRO = defineIntro({
  props: { tape: { ch: INTRO_SAWYER_TAPE }, table: {}, board: {} },
  mover: MOVES,
  storm: { tile: INTRO_SAWYER_STORM, front: INTRO_SAWYER_FRONT },
  noAttack: true,
  beats: [
    faceBeat(),
    { step: "tape", ms: lenOf(TAPE.pull), acts: [{ actor: "tape", play: "pull", move: { to: HIS_MARK } }] },
    lineBeat(),
    { step: "snap", ms: lenOf(TAPE.snap), acts: [{ actor: "tape", play: "snap" }] },
    // (His art faces west; mirrored, he faces the table, east, as his town figure stands.)
    { step: "rev", ms: lenOf(clipsOf(MOVES).rev), acts: [{ actor: "tape", hide: true }, { actor: "boss", play: "rev", flip: true }] },
    { step: "pop", ms: Math.max(F.popMs, F.hopMs), acts: [{ actor: "boss", play: null }, ...tableIn(), ...hopBack(), { cue: "table" }] },
    tableBeat(),
  ],
  view: (c) => ({ tape: c.tape?.on ? c.tape.anim : null, move: c.boss?.anim ?? null }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default SAWYER_INTRO;
