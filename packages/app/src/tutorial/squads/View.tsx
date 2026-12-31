import { account } from "../../account.ts";
import { DressedPawn } from "../../components/FrontDoor.tsx";
import { FrontFrame, GameFrame } from "../../components/FrontMenu.tsx";
import { useMedia } from "../../components/QuickChat.tsx";
import { SquadsQueue, SquadsScreen, squadsWaiting } from "../../screens/Squads.tsx";
import type { SquadsDemo } from "./demo.ts";
import { NO_NAV } from "../no-nav.ts";

const noop = () => undefined;
const ACTIONS = { onHome: noop, onResign: noop, onAgain: noop, party: false };

/** The Squads tutorial's screen: the real waiting room, votes, matches and bracket (screens/Squads.tsx) on the stand-in lobby. */
export function SquadsTutorialView({ demo }: { demo: SquadsDemo }) {
  const computer = useMedia("(min-width: 1024px)");
  if (squadsWaiting(demo.client.lobby))
    return (
      <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
        <div class="fd-home queueing">
          <div class="fd-home-main">
            {/* (A computer's: your pawn beside the lobby, as home has it there.) */}
            {computer && (
              <div class="fd-wait-side">
                <section class="fd-hero">
                  <div class="fd-hero-in">
                    <DressedPawn look={account().profile?.locker?.look} size="hero" shadow ride own />
                    <div class="fd-hero-id">
                      <div class="fd-hero-text">
                        <span class="fd-hero-name">{demo.ctx.you.name}</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}
            <SquadsQueue client={demo.client} onCancel={noop} />
          </div>
        </div>
      </FrontFrame>
    );
  return (
    <GameFrame nav={NO_NAV}>
      <SquadsScreen client={demo.client} actions={ACTIONS} />
    </GameFrame>
  );
}
