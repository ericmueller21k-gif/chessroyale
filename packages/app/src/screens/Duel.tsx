import { EndHeadline, EndRewards } from "../components/EndScreen.tsx";
import { GameSteps, StepNav, useSteps } from "../components/Breakdown.tsx";
import { XP_NONE_LINES } from "@chessroyale/core";
import type { ComponentChildren, Ref, VNode } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { OnTop, useQueueBack } from "../back-steps.ts";
import { EtchPopTag, EtchTapCard, useDuelEtchings } from "../scoresheets/DuelEtchings.tsx";
import { createPortal } from "preact/compat";
import { FINISHER, RANKED_1V1, duelControl, type RankView } from "@chessroyale/core";
import { gamePgn, other, pgnFileName, type Color, type DuelConduct, type DuelEnd, type DuelOutcome } from "@chessroyale/chess/duel";
import { savePgn } from "../pgn-download.ts";
import { useRedrawOn } from "../hooks.ts";
import { PlayedIn, gameId, playedDuel, played as playedIn } from "../board/played.ts";
import { takenIn, useMoveRows } from "../captures.ts";
import { Board, type Arrow } from "../components/Board.tsx";
import { seatKey } from "../board/yours.ts";
import { Avatar, figureTop } from "../components/Items.tsx";
import { ActionRow, MatchMenu, MOUSE_LAYOUT, openExitConfirm, type MatchExit } from "../components/MatchMenu.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { CountryFlag } from "../components/CountryFlag.tsx";
import { COMPUTER_LAYOUT } from "../components/MatchMenu.tsx";
import { BubbleIcon, ChatPanel, useMedia, type ChatPeople } from "../components/QuickChat.tsx";
import { useDrawHold, useDuelCues } from "../duel-cues.ts";
import { BoardFinisher } from "../components/BoardFinisher.tsx";
import { DuelVote } from "../components/DuelVote.tsx";
import { CheckSwitch } from "../components/CheckSwitch.tsx";
import { FocusSwitch } from "../components/FocusSwitch.tsx";
import { DuelRankButton, DuelRankPill } from "../components/DuelRankPill.tsx";
import { DuelStage, type StageSide } from "../components/DuelStage.tsx";
import { SearchPuzzle, ShowPuzzles, usePuzzles, type Puzzles } from "../components/SearchPuzzle.tsx";
import { clockAt, controlShown, linkShown, type DuelQueue, type DuelSession, type DuelSide, type DuelSnapshot } from "../duel.ts";
import { boardFree, useDuelChampions, useFinisher, useHold, type FinisherWho } from "../duel-finisher.ts";
import { account, fetchProfile } from "../account.ts";
import { duelExit, ranked1v1Rank, yourRankShown } from "../ranked.ts";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { clockShown } from "../clock-text.ts";
import { clockTime } from "../events.ts";
import { inEnglish, t } from "../i18n/index.ts";
import { DuelGone, DuelPlay, DuelWide, StripRow, VersusLine, modeLine, modeName, modeSub, resultReason, resultTitle, stageHead, useDuelGame, useSession, useTapReady, versusLabel, won, type StripProps } from "./duel-game.tsx";

export { resultReason, resultTitle } from "./duel-game.tsx";

/**
 * Ranked 1 v 1's screens (docs/areas/ranked.md): the stage (components/DuelStage.tsx: the search, from PLAY with its puzzle board and
 * row of buttons, at a town table with Cancel and the "Expanding the search" choice; then the versus moment on the same stage),
 * and the game, whose board loads once and stays put from the vote to the result. Classes are `dv-`.
 */

// ---------------- The stage: the search, then the versus moment ----------------

/** You on the stage while searching: your account's name, look and 1 v 1 rank. */
function youOnStage(): StageSide {
  const me = account().profile;
  return { name: me?.user.name ?? t("match.you"), look: me?.locker?.look, rank: ranked1v1Rank() };
}

/**
 * PLAY's search while you wait (Eric, Dec 17): the puzzle board, then one row of buttons. Back (home, the search going on), Locker (your
 * things, the search going on), Random boss fight (a solo boss battle on this device, the search going on; a found game takes over), and
 * Cancel. `puzzle`: the scenes' still in the puzzle's place.
 */
export interface SearchWait {
  onLocker: () => void;
  onBoss: () => void;
  puzzle?: ComponentChildren;
  /** "Hide puzzles" and "Show puzzles" (SearchPuzzle.tsx usePuzzles). */
  puzzles: Puzzles;
}

/** The row of buttons under the puzzle (the versus moment: the same row, greyed, so nothing moves as the opponent arrives). */
function WaitRow({ onBack, onLocker, onBoss, onCancel }: { onBack?: () => void; onLocker?: () => void; onBoss?: () => void; onCancel?: () => void }) {
  const off = !onCancel;
  useQueueBack(off ? null : (onBack ?? null));
  return (
    <div class="dv-wait-row" role="group" aria-label={t("duel.whileYouWait")}>
      <button type="button" class="btn btn-secondary dv-back" disabled={off} onClick={onBack} aria-label={t("duel.backLabel")}>
        <span aria-hidden="true">‹</span> {t("common.back")}
      </button>
      <button type="button" class="btn btn-secondary dv-locker" disabled={off} onClick={onLocker} aria-label={t("duel.lockerLabel")}>
        {t("duel.locker")}
      </button>
      <button type="button" class="btn btn-primary dv-boss" disabled={off} onClick={onBoss}>
        {t("duel.randomBoss")}
      </button>
      <button type="button" class="btn btn-secondary dv-cancel" disabled={off} onClick={onCancel}>
        {t("duel.cancel")}
      </button>
    </div>
  );
}

