import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { applyMove, toSan } from "@chessroyale/chess";
import { Board } from "../components/Board.tsx";
import { BossDock, Dots } from "../components/BossDock.tsx";
import { BossFace } from "../components/BossCharacter.tsx";
import { seatKey } from "../board/yours.ts";
import { useBossLayout } from "../components/MovePanel.tsx";
import { play } from "../sound.ts";
import type { BossView, GameView } from "../game.ts";
import { TWO_BOARD_LINES as L } from "../two-boards-lines.ts";
import type { TwoBoardMatch } from "../two-boards.ts";
import "./two-boards.css";

/**
 * The two-board match's screen (Eric, Dec 17; docs/areas/two-boards.md): the boards stacked, top and bottom, on a phone and a computer
 * alike, each with its boss's small portrait, name and state at its left; under them the boss battle's dock, as in every boss battle
 * (your pawn, your clock, the God King and his menu). There's no boss bar: each board shows its own boss. The boards take the room
 * between the top line and the dock (docs/decisions/2026-12-17-two-boards.md, call 1: on a phone that's the bar's room and the dock's
 * spare height too, so a square is 25 px on a 360 x 640 phone, 36 px on a 390 x 844 one), sized from that room as it changes.
 *
 * His board pick: once his command is picked from his menu, the boards he can act on glow and the dock asks for one; a tap on a glowing
 * board sends him there, a tap anywhere else drops the pick (the charge kept).
 */
export function TwoBoardsScreen({ tb, onLeave }: { tb: TwoBoardMatch; onLeave: () => void }) {
  const [, bump] = useState(0);
  useEffect(() => tb.subscribe(() => bump((n) => n + 1)), [tb]);
  // (A turn's clock that starts later, or a strike ending, changes who waits: drawn again a few times a second while the match is on.)
  useEffect(() => {
    if (tb.result) return;
    const t = setInterval(() => bump((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [tb, !!tb.result]);
  const size = useBoardSize();
  const layout = useBossLayout();
  const now = Date.now();
  const games = tb.boards.map((b) => b.view!).filter(Boolean);
  // (The dock reads the first board's game, with the match's shared parts in its place: callKing asks which board, the charges are the
  // pool, the clock's increment is the match's. One per round, so the dock's own memory (its clock, your pawn's hop) starts afresh.)
  const dockMatch = useMemo(() => (games[0] ? dockView(tb, games[0]) : null), [tb, tb.round, games[0]]);
  const picking = !!tb.pick;
  // (A tap anywhere but a glowing board drops the pick: on the next press, so the menu's own tap that made it never drops it.)
  useEffect(() => {
    if (!picking) return;
    const drop = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.(".tb-pick")) return;
      tb.cancelPick();
    };
    window.addEventListener("pointerdown", drop, true);
    return () => window.removeEventListener("pointerdown", drop, true);
  }, [picking, tb]);
  const waiting = tb.boards.map((_, i) => tb.waiting(i, now));
  const side = games[0]?.boss?.crowdSide ?? "w";
  const status = dockLine(tb, games, waiting);
  return (
    <div class={`screen tb-screen${picking ? " tb-picking" : ""}`} data-round={tb.round} style={{ "--tb-size": `${size.px}px` }}>
      <TopLine tb={tb} />
      <div class="tb-boards" ref={size.ref}>
        {games.map((g, i) => (
          <BoardRow key={`${tb.round}:${i}`} tb={tb} i={i} game={g} size={size.px} waiting={waiting[i]!} />
        ))}
      </div>
      <div class="tb-dock">
        {dockMatch && (
          <BossDock
            match={dockMatch}
            side={side}
            canCall={!tb.result && tb.kingReady(false, now)}
            clock={tb.result ? undefined : tb.clockRun()}
            status={<span class={`dock-line${picking ? " tb-ask" : ""}`}>{status}</span>}
            // (A phone's strip, as in Boss alone, so your pawn stands beside the God King; it holds no move list: which board's would it be?)
            panel={layout.strip ? <span class="tb-panel" /> : undefined}
          />
        )}
      </div>
      {tb.result && <ResultCard tb={tb} onLeave={onLeave} />}
    </div>
  );
}

/** The dock's line: the God King's question while you pick, else whose move it is. */
function dockLine(tb: TwoBoardMatch, games: GameView[], waiting: boolean[]) {
  if (tb.pick) return <strong>{tb.pick.strike ? L.pickStrike : L.pickMove}</strong>;
  const mine = waiting.flatMap((w, i) => (w ? [i] : []));
  if (mine.length === 2) return <strong>{L.bothBoards}</strong>;
  if (mine.length === 1) return <strong>{L.oneBoard(mine[0]!)}</strong>;
  // (A board not waiting and not over: its boss is thinking, or your move there is going in.)
  const thinking = games.flatMap((g, i) => (!tb.outcomes[i] && !waiting[i] && g.phase.kind !== "loading" && !(g.phase.kind === "boss" && g.phase.intro) ? [g] : []));
  if (thinking.length === 2) return (<><Dots /> <strong>{L.bothThinking}</strong></>);
  if (thinking.length === 1) return (<><Dots /> <strong>{L.oneThinking(thinking[0]!.boss?.name ?? "The boss")}</strong></>);
  return games.some((g) => g.phase.kind === "loading" || (g.phase.kind === "boss" && g.phase.intro)) ? <strong>{L.starting}</strong> : null;
}

/** The top line: the title, and Leave (a second tap within 3 s leaves: the match is lost). */
function TopLine({ tb }: { tb: TwoBoardMatch }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 3000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <div class="tb-top">
      <strong class="tb-title">{L.title}</strong>
      <button
        type="button"
        class={`btn btn-small tb-leave${sure ? " sure" : ""}`}
        disabled={!!tb.result}
        onClick={() => {
          if (!sure) return setSure(true);
          setSure(false);
          tb.leave();
        }}
      >
        {sure ? L.leaveSure : L.leave}
      </button>
    </div>
  );
}

/** The boards' side (px, a whole number of eighths): the most two stacked boards and their portraits' column fit in the room. */
function useBoardSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const s = getComputedStyle(el);
      const gap = parseFloat(s.rowGap) || 0;
      const who = parseFloat(s.getPropertyValue("--tb-who")) || 0;
      const room = Math.min((el.clientHeight - gap) / 2, el.clientWidth - who);
      setPx(Math.max(64, Math.floor(room / 8) * 8));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, px };
}

