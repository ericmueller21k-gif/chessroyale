/**
 * The champions' names and what texts need of them, on the first load (champions.ts: what they are, and how to add one). Their lines and
 * sounds come with their drawings, one file each (champion-load.ts), and are null here until then, as the God King's always are.
 */
import type { PowerEventKind } from "@chessroyale/core";
import type { KingCue, ReactCue } from "../godKing.ts";
import type { GodKingSound } from "./god-king-sounds.ts";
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
  /** The name is a person's (Reina, Vela): no "the" before it ("Reina has fallen"). */
  proper?: true;
  /** What texts call the champion. */
  pronoun: "he" | "she";
  /** The bosses may call the champion majesty, as they do the God King (boss-beats.ts `toChampion`). */
  majesty?: true;
  /** Which champions it stands with in the shop (Eric, Dec 21: "our silly champions line"). */
  line: "classic" | "silly";
  /** A silly champion who speaks English (the Bunny, the Turtle). The others only make noises, so their lines that teach are subtitled (`onlyNoise`). */
  talks?: true;
  /** Null: the God King's, or his file isn't in yet (`addChampion`, champions.ts), and then the God King stands in for him (champion-on.ts). */
  lines: ChampionLines | null;
  /** The champion's own lines for single powers (the God King's: king-power-lines.ts). */
  powers?: PowerLines;
  sounds: ChampionSounds | null;
}

/** A silly champion who doesn't speak English. */
export const onlyNoise = (v: ChampionVoice): boolean => v.line === "silly" && !v.talks;

export type ChampionId = "god-king" | "storm-wizard" | "ninja" | "reina" | "god-queen" | "goose" | "bunny" | "baboon" | "turtle" | "sumo" | "t-rex" | "octopus" | "stargazer" | "abominable-snowman";
export const DEFAULT_CHAMPION: ChampionId = "god-king";

export const CHAMPION_VOICES: Readonly<Record<ChampionId, ChampionVoice>> = {
  "god-king": { title: "God King", name: "God King", pronoun: "he", line: "classic", lines: null, sounds: null },
  "storm-wizard": { title: "Storm Wizard", name: "Storm Wizard", pronoun: "he", line: "classic", lines: null, sounds: null },
  ninja: { title: "Ninja", name: "Ninja", pronoun: "he", line: "classic", lines: null, sounds: null },
  reina: { title: "Reina", name: "Reina", pronoun: "she", proper: true, line: "classic", lines: null, sounds: null },
  "god-queen": { title: "God Queen", name: "God Queen", pronoun: "she", majesty: true, line: "classic", lines: null, sounds: null },
  goose: { title: "Goose", name: "Goose", pronoun: "he", line: "silly", lines: null, sounds: null },
  bunny: { title: "Bunny", name: "Bunny", pronoun: "he", line: "silly", talks: true, lines: null, sounds: null },
  baboon: { title: "Baboon", name: "Baboon", pronoun: "he", line: "silly", lines: null, sounds: null },
  turtle: { title: "Turtle", name: "Turtle", pronoun: "he", line: "silly", talks: true, lines: null, sounds: null },
  sumo: { title: "Sumo Wrestler", name: "Sumo Wrestler", pronoun: "he", line: "classic", lines: null, sounds: null },
  "t-rex": { title: "T-Rex", name: "T-Rex", pronoun: "he", line: "silly", talks: true, lines: null, sounds: null },
  octopus: { title: "Octopus", name: "Octopus", pronoun: "he", line: "silly", talks: true, lines: null, sounds: null },
  stargazer: { title: "Vela", name: "Vela", pronoun: "she", proper: true, line: "classic", lines: null, sounds: null },
  // (Won, never sold: core SNOWMAN_PRIZE.champion.)
  "abominable-snowman": { title: "Abominable Snowman", name: "Snowman", pronoun: "he", line: "silly", talks: true, lines: null, sounds: null },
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
