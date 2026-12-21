import { CHAMPION_VOICES, DEFAULT_CHAMPION, isChampion, type ChampionId, type ChampionVoice } from "./characters/champion-voices.ts";
import { testSwitchesAllowed } from "./test-switches.ts";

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
/** (Read as the page opened: a match replaces the address.) */
const asked = read(() => new URLSearchParams(globalThis.location?.search ?? "").get("champion"));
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
export function retireChampion(id: ChampionId) {
  failed.add(id);
}

export const championVoice = (): ChampionVoice => CHAMPION_VOICES[championId()];
/** What the battle calls the crowd's champion: "God King" for the God King. */
export const championName = (): string => championVoice().name;
