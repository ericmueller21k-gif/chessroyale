import { autochessSound } from "../autochess/sounds.ts";
import { alfilSound } from "./alfil-sounds.ts";
import { bigBoySound } from "./bigboy-sounds.ts";
import { championSound } from "./champion-voices.ts";
import { clownSound } from "./clown-sounds.ts";
import { gingerSound } from "./gingerbread-sounds.ts";
import { gardenerSound } from "./gardener-sounds.ts";
import { godKingSound } from "./god-king-sounds.ts";
import { grexSound } from "./grex-sounds.ts";
import { hollowSound } from "./hollow-sounds.ts";
import { hopperSound } from "./hopper-sounds.ts";
import { mooSound } from "./moo-sounds.ts";
import { pigSound } from "./pig-sounds.ts";
import { recluseSound } from "./recluse-sounds.ts";
import { sawyerSound } from "./sawyer-sounds.ts";
import { smudgySound } from "./smudgy-sounds.ts";
import { tigerSound } from "./tiger-sounds.ts";
import { folioSound } from "./folio-sounds.ts";
import { timberSound } from "./timber-sounds.ts";
import { dashSound } from "./dash-sounds.ts";
import { zebraSound } from "./zebra-sounds.ts";
import { chandySound } from "./chandy-sounds.ts";
import { birdieSound } from "./birdie-sounds.ts";
import { brambleSound } from "./bramble-sounds.ts";
import { strangerSound } from "./stranger-sounds.ts";
import { santaSound } from "../dungeon/holiday/santa-sounds.ts";
import { clawSound } from "../claw/sounds.ts";
import { crateSound } from "../crate-open/sounds.ts";
import { menuSound } from "../menu-sounds.ts";
import { ticketSound } from "../tickets-sounds.ts";
import { walrusSound } from "./walrus-sounds.ts";

/**
 * The bosses' synthesized sounds by module, each name its cache's (synth.ts, soundCache): one table for the page and
 * the sound worker (sound-worker.ts), so a sound made ahead off the page is the very one played. (The God King's
 * synthesized ones too: `godKing`.)
 */
const MAKERS = {
  // (Auto chess's, not a boss's: the same cache, worker and ahead-of-time making.)
  autochess: autochessSound,
  alfil: alfilSound,
  bigBoy: bigBoySound,
  clown: clownSound,
  gardener: gardenerSound,
  ginger: gingerSound,
  godKing: godKingSound,
  // (Another champion's own, by `<id>:<cue>`: champion-voices.ts.)
  champion: championSound,
  grex: grexSound,
  hollow: hollowSound,
  hopper: hopperSound,
  moo: mooSound,
  pig: pigSound,
  recluse: recluseSound,
  sawyer: sawyerSound,
  smudgy: smudgySound,
  tiger: tigerSound,
  folio: folioSound,
  timber: timberSound,
  dash: dashSound,
  zebra: zebraSound,
  chandy: chandySound,
  birdie: birdieSound,
  bramble: brambleSound,
  stranger: strangerSound,
  santa: santaSound,
  // (Boingo's claw machine's, not a boss's: the same cache, worker and ahead-of-time making.)
  claw: clawSound,
  // (The crate opening's, Nov 24: the same cache, worker and ahead-of-time making.)
  crate: crateSound,
  // (The menu sounds, Dec 2: the same cache and table.)
  menu: menuSound,
  // (The Battle Tower's tickets', Dec 7: a buy at the seal's counter, a pile's riffle on the result screen.)
  tickets: ticketSound,
  // (The town shop's blacksmith's hammer, Dec 30.)
  walrus: walrusSound,
} as const;

/** One boss sound: its module and its name there. */
export type BossSound = { [M in keyof typeof MAKERS]: readonly [M, Parameters<(typeof MAKERS)[M]>[0]] }[keyof typeof MAKERS];

/** Makes one (or returns it from its cache). */
export const makeBossSound = ([module, name]: BossSound, rate: number): Float32Array => (MAKERS[module] as (n: string, r: number) => Float32Array)(name, rate);
