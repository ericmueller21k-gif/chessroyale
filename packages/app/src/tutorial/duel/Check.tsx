import { Board } from "../../components/Board.tsx";
import { tt } from "../words.ts";
import { THEM } from "./demo.ts";
import "./check.css";

/**
 * How a move is checked, as a moving picture (the 1 v 1 tutorial): the move goes to both players' devices, each answers with a number, and our
 * server compares the two. `agree`: they match. `differ`: one is wrong and is thrown out, and the server's own answer counts. That's what
 * happens to a ranked game's moves once it's over (server fairplay-duel.ts `plyOf`, `settleGame`; docs/areas/fairplay.md "1 v 1").
 * Each plays once as it comes up and rests on its last moment; with motion turned off it's that moment from the start (check.css).
 */
export type CheckScene = "agree" | "differ";

/** Black's third move in the tutorial's match, and what the judge's own job says of it (its expected score of 0.51, in hundredths). */
export const CHECK_MOVE = { fen: "r1bqkbnr/pppp2pp/2n5/4pp2/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 4", move: "f7f5", to: "f5", score: 51 } as const;
/** A made-up wrong answer. */
const WRONG = 74;

const Tick = () => (
  <svg class="tck-tick" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const Dots = () => (
  <span class="tck-dots">
    <i />
    <i />
    <i />
  </span>
);

/** The ways between them, in hundredths of the picture. */
const Ways = ({ class: c, d }: { class: string; d: string }) => (
  <svg class={`tck-ways ${c}`} viewBox="0 0 100 100" preserveAspectRatio="none">
    <path d={d} />
  </svg>
);

export function CheckPage({ scene }: { scene: CheckScene }) {
  const theirs = scene === "agree" ? CHECK_MOVE.score : WRONG;
  return (
    <div class="tck-page">
      {/* (A new scene is a new picture, so its own motion plays from its start, once.) */}
      <div key={scene} class={`tck ${scene}`} aria-hidden="true">
        <Ways class="tall" d="M50 37L22 46M50 37L78 46M22 68V80M78 68V80" />
        <Ways class="wide" d="M31 50L46 24M31 50L43 78M59 24L73.5 40M63 78L73.5 60" />
        <div class="tck-board" data-tut="check-board">
          <Board fen={CHECK_MOVE.fen} orientation="white" lastMove={CHECK_MOVE.move} interactive={false} animate={false} small />
        </div>
        <div class="tck-dev phone a" data-tut="check">
          <Dots />
          <b>{CHECK_MOVE.score}</b>
        </div>
        <div class="tck-dev laptop b" data-tut="check">
          <Dots />
          <b>{theirs}</b>
        </div>
        <span class="tck-name a" data-tut="check">{tt("tutorial.duel.check.you")}</span>
        <span class="tck-name b" data-tut="check">{tt("tutorial.duel.check.them", { them: THEM })}</span>
        <div class="tck-server" data-tut="check">
          <span class="tck-lights">
            <i />
            <i />
            <i />
          </span>
          <svg class="tck-sign" viewBox="0 0 24 24">
            <path d={scene === "agree" ? "M4 8.5H20M4 15.5H20" : "M4 8.5H20M4 15.5H20M16 3L8 21"} />
          </svg>
          <span class="tck-own">
            <Dots />
            <b>
              {CHECK_MOVE.score}
              <Tick />
            </b>
          </span>
        </div>
        <i class="tck-well a" />
        <i class="tck-well b" />
        <span class="tck-name s">{tt("tutorial.duel.check.server")}</span>
        <span class="tck-move a">{CHECK_MOVE.to}</span>
        <span class="tck-move b">{CHECK_MOVE.to}</span>
        <span class="tck-answer a">{CHECK_MOVE.score}</span>
        <span class="tck-answer b">{theirs}</span>
      </div>
    </div>
  );
}
