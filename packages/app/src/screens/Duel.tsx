import { EndHeadline, EndRewards } from "../components/EndScreen.tsx";
import { GameSteps, StepNav, useSteps } from "../components/Breakdown.tsx";
import { XP_NONE_LINES } from "@chessroyale/core";
import type { ComponentChildren, VNode } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { EtchPopTag, EtchTapCard, useDuelEtchings } from "../scoresheets/DuelEtchings.tsx";
import { createPortal } from "preact/compat";
import { RANKED_1V1, controlLabel, duelControl, type RankView } from "@chessroyale/core";
import { gamePgn, other, pgnFileName, type Color, type DuelConduct, type DuelEnd, type DuelOutcome } from "@chessroyale/chess/duel";
import { savePgn } from "../pgn-download.ts";
import { Board } from "../components/Board.tsx";
import { seatKey } from "../board/yours.ts";
import { Avatar } from "../components/Items.tsx";
import { BrainLoadingCard } from "../components/BrainLoading.tsx";
import { ActionRow, MatchMenu, MOUSE_LAYOUT, openExitConfirm, type MatchExit } from "../components/MatchMenu.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { useFitLines } from "../components/Fit.tsx";
import { CountryFlag } from "../components/CountryFlag.tsx";
import { COMPUTER_LAYOUT } from "../components/MatchMenu.tsx";
import { BubbleIcon, ChatPanel, useMedia, type ChatPeople } from "../components/QuickChat.tsx";
import { DuelVote } from "../components/DuelVote.tsx";
import { DuelRankButton, DuelRankPill } from "../components/DuelRankPill.tsx";
import { DuelStage, type StageSide } from "../components/DuelStage.tsx";
import { SearchPuzzle } from "../components/SearchPuzzle.tsx";
import { clockAt, linkShown, type DuelQueue, type DuelSession, type DuelSide, type DuelSnapshot } from "../duel.ts";
import { account, fetchProfile } from "../account.ts";
import { duelExit, ranked1v1Rank, yourRankShown } from "../ranked.ts";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { clockShown } from "../clock-text.ts";
import { clockTime } from "../events.ts";

/**
 * Ranked 1 v 1's screens (docs/areas/ranked.md): the stage (components/DuelStage.tsx: the search, from PLAY with its puzzle board and
 * row of buttons, at a town table with Cancel and the "Expanding the search" choice; then the versus moment on the same stage),
 * and the game, whose board loads once and stays put from the vote to the result. Classes are `dv-`.
 */

/**
 * Redraws when the session (or queue) changes, and `ms` apart while `running` (the clocks); returns the time of the draw.
 * A count, never the time, is what changes: Preact skips a state set to the value it already holds, so with `Date.now()`
 * a change in the same millisecond as the last draw was never drawn. The game's result and then its outcome landing in
 * the same millisecond as the clock's last tick left "Updating your rank…" up for good (the clocks stop at the end, so
 * nothing drew again). docs/decisions/2026-10-28-two-flaky-tests.md.
 */
