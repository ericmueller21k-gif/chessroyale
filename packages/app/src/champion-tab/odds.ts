/** Who can come out of a random champion, and in which color: the chances the shop shows, worked out from the lists themselves. */
import { CHROMAS } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionId } from "../characters/champion-voices.ts";

/** The shop's champions, the classics first: every one but the God King, whom everyone has. */
export const ON_SHOW: readonly ChampionId[] = (["classic", "silly"] as const).flatMap((line) =>
  (Object.keys(CHAMPION_VOICES) as ChampionId[]).filter((id) => id !== DEFAULT_CHAMPION && CHAMPION_VOICES[id].line === line),
);

export interface Odds {
  name: string;
  odds: string;
}
/** Each champion's chance (all the same) and each color's (its weight's share). */
export const championOdds = (): Odds[] => ON_SHOW.map((id) => ({ name: CHAMPION_VOICES[id].title, odds: `1 in ${ON_SHOW.length}` }));
export function colorOdds(): Odds[] {
  const all = CHROMAS.reduce((t, c) => t + c.weight, 0);
  return CHROMAS.map((c) => ({ name: c.name, odds: `${Number(((100 * c.weight) / all).toFixed(2))}%` }));
}