/**
 * The search: your pawn on its platform, the other platform empty and waiting ("Finding opponent…" and the time). From PLAY (`wait`):
 * the puzzle board and the row of buttons under it, and after RANKED_1V1.fewPlayersSeconds the line reads "Expanding the search…" (the
 * search widens by itself). At a town table: Cancel, and at that time the "Expanding the search" box (Keep waiting, or a bot). (A function
 * returning the stage, not a component of its own: the search and the versus moment must be the same `DuelStage`, so Preact keeps it, and
 * your pawn on it, from one to the other.) `you`: the scenes' made-up player (scene-views.tsx duelSearch). `corner`: Focus mode's switch.
 */
export function searchStage(queue: Pick<DuelQueue, "state">, now: number, few: boolean, onKeep: () => void, onCancel: () => void, onBot: () => void, onAway: (() => void) | null, wait: SearchWait | null, you: StageSide = youOnStage(), corner?: ComponentChildren) {
  const s = queue.state;
  const waited = s.kind === "searching" ? Math.max(0, now - s.since) : 0;
  const delayLeft = s.kind === "searching" && s.delayUntil ? Math.max(0, s.delayUntil - now) : 0;
  return (
    <DuelStage
      label={t("duel.findingOpponent")}
      you={you}
      them={null}
      puzzle={!!wait && !wait.puzzles.hidden}
      corner={corner}
      head={stageHead()}
      waiting={
        <>
          {/* The delayed queue (ranked's leave rules, L1): its countdown in the line's place, then the search as ever. */}
          <span class="dv-st-finding">{s.kind === "searching" && s.lost ? t("duel.reconnecting") : delayLeft > 0 ? t("duel.delayed", { time: clockShown(delayLeft) }) : wait && few ? t("duel.expanding") : t("duel.finding")}</span>
          <span class="dv-wait">{clockShown(waited)}</span>
        </>
      }
    >
      {wait ? (
        <>
          {wait.puzzles.hidden ? <ShowPuzzles onShow={wait.puzzles.show} offer={wait.puzzles.offer} /> : (wait.puzzle ?? <SearchPuzzle onHide={wait.puzzles.hide} />)}
          <WaitRow onBack={onAway ?? undefined} onLocker={wait.onLocker} onBoss={wait.onBoss} onCancel={onCancel} />
        </>
      ) : (
        <>
          {/* (At a town table, the box at the widening.) */}
          {few && (
            <div class="dv-few" role="status">
              <strong>{t("duel.expandingBox")}</strong>
              <div class="dv-few-actions">
                <button type="button" class="btn btn-secondary" onClick={onKeep}>
                  {t("duel.keepWaiting")}
                </button>
                <button type="button" class="btn btn-primary" onClick={onBot}>
                  {t("duel.playBot")}
                </button>
              </div>
            </div>
          )}
          <button type="button" class="btn btn-secondary dv-cancel" onClick={onCancel}>
            {t("duel.cancel")}
          </button>
        </>
      )}
    </DuelStage>
  );
}

/**
 * The versus moment (RANKED_1V1.versusMs, the game's own timing): the same stage, the opponent's pawn dropped onto
 * the empty platform with their name and rank. While the game object waits for both players (`waiting`), the
 * platform is still empty: their pawn arrives as the versus moment starts, so it holds for the whole of it.
 * (Loaded again at the game's address, `snap.back`: nobody was just found, so the words are left out and their room stays, Dec 24.)
 */
export function versusStage(snap: DuelSnapshot, from: "search" | "puzzle" | null = null, corner?: ComponentChildren) {
  const you = snap.you;
  const side = (c: Color): StageSide => ({ name: snap.players[c].name, look: snap.players[c].look, rank: c === you ? yourRankShown(snap.players[c].rank) : snap.players[c].rank });
  const there = snap.phase === "versus";
  return (
    <DuelStage
      label={versusLabel(snap)}
      you={side(you)}
      them={there ? side(other(you)) : null}
      head={stageHead()}
      waiting={<span class="dv-st-finding">{!snap.back && t("duel.opponentFoundDots")}</span>}
      puzzle={from === "puzzle"}
      corner={corner}
    >
      {/* (From PLAY's search: the line in the puzzle's place and the row greyed, so the pawns stay where they were.) */}
      {from ? (
        <>
          <div class={from === "puzzle" ? "dv-pz dv-pz-found" : "dv-pz-hidden"}><VersusLine snap={snap} /></div>
          <WaitRow />
        </>
      ) : (
        <VersusLine snap={snap} />
      )}
    </DuelStage>
  );
}

// ---------------- The game ----------------

/**
 * Why an unranked game didn't count, for its end page (Dec 17, the ranked playtest's F02), as the server decides it (duel-do.ts,
 * ranked.ts recordDuel): a test's clock on the live server, which pays no XP either; otherwise the same two players past their day's ranked
 * games (RANKED_1V1.pair; the Handbook says it the same way).
 */
export function unrankedWhy(o: Pick<DuelOutcome, "xp">): string {
  return o.xp ? t("duel.pairLimit", { n: RANKED_1V1.pair.gamesPerDay }) : t("duel.testUnranked");
}

