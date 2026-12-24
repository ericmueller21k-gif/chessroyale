import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { soloFromHome } from "./helpers.ts";

/** A screen the languages guard measures (languages.spec.ts). */
export interface Screen {
  path: string;
  ready: string;
  settled?: string;
  /** What this entry shows, where the path doesn't say it. */
  name?: string;
  /** The areas its texts are in: a language with no file in any of them isn't measured on it (it would show English against English). */
  areas?: readonly Area[];
  /** From `ready` to what's measured: a tab, a pop-up. */
  open?: (page: Page) => Promise<void>;
  /** A game being played, never the same twice: opened in English for the words it's missing, never measured against another language. */
  live?: boolean;
}

/** A still of a screen behind a game (packages/app/src/scenes.ts). Its words are all loaded first, so the live ones below check the loading. */
const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, name, ready, areas });

/** The match's screens (Dec 23). Each is its own test, so CI's shards share them. */
export const MATCH_SCREENS: readonly Screen[] = [
  scene("duel-search", "1 v 1: searching", ".dv-wait-row", ["duel"]),
  scene("duel-vote", "1 v 1: the vote's result", ".dv-vote", ["duel", "match"]),
  scene("duel-win", "1 v 1: a win's end page", ".es-head", ["results", "duel"]),
  scene("duel-loss", "1 v 1: a loss's end page", ".es-head", ["results", "duel"]),
  scene("duel-unranked", "1 v 1: an unranked game's end page", ".es-head", ["results", "duel"]),
  scene("autochess-start", "Auto chess: a bot or a player", ".dv-wait-row", ["autochess"]),
  scene("autochess-waiting", "Auto chess: waiting for a friend", ".ac-start-with", ["autochess"]),
  scene("crowd-ranked", "50 v 50: a ranked end page", ".es-head", ["results", "match"]),
  scene("crowd-resigned", "50 v 50: the end page after a resign", ".es-head", ["results", "match"]),
  scene("crowd-away", "50 v 50: the end page, removed for being away", ".es-head", ["results", "match"]),
  scene("squads", "Squads: the end page", ".es-head", ["results", "squads"]),
  scene("squads-out", "Squads: knocked out", ".sq-out", ["squads"]),
  scene("crowd-vote", "50 v 50: the opening vote", ".vote-screen", ["vote", "crowd"]),
  scene("crowd-unscored", "50 v 50: the end page, some moves not checked", ".es-head", ["results", "match"]),
  scene("crowd-cut-left", "50 v 50: the end page after a cut", ".es-head", ["results", "match"]),
  scene("autochess-refused", "Auto chess: people resting", ".dv-wait-row", ["autochess"]),
  { path: "/autochess?intro=1", name: "Auto chess: a game with a bot", ready: ".ac-root", areas: ["autochess"], live: true },
  { path: "/?nolanding", name: "50 v 50: a game with bots", ready: ".fd-home", areas: ["match", "crowd", "vote"], open: soloFromHome, live: true },
];
