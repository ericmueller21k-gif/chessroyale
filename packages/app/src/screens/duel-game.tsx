import type { ComponentChildren, VNode } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { RANKED_1V1, duelControl } from "@chessroyale/core";
import { other, type Color, type DuelConduct, type DuelEnd, type DuelOutcome } from "@chessroyale/chess/duel";
import { useMedia, useRedrawOn } from "../hooks.ts";
import { Board, type Arrow } from "../components/Board.tsx";
import { seatKey } from "../board/yours.ts";
import { BrainLoadingCard } from "../components/BrainLoadingCard.tsx";
import { ActionRow, COMPUTER_LAYOUT, MatchMenu, MOUSE_LAYOUT, openExitConfirm, type MatchExit } from "../components/MatchMenu.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { DuelRankButton, DuelRankPill } from "../components/DuelRankPill.tsx";
import type { VoteFrameProps } from "../components/VoteFrame.tsx";
import { clockAt, controlShown, linkShown, type DuelSession, type DuelSide, type DuelSnapshot } from "../duel.ts";
import { seeingAsPlayer } from "../admin-tools.ts";
import { duelExit, yourRankShown } from "../ranked.ts";
import { clockShown } from "../clock-text.ts";
import { clockTime } from "../events.ts";
import { t } from "../i18n/index.ts";
import { Chevrons } from "../components/HistoryNav.tsx";
import { useLookBack } from "../duel-back.ts";
import { takenIn, useMoveRows, type TakenKind } from "../captures.ts";
import { Captured } from "../components/Captured.tsx";
import type { PlyRow } from "../move-list.ts";
import { CheckCard, CheckLayer } from "../components/CheckCard.tsx";

/**
 * A 1 v 1 game, shared by its two screens (Dec 30): the normal one (Duel.tsx: pawns, champions, chat, scoresheets) and Focus mode's
 * (DuelFocus.tsx: none of them). Everything here is what both need: the layout, the strips, the clocks, whose turn it is, moves, premoves,
 * the draw, the way out, and the words of a result. It imports no pawn, champion, chat or scoresheet (test/focus-mode.test.ts).
 */

/**
 * Redraws when the session (or queue) changes, and `ms` apart while `running` (the clocks); returns the time of the draw.
 * A count, never the time, is what changes: Preact skips a state set to the value it already holds, so with `Date.now()`
 * a change in the same millisecond as the last draw was never drawn. The game's result and then its outcome landing in
 * the same millisecond as the clock's last tick left "Updating your rank…" up for good (the clocks stop at the end, so
 * nothing drew again). docs/decisions/2026-10-28-two-flaky-tests.md.
 */
