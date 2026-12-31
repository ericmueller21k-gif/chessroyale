import { XP, ownMoves } from "@chessroyale/core";
import { account, recordSoloResult } from "./account.ts";
import { noteGameFinished } from "./first-games.ts";
import type { Results, SoloMatch } from "./solo.ts";
import { mostPlayed } from "./two-boards-kept.ts";
import { pairPhase, type TwoBoardMatch } from "./two-boards.ts";
import { noteSoloGame, postingSoloResult, resumeSoloGame, settleSoloXp, soloGameId, type SoloGameWatch } from "./xp.ts";

/**
 * A two-board match on the server (Eric, Dec 22: "same xp"): one solo boss battle, sent as a minion's fight is (App.tsx soloResult, xp.ts),
 * so it pays what one fight pays, once, under the same limits and checks. docs/areas/two-boards.md, "On the server".
 *
 * Its record is one board's, never both added up: the board you made the most moves on (of the boards won, for a win; `record`). Its moves, its
 * accuracy, its boss and its game all come from that board, so the server replays it as it does any fight's, and two boards can't reach a
 * reward's moves sooner than one. The time is the server's own clock.
 */
export interface PairApp {
  /** A test game (soloTestGame): it pays nothing and is never marked real. */
  test: boolean;
  /** A solo match's result as its post takes it, and its loss row's facts (App.tsx soloResult, soloWatch). */
  result(m: SoloMatch, phase: Results): Record<string, unknown>;
  facts(m: SoloMatch): ReturnType<SoloGameWatch["facts"]>;
}

/** The match's result as its post takes it (null: not over yet). */
export function pairResult(tb: TwoBoardMatch, app: Pick<PairApp, "result">): Record<string, unknown> | null {
  const r = tb.result;
  if (!r) return null;
  const m = record(tb, r.won);
  // (The match's result, whichever board's record this is: a board still being played has no result of its own.)
  return { ...app.result(m, pairPhase(r)), teamWon: r.won ? true : r.end === "draw" ? null : false, won: r.won };
}
/**
 * The board the match's record is. A win: one that was won (the admins' 🏆 leaves the other unfinished). Else: one you haven't won, so your
 * history names a boss that wasn't beaten, unless none of those has the moves a game's daily reward asks: a long fight
 * lost early on the other board pays as one fight does.
 */
function record(tb: TwoBoardMatch, won: boolean): SoloMatch {
  if (won) {
    const of = tb.boards.filter((b) => b.decided?.bossResult === "crowd");
    return lead(of.length ? of : tb.boards);
  }
  const of = tb.boards.filter((_, i) => tb.outcomes[i] !== "won");
  const m = of.length ? lead(of) : null;
  return m && ownMoves(m.moves) >= XP.dailyMinMoves ? m : lead(tb.boards);
}
const lead = (boards: TwoBoardMatch["boards"]): SoloMatch => mostPlayed(boards.map((b) => b.view as SoloMatch), (m) => m.moves);

/** Each round of the match is one solo game on the server from its start (or goes on with the game it was kept with) to its result. */
export function notePair(tb: TwoBoardMatch, app: PairApp): void {
  tb.onRound = (kept) => {
    const { round, boards, soloGame } = tb;
    const at = kept?.at ?? Date.now();
    const mine = () => tb.round === round;
    const watch: SoloGameWatch = {
      get moves() {
        return lead(boards).moves;
      },
      subscribe: (f) => tb.subscribe(f),
      over: () => !mine() || tb.over,
      facts: () => app.facts(record(tb, false)),
      result: () => (mine() ? pairResult(tb, app) : null),
      hide: () => boards.forEach((b, i) => !tb.outcomes[i] && (b.view as SoloMatch).endOnHide()),
    };
    if (kept) resumeSoloGame(soloGame, kept.game, watch);
    else noteSoloGame(soloGame, app.test ? undefined : watch);
    void soloGameId(soloGame).then((game) => {
      const user = account().profile?.user.id;
      if (!game || !user || !mine()) return;
      // (A resumed board has no boss until it has loaded: the facts as kept till then.)
      tb.keepServer(() => ({ user, game, at, facts: !kept || boards.every((b) => (b.view as SoloMatch).runner) ? watch.facts() : kept.facts, ...(tb.options.fight ? { dungeon: tb.options.fight } : {}) }));
    });
    const off = tb.subscribe(() => {
      if (!watch.over()) return;
      off();
      const result = watch.result();
      if (!result) return;
      noteGameFinished();
      postingSoloResult(soloGameId(soloGame).then(async (game) => settleSoloXp(soloGame, await recordSoloResult({ ...(result as Parameters<typeof recordSoloResult>[0]), game }))));
    });
  };
}
