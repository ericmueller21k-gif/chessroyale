import { CROWD_SETTINGS, XP } from "@chessroyale/core";
import { createPortal } from "preact/compat";
import { BoardFoot } from "../../board-foot.ts";
import { EndCued } from "../../components/EndScreen.tsx";
import { GameFrame, type FrontNav } from "../../components/FrontMenu.tsx";
import { MatchMenu } from "../../components/MatchMenu.tsx";
import { useMedia, WIDE } from "../../components/QuickChat.tsx";
import { LeaderboardSheet } from "../../components/LeaderboardSheet.tsx";
import { RaceTower } from "../../components/RaceTower.tsx";
import { cutLabel, scoreDp, towerView } from "../../game.ts";
import { CrowdCut, CrowdReveal, WatchScreen } from "../../screens/Crowd.tsx";
import { PlayScreen } from "../../screens/Play.tsx";
import { ResultsScreen } from "../../screens/Results.tsx";
import { VoteScreen } from "../../screens/Vote.tsx";
import type { Step, TutorialPart } from "../types.ts";
import { CrowdDemo, LAST_MOVE, whiteMove } from "./demo.ts";
import { RankExample } from "./RankExample.tsx";
import "./crowd.css";

/**
 * The 50 v 50's tutorial (docs/areas/crowd.md): three votes, a game's first move, its first cut's with a power-up, that cut, the 1 v 1 and the
 * end screen, on the real screens over a match that never leaves the device (demo.ts). The lines are in words/, their numbers read from the
 * settings or the match.
 */
const say = (...names: string[]) => names.map((n) => `tutorial.crowd.${n}`);

/** A move you play: tap its piece, then its square. */
const yourMove = (id: string, line: string, { from, to }: { from: string; to: string }, after: (d: CrowdDemo) => Promise<void>): Step<CrowdDemo>[] => [
  { id, say: say(line), light: [`square:${from}`, `square:${to}`], only: `square:${from}` },
  { id: `${id}-to`, light: [`square:${from}`, `square:${to}`], only: `square:${to}`, after },
];

/** A vote: `pick` is the only one you can pick, and it wins. */
const vote = (id: string, pick: string, before: (d: CrowdDemo) => void | Promise<void>, asks: string, won: string[], vars: (d: CrowdDemo) => Record<string, string | number>, after?: (d: CrowdDemo) => Promise<void>, clear?: string[]): Step<CrowdDemo>[] => [
  { id, before, say: say(asks), clear, only: `vote-zone-${pick}`, after: (d) => d.castAndCount(pick) },
  { id: `${id}-won`, say: say(...won), light: `vote-card-${pick}`, vars: (d) => ({ option: d.wonLabel, ...vars(d) }), after },
];
/** Where the three options' names stand as a vote opens (VoteZoneTags): he says one of them at the second vote. */
const NAMES = ["b", "c", "d", "e", "f", "g"].map((file) => `square:${file}6`);
const nextVote = (index: number) => async (d: CrowdDemo) => {
  d.openVote(index);
  await d.pawnsBack();
  d.othersVote();
};

/** The first cut's move, which you play with a power-up. */
const CUT_MOVE = CROWD_SETTINGS.crowdCuts![0]!.after;
const firstCut = (d: CrowdDemo) => d.settings.crowdCuts![0]!;
const scoring = (d: CrowdDemo) => d.settings.crowdScoring!;
const side = (d: CrowdDemo) => d.settings.lobbySize / 2;

/** A phone shows a few rows of the list and opens the rest at a tap: you do that. A computer has it all beside the board, so there this step is over at once. */
let small = true;
const LIST_TAP: Step<CrowdDemo> = {
  id: "list-tap",
  before: () => void (small = !globalThis.matchMedia?.(WIDE).matches),
  get say() {
    return small ? say("listTap") : undefined;
  },
  get only() {
    return small ? "scoreboard" : undefined;
  },
};

/** Scrolls the whole list to your row, if it's off the list's foot, or back to its top. */
const scrollList = (toYou: boolean) => {
  const list = document.querySelector(`[data-tut~="full-list"] .tower-scroll`);
  if (!list) return;
  const row = list.querySelector(".tower-row.you");
  if (!toYou) list.scrollTop = 0;
  else if (row && row.getBoundingClientRect().bottom + 30 > list.getBoundingClientRect().bottom) row.scrollIntoView({ block: "center" });
};