/** What board `game` shows now: its position, its last move, whether it takes your move, and the moves it takes. */
function boardShown(game: GameView, now: number) {
  const p = game.phase;
  const boss = game.boss;
  if (p.kind === "play") return { fen: p.board.fen, last: p.board.lastMove, live: now >= p.startsAt, note: null as string | null };
  if (p.kind === "scoring") return { fen: p.move ? applyMove(p.board.fen, p.move) : p.board.fen, last: p.move ?? p.board.lastMove, live: false, note: null };
  if (p.kind === "reveal") {
    const m = p.mine;
    // (His Last Stand took your move back: the position before it. His move: played.)
    if (m.lastStand) return { fen: m.fenBefore, last: p.board.lastMove, live: false, note: L.kingSaves };
    const played = m.result.playedMove;
    return { fen: played ? applyMove(m.fenBefore, played) : m.fenBefore, last: played ?? p.board.lastMove, live: false, note: m.king && played ? L.kingPlays(toSan(m.fenBefore, played)) : null };
  }
  const b: BossView | null = p.kind === "boss" ? p.boss : boss;
  return { fen: b?.board.fen ?? "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", last: b?.board.lastMove ?? null, live: false, note: null };
}

/** One board, its boss's portrait, name and state at its left. */
function BoardRow({ tb, i, game, size, waiting }: { tb: TwoBoardMatch; i: number; game: GameView; size: number; waiting: boolean }) {
  const now = Date.now();
  const boss = game.phase.kind === "boss" ? game.phase.boss : game.boss;
  const side = boss?.crowdSide ?? "w";
  const shown = boardShown(game, now);
  const outcome = tb.outcomes[i];
  const glow = !!tb.pick && tb.canTakeKing(i, tb.pick.strike, now);
  // (The moves the board takes: a boss's power may limit them, as in his own battle: the runner's crowdAllowed.)
  const moves = waiting ? ((game as { runner?: { crowdAllowed(): readonly string[] | null } }).runner?.crowdAllowed() ?? undefined) : undefined;
  const state = outcome ? L[outcome] : waiting ? L.yourMove : game.phase.kind === "boss" && !game.phase.intro ? L.thinking : "";
  const boardId = game.phase.kind === "play" ? game.phase.board.id : 0;
  return (
    <div class={`tb-row${glow ? " tb-glow" : ""}${outcome ? ` tb-${outcome}` : ""}${waiting ? " tb-waiting" : ""}`} data-board={i}>
      <div class="tb-who">
        {boss && <BossFace boss={boss} class="tb-face" live />}
        <strong class="tb-name">{boss?.name ?? ""}</strong>
        <span class="tb-state">{state}</span>
      </div>
      <div class="tb-board" style={{ width: `${size}px`, height: `${size}px` }}>
        <Board
          fen={shown.fen}
          orientation={side === "w" ? "white" : "black"}
          lastMove={shown.last}
          // (Not once your clock reads 0, in the moment before its timer ends the match: a move then loses on time all the same.)
          interactive={waiting && shown.live && !tb.pick && tb.bankLeft(now) > 0}
          moves={moves}
          onMove={(uci) => game.submit(uci)}
          premove={{ key: seatKey(game, boardId, side), side, watch: !!tb.pick || !!outcome }}
          animate
        >
          {outcome === "won" && <div class="tb-mark">{L.wonMark}</div>}
          {shown.note && <div class="tb-note">{shown.note}</div>}
          {glow && (
            <button
              type="button"
              class="tb-pick"
              aria-label={`Play the God King's ${tb.pick?.strike ? "strike" : "move"} on board ${i + 1}`}
              onClick={() => {
                play("menuSelect");
                tb.pickBoard(i);
              }}
            />
          )}
        </Board>
      </div>
    </div>
  );
}

