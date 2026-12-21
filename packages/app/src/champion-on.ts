import { isChroma, type ChampionColors, type ChromaId } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, isChampion, type ChampionId, type ChampionVoice } from "./characters/champion-voices.ts";
import { CHAMPION_ASKED, CHROMA_ASKED, COLORS_ASKED, testSwitchesAllowed } from "./test-switches.ts";

/**
 * Which champion this player sees in the God King's place (characters/champions.ts): a look on their own screen, nobody else's.
 * For now a tester's choice, kept on the device (Settings, Testing) or asked for by the address (`?champion=storm-wizard`), counting
 * only where the test switches do. Everyone else has the God King.
 */
const KEY = "hunchess.test.champion";

const read = (from: () => string | null | undefined): ChampionId | null => {
  try {
    const id = from();
    return isChampion(id) ? id : null;
  } catch {
    return null;
  }
};
const asked = isChampion(CHAMPION_ASKED) ? CHAMPION_ASKED : null;
let kept = read(() => globalThis.localStorage?.getItem(KEY));
/** Champions whose drawing or sound failed on this page: the God King stands in for the rest of it. */
const failed = new Set<ChampionId>();

export function championId(): ChampionId {
  const id = asked ?? kept;
  if (!id || id === DEFAULT_CHAMPION || failed.has(id) || !testSwitchesAllowed()) return DEFAULT_CHAMPION;
  return id;
}
export function setChampion(id: ChampionId) {
  kept = isChampion(id) ? id : null;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Not important.
  }
}

/**
 * His chroma (core `CHROMAS`; characters/champion-chromas.ts), a tester's choice kept and asked for (`?chroma=opal`) as the champion is.
 * Null: his own look, which an id the game doesn't know gives too, and the God King always has.
 */
const CHROMA_KEY = "hunchess.test.chroma";
const knownChroma = (id: string | null | undefined): ChromaId | null => (isChroma(id) ? id : null);
let keptChroma = ((): ChromaId | null => {
  try {
    return knownChroma(globalThis.localStorage?.getItem(CHROMA_KEY));
  } catch {
    return null;
  }
})();
export const championChroma = (): ChromaId | null => (championId() === DEFAULT_CHAMPION ? null : (knownChroma(CHROMA_ASKED) ?? keptChroma));
export function setChampionChroma(id: ChromaId | null) {
  keptChroma = knownChroma(id);
  try {
    localStorage.setItem(CHROMA_KEY, keptChroma ?? "");
  } catch {
    // Not important.
  }
}

/**
 * Which of his look's two colorings shows, his own look's or his chroma's: the player's choice, whichever side they play (Eric, Dec 21),
 * kept and asked for (`?colors=secondary`) as the champion is. The God King has none: his armor follows the side.
 */
const COLORS_KEY = "hunchess.test.championColors";
const knownColors = (v: string | null | undefined): ChampionColors | null => (v === "primary" || v === "secondary" ? v : null);
let keptColors = ((): ChampionColors | null => {
  try {
    return knownColors(globalThis.localStorage?.getItem(COLORS_KEY));
  } catch {
    return null;
  }
})();
export const championColors = (): ChampionColors => (championId() === DEFAULT_CHAMPION ? "primary" : (knownColors(COLORS_ASKED) ?? keptColors ?? "primary"));
export function setChampionColors(v: ChampionColors) {
  keptColors = v;
  try {
    localStorage.setItem(COLORS_KEY, v);
  } catch {
    // Not important.
  }
}

export function retireChampion(id: ChampionId) {
  failed.add(id);
}

export const championVoice = (): ChampionVoice => CHAMPION_VOICES[championId()];
/** What the battle calls the crowd's champion: "God King" for the God King. */
export const championName = (): string => championVoice().name;
