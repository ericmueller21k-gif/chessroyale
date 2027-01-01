import { useRef } from "preact/hooks";
import type { DuelCheckView } from "../checks.ts";
import { useFitLines } from "./Fit.tsx";
import "./check-card.css";

/** An extra check's card, in the chat's place and size while it runs (checks.ts). */
export function CheckCard({ check }: { check: DuelCheckView }) {
  const card = useRef<HTMLDivElement>(null);
  // (A long opening's name gets smaller: always one line, so nothing under it moves.)
  useFitLines(card, check.title, 12);
  return (
    <div ref={card} class="lchat dv-chat ck-card" role="status">
      <div class="ck-in">
        <strong data-fit>{check.title}</strong>
        <p>{check.words}</p>
        <span class="ck-steps" aria-hidden="true">
          {check.steps.map((s, i) => (
            <i key={i} class={s} />
          ))}
        </span>
        {/* (Its room is kept, so nothing in the card moves.) */}
        <small class={check.earlier ? "" : "off"}>Your real game is waiting.</small>
      </div>
    </div>
  );
}

/** Over the board: the notice's 3, 2, 1, and the cover while the other player is still playing the moves back. */
export function CheckLayer({ check }: { check: DuelCheckView }) {
  return (
    <>
      {check.earlier && <i class="ck-earlier" hidden />}
      {check.step === "wait" && <div class="ck-cover" />}
      {check.count !== null && (
        <div class="center-count dv-sx-timer" role="timer">
          <div key={check.count} class="cc-num dv-sx-num" aria-hidden="true">
            {check.count}
          </div>
        </div>
      )}
    </>
  );
}