/** Brings a part of the end screen into view (a phone's page is longer than its screen). */
const bringUp = (name: string, block: ScrollLogicalPosition = "center") => document.querySelector(`.tut-stage [data-tut~="${name}"]`)?.scrollIntoView({ block });
/** The page's top with its title while the podium stands whole over his box, else the podium at the top. */
const bringPodium = () => {
  document.querySelector(".tut-stage .results")?.scrollIntoView({ block: "start" });
  const podium = document.querySelector(`.tut-stage [data-tut~="podium"]`);
  if (podium && podium.getBoundingClientRect().bottom > innerHeight * 0.74) bringUp("podium", "start");
};

const steps: Step<CrowdDemo>[] = [
  { id: "shrink", before: (d) => d.arrive(), say: say("shrink", "shrinkScore"), vars: (d) => ({ players: d.totalPlayers, side: side(d) }) },
  ...vote("vote-pick", "majority", (d) => d.othersVote(), "votePick", ["votePickWon", "voteNone"], () => ({})),
  ...vote("vote-start", "normal", nextVote(1), "voteStart", ["voteStartWon"], () => ({}), undefined, NAMES),
  ...vote("vote-speed", "blitz", nextVote(2), "voteSpeed", ["voteSpeedWon"], (d) => ({ minutes: d.settings.timeBankSeconds / 60, seconds: d.settings.timeIncrementSeconds }), (d) => d.voteOver()),

  { id: "board", before: (d) => d.yourTurn(1), say: say("board", "boardTurn"), light: "board", vars: (d) => ({ mates: side(d) - 1 }) },
  ...yourMove("pick", "pick", whiteMove(1), (d) => d.pick()),
  { id: "picks", say: say("picks"), light: "board", after: (d) => d.reveal() },
  { id: "count", say: say("count", "countSplit"), light: "votes", vars: (d) => ({ n: d.playedCount.n, of: d.playedCount.of, move: d.playedCount.san }) },
  { id: "early", say: say("early"), light: "your-score" },
  { id: "black", before: (d) => d.blackPicks(), say: say("black"), light: "board", after: (d) => d.reveal() },
  { id: "chat", before: (d) => d.say("nice-move"), say: say("chat"), light: "chat" },
  { id: "clock", before: (d) => d.yourTurn(2), say: say("clock", "clockOut", "clockMiss"), light: "clock", vars: (d) => ({ misses: d.settings.crowdMisses!.allowed }) },

  { id: "ahead", say: say("ahead") },
  { id: "power", skipAhead: true, before: (d) => d.yourTurn(CUT_MOVE), say: say("power"), only: "power", after: (d) => d.usePower() },
  { id: "power-shown", say: say("powerShown"), light: "board", vars: (d) => ({ best: d.hint?.length ?? 0, ups: d.settings.powerUpsAtStart }) },
  ...yourMove("power-pick", "powerPick", whiteMove(CUT_MOVE), async (d) => {
    await d.pick();
    await d.reveal(true);
  }),
  // (The score here, and not on move 1: a small loss costs nothing that early, so there the whole team scores 0.)
  { id: "score", say: say("score", "scoreOwn"), light: "your-score" },
  LIST_TAP,
  { id: "list", before: (d) => d.openList(true), say: say("list", "listCols"), light: "full-list" },
  { id: "list-you", before: () => scrollList(true), say: say("listYou"), light: "full-list", vars: (d) => ({ place: d.teamPlace, ...d.neighbors }) },
  { id: "moved", before: (d) => (scrollList(false), d.listMoves()), say: say("moved"), light: "full-list", vars: (d) => ({ n: d.climbed }) },
  { id: "streak", say: say("streak", "streakExtra"), light: "streak-row", vars: (d) => ({ ...d.onFire, from: scoring(d).streakFrom, picks: scoring(d).streakFromMove - 1 }) },

  { id: "late", before: (d) => d.openList(false), say: say("late", "lateOut"), light: "next-cut", vars: (d) => ({ move: CUT_MOVE, out: side(d) - firstCut(d).keep }) },
  { id: "line", say: say("line"), light: "cut-score" },
  // (The cut's page stays bright through all its lines: he talks about all of it, the pawns and your line too.)
  { id: "cut", before: (d) => d.showCut(), say: say("cut", "cutCarry"), vars: (d) => ({ out: d.cut.out }) },
  { id: "cut-out", say: say("cutOut") },
  { id: "cuts", say: say("cuts", "cutsVotes"), vars: (d) => ({ cuts: d.settings.crowdCuts!.length }) },

  { id: "ahead-end", say: say("aheadEnd") },
  { id: "final", skipAhead: true, before: (d) => d.lastTurn(), say: say("final"), light: "board", vars: (d) => ({ rival: d.rival }) },
  ...yourMove("mate", "mate", whiteMove(LAST_MOVE), async (d) => {
    await d.pick();
    await d.reveal();
  }),
  { id: "won", say: say("won", "wonLimit"), light: "board", vars: (d) => ({ limit: d.settings.crowdMoveLimit! }) },
  { id: "podium", before: async (d) => { await d.finish(); bringPodium(); }, say: say("podium"), light: "podium" },
  // (The XP's bar fills as its light arrives, with no count first: that's at the page's top, off a phone's screen. Eric, Jan 1.)
  { id: "xp", before: (d) => (d.cueBars("fill"), bringUp("xp")), say: say("xp"), light: "xp", vars: () => ({ every: XP.levelRewardEvery }) },
  { id: "rank", before: (d) => (d.cueBars("end"), bringUp("rp")), say: say("rank"), light: "rp" },
  { id: "rank-lost", before: (d) => d.openExample(true), say: say("rankLost"), light: "rank-ex-b", clear: ["rank-ex"] },
  { id: "rank-won", say: say("rankWon"), light: "rank-ex-w", clear: ["rank-ex"], vars: (d) => ({ name: d.rankExample.at(-1)!.player.name }) },
  { id: "rank-practice", before: (d) => (d.openExample(false), bringUp("rp")), say: say("rankPractice"), light: "rp" },
];

