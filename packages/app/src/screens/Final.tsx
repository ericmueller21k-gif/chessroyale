import { useEffect } from "preact/hooks";
import { sideToMove } from "@chessroyale/chess";
import { Board } from "../components/Board.tsx";
import { EvalBar } from "../components/EvalBar.tsx";
import { HistoryNav, useHistoryView } from "../components/HistoryNav.tsx";
import type { FinalView, GameView } from "../game.ts";
import { seenKey } from "../hooks.ts";
import { Hud } from "./Hud.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { t as tx } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";

/** A finalist's name ("You" for you): a tap opens their profile. */
function Name({ match, id }: { match: GameView; id: string }) {
  const s = match.standings().find((x) => x.id === id);
  return (
    <PlayerName name={match.nameOf(id)} uid={s?.uid} you={match.isYou(id)} bot={s?.isBot}>
      {match.isYou(id) ? tx("match.you") : match.nameOf(id)}
    </PlayerName>
  );
}

/** Which color each team has: teams[0] had the move when the final started. */
export function teamSides(f: FinalView): ["w" | "b", "w" | "b"] {
  const now = sideToMove(f.board.fen);
  const first = f.turn % 2 === 0 ? now : now === "w" ? "b" : "w";
  return [first, first === "w" ? "b" : "w"];
}

const avgText = (avg: number | null) => (avg === null ? "—" : avg.toFixed(1));

/**
 * The 2v2 final, watching: the two teams (teammates alternate their side's
 * moves), whose turn it is, each finalist's average loss (lowest wins the
 * match), and the move just played.
 */
