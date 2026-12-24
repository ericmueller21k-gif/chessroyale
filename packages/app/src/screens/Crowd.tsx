import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { ItemBoard, PowerBoard, battleDecor, crowdView } from "../components/BossPowers.tsx";
import { partsOf } from "../boss-side.ts";
import { applyMove, inCheck, pieceAt, sideToMove } from "@chessroyale/chess";
import { seenFen, seenSan } from "../camo.ts";
import { championName, championWords, TheChampion } from "../champion-on.ts";
import { noteMove } from "../champion-reacts.ts";
import { blunderWords, capitalised, crowdMoveCues, type KingCue } from "../godKing.ts";
import { CROWD_PICK, CUT_NAMES, brilliance, crowdPickOdds, crowdTopOdds, cutTimeline, majorityOf, type Augment } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { Board } from "../components/Board.tsx";
import { seatKey } from "../board/yours.ts";
import { TimerBar, useFrameNow } from "../components/Countdown.tsx";
import { BoardClock } from "../components/BoardClock.tsx";
import { EvalBar } from "../components/EvalBar.tsx";
import { ChatSection, CROWD_MID, LOCKED_PHONE, UnderBoard, useMedia } from "../components/QuickChat.tsx";
import { HistoryNav, type useHistoryView } from "../components/HistoryNav.tsx";
import { PowerUps } from "../components/PowerUpButton.tsx";
import { BossPanel, besideBoard, useBossLayout } from "../components/MovePanel.tsx";
import { CrowdGhosts, type GhostPick } from "../components/CrowdGhosts.tsx";
import { KingCommand, KingSummon, kingSquare } from "../components/GodKing.tsx";
import { LastStand, clearSquare, lastStandBoard } from "../components/LastStand.tsx";
import { KING_COMMAND, KING_SUMMON, LAST_STAND, lastStandMs } from "@chessroyale/chess";
import { BossDock, Dots } from "../components/BossDock.tsx";
import { Extra, Long, Short } from "../components/DockWords.tsx";
import { SideFigures } from "./TowerBar.tsx";
import { allowanceNote, allowanceShort, bossAlone, bossFramed, missLine, elimination, reconnecting, sidesLeft, finalKind, isCrowdFifty, myTeam, oneEach, oneVOneBegins, scoreDp, stagesAhead, stagesLine, type BoardView, type GameView, type GroupReveal, type Standing } from "../game.ts";
import { StreakFire } from "../components/StreakFire.tsx";
import { GavelPiece } from "../components/Gavel.tsx";
import { FightBanner } from "../components/FightBanner.tsx";
import { Avatar } from "../components/Items.tsx";
import { Breakdown } from "../components/Breakdown.tsx";
import { pawnLook } from "../looks.ts";
import { Glyph } from "../components/Glyph.tsx";
import { useFitLines } from "../components/Fit.tsx";
// (The status box on your own pick: its own module since Nov 26, Squads' frame shows it too.)
import { LinkDown } from "../components/SlotIdle.tsx";
import { lang, t as tx, type Key } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
export { LinkDown, SlotIdle } from "../components/SlotIdle.tsx";
import { seenKey, useBoardAnimations, useMotionTrail, useReplay, useStillKey } from "../hooks.ts";
import { play } from "../sound.ts";
import { Hud } from "./Hud.tsx";
import { CROWD_FRAME } from "../components/MatchMenu.tsx";
import { exitMatch } from "../match-exit.ts";
import { usePane } from "../pane.ts";
import { nth } from "./StageBreak.tsx";

const sideName = (s: "w" | "b") => tx(s === "w" ? "match.white" : "match.black");

/** Picks as ghost pieces with names, ranked by the leaderboard. */
export function ghostPicks(match: GameView, picks: readonly { playerId: string; move: string | null }[]): GhostPick[] {
  const rank = new Map(match.standings().map((s, i) => [s.id, i]));
  return picks.flatMap((p) =>
    p.move ? [{ id: p.playerId, name: match.nameOf(p.playerId), move: p.move, you: match.isYou(p.playerId), rank: rank.get(p.playerId) ?? 999 }] : [],
  );
}

/** The live picks visible right now (each from its moment), as ghosts. */
/** Picks already on screen this turn (by position), so the reveal doesn't animate them a second time. */
const seenLive = { fen: "", ids: new Set<string>() };

export function LiveGhosts({ match, fen, orientation }: { match: GameView; fen: string; orientation: "white" | "black" }) {
  const animate = useBoardAnimations();
  const trail = useMotionTrail();
  const now = useFrameNow();
  // Picks made before you could see them catch up in a quick wave from this moment; later ones arrive live.
  const [since] = useState(Date.now());
  const live = match.livePicks();
  if (!live) return null;
  const sorted = [...live].sort((a, b) => a.at - b.at);
  let k = 0;
  const visible = sorted.filter((p) => (p.at <= since ? since + 35 * k++ : p.at) <= now);
  if (seenLive.fen !== fen) {
    seenLive.fen = fen;
    seenLive.ids = new Set();
  }
  for (const p of visible) seenLive.ids.add(p.playerId);
  return <CrowdGhosts fen={fen} picks={ghostPicks(match, visible)} orientation={orientation} animate={animate} trail={trail} faint />;
}
const fmt = (x: number, dp = 1) => (x >= 0 ? "+" : "") + x.toFixed(dp);

/** Names in a line ("You", "Ana and Ben", "You, Ana and Ben"): you first. */
/** Matches whose 1 v 1 banner has shown (once a match, whichever screen its first turn is on). */
const oneVOneShown = new WeakSet<object>();

/**
 * The 50 v 50 rework's one banner as the 1 v 1 begins (C3; the design's rule 3): "1 V 1!" and the two left, White's first, over
 * the board of its first turn (yours to play, or to watch), once a match. The boss battles' banner (FightBanner), reused.
 */
export function OneVOneBanner({ match }: { match: GameView }) {
  const [show] = useState(() => {
    if (!oneVOneBegins(match) || oneVOneShown.has(match)) return false;
    oneVOneShown.add(match);
    return true;
  });
  if (!show) return null;
  const left = match.standings().filter((s) => !s.out);
  const name = (side: "w" | "b") => {
    const p = left.find((s) => s.team === side);
    return p ? (p.isYou ? tx("match.you") : p.name) : sideName(side);
  };
  return <FightBanner text={tx("crowd.oneVOneBanner")} sub={tx("match.sides", { a: name("w"), b: name("b") })} />;
}

export function namesLine(ids: readonly string[], match: Pick<GameView, "isYou" | "nameOf">): string {
  const names = [...ids].sort((a, b) => Number(match.isYou(b)) - Number(match.isYou(a))).map((id) => (match.isYou(id) ? tx("match.you") : match.nameOf(id)));
  return names.length < 2 ? (names[0] ?? "") : tx("match.namesAnd", { names: names.slice(0, -1).join(", "), last: names.at(-1)! });
}

/**
 * Crowd 50 v 50's Extra time (CROWD_MIDGAME): the player of the side to move whose extra 30 s the board waits for now, and the seconds
 * left (online: GameView.extraWait). Null: nobody's.
 */
export function useExtraWait(match: GameView): { name: string; secs: number } | null {
  const w = match.extraWait ?? null;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!w) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [w?.key, w?.until]);
  return w && w.until > now ? { name: w.name, secs: Math.ceil((w.until - now) / 1000) } : null;
}

