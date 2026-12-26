import { Avatar } from "../../components/Items.tsx";
import { Board } from "../../components/Board.tsx";
import { tt } from "../words.ts";
import { CASE_GAMES, CASE_MOVE, CASE_NAME } from "./case-games.ts";
import "./case.css";

/**
 * An example player's case, seen from our side (the 1 v 1 tutorial): ten games, each a strip of its moves with the engine's lit, one of
 * them on a board, and the stamp. It keeps its shape from its first moment: the stamp is there faint until it lands (`flagged`).
 */

const KIND: Record<string, string> = { x: "engine", o: "missed", ".": "plain" };
const ARROW = [{ move: CASE_MOVE.move, brush: "red" as const }];
const w = (name: string, vars?: Record<string, string | number>) => tt(`tutorial.duel.case.${name}`, vars);

export function CasePage({ flagged }: { flagged: boolean }) {
  return (
    <div class="tcase-page">
      <div class="tcase" data-tut="case">
        <header class="tcase-head">
          <span class="tcase-face">
            <Avatar outlined />
          </span>
          <div class="tcase-who">
            <span class="tcase-tag">{w("example")}</span>
            <h1>{CASE_NAME}</h1>
            <p>{w("games", { n: CASE_GAMES.length })}</p>
          </div>
          <div class={`tcase-stamp${flagged ? " on" : ""}`} data-tut="case-stamp">
            <b>{w("flagged")}</b>
            <span>{w("auto")}</span>
          </div>
        </header>
        <section class="tcase-games" data-tut="case-games">
          {CASE_GAMES.map((g, i) => (
            <div key={i} class="tcase-game" data-tut={i === CASE_MOVE.game ? "case-game" : undefined} data-tut-room="0 6">
              <span class="tcase-no">{w("game", { n: i + 1 })}</span>
              <span class="tcase-moves">
                {[...g.moves].map((m, k) => (
                  <i key={k} class={`${KIND[m]}${i === CASE_MOVE.game && k === CASE_MOVE.at ? " shown" : ""}`} />
                ))}
              </span>
              <span class="tcase-result">{w(g.result)}</span>
            </div>
          ))}
          <p class="tcase-key">
            <span><i class="engine" />{w("engine")}</span>
            <span><i class="missed" />{w("missed")}</span>
            <span><i class="plain" />{w("plain")}</span>
          </p>
        </section>
        <section class="tcase-one" data-tut="case-one">
          <div class="tcase-board">
            <Board fen={CASE_MOVE.fen} orientation="white" lastMove={CASE_MOVE.move} arrows={ARROW} interactive={false} animate={false} small />
          </div>
          <div class="tcase-facts">
            <h2>{w("move", { game: CASE_MOVE.game + 1, move: CASE_MOVE.at + 1 })}</h2>
            <p>{w("queen")}</p>
            <p>{w("few")}</p>
            <p>{w("turned")}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
