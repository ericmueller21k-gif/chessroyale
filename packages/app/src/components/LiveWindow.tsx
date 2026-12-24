import { t } from "../i18n/index.ts";
import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { bossThreat } from "@chessroyale/core";
import { useLive, type LiveCounts } from "../live.ts";
import { loadReplays, replayAt, replayView, type ReplayFile } from "../bot-replays.ts";
import { Board } from "./Board.tsx";
import { WEEKLY_CUP, type CupFeatured } from "@chessroyale/core";
import { currentEvent, eventsQuiet, fetchFeatured, scoreText, useEvents } from "../events.ts";
import { Skulls } from "./Glyph.tsx";
import { rich } from "../i18n/rich.ts";

/** The Weekly Cup's board 1 while an event runs (asked every WEEKLY_CUP.pollLiveMs; null otherwise). */
function useCupBoard(): CupFeatured | null {
  // (Not in other tests' browsers: events.ts eventsQuiet.)
  const running = currentEvent(useEvents())?.status === "running" && !eventsQuiet();
  const [board, setBoard] = useState<CupFeatured | null>(null);
  useEffect(() => {
    if (!running) {
      setBoard(null);
      return;
    }
    let on = true;
    const ask = () =>
      void fetchFeatured()
        .then((b) => on && setBoard(b))
        .catch(() => undefined);
    ask();
    const t = setInterval(ask, WEEKLY_CUP.pollLiveMs);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [running]);
  return board;
}

/**
 * The computer's live window, at the top of the home's play column (Eric, Oct 9; DECISIONS.md, "The live window"): a
 * real match when one is running (its board and the crowd's votes, from the live line the home already polls), else a
 * bot match played back from a recording, labeled "Bot match", on a cycle set by the clock so everyone sees the same
 * moment. No engine, nothing per frame: it redraws when the shown move changes. Silent (Eric, Oct 12): its moves and
 * captures never make a sound, whatever the sound setting. Mounted only on a computer (LIVE_WINDOW_MEDIA).
 */
export function LiveWindow() {
  const live = useLive();
  const real = live?.featured ?? null;
  const [file, setFile] = useState<ReplayFile | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let on = true;
    void loadReplays().then((f) => on && setFile(f));
    // (Back to the tab: straight to the moment it's at now.)
    const back = () => document.visibilityState === "visible" && setNow(Date.now());
    document.addEventListener("visibilitychange", back);
    return () => {
      on = false;
      document.removeEventListener("visibilitychange", back);
    };
  }, []);
  const cup = useCupBoard();
  const moment = !real && file ? replayAt(file, now) : null;
  // One timer, to the next change of move (about every 6-9 s).
  useEffect(() => {
    if (!moment) return;
    const t = setTimeout(() => setNow(Date.now()), Math.max(50, moment.until - Date.now() + 20));
    return () => clearTimeout(t);
  }, [moment?.until]);
  // The Weekly Cup (Eric, Dec 3: "Games here are always shown on the 'games being played' main screen with the final game always
  // showcased there"; docs/areas/events.md): while an event runs, the window features its board 1, and in the last round the final.
  if (cup)
    return (
      <LiveFrame
        real
        label={t("home.liveMatch")}
        tag={
          <>
            <span class="fd-dot" /> {t("home.live")}
          </>
        }
        mode={`${t("events.name")} · ${cup.final ? t("home.finalRound") : t("home.roundOf", { n: cup.round, of: cup.rounds })}`}
        meta={[t("home.board1"), cup.ply ? t("home.move", { n: Math.ceil(cup.ply / 2) }) : null].filter(Boolean).join(" · ")}
        boardKey={cup.code}
        fen={cup.fen}
        lastMove={cup.lastMove}
        line={
          <>
            {t("home.versus", { white: `${cup.white.name} (${scoreText(cup.white.points)})`, black: `${cup.black.name} (${scoreText(cup.black.points)})` })}
            {cup.result ? ` · ${cup.result === "1/2-1/2" ? "½-½" : cup.result}` : ""}
          </>
        }
      />
    );
  if (real) return <LiveFrame {...realFrame(real)} />;
  if (!file || !moment) return <section class="fd-livewin empty" aria-hidden="true" />;
  const r = file.replays[moment.replay]!;
  const v = replayView(r, moment.ply);
  const meta = v.end ? t("home.finalResult") : moment.ply < 0 ? t("home.botCount", { n: r.names.length }) : t("home.moveLeft", { n: Math.ceil(v.ply / 2), left: v.alive });
  const line = v.end ? (
    <>{rich("home.winnerFirst", { name: <strong>{v.end.top[0]}</strong> }, { result: t(v.end.winner ? (v.end.winner === "w" ? "home.whiteWins" : "home.blackWins") : "home.aDraw") })}</>
  ) : moment.ply < 0 ? (
    t("home.newMatch")
  ) : v.final ? (
    <>{rich("home.finalPlays", { move: <strong>{v.votes[0]?.[0]}</strong> }, { name: v.name ?? "" })}</>
  ) : (
    <Votes white={v.side !== "b"} votes={v.votes} />
  );
  return <LiveFrame real={false} label={t("home.botMatchLabel")} tag={t("home.botMatch")} mode={t("home.crowdMatch")} meta={meta} boardKey={r.id} fen={v.fen} lastMove={v.lastMove} line={line} />;
}

