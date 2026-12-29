import type { Page } from "@playwright/test";
import { measureScreens } from "./languages-guard.ts";

/** An end page is measured once its XP, RP and coins are counted (they land together, a moment after the page is drawn, and add no elements, so
 * the guard's three quiet looks could all come before them: Dec 28). */
const counted = (ready: string) => `body:has(.es-track-xp .es-gain.on) ${ready}`;

/** No more frames once the map is drawn: only the words around it are measured, and on a machine with no graphics chip three maps drawing at
 * once kept each page so busy that a look at it took up to 11 s, so three quiet ones in a row didn't fit their 15 s (Dec 28). */
const drawn = (page: Page) => page.evaluate(() => void (window.requestAnimationFrame = () => 0));

/** The languages guard (languages-guard.ts) on Chess Town, the dungeon, the claw machine and the boss battles' and tower's end pages (not the
 * Colosseum: each opening seats other bots). */
measureScreens([
  { path: "/town", name: "Chess Town", ready: 'canvas[data-ready="1"]', open: drawn, areas: ["town"] },
  { path: "/dungeon-tokens", name: "the dungeon's floor", ready: "body:not(:has(.page-loading)) .dt-view:not(:has(.dt-loading))", open: drawn, areas: ["dungeon"] },
  { path: "/?scene=boss-win-stand", name: "a boss battle won", ready: counted(".boss-results .results-top"), areas: ["boss", "results"] },
  { path: "/?scene=boss-loss", name: "a boss battle lost", ready: counted(".boss-results .results-top"), areas: ["boss", "results"] },
  { path: "/?scene=raid&chat", name: "a raid's end page, its chat", ready: counted(".boss-results .results-top"), areas: ["boss", "results", "chat"] },
  { path: "/?scene=dungeon-win", name: "a dungeon minion beaten", ready: counted(".boss-results .results-top"), areas: ["dungeon", "boss", "results"] },
  { path: "/?scene=tower-loss-dough", name: "a tower floor lost", ready: counted(".tw-result"), areas: ["tower", "results"] },
  { path: "/?scene=claw", name: "the claw machine", ready: ".claw-machine", areas: ["claw"] },
  { path: "/?scene=tower-floor", name: "a tower floor won", ready: counted(".tw-result"), areas: ["tower", "results"] },
  { path: "/?scene=tower-climb-over", name: "a climb over", ready: counted(".tw-result"), areas: ["tower", "results"] },
]);
