import { useLayoutEffect, useRef } from "preact/hooks";
import { CROWD_VOTES, type Settings } from "@chessroyale/core";
import { inCheck, legalMoves } from "@chessroyale/chess";
import { Fit, FitWords, useFitLines } from "./Fit.tsx";
import { Avatar } from "./Items.tsx";
import { PlayerName } from "./PlayerName.tsx";
import { pawnLook } from "../looks.ts";
import { nth, nthRoom } from "../screens/StageBreak.tsx";
import { asEnglish, dec, enRows, t, told } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { stagesAhead, type GameView, type Standing } from "../game.ts";

/** The podium's titles (the results message's `podium`; solo, the runner's crowdResults). */
export interface PodiumTitles {
  winner?: string;
  best: string | null;
}

/** "0.94": points given away a move, as the chart shows them under "Lost". */
const perMove = (x: number | null | undefined) => (x == null ? "—" : dec(x, 2));
/** "lost 0.94 a move": the same where no heading says it's a loss (Dec 21: "1.04 a move" read as better than "0.10 a move"). */
const lostPerMove = (x: number | null | undefined) => (x == null ? "—" : t("results.lostPerMove", { n: perMove(x) }));

/**
 * How the game ended, for the headline: "White wins by checkmate", "Black wins on the judge's verdict", "A draw", from the
 * board's last position and the game's winner (the move limit: the judge's verdict at Black's move `crowdMoveLimit`).
 */
export function endWords(winner: "w" | "b" | null | undefined, fen: string | null, s: Pick<Settings, "crowdMoveLimit">): string {
  const side = winner === "w" ? "white" : winner === "b" ? "black" : null;
  const stuck = fen ? legalMoves(fen).length === 0 : false;
  const atLimit = !!fen && !!s.crowdMoveLimit && Number(fen.split(" ")[5]) > s.crowdMoveLimit;
  if (side) return t(stuck && fen && inCheck(fen) ? `results.${side}Mates` : atLimit ? `results.${side}Verdict` : `results.${side}Wins`);
  return t(stuck ? "results.drawStalemate" : atLimit ? "results.drawLimit" : "results.draw");
}

/** "50 v 50 · Strong picks · Blitz": the mode, the pick vote's winner and the clock vote's, from the match's settings. */
export function modeLine(s: Settings): string {
  const pick = CROWD_VOTES.find((v) => v.id === "pick")?.options.find((o) => o.patch.crowdPick === s.crowdPick)?.label;
  const speed = CROWD_VOTES.find((v) => v.id === "speed")?.options.find((o) => o.patch.timeBankSeconds === s.timeBankSeconds && o.patch.timeIncrementSeconds === s.timeIncrementSeconds)?.label;
  return ["50 v 50", pick ? t("results.picks", { pick: told("vote", pick) }) : null, speed ? told("vote", speed).split(" ")[0]! : null].filter(Boolean).join(" · ");
}

/** One pedestal: the player's own dressed pawn in their side's color, name and points a move, the tags over it. */
function Step({ p, place, titles }: { p: Standing | undefined; place: 1 | 2 | 3; titles: PodiumTitles }) {
  const winner = !!p && titles.winner === p.id;
  const best = !!p && titles.best === p.id;
  return (
    <div class={`pod-step pod-${place}`}>
      <div class="pod-tags">
        {winner && <span class="pod-tag win"><Fit k="results.winner" /></span>}
        {best && <span class="pod-tag best"><Fit k="results.bestPlayer" /></span>}
      </div>
      <div class="pod-pawn">{p && <Avatar look={pawnLook(p).look} side={p.team === "b" ? "b" : "w"} outlined />}</div>
      <div class="pod-name" data-fit="two">{p ? <PlayerName name={p.name} uid={p.uid} you={p.isYou} bot={p.isBot}>{p.isYou ? t("results.you") : p.name}</PlayerName> : "—"}</div>
      <div class="pod-pts muted">{p && <FitWords words={lostPerMove(p.perMove)} en={asEnglish(() => lostPerMove(p.perMove))} />}</div>
      <div class="pod-block">{place}</div>
    </div>
  );
}

/**
 * The 50 v 50 rework's results (C3; mockup crowd-podium, the design's rule 6): the headline, the podium (1st tallest in the
 * middle, 2nd left, 3rd right), a fixed line naming the best player, your row (place, out at move, points a move; its rank box went
 * Dec 14: the rewards' rank row under the podium says the same), a gold Play again (Dec 3) and the chart of everyone in a fixed box that scrolls inside, your row pinned at its foot. Every box
 * has its size from the first frame: nothing moves as it fills (Eric's rules).
 */