/** Crowd 50 v 50: the other team is choosing (or their votes are being counted). You watch. */
export function WatchScreen({
  match,
  board,
  startsAt,
  deadline,
  counting = false,
}: {
  match: GameView;
  board: BoardView;
  startsAt: number;
  deadline: number;
  counting?: boolean;
}) {
  const side = sideToMove(board.fen);
  const team = myTeam(match) ?? (side === "w" ? "b" : "w");
  const extraWait = useExtraWait(match);
  // The moves of this board you haven't seen replay first, as on your own turn (Play): a board you first see watching
  // plays out from its start, with the opening (Eric, Oct 25). The replay marks the board seen; nothing else does, so
  // the replay isn't skipped as already seen (before, this screen marked it seen and the opening never played).
  const [mountedAt] = useState(Date.now());
  const shown = useReplay(match, board, Math.max(0, startsAt - mountedAt));
  const standings = match.standings();
  const choosing = standings.filter((s) => !s.out && s.team === side);
  const done = choosing.filter((s) => match.done.has(s.id)).length;
  // The power-up row keeps its place through the other team's vote (Nov 8, Eric: nothing on the match screen moves): your
  // power-ups, all greyed, in the same place as on your own turn (Play), with no history to step through.
  const fifty = isCrowdFifty(match);
  const phone = useMedia(LOCKED_PHONE);
  const powerInBox = [phone, useMedia(CROWD_FRAME)].some(Boolean) && fifty;
  const you = standings.find((s) => s.isYou);
  // (Cut in a 50 v 50 rework: watching to the podium, Spectate on the cut screen; C3.)
  const spectating = !!you?.out;
  const who = counting ? tx("vote.counting") : extraWait ? tx("crowd.onExtraTime", { name: extraWait.name }) : tx("crowd.sideChoosing", { side: sideName(side) });
  const next = counting ? "" : extraWait ? tx("crowd.secsLeft", { n: extraWait.secs }) : spectating ? tx("crowd.watching") : oneEach(match) ? tx("crowd.youNext") : tx("crowd.teamNext");
  // (A phone's one row, and the line over the board: words too long for them in another language get smaller, and nothing moves.)
  const status = useRef<HTMLDivElement>(null);
  const nameLine = useRef<HTMLDivElement>(null);
  const fitted = phone && fifty && lang() !== "en";
  useFitLines(status, `${fitted} ${match.reconnecting} ${String(done).length} ${choosing.length} ${who} ${next}`, 9);
  useFitLines(nameLine, `${fitted} ${side} ${choosing.length === 1} ${spectating} ${deadline > 0}`, 9);
  const powerRow = fifty ? <LockedPowerRow match={match} /> : null;
  return (
    <div class={`screen game crowd${isCrowdFifty(match) ? " crowd-50" : ""}${bossFramed(match) ? " bf-frame" : ""}`}>
      <Hud match={match} />
      <div class="board-area">
        <div ref={nameLine} class="opening-name">
          <span class="name-line" data-fit={fitted ? "" : undefined}>
          {rich("crowd.isChoosing", { who: <strong>{choosing.length === 1 ? sideName(side) : tx(side === "w" ? "match.whiteTeam" : "match.blackTeam")}</strong> })}<span class="on-team"> · {spectating ? tx("crowd.youWatch") : rich("crowd.youreOn", { team: <strong>{sideName(team)}</strong> })}</span>
          </span>
        </div>
        <div class="board-row" data-tut="board">
          <EvalBar fen={board.fen} orientation={team} evaluate={(f) => match.evaluate(f)} read={!!match.boss} />
          {/* (Cut, watching to the podium (the 50 v 50 rework's Spectate): no premoves, nothing of yours to play.) */}
          <Board fen={shown.fen} orientation={team === "w" ? "white" : "black"} lastMove={shown.lastMove} premove={spectating ? undefined : { key: seatKey(match, board.id, team), side: team }}>
            {!counting && deadline > 0 && <TimerBar startsAt={startsAt} deadline={deadline} total={Math.max(1, deadline - startsAt)} />}
            <BoardClock match={match} you={standings.find((s) => s.isYou)} turn={!counting && deadline > 0 ? { startsAt, deadline, yours: false } : null} />
            {/* (The picks come in over the board as it stands, once its replay is done.) */}
            {!shown.replaying && <LiveGhosts match={match} fen={board.fen} orientation={team === "w" ? "white" : "black"} />}
            <OneVOneBanner match={match} />
          </Board>
        </div>
        {!powerInBox && powerRow}
      </div>
      <div class="play-footer">
        {powerInBox && powerRow}
        <SlotSkeleton match={match} />
        <div class={fifty ? "play-slot" : undefined}>
          {match.reconnecting ? <LinkDown /> : (
          <div ref={status} class="waiting-banner" role="status">
            <span class="waiting-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span data-fit={fitted ? "" : undefined}>
              <strong>{who}</strong> {next}
            </span>
            {choosing.length > 1 && (
              <span class="waiting-count">
                {done}/{choosing.length}
              </span>
            )}
          </div>
          )}
        </div>
      </div>
      <UnderBoard match={match} />
    </div>
  );
}

/** The vote box's height in a 50 v 50 (Nov 1): a bar is 14 px with its gap, the result line 20 px; four bars at least. */
const BAR_PX = 14;
const RESULT_PX = 20;

/** How many bars the vote box holds, from its height (the box's height is set by the screen: styles.css, --mid-h). */
export function useBarSlots(ref: { current: HTMLElement | null }, parent = false): number {
  const [slots, setSlots] = useState(6);
  useLayoutEffect(() => {
    const el = parent ? (ref.current?.parentElement ?? null) : ref.current;
    if (!el) return;
    // (A phone's box says its rows itself, --slots: its height also holds the power-up row and the status line, Nov 25.)
    const fit = () => {
      const set = parseInt(getComputedStyle(el).getPropertyValue("--slots"));
      setSlots(Math.max(4, Math.min(6, set > 0 ? set : Math.floor((el.clientHeight - RESULT_PX) / BAR_PX))));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, []);
  return slots;
}

/**
 * The vote box's empty rows (Eric, Nov 25: "a skeleton container ... grayed out waiting to be filled"): a gray bar where the
 * move goes and the bar's gray track, in the rows' own grid, so a round's results fill them in place and nothing moves.
 */
export function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: Math.max(0, count) }, (_, i) => (
        <div key={`skel-${i}`} class="poll-row skel" aria-hidden="true">
          <span class="poll-move">
            <i />
          </span>
          <span class="poll-bar" />
        </div>
      ))}
    </>
  );
}

/** Where the 50 v 50's middle box is the computer's fixed slot (board-size.css, the same query): its frame. */
const COMPUTER_SLOT = CROWD_FRAME;

/**
 * Your power-ups, all greyed, with no history to step through: the power-up row in its place while you can't use it (the other
 * team's vote; on a phone, the reveal too), so it never comes and goes (Nov 8 and Nov 25, Eric: nothing on the match screen moves).
 */
export function LockedPowerRow({ match }: { match: GameView }) {
  const you = match.standings().find((s) => s.isYou);
  const noHistory = { ply: 0, browsing: false, go: () => {}, live: () => {} } as unknown as ReturnType<typeof useHistoryView>;
  return <HistoryNav view={noHistory} total={0} extra={<PowerUps count={you?.out ? 0 : match.practice ? Infinity : (you?.powerUps ?? 0)} max={match.settings.powerUpsMax} used={false} disabled onUse={() => {}} />} />;
}


/**
 * A 50 v 50 between reveals (Eric, Nov 25: "do that also on mobile and desktop"): the vote box's skeleton rows wait in the slot, as
 * many as the reveal's box holds, the status line at the slot's foot where the result line goes; the reveal then fills the same
 * rows in place. A computer's slot is the 206 px box above the chat; a phone's is taller for it, the power-up row on top (styles.css).
 */
export function SlotSkeleton({ match }: { match: GameView }) {
  const computer = useMedia(COMPUTER_SLOT);
  const phone = useMedia(LOCKED_PHONE);
  // (A small computer window's slot too, Dec 17: it stood empty above the scoreboard while you picked.)
  const mid = useMedia(CROWD_MID);
  const on = (computer || phone || mid) && isCrowdFifty(match);
  const ref = useRef<HTMLDivElement>(null);
  const slots = useBarSlots(ref, true);
  return on ? (
    <div class="poll-skel" ref={ref}>
      <SkeletonRows count={slots} />
    </div>
  ) : null;
}

/**
 * Crowd's reveal. Animations on: every pick comes in as its own ghost piece in
 * quick succession (silently), each move tagged with its top three names and
 * "+N". Animations off: the tags and one still ghost per move at once. Either
 * way the vote bars count up, the winner blinks three times with three tones,
 * and then only the chosen piece moves.
 */