/**
 * The other player's rank once the game's result has landed (Dec 17, the ranked playtest's F17): their profile, read once, so a computer's
 * end page shows their new rank in their strip. Null until it comes, or if it can't (their rank as the game began stays).
 */
function useTheirRankNow(uid: string | null, landed: boolean): RankView | null {
  const [rank, setRank] = useState<RankView | null>(null);
  useEffect(() => {
    if (!landed || !uid) return;
    let live = true;
    fetchProfile(uid)
      .then((p) => live && p.ranked1v1?.rank && setRank(p.ranked1v1.rank))
      .catch(() => undefined);
    return () => void (live = false);
  }, [landed, uid]);
  return rank;
}

/** Your rank after the game (an admin's `?rank=` in its place), or null: none to show (yet). */
function rankAfter(snap: DuelSnapshot): RankView | null {
  const c = !snap.town && !snap.bot && snap.outcome && !snap.outcome.unranked ? snap.outcome.change : null;
  return c ? yourRankShown(c.after) : null;
}

/** Your rank's change, in a line ("Gold II – 45 (+18)", "Placement 2/5", "Placed: Gold IV – 25"). */
function rankLine(snap: DuelSnapshot): string | null {
  if (snap.town) return t("duel.casual");
  if (snap.bot) return t("duel.unranked");
  // (A dodge, ranked's leave rules L1: what it cost you, once the server has recorded it.)
  if (snap.end?.result === "aborted" && snap.outcome?.conduct?.kind === "dodge") return snap.outcome.conduct.rp ? t("duel.leftBeforeRp", { rp: snap.outcome.conduct.rp }) : t("duel.leftBefore");
  // (Yours, its recording on its way.)
  if (snap.end?.result === "aborted" && snap.left?.[snap.you] === "dodge" && !snap.outcome) return t("duel.updating");
  if (!snap.end || snap.end.result === "aborted") return null;
  const o = snap.outcome;
  if (!o) return t("duel.updating");
  if (o.unranked) return t("duel.unranked");
  const c = o.change;
  if (!c) return null;
  const after = yourRankShown(c.after);
  if (c.placed) return t("duel.placed", { rank: after.label });
  if (c.points === null) return after.label;
  return `${after.label} (${c.points >= 0 ? "+" : "−"}${Math.abs(c.points)})`;
}

/** Scoresheets in a player's strip (part 3, scoresheets/DuelEtchings.tsx): the pop showing there, and their pawn's tap (when they wear a crate etching). */
interface StripEtch {
  pop: ComponentChildren;
  onPawn?: (strip: DOMRect) => void;
}

/** A player's strip with their pawn (scoresheets, part 3: a button that opens their card when they wear a crate etching), their flag and an etching's pop. */
function DuelStrip({ etch, ...s }: StripProps & { etch?: StripEtch }) {
  const { p, c, you, below = you } = s;
  // (`outlined`: a black pawn's outline is light, so it shows on the dark page.)
  const pawn = p.face ? <img class="dv-face" src={p.face} alt="" /> : <Avatar look={p.look ?? undefined} side={c} outlined />;
  const onPawn = etch?.onPawn;
  // (Under the board it's the top of the figure, its hat or its head, that sits by the board: styles.css `--hat`. Before the first paint.)
  const row = useRef<HTMLElement>(null);
  const [hat, setHat] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (below && !p.face && row.current) setHat(figureTop(row.current));
  }, [below, p.face, JSON.stringify(p.look ?? null), !!onPawn]);
  const at = { class: `dv-strip-pawn${p.face ? " dv-strip-face" : ""}`, style: hat === null ? undefined : { "--hat": hat } };
  // (Everyone else's pawn is a picture. The button is the same figure in the same box.)
  return (
    <StripRow
      {...s}
      pawn={
        onPawn ? (
          <button type="button" ref={row as Ref<HTMLButtonElement>} {...at} class={`${at.class} ss-pawn-btn`} aria-label={you ? t("duel.yourScoresheet") : t("duel.theirScoresheet", { name: p.name })} data-testid="etch-pawn" onClick={(e) => onPawn((e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect())}>
            {pawn}
          </button>
        ) : (
          <span ref={row as Ref<HTMLSpanElement>} {...at} aria-hidden="true">
            {pawn}
          </span>
        )
      }
      flag={p.flag && <CountryFlag code={p.flag} class="dv-flag" />}
      pop={etch?.pop}
    />
  );
}

/**
 * Ranked 1 v 1 from PLAY to the result, one component throughout: the search and the versus moment are one stage in
 * the home screen's frame (`frame`; on a computer the side menu stays, as in every queue), so from the search to the
 * versus moment the stage (and your pawn on it) stays put and only the opponent arrives. Then the game's board, which
 * loads once and stays put from the vote to the result.
 */