export function useSession(s: { subscribe(fn: () => void): () => void }, running: boolean, ms = 100): number {
  const [, redraw] = useState(0);
  useRedrawOn(s);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => redraw((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [running, ms]);
  return Date.now();
}

/** The stage's title: the mode, as the search always said it. (Made at each render: a module's constant vnodes keep the screen they last
 * showed in alive, TowerHearts.tsx.) */
export const stageHead = () => (
  <>
    <h2>{t("duel.mode")}</h2>
    <p class="muted dv-sub">{t("duel.classicChess")}</p>
  </>
);

/** The versus moment's name for a screen reader. */
export const versusLabel = (snap: DuelSnapshot) => (snap.phase === "versus" ? t("duel.opponentFound") : snap.back ? t("notices.connecting") : t("duel.opponentFoundDots"));

/** The versus moment's line: your side (and a Weekly Cup round's start). Its room is kept until the opponent is there. */
export function VersusLine({ snap }: { snap: DuelSnapshot }) {
  const you = snap.you;
  return (
    <p class={`dv-st-line${snap.phase === "versus" ? "" : " dv-st-hold"}`}>
      {snap.event && snap.voteAt !== null
        ? t(you === "w" ? "duel.youPlayWhiteRound" : "duel.youPlayBlackRound", { round: snap.event.round, time: clockTime(snap.voteAt) })
        : t(you === "w" ? "duel.youPlayWhite" : "duel.youPlayBlack")}
      {snap.checksOn !== undefined && <span class="ck-versus">{snap.checksOn ? "Extra checks are on." : "No extra checks this time. Nobody else had them on."}</span>}
    </p>
  );
}

/** The game can't go on, with why (the server's words), and the way home. */
export function DuelGone({ why, onHome }: { why: string; onHome: () => void }) {
  return (
    <div class="screen center dv-gone">
      <h1>{t("duel.mode")}</h1>
      <p class="muted">{why}</p>
      <button type="button" class="btn btn-primary" onClick={onHome}>
        {t("duel.home")}
      </button>
    </div>
  );
}

/** Who won, from your side ("aborted" and a draw: neither). */
export const won = (end: DuelEnd, you: Color): boolean | null => (end.result === "aborted" || end.result === "1/2-1/2" ? null : (end.result === "1-0") === (you === "w"));

/** The result's headline, from your side. */
export function resultTitle(end: DuelEnd, you: Color): string {
  if (end.result === "aborted") return t("duel.aborted");
  if (end.result === "1/2-1/2") return t("duel.draw");
  return won(end, you) ? t("duel.youWon") : t("duel.youLost");
}

/**
 * Why it ended, in a sentence of its own under the headline, from your side (`them`: the other player's name).
 * ("You won" / "Bob resigned.": two lines, never run together.)
 */
export function resultReason(end: DuelEnd, you: Color, them: string, left?: DuelConduct, outcome?: DuelOutcome | null, event = false): string {
  const byYou = end.by === you;
  switch (end.reason) {
    case "checkmate":
      return t("duel.whyCheckmate");
    case "resign":
      return byYou ? t("duel.whyYouResigned") : t("duel.whyResigned", { name: them });
    case "timeout":
      return byYou ? t("duel.whyYourTime") : t("duel.whyTheirTime", { name: them });
    case "timeout_vs_insufficient":
      return byYou ? t("duel.whyYourTimeDraw", { name: them }) : t("duel.whyTheirTimeDraw", { name: them });
    case "stalemate":
      return t("duel.whyStalemate");
    case "repetition":
      return t("duel.whyRepetition");
    case "fifty_moves":
      return t("duel.whyFifty");
    case "insufficient_material":
      return t("duel.whyMaterial");
    case "agreement":
      return t("duel.whyAgreed");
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
  const free = costsYou || event ? "" : ` ${t("duel.noRankChange")}`;
  const mine = about === you;
  if (end.reason === "no_show") return (mine ? t("duel.whyYourNoShow") : t("duel.whyTheirNoShow")) + free;
  if (end.reason === "no_first_move" && about === end.by) return (mine ? t("duel.whyYourFirstMove") : t("duel.whyTheirFirstMove", { name: them })) + free;
  return (mine ? t("duel.whyYouLeft") : t("duel.whyTheyLeft", { name: them })) + free;
}

/** A player's strip, as the game fills it (`DuelPlay`). */
export interface StripProps {
  p: DuelSide;
  c: Color;
  you: boolean;
  /** Under the board, as yours is (a watched game: White's; missing: `you`). */
  below?: boolean;
  ranked: boolean;
  ms: number;
  running: boolean;
  clockShownNow: boolean;
  away: boolean;
  /** An extra check is on (checks.ts): the seconds left in the clock's place, or null, the clock stopped. */
  check?: number | null;
  /** The pieces they've taken. */
  taken: readonly TakenKind[];
  lead?: ComponentChildren;
  tail?: ComponentChildren;
}

/**
 * A player's strip: their pawn (`pawn`: the normal screen's), name (and their flag), rank, the pieces they've taken, and their clock (always in the same place, readable at a glance). `lead`: what sits before
 * those on a computer (the mode and time control in the opponent's strip, "Your move" in yours).
 */
export function StripRow({ p, c, you, below = you, ms, running, clockShownNow, away, taken, lead, tail, ranked, pawn, flag, pop, check }: StripProps & { pawn?: ComponentChildren; flag?: ComponentChildren; /** Over the strip, by the clock (a scoresheet's pop). */ pop?: ComponentChildren }) {
  const low = clockShownNow && ms < 20_000;
  // (Beside a long name the rank gives up its points, then its words, and then the name gets smaller, down to 11 px; Dec 30.)
  const strip = useRef<HTMLDivElement>(null);
  useFitLines(strip, `${p.name} ${p.rank.label} ${p.flag ?? ""} ${away}`, 11, "all");
  const took = taken.reduce((sum, k) => sum + k.n, 0);
  return (
    <div ref={strip} class={`dv-strip${below ? " dv-you" : " dv-them"}`} data-side={c} data-tut={you ? "duel-you" : "duel-them"}>
      {pawn}
      <span class="dv-strip-who">
        <PlayerName name={p.name} uid={p.uid ?? undefined} you={you} bot={p.bot} class="dv-name" fit tut={you ? undefined : "duel-their-name"} />
        {/* (Their country's flag, Dec 6: right after the name and always whole; a long name is cut before it.) */}
        {flag}
        {/* (A ranked game's rank: the emblem and the Ranks pop-up. A town or bot game has no rank to show or open: its pill alone, as
            before, so the emblem's box never takes a bot's or a casual player's name room; town.spec, a bot's whole name.) */}
        {ranked ? <DuelRankButton rank={you ? yourRankShown(p.rank) : p.rank} who={you ? t("match.you") : p.name} tut={you ? "duel-your-rank" : undefined} /> : <DuelRankPill rank={you ? yourRankShown(p.rank) : p.rank} />}
        {away && <span class="dv-away">{t("duel.away")}</span>}
      </span>
      {lead}
      {pop}
      <Captured taken={taken} of={other(c)} tut={you ? "duel-your-taken" : undefined} label={you ? t("duel.youTook", { n: took }) : t("duel.theyTook", { name: p.name, n: took })} />
      {/* (An end page's `tail`, the steps: your own final time shows beside them; Dec 30.) */}
      {(!tail || clockShownNow) && (
        <span data-tut={you ? "duel-your-clock" : undefined} class={`dv-clock${running ? " on" : ""}${check !== undefined ? (check === null ? " ck-held" : " ck-secs") : low ? " low" : ""}`} aria-label={((time) => (you ? t("duel.yourClock", { time }) : t("duel.theirClock", { name: p.name, time })))(clockShownNow ? clockShown(ms, { tenths: true }) : t("duel.clockNotSet"))}>
          {check != null ? Math.ceil(check) : clockShownNow ? clockShown(ms, { tenths: true }) : "–:––"}
        </span>
      )}
      {tail}
    </div>
  );
}

/**
 * The game's frame on a computer with a mouse (Eric, Nov 25, mockup round 2: docs/decisions/2026-11-25-duel-layout.md): no title line; the
 * opponent's strip at the top of the screen ("1 v 1 · Blitz 3+2" just before their clock), the board all the height between the two strips,
 * and beside it the gear at the top right, level with the top strip, over one panel whose top and foot are the board's. In play the panel
 * is the chat over one row of actions; on the end page it's the result's column (the same frame, the board unchanged). A phone and a touch
 * tablet keep their layouts.
 */
export function DuelWide({ top, bottom, board, panel, exit = null, extra, tools, class: cls }: { top: VNode; bottom: VNode; board: VNode; panel: ComponentChildren; exit?: MatchExit | null; extra?: ComponentChildren; /** In the gear's place (Focus mode's flag and gear). */ tools?: VNode; class: string }) {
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
          {tools ?? <MatchMenu exit={exit} extra={extra} />}
        </div>
      </div>
    </div>
  );
}

/** The game's name: "1 v 1", or a Weekly Cup game's event ("Weekly Cup"). */
export const modeName = (snap: Pick<DuelSnapshot, "event">) => snap.event?.name ?? t("duel.mode");
/** The line after it: a Weekly Cup game's round and board ("Round 4 · Board 18"), else the time control. */
export const modeSub = (snap: Pick<DuelSnapshot, "event">, line: string | null) => (snap.event ? t("duel.roundBoard", { round: snap.event.round, board: snap.event.board }) : (line ?? t("duel.classicChess")));

/** The mode and its time control, in the opponent's strip on a computer: "1 v 1 · Blitz 3+2" (a Weekly Cup game: "Weekly Cup · Round 4 · Board 18"). */
export const modeLine = (line: string | null, snap: Pick<DuelSnapshot, "event"> = {}) => (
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

/** What both of the game's screens read off its snapshot. */
export function useDuelGame(snap: DuelSnapshot, now: number) {
  const computer = useMedia(COMPUTER_LAYOUT);
  const wide = useMedia(MOUSE_LAYOUT);
  const you = snap.you;
  const them = other(you);
  const orientation = you === "w" ? "white" : "black";
  const toMove: Color = snap.moves.length % 2 === 0 ? "w" : "b";
  const over = snap.phase === "over";
  const myTurn = snap.phase === "play" && !over && toMove === you;
  const control = snap.control ? duelControl(snap.control) : null;
  const clockLine = control && snap.clock ? controlShown({ ...control, ...snap.clock }) : null;
  const set = snap.clock !== null;
  const first = snap.firstMoveBy !== null && !over ? Math.max(0, Math.ceil((snap.firstMoveBy - now) / 1000)) : null;
  return { computer, wide, you, them, orientation, toMove, over, myTurn, control, clockLine, set, first } as const;
}

/** What each of the two screens puts in the game's shared layout (`DuelPlay`). */
export interface DuelPlayProps {
  session: DuelSession;
  snap: DuelSnapshot;
  now: number;
  onHome: () => void;
  /** A player's strip: StripRow, with what the screen adds. */
  strip: (s: StripProps) => VNode;
  /** The vote, its result and the countdown over the board: VoteFrame, with what the screen puts in it. */
  vote: (v: VoteFrameProps) => VNode;
  /** The status line while the vote is open. */
  voteLine: string;
  /** The bot's picture on its loading card. */
  icon?: ComponentChildren;
  /** The result over the board (a game with no end page). */
  result?: ComponentChildren;
  /** Drawn over the board, above everything else on it. */
  layer?: ComponentChildren;
  arrows?: Arrow[];
  /** The chat, in its place (under the draw's row on a phone, the panel on a computer). */
  chat?: ComponentChildren;
  extra?: ComponentChildren;
  /** Focus mode's: the moves in place of the footer, the chat and the buttons, and the flag by the gear (DuelMoves.tsx). */
  bare?: { moves: (m: BareMoves) => VNode; flag: (f: { resign: string; onDraw: (() => void) | null; onResign: (() => void) | null }) => VNode };
  /** The game is over and its last position is held a moment: why it ended, in the status line's place. */
  heldLine?: string;
  /** A game just drawn, its last position held a moment: why, short, in the status line (duel-cues.ts useDrawHold). */
  drawn?: string | null;
}

/** What Focus mode's move list is drawn from. */
export interface BareMoves {
  line: ComponentChildren;
  offer?: ComponentChildren;
  rows: readonly PlyRow[];
  times?: readonly number[];
  at: number;
  look: ((ply: number) => void) | null;
}

/**
 * False for a moment after buttons come up where others were, or over the board: they take no tap till then, as one already on its way
 * wasn't meant for them (`drawAnswerWaitMs`, Dec 30). Theirs: `aria-disabled={!ready}`, which looks no different.
 */
export function useTapReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), RANKED_1V1.drawAnswerWaitMs);
    return () => clearTimeout(id);
  }, []);
  return ready;
}