export function FinalScreen({ match, final }: { match: GameView; final: FinalView }) {
  const sides = teamSides(final);
  // (With its bases: a Freestyle game steps back to its own start.)
  const history = useHistoryView(final.board.history, final.board.bases);
  const orientation = (() => {
    const mine = final.teams.findIndex((t) => t.some((id) => match.isYou(id)));
    return (mine >= 0 ? sides[mine] : "w") === "w" ? "white" : "black";
  })();
  // Team final and duel: the whole match counts (average loss per move over every move); classic: the final's moves.
  const whole = final.format === "team" || final.format === "duel";
  const quality = (id: string) => (whole ? final.scores[id]?.matchLoss : final.scores[id]?.avg) ?? null;
  const leader = [...final.order].filter((id) => quality(id) !== null).sort((a, b) => quality(a)! - quality(b)!)[0];
  const size = final.teams[0].length;
  const title = final.format === "duel" ? `${tx("match.duelCaps")} · ${tx("match.oneShort")}` : `${tx("match.finalCaps")} · ${tx("match.sidesShort", { a: size, b: size })}`;
  const justOut = final.justOut ?? [];
  const called = (id: string) => (match.isYou(id) ? tx("match.you") : match.nameOf(id));
  useEffect(() => {
    // Everyone watches the final board, so nothing needs replaying on your turn.
    match.seen.set(seenKey(final.board), final.board.ply);
  }, [final.turn]);

  return (
    <div class="screen game final-screen">
      <Hud match={match} />
      <div class="board-area">
        <div class="opening-name">
          <strong>{title}</strong> ·{" "}
          {whole ? (
            <>
              {tx("match.moveSmall", { n: final.turn + (final.mover ? 1 : 0) })}
              {` · ${final.cutIn != null ? tx("match.nextCutIn", { n: final.cutIn }) : tx("match.toTheEnd")}`}
            </>
          ) : (
            <>
              {tx("match.moveOf", { n: Math.min(final.turn + (final.mover ? 1 : 0), final.totalTurns), of: final.totalTurns })}
            </>
          )}
        </div>
        <div class="board-row">
          <EvalBar fen={history.fen ?? final.board.fen} orientation={orientation === "white" ? "w" : "b"} evaluate={(f) => match.evaluate(f)} read={!!match.boss} />
          <Board
            fen={history.fen ?? final.board.fen}
            orientation={orientation}
            lastMove={history.browsing ? history.lastMove : final.board.lastMove}
          />
        </div>
        <HistoryNav view={history} total={final.board.history.length} />
      </div>
      <div class="final-panel">
        {justOut.length > 0 && (
          <div class="final-cut" role="alert">
            <Glyph id="cross" /> {rich(justOut.length > 1 ? "match.outBoth" : match.isYou(justOut[0]!) ? "match.outYou" : "match.outOne", {
              who: <strong>{justOut.length > 1 ? tx("match.namesAnd", { names: justOut.slice(0, -1).map(called).join(", "), last: called(justOut.at(-1)!) }) : called(justOut[0]!)}</strong>,
            })}
          </div>
        )}
        <div class="final-last" role="status">
          {final.mover ? (
            final.last && Date.now() ? (
              <>
                {rich(match.isYou(final.last.playerId) ? "match.youPlayed" : "match.theyPlayed", { who: <strong>{called(final.last.playerId)}</strong>, move: <strong>{final.last.san}</strong> })}{" "}
                <span class={final.last.loss === null ? "bad" : final.last.loss < 0.5 ? "good" : final.last.loss > 5 ? "bad" : ""}>
                  {/* (50 v 50: how many of the misses the game allows, CrowdMisses.) */}
                  {final.last.loss === null ? (final.last.missNo && match.settings.crowdMisses ? tx("match.missedOf", { n: final.last.missNo, of: match.settings.crowdMisses.allowed }) : tx("match.missed")) : final.last.loss < 0.05 ? tx("crowd.bestMove") : `−${final.last.loss.toFixed(1)}`}
                </span>
                <div class="muted small">
                  {tx("match.nextUp")} {match.isYou(final.mover) ? tx("match.yourMoveNext") : tx("match.thinking", { name: match.nameOf(final.mover) })}
                </div>
              </>
            ) : (
              <>
                <span class="waiting-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>{" "}
                {match.isYou(final.mover) ? tx("match.yourMoveNow") : tx("match.thinking", { name: match.nameOf(final.mover) })}
              </>
            )
          ) : (
            tx("match.finalOver")
          )}
        </div>
        <div class="final-teams">
          {final.teams.map((team, t) => (
            <div key={t} class={`final-team side-${sides[t]}`}>
              <div class="final-team-head">
                <span class={`side-chip ${sides[t]}`} aria-hidden="true" />
                {/* (A duel is one player a side: the side's color, not "Team 1".) */}
                {match.settings.finalFormat === "duel" ? "" : `${tx("match.teamN", { n: t + 1 })} · `}
                {sides[t] === "w" ? tx("match.white") : tx("match.black")}
              </div>
              {team.map((id) => (
                <div key={id} class={`final-player${match.isYou(id) ? " you" : ""}${final.mover === id ? " to-move" : ""}`}>
                  <span class="final-name">
                    {leader === id && (
                      <span class="final-crown" title={tx("match.lowestLoss")}>
                        <Glyph id="crown" />
                      </span>
                    )}
                    <Name match={match} id={id} />
                  </span>
                  <span class="final-avg" title={whole ? tx("match.lossWhole") : tx("match.lossFinal")}>
                    {avgText(quality(id))}
                  </span>
                  <span class="muted small">
                    {whole && final.scores[id]?.rating ? tx("match.ratedAt", { n: final.scores[id]!.rating! }) : tx("match.movesCount", { n: final.scores[id]?.moves ?? 0 })}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
        {(final.out?.length ?? 0) > 0 && (
          <div class="final-outs">
            <span class="muted small">{tx("match.outLabel")}</span>
            {final.out!.map((o) => (
              <span key={o.id} class={`final-out-name${match.isYou(o.id) ? " you" : ""}`}>
                <Name match={match} id={o.id} />
              </span>
            ))}
          </div>
        )}
        <p class="muted small">
          {final.format === "duel"
            ? tx("match.finalDuelNote")
            : final.format === "team"
              ? tx("match.finalTeamNote")
              : tx("match.finalNote")}
        </p>
      </div>
    </div>
  );
}
