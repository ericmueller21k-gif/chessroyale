import { useEffect, useState } from "preact/hooks";
import { usePane } from "../pane.ts";
import type { ComponentChildren } from "preact";
import { LeaderboardSheet } from "../components/LeaderboardSheet.tsx";
import { LiveNumber } from "../components/LiveNumber.tsx";
import { BrainDebug, EngineMove, UltimateTest, WinForm } from "../components/BossDock.tsx";
import { COMPUTER_LAYOUT, CROWD_FRAME, MatchMenu, MOUSE_LAYOUT } from "../components/MatchMenu.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { exitFor } from "../match-exit.ts";
import { clockShown } from "../clock-text.ts";
import { BoardsStrip } from "../components/TinyBoard.tsx";
import { bossAlone, cutCountdown, isCrowd, isCrowdFifty, nextCutValue, oneEach, shortCountdown, myBoardId, towerView, type GameView } from "../game.ts";
import { roundsInStage } from "@chessroyale/core";
import { sideToMove } from "@chessroyale/chess";
import { bossKit } from "../characters/kits.ts";
import { BossBar } from "./Boss.tsx";
import { TowerBar, TowerColTitle, TowerItemSlot, TowerStrip, TowerStripLives, sideOf } from "./TowerBar.tsx";
import { dec, t, told } from "../i18n/index.ts";
import { Fit, FitWords } from "../components/Fit.tsx";

/**
 * Your total time left (the bank), ticking down while you think. Each move
 * adds a few seconds before the clock starts, so it's shown with that added.
 */
function BankTime({ match }: { match: GameView }) {
  const [now, setNow] = useState(Date.now());
  const p = match.phase;
  const ticking = p.kind === "play";
  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [ticking]);
  const me = match.standings().find((s) => s.isYou);
  if (!me) return null;
  const bank = ticking && !me.out
    ? Math.max(0, me.bankMs + match.settings.timeIncrementSeconds * 1000 - Math.max(0, now - p.startsAt))
    : me.bankMs;
  return <BankBox bank={bank} out={me.out} />;
}

/**
 * The bank's box. Out (a cut, a team final's step, the final's places as its last move plays), it keeps its place and width, unseen
 * (`.hud-bank.out`), so the top bar's other boxes don't shift (Eric's "nothing shifts"; the second delta review of #881, N1).
 */
export function BankBox({ bank, out }: { bank: number; out: boolean }) {
  return (
    <span class={`hud-bank${out ? " out" : bank < 60_000 ? " low" : ""}`} aria-hidden={out ? "true" : undefined} title={out ? undefined : t("match.bankTitleShort")}>
      {clockShown(bank)}
    </span>
  );
}

const pts = (x: number) => (Math.abs(x) < 0.05 ? dec(0) : (x > 0 ? "+" : "−") + dec(Math.abs(x)));

/**
 * Above the board: one clean line with stage and round, your position, your
 * points (green while you're above the cut, red below it) and, in yellow, the
 * score on the cut line. Tap it for the full leaderboard. Then every board as
 * a tiny live board (yours ringed).
 */
