import { TICK_MS, type PieceId } from "@chessroyale/chess/rush";
import { RUSH } from "@chessroyale/core";
import { useInnerStep } from "../back-steps.ts";
import { BackButton } from "../components/FrontDoor.tsx";
import { Fig } from "./Fig.tsx";
import { MATCHUPS } from "./matchups.ts";
import { CHAMPS, TRAY, TURNED_FOR, units } from "./rules.ts";
import { PIECE_DOES, PIECE_NAME, WORDS } from "./words.ts";

/** The other pieces a piece meets, as small pictures; "3×" for as many as it takes, and what they cost together where that's a lot more than the piece (`fair`: the most that isn't). */
function Row({ words, them, fair = Infinity }: { words: string; them: readonly (readonly [PieceId, number])[]; fair?: number }) {
  return (
    <div class="rk-versus">
      <span>{words}</span>
      <div>
        {them.map(([p, n]) => (
          <span class="rk-foe" key={p} role="img" aria-label={`${n > 1 ? `${n} ${PIECE_NAME[p]}s` : PIECE_NAME[p]}${RUSH.pieces[p].cost * n > fair ? `, for ${units(RUSH.pieces[p].cost * n)}` : ""}`} title={PIECE_NAME[p]}>
            {n > 1 && <b>{n}×</b>}
            <Fig piece={p} />
            {RUSH.pieces[p].cost * n > fair && <i class="rb-cost">{units(RUSH.pieces[p].cost * n)}</i>}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The twelve pieces, as in the tray: what each costs and does, what it's good against and what stops it (matchups.ts). Only their list scrolls. */
export function PiecesView({ onBack }: { onBack: () => void }) {
  useInnerStep(onBack);
  return (
    <div class="fd-page rk-page rk-pieces">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>Pieces</h1>
        <span class="fd-head-spacer" />
      </header>
      <div class="rk-list">
        {CHAMPS && <p class="rk-later">{WORDS.scoresLater(RUSH.champs.extraPoints)}</p>}
        {TURNED_FOR > 0 && <p class="rk-turning">{WORDS.turning(Math.round((TURNED_FOR * TICK_MS) / 1000))}</p>}
        {TRAY.map((p) => (
          <section class="rk-piece" key={p} data-piece={p}>
            <div class="rk-pic">
              <Fig piece={p} />
            </div>
            <div class="rk-says">
              <h2>
                {PIECE_NAME[p]} <b class="rb-cost">{units(RUSH.pieces[p].cost)}</b> <i>{WORDS.points(RUSH.pieces[p].points)}</i>
              </h2>
              <p>{PIECE_DOES[p]}</p>
              {MATCHUPS[p].good.length > 0 && <Row words={WORDS.goodAgainst} them={MATCHUPS[p].good.map((q) => [q, 1] as const)} />}
              <Row words={WORDS.stoppedBy} them={MATCHUPS[p].stops} fair={RUSH.pieces[p].cost * 1.5} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
