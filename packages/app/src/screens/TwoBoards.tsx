import { t as say } from "../i18n/index.ts";
import { bossIn } from "../boss-words.ts";
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BossDock, BrainDebug, DockClock, EngineMove, UltimateTest, WinForm, type BossDockProps } from "../components/BossDock.tsx";
import { sideReach } from "../components/BossCharacter.tsx";
import { MatchChallenges } from "../components/MatchChallenges.tsx";
import { COMPUTER_LAYOUT, GAME_MENU, MatchMenu, type MatchExit } from "../components/MatchMenu.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { twoBoardSizes, type TwoBoardSizes } from "../characters/two-boards-size.ts";
import { useRedrawOn } from "../hooks.ts";
import { PlayedIn, playedMatch } from "../board/played.ts";
import { PaneProvider, type Pane } from "../pane.ts";
import { play } from "../sound.ts";
import { theChampion } from "../champion-on.ts";
import type { GameView } from "../game.ts";
import { TWO_BOARD_LINES as L } from "../two-boards-lines.ts";
import { pairPhase, type TwoBoardMatch } from "../two-boards.ts";
import { sameGameXp } from "../xp.ts";
import { ResultsScreen } from "./Results.tsx";
import "./two-boards.css";

/**
 * The two-board match's screen (docs/areas/two-boards.md): a normal minion's fight with a second board (Eric, Dec 22). Each board is drawn
 * by the fight's own screens (`draw`: App.tsx renderPhase), inside a Pane (pane.ts): the boss's bar over it, his figure by its left
 * corner, the row under it with its line and its move arrows, and the moves on a computer. What a match has once is drawn here: the line
 * at the top with your one clock, the challenges and the gear, and your pawn and the God King under the boards at the right. The figures
 * are as big as in a fight of one board and the boards take the room left (characters/two-boards-size.ts). Side by side on a computer,
 * stacked on a phone.
 *
 * The God King's board pick: once his command is picked from his menu, the boards he can act on glow and their rows ask for one; a tap on
 * a glowing board sends him there, a tap anywhere else drops the pick (the charge kept).
 */
export function TwoBoardsScreen({ tb, draw, exit, onLeave }: { tb: TwoBoardMatch; draw: (game: GameView) => ComponentChildren; exit: () => MatchExit | null; onLeave: () => void }) {
  const [, bump] = useState(0);
  const redraw = useCallback(() => bump((n) => n + 1), []);
  useRedrawOn(tb);
  // (A turn's clock that starts later, or a strike ending, changes who waits: drawn again a few times a second while the match is on.)
  useEffect(() => {
    if (tb.over) return;
    const t = setInterval(redraw, 250);
    return () => clearInterval(t);
  }, [tb, tb.over]);
  const games = tb.boards.map((b) => b.view!).filter(Boolean);
  const size = useSizes(games);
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
  // What each board's screen asks of the one God King: his command there, his leap, his fall, your power-ups.
  const asks = useRef<(BossDockProps | null)[]>([]);
  useEffect(() => void (asks.current = []), [tb.round]);
  // (Fallen on one board, he's fallen for the match: that board's game, whose power-ups he left you.)
  const fell = games.findIndex((g) => !!g.boss?.lastStand);
  const base = games[Math.max(0, fell)];
  const dockMatch = useMemo(() => (base ? dockView(tb, base) : null), [tb, tb.round, base]);
  // (The admins' 🐟 plays on a board that waits for you, the left one first; their 🏆 wins both.)
  const waits = games.findIndex((_, i) => tb.waiting(i));
  const live = waits >= 0 ? waits : Math.max(0, tb.outcomes.indexOf(null));
  const tools = useMemo(() => (games[live] ? toolsView(tb, games[live]) : undefined), [tb, tb.round, games[live]]);
  if (tb.over && tb.result) return <PairResults tb={tb} games={games} onLeave={onLeave} />;
  const now = Date.now();
  const acting = asks.current.find((a) => a && (a.command || a.away || a.leaping || a.king)) ?? asks.current[Math.max(0, fell)];
  return (
    <div class={`screen game tb-screen${size.side ? " tb-side" : ""}${size.over ? " tb-over" : ""}`} data-round={tb.round} style={{ "--tb-size": `${size.board}px`, "--tb-who": `${size.who}px`, "--tb-strip": `${size.strip}px`, "--tb-list": `${size.list}px`, "--tb-say": `${size.say}px`, "--cap-line": `${size.cap}px` }}>
      <div class="tb-top">
        {/* (Its place kept while the clock hasn't started, so nothing in the line moves.) */}
        <span class="tb-clock">{dockMatch && <DockClock match={dockMatch} boss={dockMatch.boss} run={tb.clockRun()} />}</span>
        {tb.challenges && <MatchChallenges key={tb.round} tracker={tb.challenges} ready={games.some((_, i) => tb.waiting(i, now))} />}
        {/* (The admins' testing buttons in the top line, before the gear, as in a fight of one board: BossTools in Hud.tsx. A phone's too, at the
            line's left end: by your pawn the God King's words would cover them.) */}
        {tools && (
          <span class="match-tools">
            <BrainDebug match={tools} hidden />
            <UltimateTest match={tools} icon />
            <EngineMove match={tools} icon />
            <WinForm match={tools} icon />
          </span>
        )}
        <MatchMenu exit={exit()} crowd />
      </div>
      <div class="tb-boards">
        {games.map((g, i) => (
          <BoardPane key={`${tb.round}:${i}`} tb={tb} i={i} game={g} size={size} asks={asks} redraw={redraw} draw={draw} />
        ))}
      </div>
      {dockMatch && (
        <BossDock
          match={dockMatch}
          figures={size.k}
          side={dockMatch.boss?.crowdSide ?? "w"}
          canCall={!tb.result && tb.kingReady(false, now)}
          status={null}
          command={acting?.command}
          away={acting?.away}
          leaping={acting?.leaping}
          king={acting?.king}
          fallen={acting?.fallen}
          powerUp={fell >= 0 ? asks.current[fell]?.powerUp : undefined}
        />
      )}
    </div>
  );
}

