import { useEffect, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { rankView } from "@chessroyale/core";
import { FrontFrame, GameFrame, type FrontNav } from "../../components/FrontMenu.tsx";
import { RanksSheet } from "../../components/DuelRankPill.tsx";
import { ReportSheet } from "../../components/ProfileParts.tsx";
import { useMedia } from "../../components/QuickChat.tsx";
import { DuelFront } from "../../screens/Duel.tsx";
import { CHEAT_PATH, MOVES, THEM, YOU_RANK, type DuelDemo } from "./demo.ts";
import "./duel.css";

/**
 * The 1 v 1 tutorial's screen: the real 1 v 1 (screens/Duel.tsx, from the versus moment to the end page) on the scripted match, with the
 * squares its steps light laid over the board, and the two pop-ups he opens (the real Ranks list and the real report sheet).
 */

const noop = () => undefined;
/** The side menu's taps: nowhere to go in the tutorial. */
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

/** The squares the steps light: your moves' two ends, and the rook where it lands. */
const SQUARES = [...new Set([MOVES.e4, MOVES.bc4, MOVES.qf3, MOVES.mate].flatMap((m) => [m.slice(0, 2), m.slice(2, 4)]))];

/** A square's place on the board from White's side, in percent. */
const place = (sq: string) => ({ left: `${(sq.charCodeAt(0) - 97) * 12.5}%`, top: `${(8 - Number(sq[1])) * 12.5}%` });

function Squares({ demo }: { demo: DuelDemo }) {
  return (
    <div class="tut-duel-squares" data-tut="duel-board" aria-hidden="true">
      {demo.moment === "cheat" && CHEAT_PATH.map((sq) => <span key={`path-${sq}`} class="tut-duel-path" style={place(sq)} />)}
      {SQUARES.map((sq) => (
        <span key={sq} data-tut={`sq-${sq}`} class="tut-duel-sq" style={place(sq)} />
      ))}
    </div>
  );
}

export function DuelTutorialView({ demo }: { demo: DuelDemo }) {
  const [, redraw] = useState(0);
  useEffect(() => demo.subscribe(() => redraw((n) => n + 1)), [demo]);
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
        over={<Squares demo={demo} />}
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
