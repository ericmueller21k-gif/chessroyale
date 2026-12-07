import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import "../tickets.css";

/**
 * The Battle Tower's ticket (Eric, Dec 5: "we can draw our own tickets"): a small arcade ticket drawn in code, an orange strip with a
 * notch cut from each end, a perforated stub and a star. `w`: its width in CSS pixels (its height is 5/8 of it).
 */
export function TicketIcon({ w = 22, class: cls }: { w?: number; class?: string }) {
  return (
    <svg class={cls ? `tk-icon ${cls}` : "tk-icon"} width={w} height={(w * 5) / 8} viewBox="0 0 32 20" aria-hidden="true">
      {/* (The body: a rounded strip, a half-circle notch cut from the middle of each end.) */}
      <path class="tk-body" d="M3 1h26a2 2 0 0 1 2 2v4a3 3 0 0 0 0 6v4a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-4a3 3 0 0 0 0-6V3a2 2 0 0 1 2-2z" />
      <path class="tk-perf" d="M9 3.5v13" />
      <path class="tk-star" d="M20 5.2l1.35 2.9 3.15.35-2.35 2.15.65 3.1L20 12.1l-2.8 1.6.65-3.1-2.35-2.15 3.15-.35z" />
    </svg>
  );
}

/** Where each ticket shoots out to (px from the stack's middle) and its turn there: a few directions, up and out, the same every time. */
const SPRAY: readonly { dx: number; dy: number; r: number }[] = [
  { dx: -44, dy: -30, r: -40 },
  { dx: 40, dy: -36, r: 35 },
  { dx: -14, dy: -52, r: -15 },
  { dx: 22, dy: -50, r: 25 },
  { dx: -50, dy: -6, r: -60 },
  { dx: 52, dy: -10, r: 55 },
];
/** The most tickets drawn flying (more earned: the stack's count says how many). */
export const STACK_MAX = SPRAY.length;
/** Each ticket's start after the one before (ms), and one ticket's flight out and back down (ms): tickets.css's `tk-toss`. */
export const TOSS_GAP_MS = 70;
export const TOSS_MS = 900;

/**
 * The stack's line for a floor's best-move tickets (v2, Dec 7, phase C): how many of the `earned` tickets this floor paid were for best
 * moves, named as the floor's own so it never reads as part of your whole balance (the review of #1319, m4).
 */
export const bestMovesLine = (n: number, earned: number): string =>
  n === 1 ? `1 of the ${earned} you won came from a best move.` : `${n} of the ${earned} you won came from best moves.`;

/**
 * A floor's tickets on the result screen (Eric, Dec 5: "they just kind of shoot out in different directions and then... land... a single
 * stack"): `earned` tickets (at most STACK_MAX drawn) shoot out from the middle, each its own way, then fall into one stack, a little
 * apart, and its count pops beside it ("+4"; the end screen's `es-land`, reused), with `total` after it: "You have 23 tickets." (null: not
 * known, the line kept). `under`: the line under the count, beside the pile too (the result screen's "Next: floor 4 …"), so the stack adds
 * no row of its own and the screen's button stays on a small phone's screen (the review of #1276, m1). About 40 px tall. CSS only, one
 * animation per ticket, nothing per frame; with reduced motion they're drawn stacked. The box keeps its size before, during and after
 * (`earned` 0: empty, the box still there), so nothing on the screen moves.
 */
export function TicketStack({ earned, total, bestMoves = 0, under }: { earned: number; total: number | null; bestMoves?: number; under?: ComponentChildren }) {
  // (Decided once, as the stack first draws: a redraw never restarts it.)
  const [n] = useState(() => Math.min(STACK_MAX, Math.max(0, earned)));
  const landed = (n - 1) * TOSS_GAP_MS + TOSS_MS;
  return (
    <div
      class="tk-stack"
      data-testid="ticket-stack"
      data-earned={earned}
      aria-label={earned ? `${earned} ${earned === 1 ? "ticket" : "tickets"} earned` : undefined}
    >
      <div class="tk-pile" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            class="tk-fly"
            style={{
              "--dx": `${SPRAY[i]!.dx}px`,
              "--dy": `${SPRAY[i]!.dy}px`,
              "--r": `${SPRAY[i]!.r}deg`,
              "--sy": `${-i * 4}px`,
              "--rs": `${i % 2 ? 3 : -3}deg`,
              "--d": `${i * TOSS_GAP_MS}ms`,
            }}
          >
            <TicketIcon w={30} />
          </span>
        ))}
      </div>
      {/* (Its count and your tickets now on one line beside the pile, and the line under them beside it too.) */}
      <div class="tk-words">
        <p class="tk-line">
          <span class="tk-count" style={{ "--d": `${landed}ms` }}>
            {earned > 0 ? `+${earned}` : " "}
          </span>
          <span class="tk-total" style={{ "--d": `${landed}ms` }}>
            {earned > 0 && total !== null ? `You have ${total} ${total === 1 ? "ticket" : "tickets"}.` : " "}
          </span>
        </p>
        {/* (A floor with best moves: how many of its tickets were for them, its line there from the start and filled as the count lands.) */}
        {bestMoves > 0 ? (
          <p class="tk-line">
            <span class="tk-why" data-testid="ticket-best" style={{ "--d": `${landed}ms` }}>
              {earned > 0 ? bestMovesLine(bestMoves, earned) : " "}
            </span>
          </p>
        ) : null}
        {under}
      </div>
    </div>
  );
}