/** One board, drawn by the fight's own screens in its pane, with the God King's pick over it while he can act there. */
function BoardPane({ tb, i, game, size, asks, redraw, draw }: { tb: TwoBoardMatch; i: number; game: GameView; size: TwoBoardSizes; asks: { current: (BossDockProps | null)[] }; redraw: () => void; draw: (game: GameView) => ComponentChildren }) {
  const now = Date.now();
  const pick = tb.pick;
  const glow = !!pick && tb.canTakeKing(i, pick.strike, now);
  const outcome = tb.outcomes[i];
  const run = tb.clockRun();
  const last = useRef("");
  const dock = useCallback(
    (p: BossDockProps) => {
      asks.current[i] = p;
      // (The boards draw many times a second: the figures under them again only when what's asked of them changes.)
      const key = JSON.stringify([p.command, p.away, p.leaping, p.fallen, !!p.king, p.powerUp]);
      if (key === last.current) return;
      last.current = key;
      redraw();
    },
    [i],
  );
  const hold = !!pick || !!outcome || (!!run && tb.bankLeft(now) <= 0);
  const ask = glow ? (pick!.strike ? L.pickStrike : L.pickMove) : outcome === "won" ? L.wonMark : null;
  const pane = useMemo<Pane>(() => ({ i, clock: run, total: tb.bankSeconds * 1000, hold, ask, dock }), [i, run, hold, ask, dock, tb]);
  // (A board won first stays as its last move left it while you finish the other: never its own result page.)
  const shown = useRef(game.phase);
  if (game.phase.kind !== "results") shown.current = game.phase;
  // (Nor a way out of its own, the loading card's Leave: the gear's Resign leaves the match, both boards of it.)
  const drawn = useMemo(() => viewOf(game, (k) => (k === "phase" ? { v: shown.current } : k === "exit" ? { v: null } : null)), [game]);
  const boss = game.boss;
  const reach = boss ? sideReach(boss.name) : null;
  // (His feet: his drawing 12 px off the board, as in a fight of one board; BossCharacter.tsx fitSides sets the same there.)
  const place = reach ? { "--side-s": size.s, "--side-d": `${12 + reach.right * size.s}px`, "--side-lift": "0px", "--tb-head": `${reach.up * size.s}px` } : {};
  return (
    <div class={`tb-pane${glow ? " tb-glow" : ""}${outcome ? ` tb-${outcome}` : ""}`} data-board={i} style={place}>
      <PaneProvider value={pane}>{draw(drawn)}</PaneProvider>
      {glow && (
        <button
          type="button"
          class="tb-pick"
          aria-label={say(pick!.strike ? "boss.kingStrikeOn" : "boss.kingMoveOn", { name: theChampion(), n: i + 1 })}
          onClick={() => {
            play("menuSelect");
            tb.pickBoard(i);
          }}
        />
      )}
    </div>
  );
}

