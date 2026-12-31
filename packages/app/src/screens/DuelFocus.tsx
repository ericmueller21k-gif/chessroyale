import type { ComponentChildren, ComponentProps, VNode } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { DUEL_ZONES, voteZoneCentre, type DuelZone, type RankView } from "@chessroyale/core";
import { other, type Color } from "@chessroyale/chess/duel";
import { PlayedIn, playedDuel } from "../board/played.ts";
import { DuelRankPill } from "../components/DuelRankPill.tsx";
import { FocusSwitch } from "../components/FocusSwitch.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { BIG_STAGE, StageFrame } from "../components/StageFrame.tsx";
import { VoteFrame, duelStartStep, zoneOf, type VoteFrameProps } from "../components/VoteFrame.tsx";
import { onScreen } from "../components/VoteZoneHits.tsx";
import type { DuelSession, DuelSnapshot } from "../duel.ts";
import { useDrawHold, useDuelCues } from "../duel-cues.ts";
import { useMedia } from "../hooks.ts";
import { t } from "../i18n/index.ts";
import { yourRankShown } from "../ranked.ts";
import { useHoldQuiet } from "../scoresheets/focus.ts";
import { DuelGone, DuelPlay, StripRow, VersusLine, resultReason, stageHead, useSession, versusLabel, type BareMoves } from "./duel-game.tsx";
import { DuelFlag, DuelMoves } from "./DuelMoves.tsx";
import "./duel-focus.css";

const BARE = { moves: (m: BareMoves) => <DuelMoves {...m} />, flag: (f: ComponentProps<typeof DuelFlag>) => <DuelFlag {...f} /> };

/**
 * A 1 v 1 in Focus mode (Eric, Dec 30; docs/areas/ranked.md, "Focus mode"): the board, the names, the ranks, the clocks and what a player
 * needs to play, from the versus moment to the end. No pawns, champions, chat or scoresheets, and nothing here loads them: everything about
 * play itself is duel-game.tsx's, shared with the normal screen. The end is the normal screen's (components/DuelScreen.tsx).
 */
export function DuelFocus({ session, frame, gameFrame, onHome, onOver }: {
  session: DuelSession;
  /** The versus moment's frame (the front door's), and the game's. */
  frame: (stage: ComponentChildren) => VNode;
  gameFrame?: (board: VNode) => VNode;
  onHome: () => void;
  /** It's over (`played`: this screen saw it played). The last position stays up until the end page takes its place. */
  onOver: (played: boolean) => void;
}) {
  const first = session.snapshot();
  const now = useSession(session, !first.end && !first.gone);
  const snap = session.snapshot();
  const lost = !!snap.gone && !snap.end;
  useDuelCues(session, snap, now);
  const drawn = useDrawHold(snap);
  useHoldQuiet(!lost);
  // (What the other player wrote meanwhile isn't new in the end page's chat.)
  useLayoutEffect(() => () => session.chat?.allRead(), [session]);
  const played = useRef(false);
  if (snap.phase === "play" && !snap.end) played.current = true;
  const over = snap.phase === "over" && !!snap.end;
  // (A drawn game's last position is held a moment first, as on the normal screen.)
  useEffect(() => void (over && !drawn && onOver(played.current)), [over, drawn]);
  if (lost) return <DuelGone why={snap.gone!} onHome={onHome} />;
  if (snap.phase === "waiting" || snap.phase === "versus") return frame(<Versus snap={snap} />);
  const board = (
    <PlayedIn value={playedDuel(session, snap)}>
      <DuelPlay
        session={session}
        snap={snap}
        now={now}
        onHome={onHome}
        strip={(s) => <StripRow {...s} />}
        vote={(v) => <Vote {...v} them={snap.players[other(v.you)].name} onPick={(z) => session.pick(z)} />}
        voteLine={t("duel.tapToVote")}
        bare={BARE}
        drawn={drawn}
        heldLine={over ? resultReason(snap.end!, snap.you, snap.players[other(snap.you)].name, snap.left, snap.outcome, !!snap.event) : undefined}
      />
    </PlayedIn>
  );
  return gameFrame ? gameFrame(board) : board;
}

/** The versus moment: both names and ranks, each rank's emblem where the normal screen has its pawn. */
function Versus({ snap }: { snap: DuelSnapshot }) {
  const big = useMedia(BIG_STAGE);
  const you = snap.you;
  const there = snap.phase === "versus";
  const side = (which: "you" | "them", name: string, rank: RankView) => (
    <div class={`dv-st-side dv-st-${which} on`}>
      <div class="dv-st-spot dv-st-bare">
        <RankEmblem rank={rank} scale={big ? 2 : 1} />
      </div>
      <div class="dv-st-id">
        <strong class="dv-st-name">{name}</strong>
        <DuelRankPill rank={rank} class="dv-st-rank" />
      </div>
    </div>
  );
  const them = snap.players[other(you)];
  return (
    <StageFrame
      label={versusLabel(snap)}
      versus={there}
      head={stageHead()}
      corner={<FocusSwitch fixed={true} />}
      you={side("you", snap.players[you].name, yourRankShown(snap.players[you].rank))}
      them={
        there ? (
          side("them", them.name, them.rank)
        ) : (
          <div class="dv-st-side dv-st-them">
            <div class="dv-st-spot dv-st-bare" />
            <div class="dv-st-id">
              <span class="dv-st-finding">{!snap.back && t("duel.opponentFoundDots")}</span>
            </div>
          </div>
        )
      }
    >
      <VersusLine snap={snap} />
    </StageFrame>
  );
}

/** The vote: a tap on a time, and each player's name in the one they picked, until the countdown. */
function Vote({ them, onPick, ...v }: VoteFrameProps & { them: string; onPick: (z: DuelZone) => void }) {
  const { counting } = duelStartStep(v.now, v.voteEndsAt, v.startsAt);
  const pick = (c: Color) => {
    const zone = v.picks[c];
    if (!zone || v.fixed || counting) return null;
    const at = onScreen(voteZoneCentre(zoneOf(DUEL_ZONES.indexOf(zone), v.you), c), v.you === "w" ? "white" : "black");
    const mine = c === v.you;
    return (
      <span key={c} class={`dv-pick${mine ? " mine" : ""}`} data-testid={mine ? "pick-you" : "pick-them"} style={{ left: `${at.left}%`, top: `${at.top}%` }}>
        {mine ? t("common.you") : them}
      </span>
    );
  };
  const tap = (i: number) => {
    const zone = DUEL_ZONES[i]!;
    if (v.picks[v.you] !== zone) onPick(zone);
  };
  return <VoteFrame {...v} onTap={tap} under={<>{pick(other(v.you))}{pick(v.you)}</>} />;
}