export function DuelFront({
  queue,
  session,
  frame,
  gameFrame,
  onCancel,
  onBot,
  onAway,
  onLocker = () => undefined,
  onBoss = () => undefined,
  onHome,
  onAgain,
  town = false,
  over,
  arrows,
  focusSwitch = false,
  played = false,
}: {
  queue: DuelQueue | null;
  session: DuelSession | null;
  frame: (stage: ComponentChildren) => VNode;
  /** The game's board (not the search or the versus moment, which are the front door's): a computer's side menu beside it. */
  gameFrame?: (board: VNode) => VNode;
  onCancel: () => void;
  onBot: () => void;
  /** Home (or anywhere else) while the search goes on: the bar on every screen brings you back. */
  onAway: () => void;
  /** PLAY's search (Dec 17): your locker, and a random boss fight, the search going on (SearchWait). Not at a town table. */
  onLocker?: () => void;
  onBoss?: () => void;
  onHome: () => void;
  onAgain: () => void;
  /**
   * Begun at a town's park table (Nov 27): the search is over the town (no Home on its stage: Cancel is the way back, still seated), and
   * once played, Home reads "Back to town" (you're back on your stool).
   */
  town?: boolean;
  /** Drawn over the game's board, in its own layer (the tutorial's lit squares). */
  over?: ComponentChildren;
  /** Arrows on the game's board (the tutorial's: an engine's choices). */
  arrows?: Arrow[];
  /** Focus mode's switch on the stage (components/DuelScreen.tsx; the tutorial has none). Greyed once a game is found. */
  focusSwitch?: boolean;
  /** This game was played to its end on Focus mode's screen: its end is new here. */
  played?: boolean;
}) {
  const src = (session ?? queue)!;
  const first = session?.snapshot();
  const live = first ? !first.end && !first.gone : queue!.state.kind === "searching";
  const now = useSession(src, live, session ? 100 : 500);
  useDuelChampions(first);
  useDuelCues(session, first, now);
  // ("Keep waiting" is the queue's: it holds while you browse and come back. This redraws for it.)
  const [, redraw] = useState(0);
  // (PLAY's search was on this stage, with its puzzles or without: its versus moment keeps that frame, so the pawns stay put as the
  // opponent arrives, whatever becomes of a "Hide puzzles" still being saved.)
  const searched = useRef<"search" | "puzzle" | null>(null);
  const puzzles = usePuzzles();
  if (!session) {
    const q = queue!;
    const s = q.state;
    if (s.kind === "refused")
      return frame(
        <div class="dv-stage dv-refused" role="alert">
          <header class="dv-st-head">{stageHead()}</header>
          <p>{s.message}</p>
          <button type="button" class="btn btn-primary" onClick={onCancel}>
            {t("common.back")}
          </button>
        </div>,
      );
    // (PLAY's search: "Expanding the search…" from then on, as it widens by itself. A town table's: the box, until Keep waiting.)
    const few = (town ? !q.keepWaiting : true) && s.kind === "searching" && now >= q.fewAt;
    const keep = () => {
      q.keepWaiting = true;
      redraw((n) => n + 1);
    };
    searched.current = town ? null : puzzles.hidden ? "search" : "puzzle";
    return frame(searchStage(q, now, few, keep, onCancel, onBot, town ? null : onAway, town ? null : { onLocker, onBoss, puzzles }, undefined, focusSwitch && <FocusSwitch />));
  }
  const snap = session.snapshot();
  if (snap.gone && !snap.end)
    return <DuelGone why={snap.gone} onHome={onHome} />;
  if (snap.phase === "waiting" || snap.phase === "versus") return frame(versusStage(snap, searched.current, <>{snap.checksOn !== undefined && <CheckSwitch fixed={snap.checksOn} />}{focusSwitch && <FocusSwitch fixed={false} />}</>));
  const board = (
    <PlayedIn value={playedDuel(session, snap)}>
      <DuelBoard session={session} snap={snap} now={now} onHome={onHome} onAgain={onAgain} home={town ? t("duel.backToTown") : t("duel.home")} over={over} arrows={arrows} played={played} />
    </PlayedIn>
  );
  return gameFrame ? gameFrame(board) : board;
}

/** A watcher's line through the vote's result and the countdown (Dec 13): "Blitz 3+2 starts in 4". */
const startLine = (clockLine: string | null, secs: number | null) => {
  const control = clockLine ?? t("duel.theGame");
  return secs !== null && secs > 0 ? t("duel.startsIn", { control, n: secs }) : t("duel.startsNow", { control });
};

