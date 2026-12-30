import type { BossView, GameView } from "../game.ts";
import { exitMatch } from "../match-exit.ts";
import { BossFace } from "./BossCharacter.tsx";
import { BrainLoadingCard } from "./BrainLoadingCard.tsx";
import { t } from "../i18n/index.ts";

/**
 * Solo, the loading step before a boss battle on Maia (DECISIONS.md, "Maia's loading step", Oct 14), over the board:
 * "Loading the boss…", the download's bar (its bytes of the three files', or a bar that only says it's busy when their
 * sizes aren't known), then "Starting…" while Maia starts (at once when its files are saved on this device). Plain: no
 * entrance and nothing moving but the bar. Leave goes home (before move 1; the Crowd's battle has its Resign above).
 * Read as the screen draws, every frame.
 */
export function BrainLoading({ match, boss }: { match: GameView; boss: BossView }) {
  return <BrainLoadingCard icon={<BossFace boss={boss} />} title={t("match.loadingBoss")} onLeave={match.exit === "leave" && match.exitHome ? exitMatch : null} />;
}
