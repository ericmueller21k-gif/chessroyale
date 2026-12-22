/** The shop's champions, in the order they're shown. (The chances the shop shows are core's championOdds.) */
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionId } from "../characters/champion-voices.ts";

/** The shop's champions, the classics first: every one but the God King, whom everyone has. */
export const ON_SHOW: readonly ChampionId[] = (["classic", "silly"] as const).flatMap((line) =>
  (Object.keys(CHAMPION_VOICES) as ChampionId[]).filter((id) => id !== DEFAULT_CHAMPION && CHAMPION_VOICES[id].line === line),
);