function DuelBoard({ session, snap, now, onHome, onAgain, home, over: layer, arrows, played }: { session: DuelSession; snap: DuelSnapshot; now: number; onHome: () => void; onAgain: () => void; home: string; over?: ComponentChildren; arrows?: Arrow[]; played: boolean }) {
  const { computer, wide, you, them, orientation, over, clockLine } = useDuelGame(snap, now);
  // Etchings (Dec 17, Dec 30): each player's pop by their clock once a game, as a move first adds to them (both players see them; Focus mode's
  // screen has none), and a tap on a player's pawn shows them all. Only where the server sent any: a 1 v 1 against a person that counts.
  const etch = useDuelEtchings(snap.players, snap.moves, snap.phase === "play" && !over);
  const [tap, setTap] = useState<{ c: Color; from: DOMRect } | null>(null);
  const stripEtch = (c: Color): StripEtch => {
    const pop = etch.pop[c];
    return { pop: pop && <EtchPopTag key={pop.key} pop={pop} mine={c === you} onDone={() => etch.done(c, pop.key)} />, ...(etch.has(c) ? { onPawn: (from: DOMRect) => setTap((t) => (t?.c === c ? null : { c, from })) } : {}) };
  };
  const card = tap && (
    <EtchTapCard key={tap.c} name={snap.players[tap.c].name} look={snap.players[tap.c].look} list={etch.now(tap.c)} from={tap.from} at={`${snap.phase} ${snap.moves.length} ${over}`} onClose={() => setTap(null)} />
  );
  const theirName = snap.players[them].name;
  const people: ChatPeople = {
    nameOf: (id) => (id === "w" || id === "b" ? snap.players[id].name : "?"),
    isYou: (id) => id === you,
    who: (id) => (id === "w" || id === "b" ? { uid: snap.players[id].uid ?? undefined, isBot: !!snap.players[id].bot, team: null } : undefined),
  };
  // (A played ranked game ends on its own page, below; any other ends with its result over the board.)
  // (The winner's champion finishes the losing king first, Dec 28, duel-finisher.ts: on a phone here, the board held for him until he's done or
  // a tap; on a computer on the end page's board, which is there at once.)
  const who = useFinisher(snap, () => computer || boardFree(session.chat), played);
  const onPhone = useRef<boolean | null>(null);
  if (who) onPhone.current ??= !computer;
  const { held, done } = useHold(!!who && !!onPhone.current && !computer, session.chat);
  // (A drawn game: its last position stays a moment with the reason in the status line, then its end, Dec 30.)
  const drawn = useDrawHold(snap);
  const ended = over && !!snap.end && !held && !drawn;
  const endPage = ended && !snap.town && !snap.bot && snap.end!.result !== "aborted";
  const cardOver = ended && !endPage;
  // (A ranked game that was played (not aborted): its own end page, as the boss battles' (Eric, Nov 20), its move-by-move below.)
  if (endPage)
    return <DuelEndPage finisher={onPhone.current === false ? who : null} session={session} snap={snap} people={people} computer={computer} wide={wide} title={clockLine} exit={duelExit(session)} onHome={onHome} onAgain={onAgain} home={home} />;
  const chat = session.chat && session.chat.enabled && (
    <div class="lchat dv-chat" data-tut="duel-chat">
      <ChatPanel people={people} chat={session.chat} variant={computer ? "side" : "full"} />
    </div>
  );
  return (
    <DuelPlay
      session={session}
      snap={snap}
      now={now}
      onHome={onHome}
      strip={(s) => <DuelStrip {...s} etch={stripEtch(s.c)} />}
      vote={(v) => <DuelVote {...v} looks={{ w: snap.players.w.look, b: snap.players.b.look }} talk={session.talk} onPick={(z) => session.pick(z)} />}
      voteLine={t("duel.dragToVote")}
      icon={
        <span style={{ display: "block", width: "64px", height: "64px" }}>
          {snap.players[them].face ? <img class="dv-face" src={snap.players[them].face!} alt="" /> : <Avatar look={snap.players[them].look ?? undefined} side={them} outlined />}
        </span>
      }
      result={
        /* The result of a game with no end page (an aborted game, a bot's, the town's) over the board (Dec 17, Eric's "nothing shifts"): the
           footer, the row under the chat and the chat keep their boxes; under the board it pushed the chat down and shrank it. */
        cardOver && (
          <div class="dv-result-over">
            <DuelResult snap={snap} onHome={onHome} onAgain={onAgain} home={home} />
          </div>
        )
      }
      layer={
        <>
          {layer}
          {held && <BoardFinisher who={who!} fen={snap.fen} orientation={orientation} after={FINISHER.board.phoneAt} onDone={done} onFail={done} />}
        </>
      }
      arrows={arrows}
      chat={chat}
      extra={card}
      drawn={drawn}
      heldLine={held ? resultReason(snap.end!, you, theirName, snap.left, snap.outcome, !!snap.event) : undefined}
    />
  );
}

/**
 * A ranked game's end page (Eric, Nov 20: "its own result page like the boss/tower end screen, with the move-by-move below", not a card
 * over the board): "Victory!" / "Defeat" / t("duel.aDraw") and why, then RP EARNED (or RP LOST) counting up and lobbing into the division's bar,
 * then XP EARNED and its bar, the coin strip, the quests, Play again and Home; the game's moves under it (GameSteps).
 */
