import { cutLabel, isCrowdFifty, roundLive, scoreDp, towerView, type GameView, type TeamPick } from "../game.ts";
import { RaceTower } from "./RaceTower.tsx";
import { t } from "../i18n/index.ts";
import { OnTop } from "../back-steps.ts";
import { useEscape } from "../hooks.ts";
import { useProfileTarget } from "../profile-nav.ts";

/**
 * The full leaderboard as a sheet over the game: the team picked on the scoreboard (`pick`), or your own team. A 50 v 50's list with
 * you in it pins your row over row 1 and scrolls its rows under it, as a computer's scoreboard does (Eric, Dec 2; RaceTower `pin`).
 */
export function LeaderboardSheet({ match, pick, onClose }: { match: GameView; pick?: TeamPick; onClose: () => void }) {
  const view = towerView(match, pick);
  // (A name tapped in it: their profile covers it, and Escape is that page's.)
  useEscape(onClose, !useProfileTarget());
  return (
    <div class="tower-overlay" role="dialog" aria-label={t("match.leaderboard")} onClick={onClose}>
      <OnTop game close={onClose} />
      <div class="tower-sheet" onClick={(e) => e.stopPropagation()}>
        <div class="tower-sheet-head">
          <strong>{view.teamLabel ? t("match.leaderboardOf", { team: view.teamLabel }) : t("match.leaderboard")}</strong>
          <button type="button" class="tower-close" onClick={onClose} aria-label={t("match.close")}>
            ✕
          </button>
        </div>
        <RaceTower standings={view.standings} cutoff={view.cutoff} done={roundLive(match) ? match.done : undefined} cutLabel={cutLabel(match)} bank={!match.simul} dp={scoreDp(match.settings)} teams={view.teams} pin={isCrowdFifty(match) && view.standings.some((s) => s.isYou)} room={!!match.hiddenRoom} />
      </div>
    </div>
  );
}
