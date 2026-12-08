import type { ComponentChildren } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { BATTLE_TOWER, TICKET_STACK, TOWER_SHOP, floorTickets } from "@chessroyale/core";
import { play, warmSounds } from "../sound.ts";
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

/** Where each ticket shoots out to (px from the stack's middle) and its turn there: a few directions, up and out, taken in turn. */
const SPRAY: readonly { dx: number; dy: number; r: number }[] = [
  { dx: -44, dy: -30, r: -40 },
  { dx: 40, dy: -36, r: 35 },
  { dx: -14, dy: -52, r: -15 },
  { dx: 22, dy: -50, r: 25 },
  { dx: -50, dy: -6, r: -60 },
  { dx: 52, dy: -10, r: 55 },
];
/** Each ticket's start after the one before (ms), and one ticket's flight out and back down (ms): tickets.css's `tk-toss`. */
export const TOSS_GAP_MS = TICKET_STACK.gapMs;
export const TOSS_MS = TICKET_STACK.tossMs;
/** When in its flight a ticket lands on its pile (tickets.css `tk-toss`'s 88%). */
const LAND_AT = 0.88;
/** A pile's width and the room between piles (px); each ticket in a pile this much above the one under it. */
const PILE_W = 32;
const PILE_GAP = 4;
const RISE = 2.4;
/** The most a floor pays (its tickets and its best moves'): the piles' room, kept from the start so nothing moves when they come. */
export const PILES_MAX = Math.ceil((floorTickets(BATTLE_TOWER.floors) + TOWER_SHOP.bestMove.perFloor) / TICKET_STACK.pile);
const PILES_W = PILES_MAX * PILE_W + (PILES_MAX - 1) * PILE_GAP;

/**
 * The stack's line for a floor's best-move tickets (v2, Dec 7, phase C): how many of the `earned` tickets this floor paid were for best
 * moves, named as the floor's own so it never reads as part of your whole balance (the review of #1319, m4).
 */
export const bestMovesLine = (n: number, earned: number): string =>
  n === 1 ? `1 of the ${earned} you won came from a best move.` : `${n} of the ${earned} you won came from best moves.`;

/**
 * A floor's tickets on the result screen (Eric, Dec 5: "they just kind of shoot out in different directions and then... land... a single
 * stack"; Dec 7, a floor paying 30: "it should just do more stack, and then it can do multiple piles of stacking"): every one of the
 * `earned` tickets shoots out from the middle, each its own way, then falls onto a pile, TICKET_STACK.pile to a pile, the piles side by
 * side, each pile settling with a papery riffle (`ticketRiffle`, one a pile, as its first ticket lands). Its count pops beside them ("+30";
 * the end screen's `es-land`, reused), with `total` after it: "You have 23 tickets." (null: not known, the line kept). `under`: the line
 * under the count, beside the piles too (the result screen's "Next: floor 4 …"), so the stack adds no row of its own and the screen's
 * button stays on a small phone's screen (the review of #1276, m1). `go`: false until the end screen's XP has filled (Eric, Dec 7: the
 * tickets come after the bar, never with it); until then the box is there, empty. About 42 px tall, the piles' room the most a floor pays.
 * CSS only, one animation per ticket, nothing per frame (the riffles on timers); with reduced motion they're drawn piled, one riffle. The
 * box keeps its size before, during and after (`earned` 0: empty, the box still there), so nothing on the screen moves.
 */
export function TicketStack({ earned, total, bestMoves = 0, under, go = true }: { earned: number; total: number | null; bestMoves?: number; under?: ComponentChildren; go?: boolean }) {
  // (Decided once, as the stack first draws: a redraw never restarts it. TowerResult keys it by `go` and the server's answer.)
  const [n] = useState(() => (go ? Math.max(0, earned) : 0));
  const piles = Math.min(PILES_MAX, Math.ceil(n / TICKET_STACK.pile));
  // (Each ticket's pile: the first PILES_MAX - 1 piles hold `pile` each, the last any more there are.)
  const pileOf = (i: number) => Math.min(piles - 1, Math.floor(i / TICKET_STACK.pile));
  const left0 = (PILES_W - (piles * PILE_W + (piles - 1) * PILE_GAP)) / 2;
  const landed = Math.max(0, n - 1) * TOSS_GAP_MS + TOSS_MS;
  // (A riffle as each pile's first ticket lands; one at once with reduced motion. On timers, never a frame loop.)
  useLayoutEffect(() => {
    if (!piles) return;
    warmSounds(["ticketRiffle"]);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const at = still ? [0] : Array.from({ length: piles }, (_, j) => j * TICKET_STACK.pile * TOSS_GAP_MS + TOSS_MS * LAND_AT);
    const timers = at.map((ms) => setTimeout(() => play("ticketRiffle"), ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <div
      class="tk-stack"
      data-testid="ticket-stack"
      data-earned={earned}
      data-piles={piles}
      aria-label={n ? `${earned} ${earned === 1 ? "ticket" : "tickets"} earned` : undefined}
    >
      <div class="tk-pile" aria-hidden="true" style={{ width: `${PILES_W}px` }}>
        {Array.from({ length: n }, (_, i) => {
          const j = pileOf(i);
          const k = i - j * TICKET_STACK.pile;
          const x = left0 + j * (PILE_W + PILE_GAP);
          const toss = SPRAY[i % SPRAY.length]!;
          return (
            <span
              key={i}
              class="tk-fly"
              style={{
                left: `${x + 1}px`,
                "--ox": `${PILES_W / 2 - (x + PILE_W / 2)}px`,
                "--dx": `${toss.dx}px`,
                "--dy": `${toss.dy}px`,
                "--r": `${toss.r}deg`,
                "--sy": `${-k * RISE}px`,
                "--rs": `${i % 2 ? 2 : -2}deg`,
                "--d": `${i * TOSS_GAP_MS}ms`,
              }}
            >
              <TicketIcon w={30} />
            </span>
          );
        })}
      </div>
      {/* (Its count and your tickets now on one line beside the pile, and the line under them beside it too.) */}
      <div class="tk-words">
        <p class="tk-line">
          <span class="tk-count" style={{ "--d": `${landed}ms` }}>
            {n > 0 ? `+${earned}` : " "}
          </span>
          <span class="tk-total" style={{ "--d": `${landed}ms` }}>
            {n > 0 && total !== null ? `You have ${total} ${total === 1 ? "ticket" : "tickets"}.` : " "}
          </span>
        </p>
        {/* (A floor with best moves: how many of its tickets were for them, its line there from the start and filled as the count lands.) */}
        {bestMoves > 0 ? (
          <p class="tk-line">
            <span class="tk-why" data-testid="ticket-best" style={{ "--d": `${landed}ms` }}>
              {n > 0 ? bestMovesLine(bestMoves, earned) : " "}
            </span>
          </p>
        ) : null}
        {under}
      </div>
    </div>
  );
}