function useSession(s: { subscribe(fn: () => void): () => void }, running: boolean, ms = 100): number {
  const [, redraw] = useState(0);
  useEffect(() => s.subscribe(() => redraw((n) => n + 1)), [s]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => redraw((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [running, ms]);
  return Date.now();
}

// ---------------- The stage: the search, then the versus moment ----------------

/** The stage's title: the mode, as the search always said it. (Made at each render: a module's constant vnodes keep the screen they last
 * showed in alive, TowerHearts.tsx.) */
const stageHead = () => (
  <>
    <h2>1 v 1</h2>
    <p class="muted dv-sub">Classic chess</p>
  </>
);

/** You on the stage while searching: your account's name, look and 1 v 1 rank. */
function youOnStage(): StageSide {
  const me = account().profile;
  return { name: me?.user.name ?? "You", look: me?.locker?.look, rank: ranked1v1Rank() };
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
}

/** The row of buttons under the puzzle (the versus moment: the same row, greyed, so nothing moves as the opponent arrives). */
function WaitRow({ onBack, onLocker, onBoss, onCancel }: { onBack?: () => void; onLocker?: () => void; onBoss?: () => void; onCancel?: () => void }) {
  const off = !onCancel;
  return (
    <div class="dv-wait-row" role="group" aria-label="While you wait">
      <button type="button" class="btn btn-secondary dv-back" disabled={off} onClick={onBack} aria-label="Back: keep searching while you look around">
        <span aria-hidden="true">‹</span> Back
      </button>
      <button type="button" class="btn btn-secondary dv-locker" disabled={off} onClick={onLocker} aria-label="Locker: keep searching while you look at your things">
        Locker
      </button>
      <button type="button" class="btn btn-primary dv-boss" disabled={off} onClick={onBoss}>
        Random boss fight
      </button>
      <button type="button" class="btn btn-secondary dv-cancel" disabled={off} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

/**
 * The search: your pawn on its platform, the other platform empty and waiting ("Finding opponent…" and the time). From PLAY (`wait`):
 * the puzzle board and the row of buttons under it, and after RANKED_1V1.fewPlayersSeconds the line reads "Expanding the search…" (the
 * search widens by itself). At a town table: Cancel, and at that time the "Expanding the search" box (Keep waiting, or a bot). (A function
 * returning the stage, not a component of its own: the search and the versus moment must be the same `DuelStage`, so Preact keeps it, and
 * your pawn on it, from one to the other.) `you`: the scenes' made-up player (scene-views.tsx duelSearch).
 */
export function searchStage(queue: Pick<DuelQueue, "state">, now: number, few: boolean, onKeep: () => void, onCancel: () => void, onBot: () => void, onAway: (() => void) | null, wait: SearchWait | null, you: StageSide = youOnStage()) {
  const s = queue.state;
  const waited = s.kind === "searching" ? Math.max(0, now - s.since) : 0;
  const delayLeft = s.kind === "searching" && s.delayUntil ? Math.max(0, s.delayUntil - now) : 0;
  return (
    <DuelStage
      label="Finding opponent"
      you={you}
      them={null}
      puzzle={!!wait}
      head={stageHead()}
      waiting={
        <>
          {/* The delayed queue (ranked's leave rules, L1): its countdown in the line's place, then the search as ever. */}
          <span class="dv-st-finding">{delayLeft > 0 ? `Delayed queue · ${clockShown(delayLeft)}` : wait && few ? "Expanding the search…" : "Finding opponent…"}</span>
          <span class="dv-wait">{clockShown(waited)}</span>
        </>
      }
    >
      {wait ? (
        <>
          {wait.puzzle ?? <SearchPuzzle />}
          <WaitRow onBack={onAway ?? undefined} onLocker={wait.onLocker} onBoss={wait.onBoss} onCancel={onCancel} />
        </>
      ) : (
        <>
          {/* (At a town table, the box at the widening.) */}
          {few && (
            <div class="dv-few" role="status">
              <strong>Expanding the search</strong>
              <div class="dv-few-actions">
                <button type="button" class="btn btn-secondary" onClick={onKeep}>
                  Keep waiting
                </button>
                <button type="button" class="btn btn-primary" onClick={onBot}>
                  Play a bot (unranked)
                </button>
              </div>
            </div>
          )}
          <button type="button" class="btn btn-secondary dv-cancel" onClick={onCancel}>
            Cancel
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
 */
export function versusStage(snap: DuelSnapshot, puzzle = false) {
  const you = snap.you;
  const side = (c: Color): StageSide => ({ name: snap.players[c].name, look: snap.players[c].look, rank: c === you ? yourRankShown(snap.players[c].rank) : snap.players[c].rank });
  const there = snap.phase === "versus";
  const line = (
    <p class={`dv-st-line${there ? "" : " dv-st-hold"}`}>
      You play {SIDE_NAME[you]}
      {snap.event && snap.voteAt !== null ? `. Round ${snap.event.round} starts at ${clockTime(snap.voteAt)}.` : ""}
    </p>
  );
  return (
    <DuelStage
      label={there ? "Opponent found" : "Opponent found…"}
      you={side(you)}
      them={there ? side(other(you)) : null}
      head={stageHead()}
      waiting={<span class="dv-st-finding">Opponent found…</span>}
      puzzle={puzzle}
    >
      {/* (From PLAY's search: the line in the puzzle's place and the row greyed, so the pawns stay where they were.) */}
      {puzzle ? (
        <>
          <div class="dv-pz dv-pz-found">{line}</div>
          <WaitRow />
        </>
      ) : (
        line
      )}
    </DuelStage>
  );
}

// ---------------- The game ----------------

const SIDE_NAME: Record<Color, string> = { w: "White", b: "Black" };

/** The result's headline, from your side. */
export function resultTitle(end: DuelEnd, you: Color): string {
  if (end.result === "aborted") return "Game aborted";
  if (end.result === "1/2-1/2") return "Draw";
  return (end.result === "1-0") === (you === "w") ? "You won" : "You lost";
}

/**
 * Why it ended, in a sentence of its own under the headline, from your side (`them`: the other player's name).
 * ("You won" / "Bob resigned.": two lines, never run together.)
 */
export function resultReason(end: DuelEnd, you: Color, them: string, left?: DuelConduct, outcome?: DuelOutcome | null, event = false): string {
  const byYou = end.by === you;
  switch (end.reason) {
    case "checkmate":
      return "Checkmate.";
    case "resign":
      return byYou ? "You resigned." : `${them} resigned.`;
    case "timeout":
      return byYou ? "You ran out of time." : `${them} ran out of time.`;
    case "timeout_vs_insufficient":
      return byYou ? `You ran out of time, but ${them} couldn't checkmate.` : `${them} ran out of time, but you couldn't checkmate.`;
    case "stalemate":
      return "Stalemate.";
    case "repetition":
      return "The same position three times.";
    case "fifty_moves":
      return "50 moves each without a capture or a pawn move.";
    case "insufficient_material":
      return "Not enough material to checkmate.";
    case "agreement":
      return "Draw agreed.";
    case "abort":
    case "no_first_move":
    case "no_show":
      return calledOff(end, you, them, left, outcome, event);
  }
}

/**
 * An aborted game's sentence (ranked's leave rules, L1). It's about the one who left (`left`, the room's decision: the one
 * charged, else whoever `by` names). Your own dodge has no "No rank change." (the rank line under it says what it cost); the
 * other player's costs you nothing, and says so. Without `left` (a bot's or the town's game): "No rank change." either way.
 */
function calledOff(end: DuelEnd, you: Color, them: string, left?: DuelConduct, outcome?: DuelOutcome | null, event = false): string {
  const charged: Color | null = left?.w === "dodge" ? "w" : left?.b === "dodge" ? "b" : null;
  const about = charged ?? end.by;
  // (Charged, unless the recording came back without it: the leave rules' kill switch, or fair play holding you.)
  const costsYou = charged === you && !(outcome && !outcome.conduct);
  // (A Weekly Cup game is never rated: its forfeit is a loss in the event, with no rank to speak of.)
  const free = costsYou || event ? "" : " No rank change.";
  const mine = about === you;
  if (end.reason === "no_show") return mine ? `You didn't arrive in time.${free}` : `Your opponent didn't arrive.${free}`;
  if (end.reason === "no_first_move" && about === end.by) return (mine ? "Your first move didn't come in time." : `${them}'s first move didn't come in time.`) + free;
  return (mine ? "You left before the first moves." : `${them} left before the first moves.`) + free;
}

/**
 * Why an unranked game didn't count, for its end page (Dec 17, the ranked playtest's F02), as the server decides it (duel-do.ts,
 * ranked.ts recordDuel): a test's clock on the live server, which pays no XP either; otherwise the same two players past their day's ranked
 * games (RANKED_1V1.pair; the Handbook says it the same way).
 */
export function unrankedWhy(o: Pick<DuelOutcome, "xp">): string {
  return o.xp ? `Only ${RANKED_1V1.pair.gamesPerDay} games a day with the same person are ranked.` : "Test games are never ranked.";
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
  if (snap.town) return "Casual game";
  if (snap.bot) return "Unranked game";
  // (A dodge, ranked's leave rules L1: what it cost you, once the server has recorded it.)
  if (snap.end?.result === "aborted" && snap.outcome?.conduct?.kind === "dodge") return `Left before it started${snap.outcome.conduct.rp ? `: −${snap.outcome.conduct.rp} RP` : ""}`;
  // (Yours, its recording on its way.)
  if (snap.end?.result === "aborted" && snap.left?.[snap.you] === "dodge" && !snap.outcome) return "Updating your rank…";
  if (!snap.end || snap.end.result === "aborted") return null;
  const o = snap.outcome;
  if (!o) return "Updating your rank…";
  if (o.unranked) return "Unranked game";
  const c = o.change;
  if (!c) return null;
  const after = yourRankShown(c.after);
  if (c.placed) return `Placed: ${after.label}`;
  if (c.points === null) return after.label;
  return `${after.label} (${c.points >= 0 ? "+" : "−"}${Math.abs(c.points)})`;
}

/** Scoresheets in a player's strip (part 3, scoresheets/DuelEtchings.tsx): the pop showing there, and their pawn's tap (when they wear a crate etching). */
interface StripEtch {
  pop: ComponentChildren;
  onPawn?: (strip: DOMRect) => void;
}

/**
 * A player's strip: pawn, name (and their flag), rank, and their clock (always in the same place, readable at a glance). `lead`: what sits just before the
 * clock on a computer (the mode and time control in the opponent's strip, "Your move" in yours).
 */
function DuelStrip({ p, c, you, ms, running, clockShownNow, away, lead, tail, ranked, etch }: { p: DuelSide; c: Color; you: boolean; ranked: boolean; ms: number; running: boolean; clockShownNow: boolean; away: boolean; lead?: ComponentChildren; tail?: ComponentChildren; etch?: StripEtch }) {
  const low = clockShownNow && ms < 20_000;
  // (`outlined`: a black pawn's outline is light, so it shows on the dark page.)
  const pawn = p.face ? <img class="dv-face" src={p.face} alt="" /> : <Avatar look={p.look ?? undefined} side={c} outlined />;
  const onPawn = etch?.onPawn;
  // (A long name beside a long rank gets smaller words, down to 11 px, as Auto Chess's does; Dec 22. On a phone the rank gives up its points
  // first, and its words last, only where the name needs the room; Dec 23.)
  const strip = useRef<HTMLDivElement>(null);
  const wide = useMedia(MOUSE_LAYOUT);
  useFitLines(strip, `${p.name} ${p.rank.label} ${p.flag ?? ""} ${away}`, 11, !wide);
  return (
    <div ref={strip} class={`dv-strip${you ? " dv-you" : " dv-them"}`} data-side={c} data-tut={you ? "duel-you" : "duel-them"}>
      {/* (Scoresheets, part 3: a player who wears a crate etching has their pawn as a button, the same figure in the same box, that opens
          their card. Everyone else's pawn is a picture, as before.) */}
      {onPawn ? (
        <button type="button" class="dv-strip-pawn ss-pawn-btn" aria-label={`${you ? "Your" : `${p.name}'s`} scoresheet`} data-testid="etch-pawn" onClick={(e) => onPawn((e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect())}>
          {pawn}
        </button>
      ) : (
        <span class="dv-strip-pawn" aria-hidden="true">
          {pawn}
        </span>
      )}
      <span class="dv-strip-who">
        <PlayerName name={p.name} uid={p.uid ?? undefined} you={you} bot={p.bot} class="dv-name" fit tut={you ? undefined : "duel-their-name"} />
        {/* (Their country's flag, Dec 6: right after the name and always whole; a long name is cut before it.) */}
        {p.flag && <CountryFlag code={p.flag} class="dv-flag" />}
        {/* (A ranked game's rank: the emblem and the Ranks pop-up. A town or bot game has no rank to show or open: its pill alone, as
            before, so the emblem's box never takes a bot's or a casual player's name room; town.spec, a bot's whole name.) */}
        {ranked ? <DuelRankButton rank={you ? yourRankShown(p.rank) : p.rank} who={you ? "You" : p.name} tut={you ? "duel-your-rank" : undefined} /> : <DuelRankPill rank={you ? yourRankShown(p.rank) : p.rank} />}
        {away && <span class="dv-away">away</span>}
      </span>
      {lead}
      {etch?.pop}
      {tail ?? (
        <span data-tut={you ? "duel-your-clock" : undefined} class={`dv-clock${running ? " on" : ""}${low ? " low" : ""}`} aria-label={`${you ? "Your" : `${p.name}'s`} clock: ${clockShownNow ? clockShown(ms, { tenths: true }) : "not set"}`}>
          {clockShownNow ? clockShown(ms, { tenths: true }) : "–:––"}
        </span>
      )}
    </div>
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
}) {
  const src = (session ?? queue)!;
  const first = session?.snapshot();
  const live = first ? !first.end && !first.gone : queue!.state.kind === "searching";
  const now = useSession(src, live, session ? 100 : 500);
  // ("Keep waiting" is the queue's: it holds while you browse and come back. This redraws for it.)
  const [, redraw] = useState(0);
  // (PLAY's search was on this stage: its versus moment keeps the search's frame, so the pawns stay put as the opponent arrives.)
  const searched = useRef(false);
  if (!session) {
    const q = queue!;
    const s = q.state;
    if (s.kind === "refused")
      return frame(
        <div class="dv-stage dv-refused" role="alert">
          <header class="dv-st-head">{stageHead()}</header>
          <p>{s.message}</p>
          <button type="button" class="btn btn-primary" onClick={onCancel}>
            Back
          </button>
        </div>,
      );
    // (PLAY's search: "Expanding the search…" from then on, as it widens by itself. A town table's: the box, until Keep waiting.)
    const few = (town ? !q.keepWaiting : true) && s.kind === "searching" && now >= q.fewAt;
    const keep = () => {
      q.keepWaiting = true;
      redraw((n) => n + 1);
    };
    searched.current = !town;
    return frame(searchStage(q, now, few, keep, onCancel, onBot, town ? null : onAway, town ? null : { onLocker, onBoss }));
  }
  const snap = session.snapshot();
  if (snap.gone && !snap.end)
    return (
      <div class="screen center dv-gone">
        <h1>1 v 1</h1>
        <p class="muted">{snap.gone}</p>
        <button type="button" class="btn btn-primary" onClick={onHome}>
          Home
        </button>
      </div>
    );
  if (snap.phase === "waiting" || snap.phase === "versus") return frame(versusStage(snap, searched.current));
  const board = <DuelBoard session={session} snap={snap} now={now} onHome={onHome} onAgain={onAgain} home={town ? "Back to town" : "Home"} over={over} />;
  return gameFrame ? gameFrame(board) : board;
}

/**
 * The game's frame on a computer with a mouse (Eric, Nov 25, mockup round 2: docs/decisions/2026-11-25-duel-layout.md): no title line; the
 * opponent's strip at the top of the screen ("1 v 1 · Blitz 3+2" just before their clock), the board all the height between the two strips,
 * and beside it the gear at the top right, level with the top strip, over one panel whose top and foot are the board's. In play the panel
 * is the chat over one row of actions; on the end page it's the result's column (the same frame, the board unchanged). A phone and a touch
 * tablet keep their layouts.
 */
function DuelWide({ top, bottom, board, panel, exit, extra, class: cls }: { top: VNode; bottom: VNode; board: VNode; panel: ComponentChildren; exit: MatchExit | null; extra?: ComponentChildren; class: string }) {
  return (
    <div class={`screen game duel-screen dv-frame${cls}`}>
      <div class="board-area">
        {top}
        <div class="board-row">{board}</div>
        {bottom}
      </div>
      <div class="dv-side">
        <div class="dv-box">{panel}</div>
        {/* (After the panel in the page, before it on screen: the gear's confirm is the page's last Resign button.) */}
        <div class="dv-gear">
          <MatchMenu exit={exit} extra={extra} />
        </div>
      </div>
    </div>
  );
}

/** A watcher's line through the vote's result and the countdown (Dec 13): "Blitz 3+2 starts in 4". */
const startLine = (clockLine: string | null, secs: number | null) => `${clockLine ?? "The game"} starts${secs !== null && secs > 0 ? ` in ${secs}` : " now"}`;

/** The game's name: "1 v 1", or a Weekly Cup game's event ("Weekly Cup"). */
const modeName = (snap: Pick<DuelSnapshot, "event">) => snap.event?.name ?? "1 v 1";
/** The line after it: a Weekly Cup game's round and board ("Round 4 · Board 18"), else the time control. */
const modeSub = (snap: Pick<DuelSnapshot, "event">, line: string | null) => (snap.event ? `Round ${snap.event.round} · Board ${snap.event.board}` : (line ?? "Classic chess"));

/** The mode and its time control, in the opponent's strip on a computer: "1 v 1 · Blitz 3+2" (a Weekly Cup game: "Weekly Cup · Round 4 · Board 18"). */
const modeLine = (line: string | null, snap: Pick<DuelSnapshot, "event"> = {}) => (
  <span class="dv-mode">
    <h1>{modeName(snap)}</h1>
    <span aria-hidden="true">·</span>
    <span class="dv-control">{modeSub(snap, line)}</span>
  </span>
);

/**
 * Your draw offer went without a draw (they declined it, or moved and let it lapse): true until your next move, so its place says
 * "<name> declined the draw" as it said "Draw offered" (Eric, Dec 2: a decline that showed nothing looked like a game locked waiting).
 */
function useDeclined(offered: boolean, over: boolean, mine: number): boolean {
  const seen = useRef<{ offered: boolean; mine: number | null }>({ offered: false, mine: null });
  if (offered) seen.current = { offered: true, mine: null };
  else if (seen.current.offered) seen.current = { offered: false, mine };
  return !over && seen.current.mine === mine;
}

function DuelBoard({ session, snap, now, onHome, onAgain, home, over: layer }: { session: DuelSession; snap: DuelSnapshot; now: number; onHome: () => void; onAgain: () => void; home: string; over?: ComponentChildren }) {
  const computer = useMedia(COMPUTER_LAYOUT);
  const wide = useMedia(MOUSE_LAYOUT);
  const you = snap.you;
  const them = other(you);
  const orientation = you === "w" ? "white" : "black";
  const toMove: Color = snap.moves.length % 2 === 0 ? "w" : "b";
  const over = snap.phase === "over";
  const myTurn = snap.phase === "play" && !over && toMove === you;
  const control = snap.control ? duelControl(snap.control) : null;
  const clockLine = control && snap.clock ? controlLabel({ ...control, ...snap.clock }) : null;
  const set = snap.clock !== null;
  const first = snap.firstMoveBy !== null && !over ? Math.max(0, Math.ceil((snap.firstMoveBy - now) / 1000)) : null;
  const mine = you === "w" ? Math.ceil(snap.moves.length / 2) : Math.floor(snap.moves.length / 2);
  const declined = useDeclined(snap.drawOffer === you, over, mine);
  // Scoresheets (part 3, Dec 17): each player's crate etchings pop by their clock as a move adds to them (both players see them; Focus mode
  // turns them off), and a tap on a player's pawn shows them. Only where the server sent any: a 1 v 1 against a person that counts.
  const etch = useDuelEtchings({ w: snap.players.w.etchings, b: snap.players.b.etchings }, snap.moves, snap.phase === "play" && !over);
  const [tap, setTap] = useState<{ c: Color; from: DOMRect } | null>(null);
  const stripEtch = (c: Color): StripEtch => {
    const pop = etch.pop[c];
    return { pop: pop && <EtchPopTag key={pop.key} pop={pop} onDone={() => etch.done(c, pop.key)} />, ...(etch.has(c) ? { onPawn: (from: DOMRect) => setTap({ c, from }) } : {}) };
  };
  const card = tap && <EtchTapCard name={snap.players[tap.c].name} look={snap.players[tap.c].look} list={etch.now(tap.c)} from={tap.from} onClose={() => setTap(null)} />;
  const exit = duelExit(session);
  // The test ladder (an admin's own, server test-ladder.ts): Win and Lose in the match menu, beside Resign, greyed until both first moves
  // are made. Win: the bot resigns; Lose: you resign, with no leave fee.
  const testRows = snap.testLadder === you && session.testEnd && (
    <>
      <ActionRow label="Win this game (test ladder)" disabled={over || snap.phase !== "play" || snap.moves.length < 2} onClick={() => session.testEnd?.(true)} />
      <ActionRow label="Lose this game (test ladder)" disabled={over || snap.phase !== "play" || snap.moves.length < 2} onClick={() => session.testEnd?.(false)} />
    </>
  );
  const theirName = snap.players[them].name;
  const people: ChatPeople = {
    nameOf: (id) => (id === "w" || id === "b" ? snap.players[id].name : "?"),
    isYou: (id) => id === you,
    who: (id) => (id === "w" || id === "b" ? { uid: snap.players[id].uid ?? undefined, isBot: !!snap.players[id].bot, team: null } : undefined),
  };
  // (A dropped socket, or your move waiting on the server (F04, Dec 17): the status line says so in its own place, so nothing moves; the
  // move shows in the premove color, and the board takes no other until the server answers.)
  const link = linkShown(snap, now);
  const waitMarks = link.waiting && snap.pending ? { [snap.pending.move.slice(0, 2)]: "premove", [snap.pending.move.slice(2, 4)]: "premove" } : undefined;
  // (`wide`: the line is the chip in your strip, one size whatever it says, so it never has their name in it: Dec 22.)
  const status = over || snap.loading
    ? null
    : link.line
      ? link.line
      : snap.phase === "vote"
      ? "Drag your pawn: Bullet, Blitz or Rapid"
      : snap.phase === "overlay"
        ? // (The vote's result and the countdown, Dec 13: the line says the control the vote gave, as its zone flashes.)
          (clockLine ?? "")
        : first !== null
          ? myTurn
            ? `Your first move: ${first} s`
            : `${wide ? "Their" : `${theirName}'s`} first move: ${first} s`
          : myTurn
            ? "Your move"
            : wide
              ? "Their move"
              : `${theirName} is thinking`;
  // Your move shown at once on the board; a move the board can't make (not your turn) is never sent. Premoves (chess.com's)
  // while it's the other side's move in play: the first plays the moment your turn comes (docs/areas/board.md). Nothing
  // marks them for the server: 1 v 1 has no timing signal, and its clock charges what it measures (a round trip).
  const premove = snap.phase === "play" && !over && !snap.loading ? { key: seatKey(session, "duel", you), side: you } : undefined;
  // (A played ranked game ends on its own page, below; any other ends with its result over the board.)
  const endPage = over && !!snap.end && !snap.town && !snap.bot && snap.end.result !== "aborted";
  const cardOver = over && !!snap.end && !endPage;
  const board = (
    <Board fen={snap.fen} orientation={orientation} lastMove={snap.lastMove} interactive={myTurn && !snap.pending} marks={waitMarks} onMove={(m) => session.move(m)} premove={premove}>
      {/* A town bot's game: Maia's loading step over the board first (Boss alone's; its Leave goes back to the town). */}
      {snap.loading && (
        <BrainLoadingCard
          icon={
            <span style={{ display: "block", width: "64px", height: "64px" }}>
              {snap.players[them].face ? <img class="dv-face" src={snap.players[them].face!} alt="" /> : <Avatar look={snap.players[them].look ?? undefined} side={them} outlined />}
            </span>
          }
          title="Loading the bot…"
          onLeave={onHome}
        />
      )}
      {/* The result of a game with no end page (an aborted game, a bot's, the town's) over the board (Dec 17, Eric's "nothing shifts"): the
          footer, the row under the chat and the chat keep their boxes; under the board it pushed the chat down and shrank it. */}
      {cardOver && (
        <div class="dv-result-over">
          <DuelResult snap={snap} onHome={onHome} onAgain={onAgain} home={home} />
        </div>
      )}
      {/* The vote, then its result and the countdown on the same layer (Dec 13): its pawns are never drawn again. */}
      {(snap.phase === "vote" || snap.phase === "overlay") && !snap.loading && snap.voteAt !== null && snap.voteEndsAt !== null && (
        <DuelVote
          you={you}
          picks={snap.picks}
          looks={{ w: snap.players.w.look, b: snap.players.b.look }}
          voteAt={snap.voteAt}
          voteEndsAt={snap.voteEndsAt}
          startsAt={snap.startsAt}
          control={control}
          fixed={!!snap.event}
          talk={session.talk}
          now={now}
          onPick={(z) => session.pick(z)}
        />
      )}
      {layer}
    </Board>
  );
  // (A ranked game that was played (not aborted): its own end page, as the boss battles' (Eric, Nov 20), its move-by-move below.)
  if (endPage)
    return <DuelEndPage session={session} snap={snap} people={people} computer={computer} wide={wide} title={clockLine} exit={exit} onHome={onHome} onAgain={onAgain} home={home} />;
  const chat = session.chat && session.chat.enabled && (
    <div class="lchat dv-chat" data-tut="duel-chat">
      <ChatPanel people={people} chat={session.chat} variant={computer ? "side" : "full"} />
    </div>
  );
  if (wide) {
    // (The vote's line in your strip is short; the zones on the board say the rest. The control through its result and the countdown.)
    const chip = !over && (
      <span data-tut="duel-status" class={`dv-status dv-chip${link.down ? " dv-link" : myTurn ? " mine" : ""}`} role="status">
        {snap.phase === "vote" && !link.line ? "Drag your pawn to vote" : (status ?? "")}
      </span>
    );
    // One row under the chat: Offer a draw and Resign (greyed until they apply); a draw offer's Accept and Decline take the row. Once it's
    // over (an aborted game, a bot's or the town's), both greyed, the result over the board.
    const row = !over && snap.drawOffer === them ? (
      <div class="dv-actions dv-draw" role="alert">
        <span class="dv-draw-words">{theirName} offers a draw</span>
        <button type="button" class="btn btn-primary dv-small" onClick={() => session.draw()}>
          Accept
        </button>
        <button type="button" class="btn btn-secondary dv-small" data-tut="duel-decline" onClick={() => session.drawNo()}>
          Decline
        </button>
      </div>
    ) : (
      <div class="dv-actions">
        {!over && (snap.drawOffer === you || declined) ? (
          <p class="muted dv-draw-sent">{declined ? `${theirName} declined the draw` : "Draw offered"}</p>
        ) : (
          <button type="button" class="btn btn-secondary dv-small dv-offer" data-tut="duel-draw" disabled={over || snap.phase !== "play" || !!snap.loading || !snap.canOffer[you]} onClick={() => session.draw()}>
            Offer a draw
          </button>
        )}
        <button type="button" class="btn btn-secondary dv-small dv-resign" data-tut="duel-resign" disabled={!exit} onClick={openExitConfirm}>
          {(exit ? exit.kind === "leave" : snap.moves.length < 2 && !snap.event) ? "Leave" : "Resign"}
        </button>
      </div>
    );
    return (
      <DuelWide
        class={over ? " over" : ""}
        exit={exit}
        extra={testRows}
        top={<DuelStrip ranked={!snap.town && !snap.bot} p={snap.players[them]} c={them} you={false} ms={clockAt(snap, them, now)} running={snap.running && toMove === them && !over} clockShownNow={set} away={!snap.bot && !snap.connected[them] && !over} lead={modeLine(clockLine, snap)} etch={stripEtch(them)} />}
        board={board}
        bottom={<DuelStrip ranked={!snap.town && !snap.bot} p={snap.players[you]} c={you} you ms={clockAt(snap, you, now)} running={snap.running && toMove === you && !over} clockShownNow={set} away={false} lead={chip} etch={stripEtch(you)} />}
        panel={
          <>
            {chat}
            {row}
            {card}
          </>
        }
      />
    );
  }
  return (
    <div class={`screen game duel-screen${over ? " over" : ""}`}>
      <div class="hud-row">
        <div class="hud dv-title">
          <h1>{modeName(snap)}</h1>
          <span class="dv-control">{modeSub(snap, clockLine)}</span>
        </div>
        <MatchMenu exit={exit} extra={testRows} />
      </div>
      <div class="board-area">
        <DuelStrip ranked={!snap.town && !snap.bot} p={snap.players[them]} c={them} you={false} ms={clockAt(snap, them, now)} running={snap.running && toMove === them && !over} clockShownNow={set} away={!snap.bot && !snap.connected[them] && !over} etch={stripEtch(them)} />
        <div class="board-row">{board}</div>
        <DuelStrip ranked={!snap.town && !snap.bot} p={snap.players[you]} c={you} you ms={clockAt(snap, you, now)} running={snap.running && toMove === you && !over} clockShownNow={set} away={false} etch={stripEtch(you)} />
      </div>
      {card}
      <div class="play-footer dv-panel">
        {/* (Nothing shifts, Dec 11: the status line and the draw row keep their room from the vote to the end, so the chat under them
            never moves. Through the vote's result and the countdown the line says the control; Offer a draw shows greyed until play, as on a
            computer.) */}
        {/* (Once it's over (an aborted game, a bot's or the town's) both stay, the line empty and Offer a draw greyed: the result is over the
            board, Dec 17.) */}
        <p data-tut="duel-status" class={`dv-status${link.down ? " dv-link" : myTurn ? " mine" : ""}`} role="status">
          {status ?? " "}
        </p>
        <div class="dv-draw-slot">
          {!over && snap.drawOffer === them ? (
              <div class="dv-draw" role="alert">
                <span>{theirName} offers a draw</span>
                <button type="button" class="btn btn-primary dv-small" onClick={() => session.draw()}>
                  Accept
                </button>
                <button type="button" class="btn btn-secondary dv-small" data-tut="duel-decline" onClick={() => session.drawNo()}>
                  Decline
                </button>
              </div>
            ) : !over && (snap.drawOffer === you || declined) ? (
              <p class="muted dv-draw-sent">{declined ? `${theirName} declined the draw` : "Draw offered"}</p>
            ) : (
              <button type="button" class="btn btn-secondary dv-small dv-offer" data-tut="duel-draw" disabled={over || snap.phase !== "play" || !!snap.loading || !snap.canOffer[you]} onClick={() => session.draw()}>
                Offer a draw
              </button>
            )}
        </div>
      </div>
      {chat}
    </div>
  );
}

/**
 * A ranked game's end page (Eric, Nov 20: "its own result page like the boss/tower end screen, with the move-by-move below", not a card
 * over the board): "Victory!" / "Defeat" / "A draw" and why, then RP EARNED (or RP LOST) counting up and lobbing into the division's bar,
 * then XP EARNED and its bar, the coin strip, the quests, Play again and Home; the game's moves under it (GameSteps).
 */
function DuelEndPage({ session, snap, people, computer, wide, title, exit, onHome, onAgain, home }: { session: DuelSession; snap: DuelSnapshot; people: ChatPeople; computer: boolean; wide: boolean; title: string | null; exit: MatchExit | null; onHome: () => void; onAgain: () => void; home: string }) {
  const end = snap.end!;
  const you = snap.you;
  const them = other(you);
  const tone = resultTitle(end, you) === "You won" ? "win" : resultTitle(end, you) === "You lost" ? "loss" : "draw";
  const o = snap.outcome;
  // (The rank's change: coming until the outcome; none for an unranked game or one fair play holds: your rank as it stands, and for an
  // unranked game why it didn't count (Dec 17). A Weekly Cup game has no rank slot at all: it's never rated.)
  const change = o ? (o.unranked ? null : o.change) : undefined;
  // (An unranked game moved nothing: your rank as the game began is your rank as it stands.)
  const now = o?.unranked ? yourRankShown(snap.players[you].rank) : ranked1v1Rank();
  const steps = useSteps(snap.moves);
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
  const head = <EndHeadline title={tone === "win" ? "Victory!" : tone === "loss" ? "Defeat" : "A draw"} line={resultReason(end, you, snap.players[other(you)].name, snap.left, o, !!snap.event)} tone={tone} plain />;
  const rewards = (
    <EndRewards
      xp={o ? (o.xp ?? null) : undefined}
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
  const tail = (
    <>
      {/* (Stacked, the column's width: Eric, Nov 25.) */}
      <div class="dv-result-actions dv-stacked">
        <button type="button" class="btn btn-primary" onClick={onAgain}>
          {snap.event ? "Back to the event" : "Play again"}
        </button>
        <button type="button" class="btn btn-secondary" onClick={onHome}>
          {home}
        </button>
        {/* (Under Home, one small row: the game's PGN on the left (Dec 13), and on a computer "Open chat" at Home's bottom right.) */}
        <div class="dv-end-links">
          <button type="button" class="dv-end-link" onClick={() => downloadGame(snap)} data-testid="dv-pgn">
            <DownloadIcon />
            <span>Download PGN</span>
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
        top={<DuelStrip ranked={ranked} p={side(them)} c={them} you={false} ms={clockAt(snap, them, Date.now())} running={false} clockShownNow={snap.clock !== null} away={false} lead={modeLine(title, snap)} />}
        board={<Board fen={steps.fen} orientation={orientation} lastMove={steps.lastMove} small animate={false} />}
        bottom={<DuelStrip ranked={ranked} p={side(you)} c={you} you ms={0} running={false} clockShownNow={false} away={false} tail={<StepNav s={steps} />} />}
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
          <DuelStrip ranked={ranked} p={side(them)} c={them} you={false} ms={clockAt(snap, them, Date.now())} running={false} clockShownNow={snap.clock !== null} away={false} />
          <div class="board-row">
            <Board fen={steps.fen} orientation={orientation} lastMove={steps.lastMove} small animate={false} />
          </div>
          <DuelStrip ranked={ranked} p={side(you)} c={you} you ms={0} running={false} clockShownNow={false} away={false} tail={<StepNav s={steps} />} />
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
  const c = snap.control ? duelControl(snap.control) : null;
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
    <button type="button" class="dv-end-link dv-open-chat" onClick={onOpen} aria-label={unread ? "Open chat: new messages" : "Open chat"} data-testid="dv-open-chat">
      <BubbleIcon />
      <span>Open chat</span>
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
      <div class="dv-chat-window" role="dialog" aria-modal="true" aria-label="Chat">
        <button type="button" class="fd-icon-btn dv-chat-close" aria-label="Close chat" ref={x} onClick={onClose}>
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
  const line = rankLine(snap);
  const coins = snap.outcome?.coins ?? 0;
  const title = resultTitle(end, you);
  // (A ranked game's line keeps its emblem's room from "Updating your rank…" on, so nothing moves when it arrives; the
  // new emblem after a division or tier up.)
  const ranked = !snap.town && !snap.bot && end.result !== "aborted";
  return (
    <div class={`dv-result${title === "You won" ? " won" : title === "You lost" ? " lost" : ""}`} role="status">
      <strong class="dv-result-title">{title}</strong>
      <p class="dv-result-why">{resultReason(end, you, snap.players[other(you)].name, snap.left, snap.outcome, !!snap.event)}</p>
      {(line || coins > 0) && (
        <span class={`dv-result-line${ranked ? " dv-result-ranked" : ""}`}>
          {ranked && <RankEmblem rank={rankAfter(snap)} class="dv-result-emblem" />}
          <span class="dv-result-words">
            {line && <span class="dv-result-rank">{line}</span>}
            {line && coins > 0 && " · "}
            {coins > 0 && <span class="dv-result-coins">+{coins} coins</span>}
          </span>
        </span>
      )}
      {/* (No XP box: an aborted game earns none, and a game against a bot, here or in the town, records nothing. A played ranked game's
          XP is on its end page.) */}
      <div class="dv-result-actions">
        {/* A town bot's game: back to the town, at the table, the bot across. */}
        {snap.town ? (
          <button type="button" class="btn btn-primary" onClick={onHome}>
            Back to town
          </button>
        ) : (
          <>
            <button type="button" class="btn btn-primary" onClick={onAgain}>
              {snap.bot ? "Find a person" : snap.event ? "Back to the event" : "Play again"}
            </button>
            <button type="button" class="btn btn-secondary" onClick={onHome}>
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
  const title = end.result === "aborted" ? "Game called off" : end.result === "1/2-1/2" ? "A draw" : `${players[end.result === "1-0" ? "w" : "b"].name} won`;
  const why: Record<DuelEnd["reason"], string> = {
    checkmate: "Checkmate.",
    resign: `${by} resigned.`,
    timeout: `${by} ran out of time.`,
    timeout_vs_insufficient: `${by} ran out of time, but there was no checkmate left.`,
    stalemate: "Stalemate.",
    repetition: "The same position three times.",
    fifty_moves: "50 moves each without a capture or a pawn move.",
    insufficient_material: "Not enough material to checkmate.",
    agreement: "Draw agreed.",
    abort: "Called off before the first moves.",
    no_first_move: "Called off before the first moves.",
    no_show: "Called off: a player didn't arrive.",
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
  const toMove: Color = snap.moves.length % 2 === 0 ? "w" : "b";
  const over = !!snap.end || snap.phase === "over";
  const control = snap.control ? duelControl(snap.control) : null;
  const clockLine = control && snap.clock ? controlLabel({ ...control, ...snap.clock }) : null;
  const set = snap.clock !== null;
  const end = snap.end ? watchedEnd(snap.end, snap.players) : null;
  const line = snap.gone
    ? snap.gone
    : end
      ? null
      : snap.phase === "waiting"
        ? "The players are sitting down…"
        : snap.phase === "versus" || snap.phase === "vote"
          ? "They're choosing the time control"
          : snap.phase === "overlay"
            ? startLine(clockLine, snap.startsAt === null ? null : Math.ceil((snap.startsAt - now) / 1000))
            : `${snap.players[toMove].name} to move`;
  const strip = (c: Color) => <DuelStrip ranked p={snap.players[c]} c={c} you={false} ms={clockAt(snap, c, now)} running={snap.running && toMove === c && !over} clockShownNow={set} away={!over && snap.phase !== "waiting" && !snap.connected[c]} />;
  return (
    <div class="screen game duel-screen dv-watch">
      <div class="hud-row">
        <div class="hud dv-title">
          <h1>Spectating</h1>
          <span class="dv-control">{`${modeName(snap)} · ${modeSub(snap, clockLine)}`}</span>
        </div>
      </div>
      <div class="board-area">
        {strip("b")}
        <div class="board-row">
          <Board fen={snap.fen} orientation="white" lastMove={snap.lastMove} interactive={false} />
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
          Back to town
        </button>
      </div>
    </div>
  );
}
