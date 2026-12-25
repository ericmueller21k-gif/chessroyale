import { CROWD_VOTES, XP } from "@chessroyale/core";
import { BoardFoot } from "../../board-foot.ts";
import { GameFrame, type FrontNav } from "../../components/FrontMenu.tsx";
import { MatchMenu } from "../../components/MatchMenu.tsx";
import { useMedia, WIDE } from "../../components/QuickChat.tsx";
import { RaceTower } from "../../components/RaceTower.tsx";
import { cutLabel, scoreDp, towerView } from "../../game.ts";
import { CrowdCut, CrowdReveal, WatchScreen } from "../../screens/Crowd.tsx";
import { PlayScreen } from "../../screens/Play.tsx";
import { ResultsScreen } from "../../screens/Results.tsx";
import { VoteScreen } from "../../screens/Vote.tsx";
import type { Step, TutorialPart } from "../types.ts";
import { CrowdDemo, LAST_MOVE, whiteMove } from "./demo.ts";
import "./crowd.css";

/**
 * The 50 v 50's tutorial (docs/areas/crowd.md): three votes, two moves of a game, its first cut, the 1 v 1 and the end screen, on the real
 * screens over a match that never leaves the device (demo.ts). The lines are in words/, their numbers read from the settings or the match.
 */
const say = (...names: string[]) => names.map((n) => `tutorial.crowd.${n}`);

/** A move you play: tap its piece, then its square. */
const yourMove = (id: string, line: string, { from, to }: { from: string; to: string }, after: (d: CrowdDemo) => Promise<void>): Step<CrowdDemo>[] => [
  { id, say: say(line), light: [`square:${from}`, `square:${to}`], only: `square:${from}` },
  { id: `${id}-to`, light: [`square:${from}`, `square:${to}`], only: `square:${to}`, after },
];

/** A vote: the middle is the only one you can pick, and the middle wins. */
const vote = (id: string, index: number, middle: string, before: (d: CrowdDemo) => void | Promise<void>, asks: string, won: string[], vars: (d: CrowdDemo) => Record<string, string | number>, after?: (d: CrowdDemo) => Promise<void>): Step<CrowdDemo>[] => [
  { id, before, say: say(asks), only: `vote-zone-${middle}`, after: (d) => d.castAndCount(1) },
  { id: `${id}-won`, say: say(...won), light: `vote-card-${middle}`, vars: (d) => ({ option: d.wonLabel(index), ...vars(d) }), after },
];
const nextVote = (index: number) => async (d: CrowdDemo) => {
  d.openVote(index);
  await d.pawnsBack();
  d.othersVote();
};

const firstCut = (d: CrowdDemo) => d.settings.crowdCuts![0]!;
const side = (d: CrowdDemo) => d.settings.lobbySize / 2;

/** Brings a part of the end screen into view (a phone's page is longer than its screen). */
const bringUp = (name: string, block: ScrollLogicalPosition = "center") => document.querySelector(`.tut-stage [data-tut~="${name}"]`)?.scrollIntoView({ block });
/** The page's top with its title while the podium stands whole over his box, else the podium at the top. */
const bringPodium = () => {
  document.querySelector(".tut-stage .results")?.scrollIntoView({ block: "start" });
  const podium = document.querySelector(`.tut-stage [data-tut~="podium"]`);
  if (podium && podium.getBoundingClientRect().bottom > innerHeight * 0.74) bringUp("podium", "start");
};

const steps: Step<CrowdDemo>[] = [
  { id: "shrink", before: (d) => d.arrive(), say: say("shrink"), vars: (d) => ({ players: d.totalPlayers, side: side(d) }) },
  ...vote("vote-pick", 0, "majority", (d) => d.othersVote(), "votePick", ["votePickWon", "voteNone"], () => ({})),
  ...vote("vote-start", 1, "random", nextVote(1), "voteStart", ["voteStartWon"], (d) => ({ moves: d.settings.openingMoves })),
  ...vote("vote-speed", 2, "blitz", nextVote(2), "voteSpeed", ["voteSpeedWon"], (d) => ({ minutes: d.settings.timeBankSeconds / 60, seconds: d.settings.timeIncrementSeconds }), (d) => d.voteOver()),

  { id: "board", before: (d) => d.firstTurn(), say: say("board", "boardTurn"), light: "board", vars: (d) => ({ mates: side(d) - 1 }) },
  ...yourMove("pick", "pick", whiteMove(5), (d) => d.pick()),
  { id: "picks", say: say("picks"), light: "board", after: (d) => d.reveal() },
  { id: "count", say: say("count", "countSplit"), light: "votes", vars: (d) => ({ n: d.playedCount.n, of: d.playedCount.of, move: d.playedCount.san }) },
  { id: "score", say: say("score", "scoreOwn"), light: "your-score" },
  { id: "scoreboard", say: say("scoreboard"), light: "scoreboard", vars: (d) => ({ place: d.teamPlace, side: side(d) }) },
  { id: "black", before: (d) => d.blackPicks(), say: say("black"), light: "board", after: (d) => d.reveal() },
  { id: "chat", before: (d) => d.say("nice-move"), say: say("chat"), light: "chat" },
  { id: "clock", before: (d) => d.yourTurn(6), say: say("clock", "clockOut", "clockMiss"), light: "clock", vars: (d) => ({ misses: d.settings.crowdMisses!.allowed }) },
  { id: "power", say: say("power"), only: "power", after: (d) => d.usePower() },
  { id: "power-shown", say: say("powerShown"), light: "board", vars: (d) => ({ best: d.hint?.length ?? 0, ups: d.settings.powerUpsAtStart }) },
  ...yourMove("power-pick", "powerPick", whiteMove(6), async (d) => {
    await d.pick();
    await d.reveal();
  }),

  { id: "ahead", say: say("ahead") },
  { id: "late", skipAhead: true, before: (d) => d.yourTurn(firstCut(d).after), say: say("late", "lateOut"), light: "next-cut", vars: (d) => ({ move: firstCut(d).after, out: side(d) - firstCut(d).keep }) },
  { id: "line", say: say("line"), light: "cut-score" },
  {
    id: "line-safe",
    say: say("lineSafe"),
    light: "scoreboard",
    vars: (d) => ({ place: d.teamPlace }),
    after: async (d) => {
      await d.pick();
      await d.reveal();
    },
  },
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
  { id: "xp", before: () => bringUp("xp"), say: say("xp"), light: "xp", vars: () => ({ every: XP.levelRewardEvery }) },
  { id: "rank", before: () => bringUp("rp"), say: say("rank", "rankPractice"), light: "rp" },
];

const noop = () => undefined;
/** (The side menu beside a computer's game: seen, never tapped.) */
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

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
      return <ResultsScreen match={demo} placement={p.placement} winner={p.winner} onHome={noop} practice />;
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
        <div class={`arena crowd-tut${demo.arriving ? " arriving" : ""}`}>
          <aside class="tower-side">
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
    </GameFrame>
  );
}

export const part: TutorialPart<CrowdDemo> = { id: "crowd", opening: ["tutorial.kit.welcome", "tutorial.kit.lights"], keepPawn: true, open: (ctx) => new CrowdDemo(ctx), steps, View };