export function CrowdPodium({
  match,
  titles,
  gameWinner,
  onAgain,
  asking,
}: {
  match: GameView;
  titles: PodiumTitles;
  gameWinner?: "w" | "b" | null;
  onAgain?: () => void;
  asking?: boolean;
}) {
  const s = match.settings;
  const rows = [...match.standings()].sort((a, b) => (a.placement ?? 999) - (b.placement ?? 999));
  const at = (place: number) => rows.find((r) => r.placement === place);
  const me = rows.find((r) => r.isYou);
  const best = titles.best ? rows.find((r) => r.id === titles.best) : undefined;
  const fen = match.slots()[0]?.fen ?? null;
  const lastMove = fen ? Math.max(1, Number(fen.split(" ")[5]) - (fen.split(" ")[1] === "w" ? 1 : 0)) : null;
  const oneVOne = stagesAhead(s, 0, (s.openingMoves ?? 0) + 1).at(-1)?.from ?? null;
  const outAt = (r: Standing) => (r.outAtMove == null ? t("results.end") : String(r.outAtMove));
  const place = (n: number | null | undefined) => (n ? nth(n) : "—");
  // (The chart starts at its top; your row is pinned at its foot while it's below.)
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = 0;
  }, []);
  // (A long name gets a smaller font, never a cut: the podium's, the best player's line and the chart's. Dec 22.)
  const page = useRef<HTMLDivElement>(null);
  useFitLines(page, rows.map((r) => r.name).join("\n"));
  return (
    <div class="podium" ref={page}>
      <p class="pod-mode muted">{modeLine(s)}</p>
      <h2 class="pod-head" data-en-rows={enRows(() => endWords(gameWinner, fen, s))}>
        <span>{endWords(gameWinner, fen, s)}</span>
      </h2>
      <p class="pod-sub muted">
        {lastMove ? t("results.moveN", { n: lastMove }) : ""}
        {lastMove && oneVOne && lastMove >= oneVOne ? ` · ${t("results.oneFrom", { n: oneVOne })}` : ""}
      </p>
      <div class="pod-steps" data-tut="podium">
        <Step p={at(2)} place={2} titles={titles} />
        <Step p={at(1)} place={1} titles={titles} />
        <Step p={at(3)} place={3} titles={titles} />
      </div>
      <p class="pod-best" data-fit="">
        <span class="pod-star" aria-hidden="true">
          ★
        </span>{" "}
        {!best ? (
          <span class="muted">{t("results.bestNobody")}</span>
        ) : best.id === titles.winner ? (
          <>
            {rich("results.bestIsWinner", { best: <span class="muted">{t("results.bestPlayerIs")}</span> })}
          </>
        ) : (
          <>
            <span class="muted">{t("results.bestPlayerIs")}</span> <strong>{best.isYou ? t("results.you") : best.name}</strong>
            <span class="muted">
              {" "}
              · {place(best.placement)} · {lostPerMove(best.perMove)}
            </span>
          </>
        )}
      </p>
      <div class="pod-you">
        <span class="pod-you-place" data-room={nthRoom(me?.placement)}>{place(me?.placement)}</span>
        <span class="pod-you-mid">
          <span>
            <strong>{t("results.you")}</strong>
            <span class="muted"> · {me?.outAtMove == null ? t("results.inAtEnd") : t("results.outAtSmall", { n: me.outAtMove })}</span>
          </span>
          <span class="muted">{lostPerMove(me?.perMove)}</span>
        </span>
      </div>
      {/* (Play again, gold, between your row and the table, so it's in reach without scrolling past everyone: Dec 3, the first-hour review.) */}
      {onAgain && (
        <button type="button" class="fd-btn primary pod-again" disabled={asking} onClick={onAgain}>
          {t("results.playAgain")}
        </button>
      )}
      <div class="pod-chart" ref={box} role="table" aria-label={t("results.allN", { n: rows.length })}>
        <div class="pod-row pod-title" role="row">
          <span>{t("results.allN", { n: rows.length })}</span>
          <span class="pod-right">{t("results.outAtAMove")}</span>
        </div>
        <div class="pod-row pod-cols muted" role="row">
          <span>#</span>
          <span />
          <span>{t("results.player")}</span>
          <span class="pod-num">{t("results.outAt")}</span>
          <span class="pod-num">{t("results.lost")}</span>
        </div>
        {rows.map((r) => (
          <div key={r.id} class={`pod-row${r.isYou ? " you" : ""}`} role="row">
            <span>{r.placement ?? "—"}</span>
            <span class={`pod-dot ${r.team === "b" ? "b" : "w"}`} aria-label={t(r.team === "b" ? "results.black" : "results.white")} />
            <span class="pod-player" data-fit="">
              {r.isYou ? t("results.you") : r.name}
              {titles.best === r.id && <span class="pod-star"> ★</span>}
            </span>
            <span class="pod-num">{outAt(r)}</span>
            <span class="pod-num">{perMove(r.perMove)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