/** The result, over the boards: what happened, Try again and Back. */
function ResultCard({ tb, onLeave }: { tb: TwoBoardMatch; onLeave: () => void }) {
  const r = tb.result!;
  const name = r.board !== null ? (tb.boards[r.board]?.view?.boss?.name ?? "The boss") : "";
  const line = r.won ? L.resultWon : r.end === "time" ? L.resultTime : r.end === "left" ? L.resultLeft : r.end === "draw" ? L.resultDraw(name) : L.resultLost(name);
  return (
    <div class={`tb-result${r.won ? " won" : " lost"}`} role="alert">
      <strong class="tb-result-line">{line}</strong>
      <div class="tb-result-buttons">
        <button type="button" class="btn btn-primary" onClick={() => tb.again()}>
          {L.again}
        </button>
        <button type="button" class="btn btn-secondary" onClick={onLeave}>
          {L.back}
        </button>
      </div>
    </div>
  );
}

/**
 * The dock's view of the match: the first board's game, with the match's shared parts in its place (a Proxy, so every other read is the
 * game's own, its methods called on it): the God King's call asks which board (TwoBoardMatch.callKing), his crowns are the pool, he's
 * never "called already" (each board knows its own: canTakeKing), his Strike row is greyed ("Already struck.") only when no board can
 * take a strike (the boss's `staggerNext` stands for that), and the clock's increment is the match's (its "+10").
 */
function dockView(tb: TwoBoardMatch, game: GameView): GameView {
  return new Proxy(game, {
    get(t, k) {
      if (k === "callKing") return (strike?: boolean) => tb.callKing(!!strike);
      if (k === "kingCalled") return false;
      if (k === "boss") {
        const b = t.boss;
        return b ? { ...b, kingCharges: tb.kingCharges, staggerNext: !tb.kingReady(true) } : b;
      }
      if (k === "settings") return { ...t.settings, bossClock: true, timeIncrementSeconds: tb.incrementSeconds };
      const v = Reflect.get(t, k, t);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
}