function DuelEndPage({ finisher, session, snap, people, computer, wide, title, exit, onHome, onAgain, home }: { finisher: FinisherWho | null; session: DuelSession; snap: DuelSnapshot; people: ChatPeople; computer: boolean; wide: boolean; title: string | null; exit: MatchExit | null; onHome: () => void; onAgain: () => void; home: string }) {
  const end = snap.end!;
  const you = snap.you;
  const them = other(you);
  const tone = won(end, you) === null ? "draw" : won(end, you) ? "win" : "loss";
  const o = snap.outcome;
  // (The rank's change: coming until the outcome; none for an unranked game or one fair play holds: your rank as it stands, and for an
  // unranked game why it didn't count (Dec 17). A Weekly Cup game has no rank slot at all: it's never rated.)
  const change = o ? (o.unranked ? null : o.change) : undefined;
  // (An unranked game moved nothing: your rank as the game began is your rank as it stands.)
  const now = o?.unranked ? yourRankShown(snap.players[you].rank) : ranked1v1Rank();
  const steps = useSteps(snap.moves);
  // (On a computer's strips: the pieces taken up to the position on the board.)
  const rows = useMoveRows(snap.moves);
  const taken = takenIn(rows.slice(0, steps.at + 1));
  // (He plays once, on the final position as the page opens: a step back stands the king up and ends it for good, and so does a window made
  // another layout's size.)
  const layout = `${computer}${wide}`;
  const [born] = useState(layout);
  const [off, setOff] = useState(false);
  const finishing = !off && finisher && steps.at === steps.last && layout === born;
  useEffect(() => void (finisher && !finishing && setOff(true)), [finishing]);
  const layer = finishing && <BoardFinisher who={finisher} fen={snap.fen} orientation={you === "w" ? "white" : "black"} after={FINISHER.board.pageAt} onFail={() => setOff(true)} />;
  // (The strips on a computer (Dec 17, F17): each player's rank once the result has landed, never the one from the game's start beside the
  // panel's new one. Yours from your outcome; theirs from their profile.)
  const ranked = !snap.town && !snap.bot;
  const theirs = useTheirRankNow(ranked && computer ? snap.players[them].uid : null, !!o && !o.unranked);
  const mine = rankAfter(snap);
  const side = (c: Color): DuelSide => {
    const r = c === you ? mine : theirs;
    return r ? { ...snap.players[c], rank: r } : snap.players[c];
  };
  const orientation = you === "w" ? "white" : "black";
  const titleKey = tone === "win" ? "duel.victory" : tone === "loss" ? "duel.defeat" : "duel.aDraw";
  const head = <EndHeadline title={t(titleKey)} en={inEnglish(titleKey)} line={resultReason(end, you, snap.players[other(you)].name, snap.left, o, !!snap.event)} tone={tone} plain />;
  const rewards = (
    <EndRewards
      xp={o ? (o.xp ?? null) : undefined}
      game={snap.code}
      none={o?.unranked && !snap.event ? XP_NONE_LINES.test : undefined}
      rp={snap.event ? undefined : { change: change === undefined ? undefined : change && { ...change, before: yourRankShown(change.before), after: yourRankShown(change.after) }, now, unranked: o?.unranked ? unrankedWhy(o) : null }}
    />
  );
  // A computer (and a sideways tablet, which has its layout): the chat in its own window, opened from "Open chat" at Home's bottom right
  // (Eric, Dec 13: "I don't like scrolling ... put a little chat icon, or just make it say open chat ... it opens up a window of the current
  // game's chat, and then you can just exit out of it with an X"; his own exception to "nothing hidden"). A phone keeps it at the end.
  const hasChat = !!session.chat && session.chat.enabled;
  const [chatOpen, setChatOpen] = useState(false);
  const chatPanel = hasChat && <ChatPanel people={people} chat={session.chat!} variant={computer ? "side" : "full"} post />;
  // (On a phone Play again comes up over the board's last rank, and where Resign's question had its buttons.)
  const ready = useTapReady();
  const tail = (
    <>
      {/* (Stacked, the column's width: Eric, Nov 25.) */}
      <div class="dv-result-actions dv-stacked">
        <button type="button" class="btn btn-primary" aria-disabled={!ready} onClick={() => ready && onAgain()}>
          {snap.event ? t("duel.backToEvent") : t("duel.playAgain")}
        </button>
        <button type="button" class="btn btn-secondary" aria-disabled={!ready} onClick={() => ready && onHome()}>
          {home}
        </button>
        {/* (Under Home, one small row: the game's PGN on the left (Dec 13), and on a computer "Open chat" at Home's bottom right.) */}
        <div class="dv-end-links">
          <button type="button" class="dv-end-link" onClick={() => downloadGame(snap)} data-testid="dv-pgn">
            <DownloadIcon />
            <span>{t("duel.downloadPgn")}</span>
          </button>
          {computer && hasChat && <OpenChat unread={!chatOpen && session.chat!.unread() > 0} onOpen={() => setChatOpen(true)} />}
        </div>
      </div>
    </>
  );
  const chat = hasChat && !computer && <div class="lchat dv-chat">{chatPanel}</div>;
  const endCol = (
    <div class="dv-end-col es-screen">
      {head}
      {rewards}
      {tail}
      {chat}
      {computer && chatOpen && <ChatWindow onClose={() => setChatOpen(false)}>{chatPanel}</ChatWindow>}
    </div>
  );
  // A computer with a mouse: the game's own frame (DuelWide), the panel's content swapped for the result's column.
  if (wide)
    return (
      <DuelWide
        class=" over dv-ended"
        exit={exit}
        top={<DuelStrip ranked={ranked} taken={taken[them]} p={side(them)} c={them} you={false} ms={clockAt(snap, them, Date.now())} running={false} clockShownNow={snap.clock !== null} away={false} lead={modeLine(title, snap)} />}
        board={
          <Board fen={steps.fen} orientation={orientation} lastMove={steps.lastMove} small animate={false}>
            {layer}
          </Board>
        }
        bottom={<DuelStrip ranked={ranked} taken={taken[you]} p={side(you)} c={you} you ms={clockAt(snap, you, Date.now())} running={false} clockShownNow={snap.clock !== null} away={false} tail={<StepNav s={steps} />} />}
        panel={endCol}
      />
    );
  if (computer)
    // A computer (Eric, Nov 25: "the chat box on the end game screen should not now suddenly be to the left of the board when it's to the
    // right during the game"): the game's own screen, its right column's content swapped. The board where the game's was, the same size,
    // stepping through the moves (its ◀ ▶ in your strip, in your clock's place); the right column, flush with the board's strips: the
    // result, the rewards (the coin strip under the XP bar), the quests, Play again and Home stacked, then the chat to the foot with its post-game lines.
    return (
      <div class="screen game duel-screen over dv-ended">
        <div class="hud-row">
          <div class="hud dv-title">
            <h1>{modeName(snap)}</h1>
            <span class="dv-control">{modeSub(snap, title)}</span>
          </div>
          <MatchMenu exit={exit} />
        </div>
        <div class="board-area">
          <DuelStrip ranked={ranked} taken={taken[them]} p={side(them)} c={them} you={false} ms={clockAt(snap, them, Date.now())} running={false} clockShownNow={snap.clock !== null} away={false} />
          <div class="board-row">
            <Board fen={steps.fen} orientation={orientation} lastMove={steps.lastMove} small animate={false}>
              {layer}
            </Board>
          </div>
          <DuelStrip ranked={ranked} taken={taken[you]} p={side(you)} c={you} you ms={clockAt(snap, you, Date.now())} running={false} clockShownNow={snap.clock !== null} away={false} tail={<StepNav s={steps} />} />
        </div>
        {endCol}
      </div>
    );
  // A phone and an upright tablet: one column, tight (Nov 25): the result, the rewards, Play again and Home stacked, then the move by move,
  // then the chat with its message area, clear of Safari's bar (the review before the chat: Eric, Dec 2, the layout sweep's Q4).
  return (
    <div class="screen results mm-screen boss-results es-screen dv-end">
      <div class="results-top">
        <div class="mm-corner">
          <MatchMenu exit={null} />
        </div>
        {head}
        {rewards}
        {tail}
      </div>
      <div class="results-review">
        <GameSteps moves={snap.moves} orientation={orientation} />
      </div>
      {chat}
    </div>
  );
}

