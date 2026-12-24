import type { BoardView, GameView, Standing } from "../game.ts";
import { MiniBoard } from "../components/MiniBoard.tsx";
import { RaceTower } from "../components/RaceTower.tsx";
import { exitFor, exitMatch } from "../match-exit.ts";
import { MatchMenu } from "../components/MatchMenu.tsx";
import { lang, t } from "../i18n/index.ts";

export function StageBreakScreen(props: {
  match: GameView;
  stage: number;
  nextBoards: BoardView[];
  standings: Standing[];
  knockedOut: Standing[];
  cutoff: number;
  youOut: boolean;
}) {
  const { match, stage, standings, knockedOut, cutoff, youOut, nextBoards: boards } = props;
  const finalStage = stage === match.settings.knockoutsPerStage.length - 1;
  return (
    <div class="screen break mm-screen">
      <div class="mm-corner">
        <MatchMenu exit={exitFor(match)} />
      </div>
      <h1>{t("match.stageDone", { n: stage + 1 })}</h1>
      <p class={youOut ? "out-msg" : "safe-msg"}>
        {youOut
          ? t("match.outRest", { place: nth(match.placement ?? 0) })
          : finalStage
            ? t("match.finalFour")
            : [
                t("match.throughStage", { n: stage + 2 }),
                stage + 1 === match.settings.knockoutsPerStage.length - 1 ? t("match.finalShare") : t("match.colorsSwap"),
                t("match.morePowerUps", { n: match.settings.powerUpsPerStage, max: match.settings.powerUpsMax }),
              ].join(" ")}
      </p>
      <RaceTower standings={standings} cutoff={cutoff} cutLabel={t("match.cutMark")} />
      {!youOut && boards.length > 1 && (
        <>
          <h2 class="muted small">{t("match.nextBoards")}</h2>
          <div class={`grid grid-${boards.length}`}>
            {boards.map((b) => (
              <MiniBoard key={b.id} fen={b.fen} lastMove={b.lastMove} label={b.openingName} />
            ))}
          </div>
        </>
      )}
      <p class="muted small">{t("match.outNames", { n: knockedOut.length, names: knockedOut.map((k) => k.name).join(", ") })}</p>
      <div class="actions">
        {match.serverPaced ? (
          <>
            <div class="status">{youOut ? t("match.canWatch") : t("match.nextStageSoon")}</div>
            {youOut && match.exit === "leave" && (
              <button type="button" class="btn btn-secondary leave-match" onClick={exitMatch}>
                {t("match.leaveMatch")}
              </button>
            )}
          </>
        ) : (
          <button type="button" class="btn btn-primary" onClick={() => match.continueFromBreak()}>
            {youOut ? t("match.seeEnd") : t("match.nextStage")}
          </button>
        )}
      </div>
    </div>
  );
}

/** A place as the language shown writes it ("3rd"). Four keys for English's endings: another language gives all four the same. */
export function nth(n: number): string {
  if (n === 1) return t("match.first");
  const end = ordinal(n);
  return t(end === "st" ? "match.nthSt" : end === "nd" ? "match.nthNd" : end === "rd" ? "match.nthRd" : "match.nthTh", { n });
}

/** The room a place has in English ("3rd"), so a language's narrower one ("3.") leaves the words beside it where they are; none in English. */
export const nthRoom = (n: number | null | undefined): string | undefined => (n && lang() !== "en" ? `${n}${ordinal(n)}` : undefined);

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

