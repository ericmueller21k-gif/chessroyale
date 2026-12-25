/** Starting a two-board match: all the first load has of it (Dec 24). The match itself (two-boards.ts) comes with the match's screens. */
import { TWO_BOARDS } from "@chessroyale/core";
import type { TwoBoardOpponent, TwoBoardOptions } from "./two-boards.ts";

let starter: ((o: TwoBoardOptions) => void) | null = null;

/** The app's way in (App.tsx registers it once, as the tower's floors: tower.ts onEnterFloor). */
export function onTwoBoards(fn: (o: TwoBoardOptions) => void): () => void {
  starter = fn;
  return () => {
    if (starter === fn) starter = null;
  };
}

/**
 * Starts a two-board match: the one call a dungeon (or anything else) makes. The app takes the screen to it at once and calls
 * `onResult` when it's over; `onLeave` when the player leaves its result (default: home).
 *
 *   startTwoBoardMatch({ opponents: [{ bossId: "gingerbread", maia: 900 }, { bossId: "grex", maia: 900 }], onResult: (r) => … })
 */
export function startTwoBoardMatch(options: TwoBoardOptions): void {
  starter?.(options);
}

/**
 * The test address's opponents (/?twoboards=1): two bosses from the roster at TWO_BOARDS.testMaia, powers off. Switches: `tb1` and
 * `tb2` pick each board's boss (an id), `tbmaia` their rating, `tbpowers=1` turns their powers on (and App.tsx's `tbclock`, `tbinc`: your
 * clock's bank and increment, in seconds).
 */
export function testOpponents(params: URLSearchParams): TwoBoardOpponent[] {
  const maia = Number(params.get("tbmaia")) || TWO_BOARDS.testMaia;
  const powers = params.get("tbpowers") === "1";
  return [params.get("tb1") || "gingerbread", params.get("tb2") || "grex"].map((bossId) => ({ bossId, maia, powers }));
}