/**
 * The window itself, one shape for a recording and a real match, so a live match replacing the recording (or the other way)
 * changes what's in it and never rebuilds the window or its board's box (Nov 18: the box was gone for a moment as it swapped,
 * read as null by home-ranked.spec on main).
 */
function LiveFrame({ real, label, tag, mode, meta, boardKey, fen, lastMove, line }: { real: boolean; label: string; tag: ComponentChildren; mode: ComponentChildren; meta: string; boardKey?: string; fen: string; lastMove?: string | null; line: ComponentChildren }) {
  return (
    <section class={`fd-livewin${real ? " real" : ""}`} aria-label={label}>
      <header class="fd-livewin-head">
        <span class={`fd-livewin-tag${real ? " live" : ""}`}>{tag}</span>
        <span class="fd-livewin-mode">{mode}</span>
        <span class="fd-livewin-meta">{meta}</span>
      </header>
      <div class="fd-livewin-board">
        <div class="fd-livewin-sq">
          <Board key={boardKey} fen={fen} lastMove={lastMove} orientation="white" small silent />
        </div>
      </div>
      <p class="fd-livewin-line">{line}</p>
    </section>
  );
}

/** A real match, for the window: its board and the crowd's votes on the move just played (no names), and no "Bot match" label. */
function realFrame(match: NonNullable<LiveCounts["featured"]>): Parameters<typeof LiveFrame>[0] {
  const b = match.board;
  // (The side that just moved: the one not to move now.)
  const white = b.fen.split(" ")[1] !== "w";
  const mode = match.mode === "boss" ? (
    <>
      {t("home.bossBattle")}
      {match.bossElo ? (
        <>
          {" · "}
          <Skulls n={bossThreat(match.bossElo)} />
        </>
      ) : null}
    </>
  ) : (
    t("home.crowdMatch")
  );
  const meta = [b.ply ? t("home.move", { n: Math.ceil(b.ply / 2) }) : t("home.starting"), match.alive !== null ? t("home.left", { n: match.alive }) : null].filter(Boolean).join(" · ");
  const line =
    b.votes.length === 1 && b.votes[0]![1] === 1 ? (
      <>{rich(white ? "home.whitePlays" : "home.blackPlays", { move: <strong>{b.votes[0]![0]}</strong> })}</>
    ) : b.votes.length ? (
      <Votes white={white} votes={b.votes} />
    ) : b.ply ? (
      t("home.matchOn")
    ) : (
      t("home.matchStarting")
    );
  const tag = (
    <>
      <span class="fd-dot" /> {t("home.live")}
    </>
  );
  return { real: true, label: t("home.liveMatch"), tag, mode, meta, fen: b.fen, lastMove: b.lastMove, line };
}

/** "White's crowd: Nf3 31 · e4 12 · d4 5", the move played first and bold (in 50 v 50 drawn from the top 3), then the most voted. */
function Votes({ white, votes }: { white: boolean; votes: [string, number][] }) {
  const list = votes.map(([san, n], i) => (
    <span key={san} class="fd-livewin-vote">
      {i > 0 && " · "}
      {i === 0 ? <strong>{san}</strong> : san} {n}
    </span>
  ));
  return <>{rich(white ? "home.whiteCrowd" : "home.blackCrowd", { votes: <>{list}</> })}</>;
}