/** Their draw offer: its words, Accept and Decline. The two come up where a phone's Next arrow and a computer's Resign were. */
function DrawOffer({ session, name }: { session: DuelSession; name: string }) {
  const ready = useTapReady();
  return (
    <>
      <span class="dv-draw-words">{t("duel.offersDraw", { name })}</span>
      <button type="button" class="btn btn-primary dv-small" aria-disabled={!ready} onClick={() => ready && session.draw()}>
        {t("duel.accept")}
      </button>
      <button type="button" class="btn btn-secondary dv-small" data-tut="duel-decline" aria-disabled={!ready} onClick={() => ready && session.drawNo()}>
        {t("duel.decline")}
      </button>
    </>
  );
}

/**
 * A 1 v 1 game's layout, from the vote to the end: the board between the two strips, the status line, the draw's row, the gear, and what a
 * move, a premove or a draw does. The normal screen (Duel.tsx) and Focus mode (DuelFocus.tsx) both draw it, so nothing about play is ever
 * written twice.
 */
export function DuelPlay({ session, snap, now, onHome, strip, vote, voteLine, icon, result, layer, arrows, chat, extra, bare, heldLine, drawn }: DuelPlayProps) {
  const { wide, you, them, orientation, toMove, over, myTurn, control, clockLine, set, first } = useDuelGame(snap, now);
  const mine = you === "w" ? Math.ceil(snap.moves.length / 2) : Math.floor(snap.moves.length / 2);
  const declined = useDeclined(snap.drawOffer === you, over, mine);
  const exit = duelExit(session);
  // The test ladder (an admin's own, server test-ladder.ts): Win and Lose in the match menu, beside Resign, greyed until both first moves
  // are made. Win: the bot resigns; Lose: you resign, with no leave fee.
  const testRows = snap.testLadder === you && session.testEnd && !seeingAsPlayer() && (
    <>
      <ActionRow label={t("duel.testWin")} disabled={over || snap.phase !== "play" || snap.moves.length < 2} onClick={() => session.testEnd?.(true)} />
      <ActionRow label={t("duel.testLose")} disabled={over || snap.phase !== "play" || snap.moves.length < 2} onClick={() => session.testEnd?.(false)} />
    </>
  );
  const theirName = snap.players[them].name;
  const rows = useMoveRows(snap.moves);
  const check = snap.check;
  const side = (c: Color) => ({ p: snap.players[c], c, you: c === you, ranked: !snap.town && !snap.bot, ms: clockAt(snap, c, now), running: snap.running && toMove === c && !over, clockShownNow: set, taken: taken[c], check: check && check.seconds[c] });
  const offered = !over && snap.drawOffer === them;
  // (A dropped socket, or your move waiting on the server (F04, Dec 17): the status line says so in its own place, so nothing moves; the
  // move shows in the premove color, and the board takes no other until the server answers.)
  const link = linkShown(snap, now);
  const waitMarks = link.waiting && snap.pending ? { [snap.pending.move.slice(0, 2)]: "premove", [snap.pending.move.slice(2, 4)]: "premove" } : undefined;
  // (`wide`: the line is the chip in your strip, one size whatever it says, so it never has their name in it: Dec 22.)
  const status = over || snap.loading
    ? null
    : check
      ? check.line
    : link.line
      ? link.line
      : snap.phase === "vote"
      ? voteLine
      : snap.phase === "overlay"
        ? // (The vote's result and the countdown, Dec 13: the line says the control the vote gave, as its zone flashes.)
          (clockLine ?? "")
        : first !== null
          ? myTurn
            ? t("duel.yourFirstMove", { s: first })
            : (wide ? t("duel.theirFirstMove", { s: first }) : t("duel.namedFirstMove", { name: theirName, s: first }))
          : snap.checkOver
            ? "Clocks are running"
          : myTurn
            ? t("duel.yourMove")
            : wide
              ? t("duel.theirMove")
              : t("duel.thinking", { name: theirName });
  // Your move shown at once on the board; a move the board can't make (not your turn) is never sent. Premoves (chess.com's)
  // while it's the other side's move in play: the first plays the moment your turn comes (docs/areas/board.md). Nothing
  // marks them for the server: 1 v 1 has no timing signal, and its clock charges what it measures (a round trip).
  const premove = snap.phase === "play" && !over && !snap.loading ? { key: seatKey(session, "duel", you), side: you } : undefined;
  const { can, looking, view, words } = useLookBack(session, snap, premove);
  // (Up to the position on the board, as on the end page.)
  const shown = looking ? view.ply : (check?.ply ?? rows.length);
  const taken = useMemo(() => takenIn(rows.slice(0, shown)), [rows, shown]);
  // (Looking back: a tap on the line returns to the game. A dropped connection still says so there.)
  const back = looking && (
    <button type="button" class="dv-back" onClick={view.live}>
      {link.line ?? words}
    </button>
  );
  const seen = looking ? { fen: view.fen!, lastMove: view.lastMove } : { fen: snap.fen, lastMove: snap.lastMove, interactive: myTurn && !snap.pending, marks: waitMarks, arrows, premove };
  if (check) Object.assign(seen, { fen: check.fen, lastMove: check.lastMove, interactive: check.yours, marks: undefined, arrows: undefined, premove: undefined });
  if (check) chat = <CheckCard check={check} />;
  // (A game with no chat keeps the card's place all along: nothing moves as it comes.)
  else if (snap.checksOn && !chat && !over) chat = <div class="lchat dv-chat" />;
  const board = (
    <Board live {...seen} orientation={orientation} onMove={(m) => session.move(m)}>
      {/* A town bot's game: Maia's loading step over the board first (Boss alone's; its Leave goes back to the town). */}
      {snap.loading && (
        <BrainLoadingCard
          icon={icon}
          title={t("duel.loadingBot")}
          onLeave={onHome}
        />
      )}
      {result}
      {/* The vote, then its result and the countdown on the same layer (Dec 13): its pawns are never drawn again. */}
      {(snap.phase === "vote" || snap.phase === "overlay") && !snap.loading && snap.voteAt !== null && snap.voteEndsAt !== null && vote({ you, picks: snap.picks, voteAt: snap.voteAt, voteEndsAt: snap.voteEndsAt, startsAt: snap.startsAt, control, fixed: !!snap.event, now })}
      {layer}
      {check && <CheckLayer check={check} />}
    </Board>
  );
  const resignWord = (exit ? exit.kind === "leave" : snap.moves.length < 2 && !snap.event) ? t("duel.leave") : t("duel.resign");
  const canDraw = !over && !check && snap.phase === "play" && !snap.loading && snap.canOffer[you];
  if (bare) {
    // (Focus mode, Dec 30: no "Your move", as the running clock says it. The line says only what it must, and keeps its room when empty.)
    const says =
      drawn ?? heldLine ?? (link.line || snap.phase === "vote" || (!over && first !== null) ? status : !over && snap.drawOffer === you ? t("duel.drawOffered") : declined ? t("duel.declinedDraw", { name: theirName }) : null);
    const moves = bare.moves({
      line: (
        <p class={`dv-status dm-line${link.down ? " dv-link" : ""}`} role="status">
          {back || says}
        </p>
      ),
      offer: offered && (
        <div class="dv-draw dm-offer" role="alert">
          <DrawOffer session={session} name={theirName} />
        </div>
      ),
      rows,
      times: snap.times,
      at: shown,
      look: can ? view.go : null,
    });
    const tools = (
      <span class="dm-tools">
        {bare.flag({ resign: resignWord, onDraw: canDraw ? () => session.draw() : null, onResign: exit ? openExitConfirm : null })}
        <MatchMenu exit={exit} exitRow={false} extra={testRows} />
      </span>
    );
    const theirs = { ...side(them), away: !snap.bot && !snap.connected[them] && !over };
    const cls = `${over ? " over" : ""} dv-bare`;
    if (wide) return <DuelWide class={cls} tools={tools} top={strip({ ...theirs, lead: modeLine(clockLine, snap) })} board={board} bottom={strip({ ...side(you), away: false })} panel={moves} />;
    return (
      <div class={`screen game duel-screen${cls}`}>
        <div class="hud-row">
          <div class="hud dv-title">
            <h1>{modeName(snap)}</h1>
            <span class="dv-control">{modeSub(snap, clockLine)}</span>
          </div>
          {tools}
        </div>
        <div class="board-area">
          {strip(theirs)}
          <div class="board-row">{board}</div>
          {strip({ ...side(you), away: false })}
        </div>
        {moves}
      </div>
    );
  }
  if (wide) {
    // (The vote's line in your strip is short; the zones on the board say the rest. The control through its result and the countdown.)
    const chip = (!over || !snap.end || drawn) && (
      <span data-tut="duel-status" class={`dv-status dv-chip${link.down ? " dv-link" : myTurn ? " mine" : ""}`} role="status">
        {back || (snap.phase === "vote" && !link.line ? voteLine : (drawn ?? status ?? ""))}
      </span>
    );
    // One row under the chat: Offer a draw and Resign (greyed until they apply); a draw offer's Accept and Decline take the row. Once it's
    // over (an aborted game, a bot's or the town's), both greyed, the result over the board.
    const row = offered ? (
      <div class="dv-actions dv-draw" role="alert">
        <DrawOffer session={session} name={theirName} />
      </div>
    ) : (
      <div class="dv-actions">
        {!over && (snap.drawOffer === you || declined) ? (
          <p class="muted dv-draw-sent">{declined ? t("duel.declinedDraw", { name: theirName }) : t("duel.drawOffered")}</p>
        ) : (
          <button type="button" class="btn btn-secondary dv-small dv-offer" data-tut="duel-draw" disabled={!canDraw} onClick={() => session.draw()}>
            <Fit k="duel.offerDraw" />
          </button>
        )}
        <button type="button" class="btn btn-secondary dv-small dv-resign" data-tut="duel-resign" disabled={!exit} onClick={openExitConfirm}>
          {resignWord}
        </button>
      </div>
    );
    return (
      <DuelWide
        class={over ? " over" : ""}
        exit={exit}
        extra={testRows}
        top={strip({ ...side(them), away: !snap.bot && !snap.connected[them] && !over, lead: modeLine(clockLine, snap) })}
        board={board}
        bottom={strip({ ...side(you), away: false, lead: chip })}
        panel={
          <>
            {chat}
            {row}
            {extra}
          </>
        }
      />
    );
  }
  return (
    <div class={`screen game duel-screen${over ? " over" : ""}${heldLine !== undefined ? " dv-holding" : ""}`}>
      <div class="hud-row">
        <div class="hud dv-title">
          <h1>{modeName(snap)}</h1>
          <span class="dv-control">{modeSub(snap, clockLine)}</span>
        </div>
        <MatchMenu exit={exit} extra={testRows} />
      </div>
      <div class="board-area">
        {strip({ ...side(them), away: !snap.bot && !snap.connected[them] && !over })}
        <div class="board-row">{board}</div>
        {strip({ ...side(you), away: false })}
      </div>
      {extra}
      <div class="play-footer dv-panel">
        {/* (Nothing shifts, Dec 11: the status line and the draw row keep their room from the vote to the end, so the chat under them
            never moves. Through the vote's result and the countdown the line says the control; Offer a draw shows greyed until play, as on a
            computer.) */}
        {/* (Once it's over (an aborted game, a bot's or the town's) both stay, the line empty and Offer a draw greyed: the result is over the
            board, Dec 17.) */}
        <p data-tut="duel-status" class={`dv-status${link.down ? " dv-link" : myTurn ? " mine" : ""}`} role="status">
          {back || (drawn ?? heldLine ?? status ?? " ")}
        </p>
        {/* (The arrows look back through the game, greyed until they can. Their draw offer's two buttons take the whole row, as they take
            the row on a computer.) */}
        <div class="dv-draw-slot">
          {!offered && (
            <button type="button" class="nav-btn" aria-label={t("match.previousMove")} disabled={!can || view.ply === 0} onClick={() => view.go(view.ply - 1)}>
              <Chevrons back />
            </button>
          )}
          {offered ? (
              <div class="dv-draw" role="alert">
                <DrawOffer session={session} name={theirName} />
              </div>
            ) : !over && (snap.drawOffer === you || declined) ? (
              <p class="muted dv-draw-sent">{declined ? t("duel.declinedDraw", { name: theirName }) : t("duel.drawOffered")}</p>
            ) : (
              <button type="button" class="btn btn-secondary dv-small dv-offer" data-tut="duel-draw" disabled={!canDraw} onClick={() => session.draw()}>
                <Fit k="duel.offerDraw" />
              </button>
            )}
          {!offered && (
            <button type="button" class="nav-btn" aria-label={t("match.nextMove")} disabled={!looking} onClick={() => view.go(view.ply + 1)}>
              <Chevrons />
            </button>
          )}
        </div>
      </div>
      {chat}
    </div>
  );
}
