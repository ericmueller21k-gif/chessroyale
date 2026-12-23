import { t } from "./i18n/index.ts";

/** Why a part of the game Eric has paused can't be opened, for the parts this app says itself: core's `pausedLine` in the language shown (the i18n test holds the English to it). */
export const restLine = (what: "solo" | "ranked1v1" | "trades" | "signin"): string => t(`notices.rest.${what}`);
