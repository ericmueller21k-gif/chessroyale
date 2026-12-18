/**
 * Boingo's intro (Dec 17; Eric: every boss its own intro in its building), as data (shops/timeline.ts), Birdie's light pattern with no
 * new art: on his carnival mat you face each other; he says his line, honking his nose twice at its "Honk honk!" (his own honk,
 * clown-sounds.ts); a pause; the park table drops in from over the mat, lands with his pogo's boing and bounces twice, smaller each
 * time, before it settles (the bounce prop is the table's own picture: only a prop with art can lift, timeline.ts `Prop`); you both
 * hop back clear of the stools as it first lands; the table a beat; his pie swing in place; the default flash and wipe, his slide
 * whistle (challenge.ts BOSS_INTROS.clown's cues).
 */
import { CHALLENGE_FEEL, coverMs } from "../challenge.ts";
import { PARK_TABLE } from "../../houses/park.ts";
import { defineIntro, type Act } from "../timeline.ts";
import { faceBeat, hopBack, pauseBeat, tableBeat } from "./common.ts";

const F = CHALLENGE_FEEL;
const K = F.boingo;
/** The table (and the board on it, together) `h` squares up and back down over `ms`, landing with a boing. */
const bounce = (h: number, ms: number): Act[] =>
  (["bounce", "board"] as const).flatMap((actor) => [
    { actor, lift: { from: 0, to: h, ms: ms / 2, ease: "smooth" as const } },
    { actor, at: ms / 2, lift: { from: h, to: 0, ms: ms / 2, ease: "in" as const } },
  ]);

export const CLOWN_INTRO = defineIntro({
  props: { bounce: { ch: PARK_TABLE }, table: {}, board: {} },
  beats: [
    faceBeat(),
    { step: "line", ms: F.lineMs, acts: [{ actor: "line", for: F.lineMs }, ...K.honkAt.map((at) => ({ at, cue: "honk" }))] },
    pauseBeat(),
    {
      step: "drop",
      ms: F.boardDropMs,
      acts: [
        { actor: "bounce", play: "idle", frame: 0, lift: { from: F.dropFrom, to: 0, ms: F.boardDropMs, ease: "in" } },
        { actor: "board", show: true, lift: { from: F.dropFrom, to: 0, ms: F.boardDropMs, ease: "in" } },
      ],
    },
    { step: "bounce", ms: K.bounceMs[0], acts: [{ cue: "boing" }, ...hopBack(), { actor: "stools", show: true }, ...bounce(K.bounceUp[0], K.bounceMs[0])] },
    { step: "settle", ms: K.bounceMs[1], acts: [{ cue: "boing" }, ...bounce(K.bounceUp[1], K.bounceMs[1])] },
    // (Settled: the room's table takes over from the bounce prop, the same picture in the same place.)
    tableBeat([{ cue: "boing" }, { actor: "bounce", hide: true }, { actor: "table", show: true }]),
    // (His pie swing in place until the default flash and wipe have covered the screen: the default's own beat.)
    { step: "swing", ms: Math.max(0, F.swingMs - coverMs(false)) },
  ],
  // (The test hook's: how high the table is now, squares over the mat.)
  view: (c) => ({ lift: Math.round((c.bounce?.on ? c.bounce.lift : 0) * 100) / 100 }),
});
/** (Its intro as data, by its home: shops/intro.ts finds it by its file's name.) */
export default CLOWN_INTRO;
