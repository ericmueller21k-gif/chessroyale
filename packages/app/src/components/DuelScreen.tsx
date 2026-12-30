import type { ComponentProps } from "preact";
import { useEffect, useState } from "preact/hooks";
import { RANKED_1V1 } from "@chessroyale/core";
import type { DuelSession } from "../duel.ts";
import { focusScreen, game } from "../lazy-game.ts";
import { focusFor, useFocusMode } from "../scoresheets/focus.ts";

const DuelFront = game.screen("DuelFront");
const DuelFocus = focusScreen.screen("DuelFocus");

/**
 * The end page's code, and the winner's champion (`focusEndWaitMs` at most), for a game on Focus mode's screen, which has neither. Asked for
 * only as the game ends: a file that's gone after a deploy loads the page again (stale.ts), never in the middle of play. Never fails.
 */
const endReady = (session: DuelSession): Promise<unknown> =>
  game.preload().then((m) => m && Promise.race([m.championsAhead(session.snapshot()), new Promise((r) => setTimeout(r, RANKED_1V1.focusEndWaitMs))]));

/**
 * A 1 v 1's screen, picked once as the game is found (Eric, Dec 30): the normal one (screens/Duel.tsx: the search, the game and its end), or,
 * for a player with Focus mode on, its own bare screen for the game itself (screens/DuelFocus.tsx). The search before it and the end after it
 * are the normal ones.
 */
export function DuelScreen(props: Omit<ComponentProps<typeof DuelFront>, "focusSwitch" | "played">) {
  const { session } = props;
  const [done, setDone] = useState<{ session: DuelSession; played: boolean } | null>(null);
  // (Switched on while searching: its screen is here before the game is.)
  const on = useFocusMode();
  useEffect(() => void (on && focusScreen.preload()), [on]);
  const over = done && done.session === session ? done : null;
  if (session && focusFor(session) && !over)
    return (
      <DuelFocus
        session={session}
        frame={props.frame}
        gameFrame={props.gameFrame}
        onHome={props.onHome}
        onOver={(played) => void endReady(session).then(() => setDone({ session, played }))}
      />
    );
  return <DuelFront {...props} focusSwitch played={!!over?.played} />;
}
