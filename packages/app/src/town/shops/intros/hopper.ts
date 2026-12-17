/**
 * Chub & Chirp's intro (Dec 17; the mockup helper's plan, claude/boss-rooms-mockups stills/PLAN.md, section 3), as data
 * (shops/timeline.ts): you both walk on to your marks on the clover lawn, a carrot lying at Chirp's feet; a beat; Chub says the line and
 * Chirp chirps; a pause. Chirp gives a little hop and kicks the carrot: it tumbles end over end across to the middle of the lawn and
 * lands there point first with a thunk; the table pops up out of the clover over it, with its stools, and you both hop back clear of them;
 * the table a beat; their God King attack (Chub pelting carrots); their wipe, a wave of shamrocks and grass rising over the screen.
 */
import { CHALLENGE_FEEL } from "../challenge.ts";
import { INTRO_HOPPER_CARROT, INTRO_HOPPER_FRONT, INTRO_HOPPER_STORM } from "../hopper-intro-art.ts";
import { defineIntro, type Place } from "../timeline.ts";
import { faceBeat, hopBack, pauseBeat, swingBeat, tableBeat, tableIn } from "./common.ts";

const F = CHALLENGE_FEEL;
/** The carrot's place at Chirp's feet: on the lawn between the boss's mark and the table, a touch nearer you (squares from the table). */
export const HOPPER_CARROT_FROM: Place = { at: "table", dc: -0.55, dr: 0.3 };
/** Chirp's hop as he kicks: this long (ms), this high (squares). */
const KICK = { ms: 260, hop: 0.22 };
/** The carrot's flight: up this high (squares) and down, over this long (ms) each way. */
const FLY = { up: 1.1, ms: 300 };

export const HOPPER_INTRO = defineIntro({
  props: { table: {}, board: {}, carrot: { ch: INTRO_HOPPER_CARROT } },
  storm: { tile: INTRO_HOPPER_STORM, front: INTRO_HOPPER_FRONT, rise: true },
  cast: [{ actor: "carrot", play: "lie", move: { to: HOPPER_CARROT_FROM } }],
  beats: [
    faceBeat(),
    { step: "line", ms: F.lineMs, acts: [{ actor: "line", for: F.lineMs }, { cue: "chirp" }] },
    pauseBeat(),
    {
      step: "kick",
      ms: KICK.ms / 2 + 2 * FLY.ms,
      acts: [
        { actor: "boss", move: { to: "mark", ms: KICK.ms, hop: KICK.hop } },
        { actor: "carrot", at: KICK.ms / 2, play: "spin", loop: true, move: { from: HOPPER_CARROT_FROM, to: "table", ms: 2 * FLY.ms }, lift: { from: 0, to: FLY.up, ms: FLY.ms, ease: "smooth" } },
        { actor: "carrot", at: KICK.ms / 2 + FLY.ms, lift: { from: FLY.up, to: 0, ms: FLY.ms, ease: "in" } },
        { cue: "toss", at: KICK.ms / 2 },
      ],
    },
    { step: "land", ms: F.gapMs, acts: [{ actor: "carrot", play: "stuck" }, { cue: "thunk" }] },
    { step: "pop", ms: F.hopMs, acts: [{ actor: "carrot", hide: true }, ...tableIn(), ...hopBack(), { cue: "table" }] },
    tableBeat(),
    swingBeat(),
  ],
  // (The test hook's: the carrot, where it is in its flight.)
  view: (c) => ({ carrot: c.carrot?.on ? { anim: c.carrot.anim, lift: Math.round(c.carrot.lift * 100) / 100, u: Math.round(c.carrot.u * 100) / 100 } : null }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default HOPPER_INTRO;
