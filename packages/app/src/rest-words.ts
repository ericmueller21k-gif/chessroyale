import { pausedLine, type Pausable } from "@chessroyale/core";
import { t, type Key } from "./i18n/index.ts";

/** The parts with their own words here: the ones a player meets a way into. */
export const RESTING = ["solo", "ranked1v1", "trades", "signin", "crowd", "classic", "raid", "squads", "autochess", "shop", "friends", "events"] as const;

/** Why a part of the game Eric has paused can't be opened: core's `pausedLine` in the language shown (the i18n test holds the English to it). */
export const restLine = (what: Pausable): string => ((RESTING as readonly string[]).includes(what) ? t(`notices.rest.${what}` as Key) : pausedLine(what));