/** The sizes for this window (characters/two-boards-size.ts), again whenever it changes. */
function useSizes(games: readonly GameView[]): TwoBoardSizes {
  const computer = useMedia(COMPUTER_LAYOUT);
  const reach = Math.max(0, ...games.map((g) => (g.boss ? sideReach(g.boss.name) : null)).map((r) => (r ? r.left + r.right : 0))) || 40;
  const menu = useMedia(GAME_MENU);
  // (The screen's height, `--app-h`: a tablet across is laid out shorter than its window. The window's until the screen is there.)
  const measure = () => ({ w: innerWidth, h: document.querySelector<HTMLElement>(".tb-screen")?.offsetHeight ?? innerHeight });
  const [win, setWin] = useState(measure);
  useLayoutEffect(() => {
    const again = () => setWin((was) => ((n) => (n.w === was.w && n.h === was.h ? was : n))(measure()));
    again();
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
  }, []);
  const size = useMemo(() => twoBoardSizes({ ...win, computer, menu }, reach), [win, computer, menu, reach]);
  // (The side menu's labels are this screen's to say: FrontMenu.tsx useMenuLabels leaves them to it.)
  useLayoutEffect(() => void document.querySelector(".gm-frame")?.classList.toggle("gm-labels", size.labels), [size.labels]);
  return size;
}

/**
 * The result: the fight's own result page (ResultsScreen) over the board that ended the match, with both minions and the match's own line.
 */
function PairResults({ tb, games, onLeave }: { tb: TwoBoardMatch; games: GameView[]; onLeave: () => void }) {
  const r = tb.result!;
  const game = games[tb.last] ?? games[0]!;
  const view = useMemo(() => {
    const v = resultView(tb, game);
    // (One game on the server for both boards: its XP and coins are the page's.)
    sameGameXp(v, tb.soloGame);
    return v;
  }, [tb, tb.round, game]);
  const lost = r.board !== null ? games[r.board]?.boss?.name : undefined;
  const name = lost ? bossIn(lost, true) : "";
  const line = r.won ? L.resultWon : r.end === "time" ? L.resultTime : r.end === "left" ? L.resultLeft : r.end === "draw" ? L.resultDraw : L.resultLost(name);
  return (
    <PlayedIn value={playedMatch(game)}>
      <ResultsScreen
        match={view}
        placement={1}
        winner=""
        pair={{ line, names: games.map((g) => g.boss?.name ?? "") }}
        onAgain={tb.options.again === false ? undefined : () => tb.again()}
        onHome={onLeave}
        homeText={say(tb.options.backText ?? "common.back")}
      />
    </PlayedIn>
  );
}

/** `game` with `over`'s parts in its place: every other read is the game's own, its methods called on it. */
function viewOf(game: GameView, over: (k: string | symbol) => { v: unknown } | null): GameView {
  return new Proxy(game, {
    get(t, k) {
      const o = over(k);
      if (o) return o.v;
      const v = Reflect.get(t, k, t);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
}

/** The deciding board's game as the result page reads it: over, with the match's result, whichever board or clock ended it, and every board's moves. */
function resultView(tb: TwoBoardMatch, game: GameView): GameView {
  const phase = pairPhase(tb.result!);
  return viewOf(game, (k) => (k === "phase" ? { v: phase } : null));
}

/** The admins' testing buttons' view of the match: a board's game, its 🏆 the match's. */
function toolsView(tb: TwoBoardMatch, game: GameView): GameView {
  return viewOf(game, (k) => (k === "winForm" ? { v: () => tb.winAll() } : k === "winFormArmed" ? { v: tb.winArmed } : null));
}

/**
 * The dock's view of the match: a board's game, with the match's shared parts in its place: the God King's call asks which board
 * (TwoBoardMatch.callKing), his crowns are the pool, he's never "called already" (each board knows its own: canTakeKing), his Strike row
 * is greyed ("Already struck.") only when no board can take a strike (the boss's `staggerNext` stands for that), and the clock's
 * increment is the match's (its "+10").
 */
function dockView(tb: TwoBoardMatch, game: GameView): GameView {
  return viewOf(game, (k) => {
    if (k === "callKing") return { v: (strike?: boolean) => tb.callKing(!!strike) };
    if (k === "kingCalled") return { v: false };
    if (k === "boss") return game.boss ? { v: { ...game.boss, kingCharges: tb.kingCharges, staggerNext: !tb.kingReady(true) } } : null;
    if (k === "settings") return { v: { ...game.settings, bossClock: true, timeIncrementSeconds: tb.incrementSeconds } };
    return null;
  });
}
