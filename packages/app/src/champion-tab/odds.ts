/** The shop's champions, in the order they're shown. (The chances the shop shows are core's championOdds.) */
import { SNOWMAN_PRIZE, championShown, type ChampionCopy } from "@chessroyale/core";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, type ChampionId } from "../characters/champion-voices.ts";

const ALL: readonly ChampionId[] = (["classic", "silly"] as const).flatMap((line) =>
  (Object.keys(CHAMPION_VOICES) as ChampionId[]).filter((id) => id !== DEFAULT_CHAMPION && CHAMPION_VOICES[id].line === line),
);
/** The shop's champions, the classics first: every one but the God King, whom everyone has, and the one that's a prize (core SNOWMAN_PRIZE). */
export const ON_SHOW: readonly ChampionId[] = ALL.filter((id) => id !== SNOWMAN_PRIZE.champion);
/** The champions the tab stands up for an account: the shop's, and the prize once it has him (an admin sees him anyway). */
export const onShow = (owned: readonly ChampionCopy[], admin: boolean): readonly ChampionId[] => ALL.filter((id) => championShown(owned, id, admin));
