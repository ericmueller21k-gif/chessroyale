/**
 * The champions' names, lines and sounds (champions.ts: what they are, and how to add one). Kept apart from their drawings, so the
 * voice, the sound worker and the front door never load a figure's art.
 */
import type { PowerEventKind } from "@chessroyale/core";
import type { KingCue, ReactCue } from "../godKing.ts";
import { BABOON_LINES } from "./baboon-lines.ts";
import { BABOON_SOUNDS } from "./baboon-sounds.ts";
import type { GodKingSound } from "./god-king-sounds.ts";
import { BUNNY_LINES, BUNNY_POWER_LINES } from "./bunny-lines.ts";
import { BUNNY_SOUNDS } from "./bunny-sounds.ts";
import { GOOSE_LINES } from "./goose-lines.ts";
import { GOOSE_SOUNDS } from "./goose-sounds.ts";
import { GOD_QUEEN_LINES, GOD_QUEEN_POWER_LINES } from "./god-queen-lines.ts";
import { GOD_QUEEN_SOUNDS } from "./god-queen-sounds.ts";
import { NINJA_LINES, NINJA_POWER_LINES } from "./ninja-lines.ts";
import { NINJA_SOUNDS } from "./ninja-sounds.ts";
import { REINA_LINES, REINA_POWER_LINES } from "./reina-lines.ts";
import { REINA_SOUNDS } from "./reina-sounds.ts";
import { STORM_WIZARD_LINES, STORM_WIZARD_POWER_LINES } from "./storm-wizard-lines.ts";
import { STORM_WIZARD_SOUNDS } from "./storm-wizard-sounds.ts";
import { soundCache } from "./synth.ts";

/** A champion's sounds, by the God King's cue: his made ones (god-king-sounds.ts; START! is the battle's, not his) and his three files. */
export type ChampionCue = Exclude<GodKingSound, "start"> | keyof typeof KING_FILE_S;
/** The God King's recorded sounds' lengths in seconds (public/sounds/god-king; his four shouts run 0.31 to 0.34). */
export const KING_FILE_S = { shout: 0.32, slash: 0.408, leave: 0.912 } as const;
/** Null: that one is the God King's own. */
export type ChampionSounds = Readonly<Record<ChampionCue, ((rate: number) => Float32Array) | null>>;
/**
 * A champion's lines, by cue. The reactions (`ReactCue`, godKing.ts: the eight kinds of power and the four cheers) are optional: with no
 * line for one, the champion answers with a gesture (champion-reacts.ts).
 */
export type ChampionLines = Readonly<Record<Exclude<KingCue, ReactCue>, readonly string[]> & Partial<Record<ReactCue, readonly string[]>>>;
/** Lines for one power of one boss, said before the kind's the first time it's answered in a battle; a power with none gets the kind's. */
export type PowerLines = Readonly<Partial<Record<PowerEventKind, readonly string[]>>>;

export interface ChampionVoice {
  /** The champion's own name, for the testers' switch (and a shop, later). */
  title: string;
  /** What the battle calls him ("The <name> has fallen", his banner's label): the God King's unless he has his own. */
  name: string;
  /** The name is a person's (Reina): no "the" before it ("Reina has fallen"). */
  proper?: true;
  /** What texts call the champion. */
  pronoun: "he" | "she";
  /** The bosses may call the champion majesty, as they do the God King (boss-beats.ts `toChampion`). */
  majesty?: true;
  /** Which champions it stands with in the shop (Eric, Dec 21: "our silly champions line"). */
  line: "classic" | "silly";
  /** A silly champion who speaks English (the Bunny). The others only make noises, so their lines that teach are subtitled (`onlyNoise`). */
  talks?: true;
  /** Null: the God King's. */
  lines: ChampionLines | null;
  /** The champion's own lines for single powers (the God King's: king-power-lines.ts). */
  powers?: PowerLines;
  sounds: ChampionSounds | null;
}

/** A silly champion who doesn't speak English. */
export const onlyNoise = (v: ChampionVoice): boolean => v.line === "silly" && !v.talks;

export type ChampionId = "god-king" | "storm-wizard" | "ninja" | "reina" | "god-queen" | "goose" | "bunny" | "baboon";
export const DEFAULT_CHAMPION: ChampionId = "god-king";

export const CHAMPION_VOICES: Readonly<Record<ChampionId, ChampionVoice>> = {
  "god-king": { title: "God King", name: "God King", pronoun: "he", line: "classic", lines: null, sounds: null },
  "storm-wizard": { title: "Storm Wizard", name: "Storm Wizard", pronoun: "he", line: "classic", lines: STORM_WIZARD_LINES, powers: STORM_WIZARD_POWER_LINES, sounds: STORM_WIZARD_SOUNDS },
  ninja: { title: "Ninja", name: "Ninja", pronoun: "he", line: "classic", lines: NINJA_LINES, powers: NINJA_POWER_LINES, sounds: NINJA_SOUNDS },
  reina: { title: "Reina", name: "Reina", pronoun: "she", proper: true, line: "classic", lines: REINA_LINES, powers: REINA_POWER_LINES, sounds: REINA_SOUNDS },
  "god-queen": { title: "God Queen", name: "God Queen", pronoun: "she", majesty: true, line: "classic", lines: GOD_QUEEN_LINES, powers: GOD_QUEEN_POWER_LINES, sounds: GOD_QUEEN_SOUNDS },
  goose: { title: "Goose", name: "Goose", pronoun: "he", line: "silly", lines: GOOSE_LINES, sounds: GOOSE_SOUNDS },
  bunny: { title: "Bunny", name: "Bunny", pronoun: "he", line: "silly", talks: true, lines: BUNNY_LINES, powers: BUNNY_POWER_LINES, sounds: BUNNY_SOUNDS },
  baboon: { title: "Baboon", name: "Baboon", pronoun: "he", line: "silly", lines: BABOON_LINES, sounds: BABOON_SOUNDS },
};
export const isChampion = (id: string | null | undefined): id is ChampionId => !!id && Object.hasOwn(CHAMPION_VOICES, id);

/** A champion's sound (`<id>:<cue>`) at a sample rate, made once: on the page, or ahead in the sound worker (boss-sounds.ts `champion`). */
export function championSound(name: string, rate: number): Float32Array {
  const cache = soundCache("champion");
  const key = `${name}@${rate}`;
  let s = cache.get(key);
  if (!s) {
    const [id, cue] = name.split(":") as [ChampionId, ChampionCue];
    cache.set(key, (s = CHAMPION_VOICES[id].sounds![cue]!(rate)));
  }
  return s;
}