export function Hud({ match, stripFrozen = false, caster = null }: { match: GameView; stripFrozen?: boolean; /** A floor of several: the boss whose moment plays now (TowerBar). */ caster?: string | null }) {
  const [open, setOpen] = useState(false);
  const computer = useMedia(COMPUTER_LAYOUT);
  const mouse = useMedia(MOUSE_LAYOUT);
  const pane = usePane();
  const frame = useMedia(CROWD_FRAME) && isCrowdFifty(match);
  // During the reveal the round counter has already moved on; show the round just played.
  const shownRound = match.phase.kind === "reveal" ? match.roundsPlayed : match.roundsPlayed + 1;
  // Crowd 50 v 50: your team, with your team's cut line.
  const view = towerView(match);
  const standings = view.standings;
  const alive = standings.filter((s) => !s.out);
  const cutoff = view.cutoff;
  let rank = alive.findIndex((x) => x.isYou) + 1;
  if (match.final) {
    // In the final, position is by average loss per move in the final (lowest first); in a team final or duel, over the whole match.
    const f = match.final;
    const whole = f.format === "team" || f.format === "duel";
    const avg = (id: string) => (whole ? f.scores[id]?.matchLoss : f.scores[id]?.avg) ?? Infinity;
    const order = [...f.order].sort((a, b) => avg(a) - avg(b));
    rank = order.findIndex((id) => match.isYou(id)) + 1;
  }
  // (On equal points with others: the best place, shared, "T1", as the scoreboard says it. The cut goes by `rank`.)
  const tie = match.final ? undefined : alive[rank - 1]?.tie;
  const boss = match.boss;
  const me = alive[alive.findIndex((x) => x.isYou)];
  const knockouts = cutoff > 0 && cutoff < alive.length;
  // The score on the cut line: the last player who'd go through. While nobody would go (ties at the line go through), the
  // line is the last place, and the pill stays, so the top bar keeps its layout through the stage.
  const cutStage = !match.final && !boss && (match.settings.knockoutsPerStage[match.stage] ?? 0) > 0;
  const cutScore = cutoff > 0 && (knockouts || cutStage) && alive.length ? alive[Math.min(cutoff, alive.length) - 1]!.points : null;
  const inZone = knockouts && rank > cutoff;
  // (The 1 v 1: no "1/1" place and no "0/1" picked.)
  const duel = oneEach(match);
  // Crowd: the move number on the board, and turns left until the cut.
  const crowd = isCrowd(match);
  const p = match.phase;
  const fen = "board" in p && p.board ? p.board.fen : null;
  const moveNo = fen ? Number(fen.split(" ")[5]) || 1 : null;
  // (In moves, as the board counts them: a round is one team's turn, so two make a move. "cut now": this move is the last.)
  const movesLeft = Math.ceil((roundsInStage(match.settings, match.stage) - match.roundsPlayed) / 2);
  // (The 50 v 50 rework: "cut in 2", "4 v 4 next" on a cut's move, "1 v 1 from move 43", then "1 v 1": cutCountdown.)
  const countdown = cutCountdown(match.settings, match.stage, match.roundsPlayed, moveNo);
  const team = view.teamLabel ? (alive.find((s) => s.isYou)?.team ?? null) : null;
  // A boss battle on a computer with a mouse (Nov 1, Eric: "completely gone from the top"): no title line. The boss's bar
  // is the top of the screen and says the move; the ⚡, the fish and the gear go at the top of the column beside the board
  // (BossTools, the move list under them). Phones and tablets keep the line. The Hidden Boss's phase change and phase 2 too
  // (Eric, Nov 14: everything but the board stays put), the bar saying "Phase 2" there.
  // (One board of a two-board match: its boss's bar alone; the gear is the match's, TwoBoards.tsx. A phone's bar says the moves left.)
  if (boss && pane) return <BossBar boss={boss} match={match} move={computer ? t("boss.moveNo", { n: Math.min(boss.crowdMoves + 1, boss.maxMoves) }) : undefined} />;
  if (boss && mouse)
    return (
      <>
        {sideOf(boss) ? <TowerBar boss={boss} match={match} caster={caster} /> : <BossBar boss={boss} match={match} move={match.tower || match.towerParty ? undefined : match.bossNote != null ? t("boss.barPhase2") : t("boss.moveNo", { n: Math.min(boss.crowdMoves + 1, boss.maxMoves) })} />}
        <BossTools match={match} crowd={crowd} />
      </>
    );
  // The 50 v 50 on a computer (Nov 26, Eric's approved mock): the top row is the status line, each number under a small gray label, right
  // on the board; the gear is the column's (board-size.css, "The 50 v 50's frame"). The same numbers as the line below.
  if (frame) {
    const picks = duel ? null : pickCount(match);
    return (
      <>
        <div class="hud-row cf-row">
          <button type="button" class="hud" onClick={() => setOpen(true)} aria-label={t("match.showLeaderboard")}>
            <Stat label={t("match.statMove")}>{match.final ? t("match.statFinal") : (moveNo ?? "–")}</Stat>
            {picks && (
              <Stat label={t("match.statPicked")} cls="cf-picked">
                {picks.done}/{picks.of}
              </Stat>
            )}
            {!match.final && <Stat label={t("match.statNextCut")} cls="cf-next" tut="next-cut"><span>{short(told("match", nextCutValue(countdown, movesLeft)).replace(/ moves|move (?=\d)/, "[$&]"))}</span></Stat>}
            {rank > 0 && !duel && (
              <Stat label={short(t("match.statPlace"))} cls={`hud-rank${inZone ? " danger" : ""}`}>
                {tie && "T"}
                <LiveNumber value={tie ?? rank} format={(x) => String(Math.round(x))} goodWhenDown />
                <span class="muted">/{match.final ? match.final.order.length : alive.length}</span>
              </Stat>
            )}
            {me && !match.final && (
              <Stat label={short(t("match.statPoints"))} cls={`hud-score ${inZone ? "danger" : "safe"}`}>
                <LiveNumber value={me.points} format={pts} />
              </Stat>
            )}
            {cutScore !== null && me && !match.final && (
              <Stat label={short(t("match.statCutLine"))} cls="hud-cut" tut="cut-score">
                <LiveNumber value={cutScore} format={pts} />
              </Stat>
            )}
          </button>
          <MatchMenu exit={exitFor(match)} crowd={crowd} />
        </div>
        <BoardsStrip slots={match.slots()} current={myBoardId(match)} frozen={stripFrozen} />
        {open && <LeaderboardSheet match={match} onClose={() => setOpen(false)} />}
      </>
    );
  }
  // (A boss who rises over a phone's bar, Bramble: the line starts level with his name, clear of him. Eric, Dec 28: kits.ts barOver.)
  const over = boss && !sideOf(boss) ? bossKit(boss.name) : null;
  return (
    <>
      <div class={`hud-row${over?.barOver ? " hud-past" : ""}`} style={over?.barOver ? { "--bc-name": `${over.barName ?? 0}px` } : undefined}>
        <button type="button" class="hud" onClick={() => setOpen(true)} aria-label={t("match.showLeaderboard")}>
          <span class="hud-stage">
            {match.final ? (
              t("match.finalCaps")
            ) : boss && (match.tower || match.towerParty) ? (
              // (A Battle Tower floor: the run's strip in place of "BOSS · move 1", its lives at the strip's right end.)
              <>
                <TowerStrip match={match} item />
                <TowerStripLives match={match} />
              </>
            ) : boss ? (
              <>
                {t("boss.barBoss")}<span class="muted"> · {match.bossNote != null ? t("boss.barPhase2Small") : t("match.moveSmall", { n: Math.min(boss.crowdMoves + 1, boss.maxMoves) })}</span>
              </>
            ) : crowd ? (
              <>
                {team && <span class={`team-chip ${team}`} title={view.teamLabel ?? ""} aria-label={view.teamLabel ?? ""} />}
                {/* (Two short lines on a phone, so the numbers beside it fit.) */}
                <span class="hud-stage-text">
                  <span>{moveNo ? <Fit k="match.moveN" vars={{ n: moveNo }} /> : t("match.crowd")}</span>
                  <span class="muted">
                    <span class="hud-dot"> · </span>
                    {countdown ? (
                      // (A narrow phone's line under "Move 34" has about 60 px: "to 34v34", "1v1 at 43" there; C3.)
                      <>
                        <span class="cd-long"><FitWords words={told("match", countdown)} en={countdown} /></span>
                        <span class="cd-short"><FitWords words={told("match", shortCountdown(countdown))} en={shortCountdown(countdown)} /></span>
                      </>
                    ) : movesLeft <= 1 ? (
                      t("match.cutNow")
                    ) : (
                      <Fit k="match.cutIn" vars={{ n: movesLeft }} />
                    )}
                  </span>
                </span>
              </>
            ) : (
              <>
                {t("match.stageShort", { n: match.stage + 1 })}
                <span class="muted">
                  {" "}
                  · {t("match.roundShort", { n: Math.min(shownRound, roundsInStage(match.settings, match.stage)), of: roundsInStage(match.settings, match.stage) })}
                </span>
              </>
            )}
          </span>
          {/* (Boss alone: no place to show in a crowd of one.) */}
          {rank > 0 && !bossAlone(match) && !duel && (
            <span class={`hud-rank ${inZone ? "danger" : ""}`}>
              {tie ? "T" : "P"}
              <LiveNumber value={tie ?? rank} format={(x) => String(Math.round(x))} goodWhenDown />
              <span class="muted">/{match.final ? match.final.order.length : alive.length}</span>
            </span>
          )}
          {me && !match.final && !boss && (
            <span class={`hud-score ${inZone ? "danger" : "safe"}`} title={t("match.pointsTitle")}>
              <LiveNumber value={me.points} format={pts} />
            </span>
          )}
          {cutScore !== null && me && !match.final && !boss && (
            <span class="hud-cut" data-tut="next-cut cut-score" title={t("match.cutTitle")}>
              <small>{t("match.cutWord")}</small>
              <LiveNumber value={cutScore} format={pts} />
            </span>
          )}
          {crowd ? <span class="hud-spacer" /> : <BankTime match={match} />}
        </button>
        {/* A computer, admins only: the ultimate's test trigger and Engine move as the tiny ⚡ and 🐟, before the player's
            buttons; the brain's line hidden, its words the 🐟's title (Eric, Oct 25: as on a phone, where they stand by the
            God King). */}
        {computer && boss && (
          <span class="match-tools">
            <BrainDebug match={match} hidden />
            <UltimateTest match={match} icon />
            <EngineMove match={match} icon />
            <WinForm match={match} icon />
          </span>
        )}
        {/* (A phone's party battle, the Hidden Boss's room's fight: the 🏆 here, before the gear; beside the God King it lay on the
            panel's tabs, where a tap on Chat could hit it.) */}
        {!computer && boss && match.party && (
          <span class="match-tools">
            <WinForm match={match} icon />
          </span>
        )}
        {/* The gear: its list has Sound, Animations, Resign and Report a bug (a crowd match, Crowd or a raid, adds the Motion trail row). */}
        <MatchMenu exit={exitFor(match)} crowd={crowd} />
      </div>
      {boss ? sideOf(boss) ? <TowerBar boss={boss} match={match} caster={caster} /> : <BossBar boss={boss} match={match} /> : <BoardsStrip slots={match.slots()} current={myBoardId(match)} frozen={stripFrozen} />}
      {open && <LeaderboardSheet match={match} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * The 50 v 50's top row leaves some words out over a narrow board (board-size.css `.cf-long`, Dec 24): "Place", "Points", "Cut", "in 11",
 * "1 v 1 at 43". A text marks its own in brackets ("[Your ]place"), so each language says which.
 */
const short = (words: string): ComponentChildren => words.split(/\[(.*?)\]/).map((w, i) => (i % 2 ? <span key={i} class="cf-long">{w}</span> : w));

/** One number of the 50 v 50's top row on a computer, under its small gray label (Nov 26). */
function Stat({ label, cls, tut, children }: { label: ComponentChildren; cls?: string; /** Its name for the tutorials' light. */ tut?: string; children: ComponentChildren }) {
  return (
    <span class="cf-stat" data-tut={tut}>
      <i>{label}</i>
      <span class={cls ? `cf-val ${cls}` : "cf-val"}>{children}</span>
    </span>
  );
}

/**
 * The 50 v 50's PICKED (Nov 26: the line over the board, "Your pick for White · 12/50 picked", is gone on a computer; its count is here):
 * your team's picks on your turn, the voting team's while you watch, and the moved side's votes at the reveal.
 */
function pickCount(match: GameView): { done: number; of: number } | null {
  const p = match.phase;
  const fen = p.kind === "reveal" ? p.mine.fenBefore : "board" in p && p.board ? p.board.fen : null;
  if (!fen) return null;
  const side = sideToMove(fen);
  const choosing = match.standings().filter((s) => !s.out && (s.team == null || s.team === side));
  const done = p.kind === "reveal" ? p.mine.result.players.filter((x) => x.move).length : choosing.filter((s) => match.done.has(s.id)).length;
  return { done: Math.min(done, choosing.length), of: choosing.length };
}

/**
 * A computer's boss screens (Nov 1): the admins' ⚡ and 🐟 and the gear, at the top of the column beside the board, with the
 * move list under them (board-size.css, `.gm-tools`). The gear's list is the title line's own (MatchMenu).
 */
function BossTools({ match, crowd }: { match: GameView; crowd: boolean }) {
  return (
    <div class="gm-tools">
      {/* (A Battle Tower floor: the run's title at the top of the column, over the tools and the Moves box (Eric, Nov 21: "put it to the
          right above the moves black container"), so the bar sits right above the board. tower.css, `.tw-col-title`.) */}
      {(match.tower || match.towerParty) && <TowerColTitle match={match} />}
      {(match.tower || match.towerParty) && <TowerItemSlot match={match} />}
      <span class="match-tools">
        <BrainDebug match={match} hidden />
        <UltimateTest match={match} icon />
        <EngineMove match={match} icon />
        <WinForm match={match} icon />
      </span>
      <MatchMenu exit={exitFor(match)} crowd={crowd} />
    </div>
  );
}