/** The game as PGN, saved as a file (Eric, Dec 13): built here from its moves, its players and how it ended. */
function downloadGame(snap: DuelSnapshot) {
  const end = snap.end!;
  // (The clock the game was played with, as the server sent it: right too for a control this page doesn't know, begun after an update.)
  const c = snap.clock;
  const game = {
    white: snap.players.w.name,
    black: snap.players.b.name,
    result: end.result,
    reason: end.reason,
    moves: snap.moves,
    at: end.at,
    control: c && { baseSeconds: c.baseSeconds, incrementSeconds: c.incrementSeconds },
    ...(snap.event ? { event: `HunChess ${snap.event.name}` } : {}),
  };
  savePgn(gamePgn(game), pgnFileName(game));
}

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />
  </svg>
);

/** "Open chat" under Home, at its right (the end page on a computer): the chat icon and the words; a dot when a line came while it's closed. */
function OpenChat({ unread, onOpen }: { unread: boolean; onOpen: () => void }) {
  return (
    <button type="button" class="dv-end-link dv-open-chat" onClick={onOpen} aria-label={unread ? t("duel.openChatNew") : t("duel.openChat")} data-testid="dv-open-chat">
      <BubbleIcon />
      <span>{t("duel.openChat")}</span>
      {unread && <span class="dv-open-chat-dot" aria-hidden="true" />}
    </button>
  );
}

