import { createPortal } from "preact/compat";
import { rankView } from "@chessroyale/core";
import { FrontFrame, GameFrame, type FrontNav } from "../../components/FrontMenu.tsx";
import { RanksSheet } from "../../components/DuelRankPill.tsx";
import { ReportSheet } from "../../components/ProfileParts.tsx";
import { useMedia } from "../../components/QuickChat.tsx";
import { DuelFront } from "../../screens/Duel.tsx";
import { CHEAT_PATH, THEM, YOU_RANK, type DuelDemo } from "./demo.ts";
import "./duel.css";

/**
 * The 1 v 1 tutorial's screen: the real 1 v 1 (screens/Duel.tsx, from the versus moment to the end page) on the scripted match, with the
 * impossible move's way laid over the board, and the two pop-ups he opens (the real Ranks list and the real report sheet).
 */

const noop = () => undefined;
/** The side menu's taps: nowhere to go in the tutorial. */
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

/** A square's place on the board from White's side, in percent. */
const place = (sq: string) => ({ left: `${(sq.charCodeAt(0) - 97) * 12.5}%`, top: `${(8 - Number(sq[1])) * 12.5}%` });

function Path({ demo }: { demo: DuelDemo }) {
  return (
    <div class="tut-duel-squares" data-tut="duel-board" data-tut-room="0" aria-hidden="true">
      {demo.moment === "cheat" && CHEAT_PATH.map((sq) => <span key={sq} class="tut-duel-path" style={place(sq)} />)}
    </div>
  );
}

export function DuelTutorialView({ demo }: { demo: DuelDemo }) {
  const computer = useMedia("(min-width: 1024px)");
  return (
    <>
      <DuelFront
        queue={null}
        session={demo}
        frame={(stage) => (
          <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
            <div class="fd-home queueing">
              <div class="fd-home-main">{stage}</div>
            </div>
          </FrontFrame>
        )}
        gameFrame={(board) => <GameFrame nav={NO_NAV}>{board}</GameFrame>}
        over={<Path demo={demo} />}
        onCancel={noop}
        onBot={noop}
        onAway={noop}
        onHome={noop}
        onAgain={noop}
      />
      {demo.sheet === "ranks" && createPortal(<RanksSheet rank={rankView(YOU_RANK)} who="You" onClose={noop} />, document.body)}
      {demo.sheet === "report" && createPortal(<ReportSheet p={{ id: "", name: THEM }} onClose={noop} demo />, document.body)}
    </>
  );
}