const noop = () => undefined;
/** (The side menu beside a computer's game: seen, never tapped.) */
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, inventory: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

/** The match's screen, as the app shows each phase of a 50 v 50 (App.tsx, renderPhase). */
function Screen({ demo }: { demo: CrowdDemo }) {
  const p = demo.phase;
  switch (p.kind) {
    case "vote":
      return <VoteScreen match={demo} vote={p.vote} frame={demo} chime={false} firstHint={false} menu={<MatchMenu exit={null} crowd />} />;
    case "play":
      return <PlayScreen key={p.board.ply} match={demo} board={p.board} startsAt={p.startsAt} deadline={p.deadline} allowedMs={p.allowedMs} clock={p.clock} coach={false} />;
    case "scoring":
      return <PlayScreen key={p.board.ply} match={demo} board={p.board} deadline={0} picked={p.move} coach={false} />;
    case "watching":
      return <WatchScreen key={p.board.ply} match={demo} board={p.board} startsAt={p.startsAt} deadline={p.deadline} />;
    case "reveal":
      return <CrowdReveal key={p.board.ply} match={demo} mine={p.mine} board={p.board} until={p.until} />;
    case "stageBreak":
      return <CrowdCut key={p.stage} match={demo} {...p} until={undefined} />;
    case "results":
      return (
        <EndCued.Provider value={demo.bars}>
          <ResultsScreen match={demo} placement={p.placement} winner={p.winner} onHome={noop} practice />
        </EndCued.Provider>
      );
    default:
      return null;
  }
}

/** The screen in the app's own frame: a computer's side menu, and its scoreboard beside every screen with the board (App.tsx). */
function View({ demo }: { demo: CrowdDemo }) {
  const { kind } = demo.phase;
  const v = towerView(demo);
  // (The list beside the board only in a window with its column, as in a match: App.tsx, SideTower.)
  const wide = useMedia(WIDE);
  return (
    <GameFrame nav={NO_NAV}>
      {kind === "stageBreak" || kind === "results" ? (
        <Screen demo={demo} />
      ) : (
        <div class={`arena crowd-tut${demo.arriving ? " arriving" : ""}${demo.bannerPast ? " banner-past" : ""}`}>
          <aside class="tower-side of-fifty">
            {wide && (
              <>
                {v.teamLabel && <div class="tower-team">{v.teamLabel}</div>}
                <RaceTower standings={v.standings} cutoff={v.cutoff} done={kind === "vote" || kind === "reveal" ? undefined : demo.done} cutLabel={cutLabel(demo)} floats={demo.chat.floats()} bank avg marks dp={scoreDp(demo.settings)} pin />
              </>
            )}
          </aside>
          <Screen demo={demo} />
          <BoardFoot />
        </div>
      )}
      {demo.listOpen && !wide && createPortal(<div class="crowd-tut-list"><LeaderboardSheet match={demo} onClose={noop} /></div>, document.body)}
      {demo.exampleOpen && <RankExample demo={demo} />}
    </GameFrame>
  );
}

export const part: TutorialPart<CrowdDemo> = { id: "crowd", opening: ["tutorial.kit.welcome", "tutorial.kit.lights"], keepPawn: true, open: (ctx) => new CrowdDemo(ctx), steps, View };