export function CrowdReveal({ match, mine, board, until }: { match: GameView; mine: GroupReveal; board: BoardView; until: number }) {
  const [start] = useState(Date.now());
  const now = useFrameNow();
  const layout = useBossLayout();
  const pane = usePane();
  const animate = useBoardAnimations();
  const trail = useMotionTrail();
  // Boss battle: the God King's Last Stand on this move (it plays out after the move lands, in its own extra time).
  const stand = match.boss && mine.lastStand ? mine.lastStand : null;
  const total = Math.max(2500, until - start - (stand ? lastStandMs() : 0));
  const picks = mine.result.players;
  // Every pick, in a mixed order (not grouped by move), for the rapid succession of ghosts.
  const ghosts = useMemo(() => {
    const h = (s: string) => [...s].reduce((a, c) => (Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
    return ghostPicks(match, picks).sort((a, b) => h(a.id) - h(b.id));
  }, [mine]);
  // Picks you already watched come in live stay where they are; only the rest animate in, one every `step` ms.
  const seen = useMemo(() => {
    const ids = seenLive.fen === mine.fenBefore ? seenLive.ids : new Set<string>();
    return ghosts.filter((g) => ids.has(g.id)).length;
  }, [mine]);
  const ordered = useMemo(() => {
    const ids = seenLive.fen === mine.fenBefore ? seenLive.ids : new Set<string>();
    return [...ghosts.filter((g) => ids.has(g.id)), ...ghosts.filter((g) => !ids.has(g.id))];
  }, [ghosts]);
  const unseen = Math.max(0, ghosts.length - seen);
  const step = Math.max(20, Math.min(60, (total - 2200) / Math.max(1, unseen)));
  const t = now - start;
  const shown = animate ? Math.min(ghosts.length, seen + Math.floor(t / step) + (unseen ? 1 : 0)) : ghosts.length;
  const countEnd = animate ? (unseen ? unseen * step + 350 : 150) : seen === ghosts.length ? 150 : 600;
  const grow = ghosts.length ? (animate ? shown / ghosts.length : Math.min(1, t / countEnd)) : 1;
  // A crowd of one (a solo boss raid): your pick is the move and it's already on the board, so it stays there; no
  // ghost, no count, no second move of the piece.
  const alone = !mine.king && picks.length === 1 && match.isYou(picks[0]!.playerId) && picks[0]!.move === mine.result.playedMove;
  const landAt = alone ? 0 : countEnd + 250;
  // The God King playing the move: he raises his sword in his spot, his cut-in banner and his bolt come first, then the
  // piece moves. (Summoned onto the board, the old way behind settings.kingOnBoard, it takes longer.)
  const onBoardKing = !!match.settings.kingOnBoard;
  const playAt = alone ? 0 : landAt + (mine.king ? (onBoardKing ? KING_SUMMON.moveAt : KING_COMMAND.moveAt) : 750);
  const landed = t >= landAt;
  const played = t >= playAt;
  useEffect(() => {
    match.seen.set(seenKey(board), board.ply + (stand ? 0 : 1));
  }, [board]);

  const fen = mine.fenBefore;
  // The Last Stand: the move lands, he crashes onto the square, the piece slides back, he falls (lastStandBoard).
  const ts = t - playAt;
  const standMove = stand ? mine.result.playedMove : null;
  const kingMoved = !!standMove && pieceAt(fen, standMove.slice(0, 2))?.type === "k";
  const onBoard = useMemo(() => {
    const move = mine.result.playedMove;
    if (!played) return { fen, lastMove: board.lastMove };
    const after = applyMove(fen, move);
    if (!stand) return { fen: after, lastMove: move };
    const at = lastStandBoard(ts);
    const to = move.slice(2, 4);
    // (A king is never taken off the board: it just slides back.)
    if (at === "after" || (kingMoved && at === "pushed")) return { fen: after, lastMove: move };
    if (at === "pushed") return { fen: clearSquare(after, to), lastMove: move };
    if (at === "back" && !kingMoved) return { fen: clearSquare(fen, to), lastMove: board.lastMove };
    return { fen, lastMove: board.lastMove };
  }, [played, stand && lastStandBoard(ts)]);
  // The God King commanding the move from his spot: his bolt hits the piece he moves.
  const command = useMemo(() => {
    if (!mine.king || onBoardKing) return null;
    const crowd = sideToMove(fen);
    const from = mine.result.playedMove.slice(0, 2);
    return {
      side: crowd,
      orientation: (myTeam(match) ?? crowd) === "w" ? ("white" as const) : ("black" as const),
      target: from,
      mode: "move" as const,
      startAt: start + landAt,
      san: seenSan(fen, mine.result.playedMove),
      piece: pieceAt(fen, from)?.type,
    };
  }, [mine, landAt]);
  // The old way (settings.kingOnBoard): summoned on your king's square, then he plays the move, and leaves as the
  // round ends.
  const godKing = useMemo(() => {
    if (!mine.king || !onBoardKing) return null;
    const crowd = sideToMove(fen);
    const after = applyMove(fen, mine.result.playedMove);
    const before = kingSquare(fen, crowd);
    const later = kingSquare(after, crowd);
    if (!before || !later) return null;
    const orient = (myTeam(match) ?? crowd) === "w" ? ("white" as const) : ("black" as const);
    const exitAt = Math.max(start + playAt + 2900, until - 900);
    const from = mine.result.playedMove.slice(0, 2);
    const piece = pieceAt(fen, from)?.type;
    return {
      side: crowd,
      orientation: orient,
      kingBefore: before,
      kingAfter: later,
      target: from === before ? null : from,
      mode: "move" as const,
      startAt: start + landAt,
      moveAt: start + playAt,
      exitAt,
      san: seenSan(fen, mine.result.playedMove),
      piece,
    };
  }, [mine, landAt, playAt]);
  // The God King's word on the crowd's move, once it lands (none on his Last Stand: it speaks for itself).
  const kingCues = useMemo(() => {
    if (!match.boss || stand) return [];
    if (mine.king) return [{ cue: "kingPlays" as KingCue, key: `kingplays-${fen}` }];
    const played = mine.result.playedMove;
    return crowdMoveCues(fen, played, picks.find((p) => p.move === played)?.loss ?? null);
  }, [mine]);
  useEffect(() => {
    if (match.boss && !stand && !mine.king) noteMove(fen, picks.find((p) => p.move === mine.result.playedMove)?.loss ?? null);
  }, [mine]);
  const team = myTeam(match);
  // (Boss battle: turned in Boingo's funhouse: upside down, or a quarter turn.)
  const view = match.boss ? crowdView(match.boss, team ?? sideToMove(fen)) : { orientation: (team ?? sideToMove(fen)) === "w" ? ("white" as const) : ("black" as const), turn: 0 as const };
  const orientation = view.orientation;
  // The Last Stand's warning: the eval bar plunges to the crowd's chances after the blunder (White's side of it),
  // and goes back as the piece slides back. In the dock, what it loses in plain words.
  const crowdSide = sideToMove(fen);
  const plunge = stand && played && stand.after !== undefined && ts >= LAST_STAND.badgeAt && ts < LAST_STAND.slideAt ? (crowdSide === "w" ? stand.after : 1 - stand.after) : null;
  // (In the words of the board the crowd sees: a boss reply only the hidden rook could make isn't named.)
  const verdict = useMemo(() => (stand ? capitalised(blunderWords(seenFen(fen), stand)) : ""), [mine]);
  // (Where it doesn't fit, "Your chances 52% → 9%" is "Chances 52→9%", then the numbers alone: never without them.)
  const chances = verdict.match(/^Your chances (.+)$/)?.[1];
  const voters = picks.filter((p) => p.move).length;
  const rows = useMemo(() => {
    const byMove = new Map<string, { move: string; votes: number; you: boolean }>();
    for (const p of picks) {
      if (!p.move) continue;
      const r = byMove.get(p.move) ?? { move: p.move, votes: 0, you: false };
      r.votes++;
      r.you ||= match.isYou(p.playerId);
      byMove.set(p.move, r);
    }
    return [...byMove.values()].sort((a, b) => b.votes - a.votes || (a.move === mine.result.playedMove ? -1 : 1));
  }, [mine]);
  const top = rows[0]?.votes ?? 1;
  const me = picks.find((p) => match.isYou(p.playerId));
  // Your row (your bank, for the board's clock), once per reveal.
  const you = useMemo(() => match.standings().find((s) => s.isYou), [mine]);
  // A move that separated the field (never one found with a power-up, which shows the engine's moves). In 50 v 50
  // (CrowdScoring) only a rare find gets a line: the shoutout, naming who found it, with its bonus.
  const dp = scoreDp(match.settings);
  const shout = match.settings.crowdScoring ? (mine.result.brilliant ?? null) : undefined;
  const bril = useMemo(() => (shout === undefined ? brilliance(picks) : null), [mine]);
  const shoutBonus = match.settings.crowdScoring?.brilliantBonus ?? 0;
  const youBrilliant = !!me && !!bril?.players.includes(me.playerId);
  const youHelped = !!me && !!bril && !youBrilliant && bril.moves.includes(me.move ?? "");
  // The vote box's bars: how many its height holds (see useBarSlots); yours and the brilliant find's move come first.
  const pollBox = useRef<HTMLDivElement>(null);
  const slots = useBarSlots(pollBox);
  const powerInBox = [useMedia(LOCKED_PHONE), useMedia(CROWD_FRAME)].some(Boolean) && isCrowdFifty(match);

  // The ghosts come in silently; the winner gets three tones as it blinks.
  // (Not when you're the whole crowd: your move was simply played.)
  useEffect(() => {
    if (landed && !alone) play("select");
  }, [landed]);

  // The screen draws every frame for the ghosts and the God King's moments. The parts that don't move with them (the
  // header, the boss by the board, the board's clock, the chat) are drawn only as the match changes and five times a
  // second (useStillKey); the dock and the poll also when one of the values they read from the clock changes (a new
  // one goes in their lists; docs/decisions/2026-10-16-the-reveal-draws-only-what-changed.md).
  const still = useStillKey(match, now);
  const hud = useMemo(() => <Hud match={match} />, [match, still]);
  // (A Battle Tower floor of several: every boss's figure, never the one in focus alone: Eric, Nov 21, "it makes the other one disappear"
  // during the God King's move. SideFigures, as the play and boss screens.)
  const bossSide = useMemo(() => (match.boss ? <SideFigures match={match} /> : null), [match, still]);
  const under = useMemo(() => (match.boss ? besideBoard(match, layout, <UnderBoard match={match} />) : <UnderBoard match={match} />), [match, still, layout.strip, layout.computer]);
  const boardClock = useMemo(() => (match.boss ? null : <BoardClock match={match} you={you} turn={null} />), [match, still, you]);
  // (The position after the move, worked out once it's played, not every frame.)
  const fenAfter = useMemo(() => (played ? applyMove(fen, mine.result.playedMove) : fen), [mine, played]);
  const away = (!!godKing && now >= godKing.startAt && now < godKing.exitAt + 900) || (!!stand && ts >= LAST_STAND.leapAt + 450 && ts < LAST_STAND.fadeAt);
  const leaping = !!stand && ts >= LAST_STAND.leapAt && ts < LAST_STAND.leapAt + 450;
  const charges = stand && ts < LAST_STAND.leapAt ? (match.boss?.lastStand?.charges ?? 0) : undefined;
  // (On a Battle Tower floor he gets up again as he's back in the dock: championDown.)
  const back = !!stand && !!match.boss?.lastStand?.back;
  const fallen = stand ? !back && ts >= LAST_STAND.fadeAt : undefined;
  const risesAt = back && ts >= LAST_STAND.fadeAt ? start + playAt + LAST_STAND.fadeAt : undefined;
  const warning = ts < LAST_STAND.slideAt;
  const blow = ts < LAST_STAND.fadeAt;
  const dockCommand = useMemo(() => (command ? { mode: "move" as const, startAt: command.startAt } : undefined), [command]);
  const dock = useMemo(
    () =>
      match.boss ? (
        <BossDock
          match={match}
          side={sideToMove(fen)}
          cues={mine.king ? kingCues : landed ? kingCues : []}
          away={away}
          command={dockCommand}
          leaping={leaping}
          charges={charges}
          fallen={fallen}
          risesAt={risesAt}
          panel={layout.strip ? <BossPanel match={match} /> : undefined}
          status={
            stand && played ? (
              warning ? (
                // The warning: the blunder, and what it loses, in plain words (no numbers but the chances).
                <>
                  <span class="dock-line">
                    <strong class="bad blunder-mark"><Extra>?? </Extra><Long>Blunder: </Long>{seenSan(fen, stand.move)}</strong>
                  </span>
                  <span class="dock-line stand-line blunder-words">
                    {chances ? (
                      <><Long>{verdict}</Long><Extra><Short>{"Chances "}</Short></Extra><Short>{chances.replace("% → ", "→")}</Short></>
                    ) : (
                      <><Long>{verdict}</Long><Short>{verdict.replace(/^Throws the game away$/, "Loses the game")}</Short></>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span class={`dock-line${blow ? " dk-extra" : ""}`}>
                    <strong class="gold">
                      {blow ? <><Long><Glyph id="crown" /> </Long>{championWords().He} takes <Long>the blow</Long><Short>it</Short>!</> : <><Extra><Glyph id="crown" /> </Extra><Long>{TheChampion()}</Long><Short>{championWords().He}</Short> {back ? "is back up" : "has fallen"}</>}
                    </strong>
                  </span>
                  <span class="dock-line stand-line muted">
                    {blow
                      ? <>{seenSan(fen, stand.move)} <Long>is </Long>taken back</>
                      : !back && (match.boss?.lastStand?.charges ?? 0) * match.settings.lastStandPowerUps > 0
                        ? <><Long>{championWords().He} leaves you </Long><Glyph id="bolt" label="power-ups" />×{(match.boss?.lastStand?.charges ?? 0) * match.settings.lastStandPowerUps}<Extra><Short> for you</Short></Extra></>
                        : alone
                          ? "Pick again"
                          : <><Long>The crowd picks</Long><Short>Pick</Short> again</>}
                  </span>
                </>
              )
            ) : (
            // One line (Eric, Oct 25: "one line of text, never more"): what leads has its room, what follows is cut first. Until
            // the move lands, the count; then, when you picked, what your pick was worth leads (your move is on the board and
            // in the move list, with how many picked it), the crowd's move after it.
            (() => {
              const crowdLine = (
                <span class={`dock-line${landed && me && !mine.king ? " dk-crowd" : ""}`}>
                  {!landed ? (
                    mine.king ? (
                      <strong>
                        <Glyph id="crown" /> <Long>{TheChampion()}</Long><Short>{championWords().He}</Short> answers<Long> the call</Long>…
                      </strong>
                    ) : (
                      <>
                        <Dots /> <strong>Counting<Long> the votes</Long>…</strong>
                        {!bossAlone(match) && voters !== 1 && <span class="muted"> · {voters} votes</span>}
                      </>
                    )
                  ) : mine.king ? (
                    <>
                      <strong class="gold">
                        <Glyph id="crown" /> <Long>{championName()}</Long><Short>{championWords().He}</Short> plays {seenSan(fen, mine.result.playedMove)}
                      </strong>
                    </>
                  ) : (
                    <>
                      <strong>
                        Crowd<Long> plays</Long><Short>:</Short> {seenSan(fen, mine.result.playedMove)}
                      </strong>{" "}
                      <Long><span class="muted">
                        · {picks.filter((p) => p.move === mine.result.playedMove).length}/{voters}
                        {/* 50 v 50: drawn by the pick vote's mode (the rework's crowdPick, from the judge's losses as the scores; before it,
                            from the three most picked), so its chance when it wasn't a sure thing. */}
                        {(() => {
                          const pick = match.settings.crowdPick;
                          if (match.boss || (!pick && match.settings.crowdPlayedFromTop <= 1) || mine.result.drawRule !== "popular") return "";
                          const moves = mine.result.players.flatMap((p) => (p.move ? [p.move] : []));
                          const losses = Object.fromEntries(mine.result.players.flatMap((p) => (p.move && p.loss !== null ? [[p.move, p.loss] as const] : [])));
                          const odds = (pick ? crowdPickOdds(pick, moves, losses, CROWD_PICK, majorityOf(match.settings)) : crowdTopOdds(moves, match.settings.crowdPlayedFromTop))[mine.result.playedMove];
                          return odds !== undefined && odds < 1 ? ` · ${Math.round(odds * 100)}% chance` : "";
                        })()}
                      </span></Long>
                    </>
                  )}
                </span>
              );
              const youLine = (
                <span class={`dock-line muted${me && (allowanceNote(me) || missLine(me, match.settings.crowdMisses?.allowed)) ? " allowance-words" : ""}`}>
                  {!me
                    ? <><Long>You watched · best </Long><Short>Best: </Short>{seenSan(fen, mine.bestMove)}</>
                    : !me.move
                      ? mine.king !== undefined && match.kingCalled
                        ? picks.length > 1
                          ? <><Long>{mine.kingCalls} of {picks.length} called {championWords().him} · </Long>no score</>
                          : <><Long>You called {championWords().him} · </Long>no score</>
                        : missLine(me, match.settings.crowdMisses?.allowed) ? (
                          // (50 v 50's boss final: a miss's words as on the poll's line, shorter where they don't fit.)
                          <>
                            <Long>{missLine(me, match.settings.crowdMisses?.allowed)}</Long>
                            <Short>{missLine(me, match.settings.crowdMisses?.allowed, true)!}</Short>
                          </>
                        ) : "No move from you."
                      : allowanceNote(me) ? (
                        // The opening allowance on your pick, when it made a difference: the note alone (shorter still where
                        // it doesn't fit: DockWords.tsx).
                        <>
                          <Long>{allowanceNote(me)}</Long>
                          <Short>{allowanceShort(me)!}</Short>
                        </>
                      ) : (
                        // The verdict first, in the reveal's words ("you found the best move", "best was X"), so the cut on
                        // a narrow phone falls on your move and score, never on it: the line has 112 px at 320 wide, and
                        // "You: Nbxd7+ ⚡ (+45.3) · the best" needed 182. (The reveal's own words don't fit at all:
                        // docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md.)
                        <>
                          <span class="dk-verdict">{me.move === mine.bestMove ? "Best move" : `Best was ${seenSan(fen, mine.bestMove)}`}</span>
                          <span class="dk-rest">
                            <Long>{` · You: ${seenSan(fen, me.move)}`}</Long>
                            {me.usedPowerUp && <Long><Glyph id="bolt" label="power-up" class="glyph-after" /></Long>}
                            <Extra>{` (${fmt(me.roundScore, dp)})`}</Extra>
                          </span>
                        </>
                      )}
                </span>
              );
              return !landed ? crowdLine : me?.move ? (
                <>
                  {youLine}
                  {crowdLine}
                </>
              ) : (
                <>
                  {crowdLine}
                  {youLine}
                </>
              );
            })()
            )
          }
        />
      ) : null,
    [match, mine, still, landed, played, away, leaping, charges, fallen, risesAt, warning, blow, dockCommand, layout.strip],
  );
  // (Crowd: the vote bars count up as the ghosts come in, then hold. Nov 1: the box is as tall as the bars and the one
  // result line; the brilliant find is a mark on its bar; the result is one line, the score then your move and the best.)
  const poll = useMemo(() => {
    if (match.boss) return null;
    // The bars the box holds: yours and the brilliant find's move always, then the most voted (as many as it holds, Nov 25: the
    // 50 v 50's standing rows fill before any stays skeleton).
    const yourRow = rows.find((r) => r.you) ?? null;
    const brilRow = shout ? (rows.find((r) => shout.moves.includes(r.move)) ?? null) : null;
    const cand = rows.filter((r, i) => i < (isCrowdFifty(match) ? slots : 5) || r === yourRow || r === brilRow);
    const must = [...new Set([yourRow, brilRow].filter((r) => !!r))];
    const keep = new Set([...must, ...cand.filter((r) => !must.includes(r))].slice(0, slots));
    const bars = cand.filter((r) => keep.has(r));
    const mark = landed && shout ? shout : null;
    const youFound = !!mark && mark.players.some((id) => match.isYou(id));
    const allowance = me ? allowanceShort(me) : null;
    const miss = me ? missLine(me, match.settings.crowdMisses?.allowed) : null;
    return (
      <div class="poll" data-tut="votes" role="status" ref={pollBox}>
        {/* (A phone's 50 v 50: the power-up row stays on top of the box through the reveal, greyed, Nov 25.) */}
        {powerInBox && <LockedPowerRow match={match} />}
        {bars.map((r) => {
          const win = landed && r.move === mine.result.playedMove;
          const marked = !!mark && mark.moves.includes(r.move);
          return (
            <div key={r.move} class={`poll-row${win ? " win" : ""}${landed && !win ? " lose" : ""}${r.you ? " you" : ""}`}>
              <span class="poll-move">{seenSan(fen, r.move)}</span>
              <span class="poll-bar">
                <i style={{ width: `${(100 * r.votes * grow) / top}%` }} />
              </span>
              {/* The brilliant find (CrowdScoring): a small mark on its bar, its names and bonus in its label. */}
              <span class="poll-mark">
                {marked && (
                  <span class={`brilliant-line shoutout${youFound ? " you" : ""}`} role="img" aria-label={tx(mark!.players.length > 1 ? "crowd.brilliantFindEach" : "crowd.brilliantFind", { names: namesLine(mark!.players, match), n: shoutBonus })}>
                    <span class="brilliant-mark" aria-hidden="true">
                      !!
                    </span>
                    <span aria-hidden="true">
                      {mark!.players.length > 1 ? tx("crowd.bonusEach", { n: shoutBonus }) : `+${shoutBonus}`}
                    </span>
                  </span>
                )}
              </span>
              <span class="poll-votes">{Math.round(r.votes * grow)}</span>
              <span class="poll-you">{r.you ? tx("crowd.youMark") : ""}</span>
            </div>
          );
        })}
        {/* (50 v 50: the box keeps its cap's rows; the rows this round didn't fill stay skeleton, Eric, Nov 25.) */}
        {isCrowdFifty(match) && <SkeletonRows count={slots - bars.length - (mine.king !== undefined && (mine.kingCalls ?? 0) > 0 ? 1 : 0)} />}
        {mine.king !== undefined && (mine.kingCalls ?? 0) > 0 && (
          <div class={`poll-row king-row${landed && mine.king ? " win" : ""}`}>
            <span class="poll-move">
              <Glyph id="crown" /> King
            </span>
            <span class="poll-bar">
              <i style={{ width: `${Math.min(100, (100 * (mine.kingCalls ?? 0) * grow) / Math.max(1, voters))}%` }} />
            </span>
            <span class="poll-votes">{Math.round((mine.kingCalls ?? 0) * grow)}</span>
          </div>
        )}
        {landed && bril && (
          <div class={`brilliant-line${youBrilliant ? " you" : ""}`} role="status">
            <span class="brilliant-mark" aria-hidden="true">!!</span>
            <span>
              <strong>{youBrilliant ? tx("crowd.brilliantYou") : tx("crowd.brilliantMove")} </strong>
              {bril.moves.map((m) => seenSan(fen, m)).join(" / ")} · {tx("crowd.onlyFound", { n: bril.found, of: bril.total })}
              {youHelped ? ` ${tx("crowd.withPowerUp")}` : ""}
            </span>
          </div>
        )}
        {/* (Only for your own pick: a turn you watched has no result line, its line a skeleton in the 50 v 50.) */}
        {!me && isCrowdFifty(match) && (
          <div class="poll-result-skel" aria-hidden="true">
            {match.reconnecting ? <span class="link-down">{reconnecting()}</span> : <i />}
          </div>
        )}
        {me && (
          <div class="poll-result" data-tut="your-score">
            <span class={`round-score ${me.roundScore >= 0 ? "good" : "bad"}`}>{fmt(me.roundScore, dp)}</span>
            <span class={`result-text${match.reconnecting ? " link-down" : ""}`}>
              {match.reconnecting ? reconnecting() : (<>
              {/* (50 v 50's miss: a move was picked for you, and how many misses you've used: CrowdMisses.) */}
              {miss ? (
                <>
                  <span class="miss-wide">{miss}</span>
                  <span class="miss-narrow">{missLine(me!, match.settings.crowdMisses?.allowed, true)}</span>
                </>
              ) : me.move ? tx("crowd.youPicked", { move: seenSan(fen, me.move) }) : tx("match.noMove")}
              {miss ? "" : me.move && me.move === mine.bestMove ? ` · ${tx("crowd.bestMove")}` : ` · ${tx("crowd.bestIs", { move: seenSan(fen, mine.bestMove) })}`}
              {allowance && ` · ${allowance}`}
              {!!me.streakBonus && (
                <>
                  {" · "}
                  <StreakFire count={me.streak ?? 0} /> +{me.streakBonus.toFixed(2)}
                </>
              )}
              </>)}
            </span>
          </div>
        )}
      </div>
    );
  }, [match, mine, still, landed, grow, slots, match.reconnecting]);

  return (
    // (A boss battle's reveal, the God King's move and his Last Stand among it, takes the battle's shared frame like every other screen of it
    // (bossFramed, game.ts): without it its columns had other sizes and the whole page moved as it came in. Eric, Dec 2.)
    <div class={pane ? "screen tb-one" : `screen game crowd${isCrowdFifty(match) ? " crowd-50" : ""}${bossFramed(match) ? " bf-frame" : ""}`} onClick={() => played && !stand && match.skipReveal()}>
      {hud}
      <div class={`board-area${stand && ts >= LAST_STAND.crashAt && ts < LAST_STAND.crashAt + 450 ? " ls-shake" : ""}`}>
        {/* (A boss battle has no line above its board: the dock says what's happening, and "N votes" is in it, Eric, Oct 24.) */}
        {!match.boss && (
          <div class="opening-name">
            <strong>{sideName(sideToMove(fen))}</strong>{voters !== 1 && ` · ${tx("crowd.votes", { n: voters })}`}
          </div>
        )}
        {/* Same row as the play screen (eval bar + board), so the board never moves or resizes between phases. */}
        <div class="board-row" data-tut="board">
        {bossSide}
        <EvalBar
          fen={stand ? fen : fenAfter}
          orientation={orientation === "white" ? "w" : "b"}
          evaluate={(f) => match.evaluate(f)}
          read={!!match.boss}
          override={plunge}
        />
        <Board fen={onBoard.fen} orientation={orientation} turn={view.turn} lastMove={onBoard.lastMove} decor={/* (The marks before the fire, and before the move until it's played; a Last Stand's undone move: as the state has them.) */ battleDecor(match.boss, { reveal: stand ? null : { move: mine.result.playedMove, fenBefore: fen, played } })} marks={stand && played && ts < LAST_STAND.crashAt ? { [mine.result.playedMove.slice(2, 4)]: "ls-blunder" } : undefined} premove={{ key: seatKey(match, board.id, team ?? sideToMove(fen)), side: team ?? sideToMove(fen), watch: true }}>
          {/* (Every boss on the side, each from his own part, as on the play screen: on a shared floor Hollow's dark stays on whoever moves next; Nov 21.) */}
          {match.boss?.powers && partsOf(match.boss).map((b) => <PowerBoard key={b.id} boss={b} orientation={orientation} fen={onBoard.fen} />)}
          {match.boss && <ItemBoard boss={match.boss} orientation={orientation} />}
          {!played && (
            <CrowdGhosts
              fen={fen}
              picks={ordered.slice(0, shown)}
              orientation={orientation}
              animate={animate}
              trail={trail}
              instant={new Set(ordered.slice(0, seen).map((g) => g.id))}
              chosen={landed ? mine.result.playedMove : null}
            />
          )}
          {boardClock}
          {godKing && t >= godKing.startAt - start && <KingSummon {...godKing} />}
          {command && t >= command.startAt - start && <KingCommand {...command} />}
          {stand && standMove && played && <LastStand side={sideToMove(fen)} orientation={orientation} fen={fen} move={standMove} startAt={start + playAt} boss={match.boss} quiet={!!match.party && layout.strip} />}
          {/* (The run's hearts beside the board on a computer stay through the reveal, as on the play and boss screens.) */}
        </Board>
        </div>
      </div>
      {match.boss ? dock : poll}
      {under}
    </div>
  );
}

const AUGMENTS: { choice: Augment; title: Key; step: number }[] = [
  { choice: "more", title: "crowd.moreTime", step: 1 },
  { choice: "same", title: "crowd.sameTime", step: 0 },
  { choice: "less", title: "crowd.lessTime", step: -1 },
];

/** The judge strikes this long after the screen opens (the cut's names: CUT_NAMES in settings.ts). */
const GAVEL_AT = CUT_NAMES.gavelAt;

/** A name's slab on the cut's pile: its height, and the gap between two in a row. */
const SLAB_H = 21;
const SLAB_GAP = 4;

/**
 * Where each name lies on the cut's pile, in a box w × h: rows from the bottom, laid like bricks (a full row, then one less, set half
 * a slab in), the last row centered; slabs as wide as fits (84 to 112 px) at as few a row as the box allows, down to 60 px (about 9
 * letters on a phone) before rows overlap. Only a box too short for the names even then overlaps the rows (each covers the top edge
 * of the one below: a pile seen from the front).
 */
function pileLayout(n: number, boxW: number, boxH: number) {
  const w = Math.min(boxW, 520);
  const width = (cols: number) => Math.min(112, (w - SLAB_GAP * (cols - 1)) / cols);
  const rowsFor = (cols: number) => {
    let rows = 0;
    for (let left = n; left > 0; rows++) left -= rows % 2 ? cols - 1 : cols;
    return rows;
  };
  const rise = SLAB_H + 2;
  const fits = (cols: number) => (rowsFor(cols) - 1) * rise + SLAB_H <= boxH;
  let cols = 2;
  while (width(cols + 1) >= 84) cols++;
  while (!fits(cols) && width(cols + 1) >= 60) cols++;
  const rows = rowsFor(cols);
  const step = fits(cols) ? rise : Math.max(10, (boxH - SLAB_H) / Math.max(1, rows - 1));
  const tw = width(cols);
  const spots: { x: number; y: number; rot: number }[] = [];
  let i = 0;
  for (let row = 0; i < n; row++) {
    const inRow = Math.min(row % 2 ? cols - 1 : cols, n - i);
    for (let k = 0; k < inRow; k++, i++) {
      // A little untidiness: up to 1.5° and 2 px, the same every time.
      const h = (i * 2654435761) >>> 0;
      spots.push({ x: boxW / 2 + (k - (inRow - 1) / 2) * (tw + SLAB_GAP) - tw / 2 + ((h % 5) - 2), y: boxH - SLAB_H - row * step, rot: (((h >>> 4) % 7) - 3) * 0.5 });
    }
  }
  // The cut's angle: each slab is cut from 85% down its left edge to 15% down its right.
  const angle = (-Math.atan2(0.7 * SLAB_H, tw) * 180) / Math.PI;
  // The one big stroke: corner to corner across the pile (at least as steep as the slabs' cut), a little past each end.
  const x0 = Math.min(...spots.map((s) => s.x));
  const x1 = Math.max(...spots.map((s) => s.x)) + tw;
  const y0 = Math.min(...spots.map((s) => s.y));
  const y1 = Math.max(...spots.map((s) => s.y)) + SLAB_H;
  const streak = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, len: Math.hypot(x1 - x0, y1 - y0) * 1.08, angle: Math.min(angle, (-Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI) };
  return { tw, spots, angle, streak };
}

/**
 * Who went out, as a pile (Eric, Dec 12): as each one's pawn fades, their name drops onto it in a small slab (yours gold), and once
 * all are down one slash cuts every name at once: the text turns red, the halves fall away to either side and fade. The box's size
 * is fixed by the screen from the first frame, so nothing around it moves. The timing is CSS's, from the screen's first frame
 * (CUT_NAMES); every name stays in the page for screen readers.
 */
function CutPile({ names, tl, tied }: { names: Standing[]; tl: ReturnType<typeof cutTimeline>; tied: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize((was) => (was && was.w === el.clientWidth && was.h === el.clientHeight ? was : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const p = size && names.length ? pileLayout(names.length, size.w, size.h) : null;
  return (
    <div class={`cut-pile${names.length ? " has-names" : ""}`} ref={box} role="list" aria-label={tx("crowd.knockedOut")}>
      {/* (Real numbers: ties at the line go through, so a cut can take nobody.) */}
      {!names.length && tied && <p class="muted small cut-tied">{tx("crowd.tied")}</p>}
      {p &&
        names.map((k, i) => {
          const s = p.spots[i]!;
          const name = k.isYou ? tx("match.you") : k.name;
          const face = (cls: string) => (
            <span class={`cut-tile ${cls}`} aria-hidden={cls !== "whole"}>
              <i class={`cut-dot ${k.team === "b" ? "b" : "w"}`} />
              <span>{name}</span>
            </span>
          );
          return (
            <div
              key={k.id}
              role="listitem"
              class={`cut-slab${k.isYou ? " you" : ""}`}
              style={`left:${s.x}px;top:${s.y}px;width:${p.tw}px;rotate:${s.rot}deg;--drop:${tl.drop(i)}ms;--cut:${p.angle}deg;z-index:${i + 1}`}
            >
              {face("whole")}
              {face("half a")}
              {face("half b")}
            </div>
          );
        })}
      {p && <div class="cut-streak" style={`left:${p.streak.cx - p.streak.len / 2}px;top:${p.streak.cy}px;width:${p.streak.len}px;rotate:${p.streak.angle}deg`} />}
    </div>
  );
}

/**
 * Crowd's cut, as a judgment: every player is a pawn in a grid (White's team on the left, Black's on the
 * right, everyone in a fixed seat; bots in random hats, you in yours), the judge, a gavel piece, swings down,
 * and the players cut fade out. Then: who went out, whether you're through, and if not, why (the breakdown).
 */
export function CrowdCut({
  match,
  stage,
  standings,
  knockedOut,
  youOut,
  until,
  augments,
  moveClock,
  nextBoards,
}: {
  match: GameView;
  stage: number;
  standings: Standing[];
  knockedOut: Standing[];
  youOut: boolean;
  until?: number;
  augments?: boolean;
  moveClock?: number;
  /** (The board the next stage plays on: the cut's move is the one before its move number.) */
  nextBoards?: BoardView[];
}) {
  const now = useFrameNow();
  const [why, setWhy] = useState(false);
  // The screen's clock is its CSS animations' (Dec 12: they start a frame or more after the first render): every animation made at
  // the first frame shares that start, and the gavel's taps, the drops, the slash and their sounds all count from it.
  const root = useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = useState<number | null>(null);
  useLayoutEffect(() => {
    const first = root.current?.getAnimations?.({ subtree: true })[0];
    if (!first) return setOrigin(performance.now());
    let live = true;
    first.ready.then(
      (a) => live && setOrigin(typeof a.startTime === "number" ? a.startTime : performance.now()),
      () => live && setOrigin(performance.now()),
    );
    return () => void (live = false);
  }, []);
  const t = origin === null ? 0 : performance.now() - origin;
  const slammed = t >= GAVEL_AT;
  const left = until ? Math.max(0, Math.ceil((until - now) / 1000)) : null;
  const aliveAfter = standings.filter((s) => !s.out).length - knockedOut.length;
  // The last cut: what comes next (team final, boss final or duel).
  const final = stage >= match.settings.knockoutsPerStage.length - 1;
  const next = finalKind(match.settings);
  const s = match.settings;
  const clock = moveClock ?? s.moveClockSeconds;
  const at = (step: number) => Math.max(s.clockRange[0], Math.min(s.clockRange[1], clock + step * s.clockStepSeconds));
  const cutNow = new Set(knockedOut.map((k) => k.id));
  const tl = useMemo(() => cutTimeline(knockedOut.length), [stage]);
  // Fixed seats: by team (White left, Black right), then by id.
  const seats = useMemo(() => {
    const byId = (a: Standing, b: Standing) => (a.id < b.id ? -1 : 1);
    const teams = standings.some((p) => p.team);
    if (!teams) return [...standings].sort(byId);
    const w = standings.filter((p) => p.team !== "b").sort(byId);
    const b = standings.filter((p) => p.team === "b").sort(byId);
    // Rows of ten: five of White's, then five of Black's.
    const out: Standing[] = [];
    for (let r = 0; r < Math.ceil(Math.max(w.length, b.length) / 5); r++) out.push(...w.slice(r * 5, r * 5 + 5), ...b.slice(r * 5, r * 5 + 5));
    return out;
  }, [stage]);
  // The names in the order they drop (each as its pawn fades): a side each in turn, in seat order.
  const pile = useMemo(() => {
    const going = seats.filter((p) => cutNow.has(p.id));
    const w = going.filter((p) => p.team !== "b");
    const b = going.filter((p) => p.team === "b");
    const out: Standing[] = [];
    for (let i = 0; i < Math.max(w.length, b.length); i++) out.push(...[w[i], b[i]].filter((p): p is Standing => !!p));
    return out;
  }, [stage]);
  const dropOf = useMemo(() => new Map(pile.map((p, i) => [p.id, tl.drop(i)])), [stage]);
  // The sounds, on the animations' clock: the gavel, a click as each name lands, the gavel again and the slash.
  useEffect(() => {
    if (origin === null) return;
    const c = CUT_NAMES;
    const at = (ms: number, sound: Parameters<typeof play>[0]) => setTimeout(() => play(sound), Math.max(0, origin + ms - performance.now()));
    const timers = [at(GAVEL_AT - c.gavelLead, "gavel")];
    if (pile.length) {
      pile.forEach((_, i) => timers.push(at(tl.drop(i) + c.dropMs * c.landAt, "move")));
      timers.push(at(tl.tap2 - c.gavelLead, "gavel"), at(tl.slash - c.slashLead, "gkSlash"));
    }
    return () => timers.forEach(clearTimeout);
  }, [origin]);
  // The second tap: the gavel lifts again (260 ms) and strikes on tap2.
  const retap = pile.length > 0 && t >= tl.tap2 - 260;
  // Your score and the line (the last player through) when you go out, for the breakdown.
  const me = standings.find((p) => p.isYou);
  // Online, once you're out you stay on this screen and see the later cuts too.
  const outBefore = !youOut && !!me?.out;
  // (50 v 50: the line is your team's, each side cut on its own.)
  const through = standings.filter((p) => !p.out && !cutNow.has(p.id) && (!me?.team || p.team === me.team));
  const line = through.length ? Math.min(...through.map((p) => p.points)) : 0;
  useEffect(() => {
    if (youOut && me) elimination.current = { stage, you: me.points, line, placement: match.placement, out: knockedOut.length, left: aliveAfter, lastCut: final };
  }, [stage]);
  // Who's really still in, both sides counted ("21 v 15 next"): ties at the line go through (Dec 21: it said "2 v 2" with 36 people in).
  const stillIn = sidesLeft(standings.filter((p) => !p.out && !cutNow.has(p.id)));
  // The 50 v 50 rework (C3): the size a cut keeps a side, and, out, the cut screen of the mockup crowd-cut:
  // your place and the gap to the last one through, why, who's still in and the stages to come, and at its foot Spectate and
  // Leave the match, side by side, always both (Eric, Nov 16).
  const cuts = s.crowdCuts;
  const keep = cuts?.length ? (cuts[Math.min(stage, cuts.length - 1)]?.keep ?? 1) : null;
  const outView = keep !== null && (youOut || outBefore);
  // (The cut came after Black's move, the next board's move number less one; after White's (a test's one-ply stages), that move.)
  const nextFen = nextBoards?.[0]?.fen.split(" ");
  const nextMove = Number(nextFen?.[5]) || null;
  const cutMove = nextMove ? (nextFen?.[1] === "b" ? nextMove : nextMove - 1) : null;
  return (
    <div
      ref={root}
      class={`screen crowd-cut judge${slammed ? " slammed" : ""}${retap ? " retap" : ""}${outView ? " out" : ""}`}
      style={`--slash:${tl.slash}ms`}
      onClick={() => !match.serverPaced && !augments && !why && match.continueFromBreak()}
    >
      <div class="cut-head">
        <span class="cut-badge" data-tut="cut">{tx("crowd.cut")}</span>
        <span data-tut="cut">
          {/* (Real numbers: ties at the line go through, so a cut can take fewer than usual, or nobody.) */}
          {knockedOut.length ? tx("crowd.outCount", { n: knockedOut.length }) : tx("crowd.nobodyOut")} ·{" "}
          {keep !== null ? tx("crowd.sizeNext", { sides: final ? tx("match.oneVOne") : stillIn }) : `${tx("crowd.leftCount", { n: aliveAfter })}${final ? ` · ${tx(next === "boss" ? "crowd.nextBoss" : next === "duel" ? "crowd.nextDuel" : "crowd.nextTeam")}` : ""}`}
        </span>
      </div>
      <div class="judge-stage">
        <GavelPiece slam={slammed} />
      </div>
      <div class="pawn-grid" data-tut="cut" role="img" aria-label={tx("crowd.cutLabel", { n: aliveAfter, cut: knockedOut.length })}>
        {seats.map((p) => {
          const side = p.team === "b" ? "b" : "w";
          const { look } = pawnLook(p);
          // (Going out: it glows until its turn, then fades as its name drops: --d, on the screen's clock.)
          const state = cutNow.has(p.id) ? (slammed ? " going cut-now" : " going doomed") : p.out ? " gone" : "";
          return (
            <span key={p.id} class={`grid-pawn${state}${p.isYou ? " you" : ""}`} style={cutNow.has(p.id) ? `--d:${dropOf.get(p.id)}ms` : undefined} title={p.isYou ? tx("match.you") : p.name}>
              <Avatar look={look} side={side} outlined="dark" />
            </span>
          );
        })}
      </div>
      {outView ? (
        <CutOut match={match} slammed={slammed} youOut={youOut} standings={standings} cutNow={cutNow} me={me} line={line} stage={stage} cutMove={cutMove} nextMove={nextMove} onWhy={() => setWhy(true)}>
          <CutPile names={pile} tl={tl} tied={slammed} />
        </CutOut>
      ) : (
        <>
          {/* (The verdict's line is there from the first frame, empty until the gavel lands: nothing under it moves.) */}
          <p class={`cut-verdict ${youOut || outBefore ? "out-msg" : "safe-msg"}`} style={slammed ? undefined : "visibility:hidden"}>
            {youOut
              ? tx("crowd.outPlace", { place: nth(match.placement ?? 0) })
              : outBefore
                ? tx("crowd.outEarlier", { place: nth(match.placement ?? 0) })
                : final
                ? next === "boss"
                  ? tx("crowd.faceBoss")
                  : next === "duel"
                    ? tx("crowd.inDuel")
                    : tx(next === "one" ? "crowd.madeOne" : "crowd.madeTeam")
                : keep !== null
                  ? tx("crowd.throughTo", { sides: stillIn })
                  : tx("crowd.through")}
          </p>
          {youOut && slammed && (
            <button
              type="button"
              class="btn btn-primary why-btn"
              onClick={(e) => {
                e.stopPropagation();
                setWhy(true);
              }}
            >
              {tx("crowd.whyCut")}
            </button>
          )}
          <CutPile names={pile} tl={tl} tied={slammed} />
          {/* Out, you stay here until the results: quick chat with your team (online). */}
          {slammed && (youOut || me?.out) && <ChatSection match={match} />}
          {/* Or go: your place stands (online, home; solo, your result now). */}
          {slammed && (youOut || me?.out) && match.exit === "leave" && (
            <button
              type="button"
              class="btn btn-secondary leave-match"
              onClick={(e) => {
                e.stopPropagation();
                exitMatch();
              }}
            >
              {tx("match.leaveMatch")}
            </button>
          )}
        </>
      )}
      {why && (
        <div onClick={(e) => e.stopPropagation()}>
          {/* (Out earlier: the breakdown of your own cut, as it was then.) */}
          <Breakdown
            moves={match.moves}
            you={outBefore ? elimination.current?.you : me?.points}
            line={outBefore ? elimination.current?.line : line}
            placement={match.placement}
            lastCut={outBefore ? elimination.current?.lastCut : final}
            onClose={() => setWhy(false)}
            dp={scoreDp(match.settings)}
          />
        </div>
      )}
      {augments && !youOut && !outBefore && (
        <>
          <h2 class="cut-vote-title">
            {tx("crowd.nextClock")}{" "}
            <span class="muted small">{match.serverPaced ? tx("crowd.majorityDecides") : tx("crowd.yourCall")}</span>
          </h2>
          <div class="augments" role="radiogroup" aria-label={tx("crowd.clockAugment")}>
            {AUGMENTS.map((a) => (
              <button
                type="button"
                role="radio"
                aria-checked={match.augmentVote === a.choice}
                key={a.choice}
                class={`augment augment-${a.choice}${match.augmentVote === a.choice ? " on" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  match.voteAugment(a.choice);
                }}
              >
                <span class="augment-icon" aria-hidden="true">
                  {a.step > 0 ? <Glyph id="hourglass" /> : a.step < 0 ? <Glyph id="bolt" /> : "＝"}
                </span>
                <strong>{tx(a.title)}</strong>
                <span class="augment-secs">{at(a.step)} s</span>
              </button>
            ))}
          </div>
        </>
      )}
      {left !== null && !outView && <p class={`small cut-timer ${match.reconnecting ? "link-down" : "muted"}`}>{match.reconnecting ? reconnecting() : tx("crowd.nextRoundIn", { s: left })}</p>}
      {/* The slash's damage pulse: once, red from the screen's edges. */}
      {pile.length > 0 && <div class="cut-pulse" aria-hidden="true" />}
    </div>
  );
}

/** The names on one side of the still-in box: the best first; the box shows as many as fit, the count in its title. */
const sideNames = (xs: readonly Standing[]) => [...xs].sort((a, b) => b.points - a.points).map((p) => (p.isYou ? tx("match.you") : p.name)).join(", ");

/**
 * The 50 v 50 rework's cut screen once you're out (C3; mockup crowd-cut, the design's rule 8): your place and the gap to the last
 * one through, "Why was I cut?", a fixed box of who's still in a side and the stages to come, and at its foot Spectate (watch to
 * the podium: the live board, who's left, the scores) and Leave the match, side by side, always both, in the same place every cut
 * (Eric, Nov 16: "make sure there's a spectate option"). Not tapping either spectates too, when the break ends. Everything has its
 * place from the screen's first frame: what the gavel decides fades in over boxes already there (nothing hidden, nothing shifts).
 */
function CutOut({
  match,
  slammed,
  youOut,
  standings,
  cutNow,
  me,
  line,
  stage,
  cutMove,
  nextMove,
  onWhy,
  children,
}: {
  match: GameView;
  slammed: boolean;
  youOut: boolean;
  standings: Standing[];
  cutNow: ReadonlySet<string>;
  me: Standing | undefined;
  line: number;
  stage: number;
  cutMove: number | null;
  nextMove: number | null;
  onWhy: () => void;
  /** The cut's pile of names (CutPile), under your place. */
  children?: ComponentChildren;
}) {
  const s = match.settings;
  const dp = scoreDp(s);
  const place = match.placement ?? 0;
  const still = standings.filter((p) => !p.out && !cutNow.has(p.id));
  const white = still.filter((p) => p.team !== "b");
  const black = still.filter((p) => p.team === "b");
  const size = Math.max(white.length, black.length);
  // (Ties at a line go through, so the sides can differ for a while: "50 v 48".)
  const sides = white.length === black.length ? tx("crowd.aSide", { n: size }) : sidesLeft(still);
  const ahead = nextMove ? stagesAhead(s, stage + 1, nextMove) : [];
  const gap = me ? Math.max(0, line - me.points) : 0;
  // (Out earlier: why you were cut then, from your own cut's numbers; after a reload they're gone, so the row greys.)
  const canWhy = youOut || !!elimination.current;
  const stop = (fn: () => void) => (e: Event) => {
    e.stopPropagation();
    fn();
  };
  return (
    <div class={`cut-outview${slammed ? " on" : ""}`}>
      <h2 class="co-title">
        {tx("crowd.outOf", { place: nth(place), of: match.totalPlayers })}
      </h2>
      <p class={`co-sub ${match.reconnecting ? "link-down" : "muted"}`}>
        {match.reconnecting
          ? reconnecting()
          : youOut
            ? tx("crowd.cutAtMove", { move: cutMove ?? "?", points: gap.toFixed(dp) })
            : tx(size ? "crowd.earlierStill" : "crowd.earlierWatch", { sides })}
      </p>
      {children}
      <button type="button" class="co-why" disabled={!canWhy} onClick={stop(onWhy)}>
        <strong>{tx("crowd.whyCut")}</strong>
        <span class="muted">{tx("crowd.breakdown")}</span>
      </button>
      <div class="co-still" aria-label={tx("crowd.stillIn")}>
        <p class="co-still-line">
          <strong>{tx("crowd.stillInSides", { sides })}</strong> <span class="muted">{stagesLine(ahead, sidesLeft(still))}</span>
        </p>
        <div class="co-sides">
          {(
            [
              ["match.white", white],
              ["match.black", black],
            ] as const
          ).map(([side, xs]) => (
            <div class="co-side" key={side}>
              <span class="co-side-name">
                {tx(side)} <span class="muted">· {xs.length}</span>
              </span>
              <span class="co-names muted">{sideNames(xs)}</span>
            </div>
          ))}
        </div>
      </div>
      {/* (Chat with your team is a tab of the scoreboard while you spectate.) */}
      <div class="co-foot">
        <div class="co-buttons">
          <button type="button" class={`btn btn-primary co-spectate${match.spectateAsked ? " on" : ""}`} disabled={!match.spectate} onClick={stop(() => match.spectate?.())}>
            <span class="co-btn-main">{tx("crowd.spectate")}</span>
            <span class="co-btn-sub">{match.spectateAsked ? tx("crowd.fromNextMove") : tx("crowd.watchToPodium")}</span>
          </button>
          <button type="button" class="btn btn-secondary co-leave" disabled={!match.exit} onClick={stop(exitMatch)}>
            <span class="co-btn-main">{tx("match.leaveMatch")}</span>
            <span class="co-btn-sub">{tx("crowd.placeStands")}</span>
          </button>
        </div>
        <p class="co-note muted small">{rich("crowd.watchNote", { gear: <Glyph id="gear" label={tx("crowd.theGear")} /> })}</p>
      </div>
    </div>
  );
}