/** The game's chat in a window over the page (the same chat, typing and quick chat as in play), its X and Escape closing it. */
function ChatWindow({ onClose, children }: { onClose: () => void; children: ComponentChildren }) {
  const x = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    x.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return createPortal(
    <div class="fd-sheet-scrim dv-chat-scrim" data-testid="dv-chat-window" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="dv-chat-window" role="dialog" aria-modal="true" aria-label={t("duel.chat")}>
        <OnTop game close={onClose} />
        <button type="button" class="fd-icon-btn dv-chat-close" aria-label={t("duel.closeChat")} ref={x} onClick={onClose}>
          ✕
        </button>
        <div class="lchat dv-chat">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** The result card (an aborted game, a bot's or the town's): who won and why, your rank's change, your coins, and what's next. */
function DuelResult({ snap, onHome, onAgain, home }: { snap: DuelSnapshot; onHome: () => void; onAgain: () => void; home: string }) {
  const end = snap.end!;
  const you = snap.you;
  // (Its buttons come up over the middle of the board, where a first move is tapped.)
  const ready = useTapReady();
  const line = rankLine(snap);
  const coins = snap.outcome?.coins ?? 0;
  const title = resultTitle(end, you);
  const yours = won(end, you);
  // (A ranked game's line keeps its emblem's room from "Updating your rank…" on, so nothing moves when it arrives; the
  // new emblem after a division or tier up.)
  const ranked = !snap.town && !snap.bot && end.result !== "aborted";
  return (
    <div class={`dv-result${yours === null ? "" : yours ? " won" : " lost"}`} role="status">
      <strong class="dv-result-title">{title}</strong>
      <p class="dv-result-why">{resultReason(end, you, snap.players[other(you)].name, snap.left, snap.outcome, !!snap.event)}</p>
      {(line || coins > 0) && (
        <span class={`dv-result-line${ranked ? " dv-result-ranked" : ""}`}>
          {ranked && <RankEmblem rank={rankAfter(snap)} class="dv-result-emblem" />}
          <span class="dv-result-words">
            {line && <span class="dv-result-rank">{line}</span>}
            {line && coins > 0 && " · "}
            {coins > 0 && <span class="dv-result-coins">{t("duel.coins", { n: coins })}</span>}
          </span>
        </span>
      )}
      {/* (No XP box: an aborted game earns none, and a game against a bot, here or in the town, records nothing. A played ranked game's
          XP is on its end page.) */}
      <div class="dv-result-actions">
        {/* A town bot's game: back to the town, at the table, the bot across. */}
        {snap.town ? (
          <button type="button" class="btn btn-primary" aria-disabled={!ready} onClick={() => ready && onHome()}>
            {t("duel.backToTown")}
          </button>
        ) : (
          <>
            <button type="button" class="btn btn-primary" aria-disabled={!ready} onClick={() => ready && onAgain()}>
              {snap.bot ? t("duel.findPerson") : snap.event ? t("duel.backToEvent") : t("duel.playAgain")}
            </button>
            <button type="button" class="btn btn-secondary" aria-disabled={!ready} onClick={() => ready && onHome()}>
              {home}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------- Watching a game from the town (Nov 27) ----------------

/** How a watched game ended, said of the players by name ("Ann won" and why, on two lines). */
export function watchedEnd(end: DuelEnd, players: Record<Color, { name: string }>): { title: string; why: string } {
  const by = end.by ? players[end.by].name : "";
  const title = end.result === "aborted" ? t("duel.calledOff") : end.result === "1/2-1/2" ? t("duel.aDraw") : t("duel.won", { name: players[end.result === "1-0" ? "w" : "b"].name });
  const why: Record<DuelEnd["reason"], string> = {
    checkmate: t("duel.whyCheckmate"),
    resign: t("duel.whyResigned", { name: by }),
    timeout: t("duel.whyTheirTime", { name: by }),
    timeout_vs_insufficient: t("duel.whyTimeDrawWatched", { name: by }),
    stalemate: t("duel.whyStalemate"),
    repetition: t("duel.whyRepetition"),
    fifty_moves: t("duel.whyFifty"),
    insufficient_material: t("duel.whyMaterial"),
    agreement: t("duel.whyAgreed"),
    abort: t("duel.whyCalledOff"),
    no_first_move: t("duel.whyCalledOff"),
    no_show: t("duel.whyNoShow"),
  };
  return { title, why: why[end.reason] };
}

/**
 * Watching a ranked 1 v 1 from the town (Eric, Nov 27: "they could actually click and spectate those games"): its board as it's played,
 * White at the foot, both players' strips and clocks (an eval bar as the game screens have it: off for everyone since Nov 1), a line
 * for where the game is, and Back to town, to where you stood. Nothing here is sent to the game (NetDuel's `watch`).
 */
export function DuelWatch({ session, onBack }: { session: DuelSession; onBack: () => void }) {
  const first = session.snapshot();
  const now = useSession(session, !first.end && !first.gone, 100);
  const snap = session.snapshot();
  useDuelChampions(snap);
  const who = useFinisher(snap);
  const [off, setOff] = useState(false);
  const toMove: Color = snap.moves.length % 2 === 0 ? "w" : "b";
  const over = !!snap.end || snap.phase === "over";
  const control = snap.control ? duelControl(snap.control) : null;
  const clockLine = control && snap.clock ? controlShown({ ...control, ...snap.clock }) : null;
  const set = snap.clock !== null;
  const rows = useMoveRows(snap.moves);
  const taken = useMemo(() => takenIn(rows), [rows]);
  const end = snap.end ? watchedEnd(snap.end, snap.players) : null;
  const line = snap.gone
    ? snap.gone
    : end
      ? null
      : snap.phase === "waiting"
        ? t("duel.sittingDown")
        : snap.phase === "versus" || snap.phase === "vote"
          ? t("duel.choosing")
          : snap.phase === "overlay"
            ? startLine(clockLine, snap.startsAt === null ? null : Math.ceil((snap.startsAt - now) / 1000))
            : t("duel.toMove", { name: snap.players[toMove].name });
  const strip = (c: Color) => <DuelStrip ranked p={snap.players[c]} c={c} you={false} below={c === "w"} taken={taken[c]} ms={clockAt(snap, c, now)} running={snap.running && toMove === c && !over} clockShownNow={set} away={!over && snap.phase !== "waiting" && !snap.connected[c]} />;
  return (
    <div class="screen game duel-screen dv-watch">
      <div class="hud-row">
        <div class="hud dv-title">
          <h1>{t("duel.spectating")}</h1>
          <span class="dv-control">{`${modeName(snap)} · ${modeSub(snap, clockLine)}`}</span>
        </div>
      </div>
      <div class="board-area">
        {strip("b")}
        <div class="board-row">
          <PlayedIn value={playedIn(snap.code ?? gameId(session), "w")}>
            <Board live fen={snap.fen} orientation="white" lastMove={snap.lastMove} interactive={false}>
              {who && !off && <BoardFinisher who={who} fen={snap.fen} orientation="white" after={FINISHER.board.pageAt} onFail={() => setOff(true)} />}
            </Board>
          </PlayedIn>
        </div>
        {strip("w")}
      </div>
      <div class="play-footer dv-panel">
        {line && (
          <p class="dv-status" role="status">
            {line}
          </p>
        )}
        {end && (
          <div class="dv-result" role="status">
            <strong class="dv-result-title">{end.title}</strong>
            <p class="dv-result-why">{end.why}</p>
          </div>
        )}
        <button type="button" class="btn btn-primary dv-watch-back" onClick={onBack}>
          {t("duel.backToTown")}
        </button>
      </div>
    </div>
  );
}
