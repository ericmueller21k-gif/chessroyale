import { cutLabel, scoreDp, type BoardView, type GameView } from "../game.ts";
import { MiniBoard } from "../components/MiniBoard.tsx";
import { RaceTower } from "../components/RaceTower.tsx";
import { ChatSection } from "../components/QuickChat.tsx";
import { exitFor, exitMatch } from "../match-exit.ts";
import { MatchMenu } from "../components/MatchMenu.tsx";
import { t } from "../i18n/index.ts";

/** For knocked-out players: the boards in play and the live standings. */
export function SpectateScreen({ match, boards, note }: { match: GameView; boards: BoardView[]; note?: string }) {
  const st = match.standings();
  return (
    <div class="screen spectate mm-screen">
      <div class="mm-corner">
        <MatchMenu exit={exitFor(match)} />
      </div>
      <h1>{t("match.watching")}</h1>
      {note && <p class="status">{note}</p>}
      {boards.length > 0 && (
        <div class={`grid grid-${boards.length}`}>
          {boards.map((b) => (
            <MiniBoard key={b.id} fen={b.fen} lastMove={b.lastMove} label={b.openingName} />
          ))}
        </div>
      )}
      {/* Out of the match, still on the team: quick chat (online). */}
      <ChatSection match={match} />
      {match.exit === "leave" && (
        <button type="button" class="btn btn-secondary leave-match" onClick={exitMatch}>
          {t("match.leaveMatch")}
        </button>
      )}
      <RaceTower standings={st} cutoff={match.cutoff} cutLabel={cutLabel(match)} floats={match.chat?.floats()} dp={scoreDp(match.settings)} />
    </div>
  );
}
