import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { BATTLE_TOWER, TICKET_STACK, TOWER_SHOP, floorTickets } from "@chessroyale/core";
import { pixelCentered } from "../pixel-type.ts";
import { play, warmSounds } from "../sound.ts";
import { t } from "../i18n/index.ts";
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


/** Where each ticket shoots out to (px from the piles' middle) and its turn there: a few directions, up and out, taken in turn. */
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
/** The most piles a floor fills (its tickets and its best moves'): the last one takes any more. */
export const PILES_MAX = Math.ceil((floorTickets(BATTLE_TOWER.floors) + TOWER_SHOP.bestMove.perFloor) / TICKET_STACK.pile);
/** A ticket's middle, down from the top of the piles' 42 px box: its 1 px foot and half its height (30 × 5/8) up from the bottom. */
const MID_Y = 42 - 1 - (30 * 5) / 16;

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A won floor's tickets on the result screen, in the XP's own box once its number has flown into the bar (Eric, Dec 10; the brief
 * `tower-result-tickets`, mockup G): "XP EARNED" becomes "TICKETS EARNED" and the XP's number and its "Win +50" go; a small ticket with your
 * tickets before this floor (×0) shows where "Win +50" was, as every one of the `earned` tickets shoots out and falls onto a pile where the
 * number was (Dec 5 and 7: TICKET_STACK.pile to a pile, side by side, a papery riffle a pile), its count ("+30") popping beside them. Then
 * one by one, top first, they move and shrink into the small ticket, which bounces as each lands while your total counts up by one to
 * `total` (your tickets now; null: not known, so it counts this floor's). It stays. `note`: no tickets to show, this line in the XP's
 * place instead (the floor couldn't be saved). Drawn over the XP's box (`.tk-over`, absolute), so nothing on the screen moves at any step.
 * `crate`: the floor paid a crate too, its line where the piles were once they've gone in.
 * CSS animations, one a ticket, nothing per frame; a tap skips to the end; reduced motion: the end at once, one riffle.
 */
export function TicketsEarned({ earned, total, note, crate }: { earned: number; total: number | null; note?: string; crate?: ComponentChildren }) {
  const n = note ? 0 : Math.max(0, earned);
  const to = total ?? n;
  const from = Math.max(0, to - n);
  const piles = Math.min(PILES_MAX, Math.ceil(n / TICKET_STACK.pile));
  // (Each ticket's pile: the first PILES_MAX - 1 piles hold `pile` each, the last any more there are.)
  const pileOf = (i: number) => Math.min(piles - 1, Math.floor(i / TICKET_STACK.pile));
  // (The piles' box is as wide as the piles this floor fills, known before the first ticket lands, so it's centered under the heading
  // from the first frame and never re-centered as a pile appears; "+30" hangs beside it, out of the row's flow.)
  const pilesW = Math.max(PILE_W, piles * PILE_W + (piles - 1) * PILE_GAP);
  const landed = Math.max(0, n - 1) * TOSS_GAP_MS + TOSS_MS;
  const [phase, setPhase] = useState<"stack" | "in" | "done">(() => (n && !reduced() ? "stack" : "done"));
  const pile = useRef<HTMLDivElement>(null);
  const icon = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const got = useRef(0);
  const end = useRef<() => void>(() => {});
  const shown = (v: number) => {
    const t = count.current?.firstChild;
    if (t) t.textContent = `×${v}`;
  };
  useLayoutEffect(() => {
    if (!n) return;
    warmSounds(["ticketRiffle", "questTick"]);
    if (phase === "done") {
      play("ticketRiffle");
      return;
    }
    // (A riffle as each pile's first ticket lands; then, the piles settled, into the small ticket. On timers, never a frame loop.)
    const timers = Array.from({ length: piles }, (_, j) => setTimeout(() => play("ticketRiffle"), j * TICKET_STACK.pile * TOSS_GAP_MS + TOSS_MS * LAND_AT));
    timers.push(
      setTimeout(() => {
        // (Where the small ticket's middle is, in the piles' own pixels: each ticket's flight ends there, tickets.css `tk-in`.)
        const p = pile.current;
        const c = icon.current?.getBoundingClientRect();
        if (!p || !c) return end.current();
        const b = p.getBoundingClientRect();
        const k = b.width / p.offsetWidth || 1;
        p.style.setProperty("--tx", `${(c.left + c.width / 2 - b.left) / k}px`);
        p.style.setProperty("--ty", `${(c.top + c.height / 2 - b.top) / k}px`);
        setPhase("in");
      }, landed + TICKET_STACK.holdMs),
    );
    const skip = () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("pointerdown", tap, true);
      shown(to);
      setPhase("done");
    };
    end.current = skip;
    // (A tap anywhere but a button skips to the end, as the XP's does.)
    const tap = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("button, a, input, select, textarea, label, [role='button'], [role='dialog'], .mm-corner")) return;
      skip();
    };
    document.addEventListener("pointerdown", tap, true);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("pointerdown", tap, true);
    };
  }, []);
  // (Each ticket into the small ticket: the count up by one and a bounce; the last ends it.)
  const landIn = (e: AnimationEvent) => {
    if (e.animationName !== "tk-in" || phase !== "in") return;
    got.current++;
    shown(from + got.current);
    icon.current?.animate([{ transform: "scale(1.45)" }, { transform: "scale(1)" }], { duration: TICKET_STACK.bounceMs, easing: "ease-out" });
    play("questTick");
    if (got.current >= n) end.current();
  };
  if (note)
    return (
      <div class="tk-over" data-testid="ticket-note">
        <span class="es-earned-label tk-spacer" aria-hidden="true" style={pixelCentered("XP EARNED", 1)}>
          XP EARNED
        </span>
        <p class="tk-note">{note}</p>
      </div>
    );
  return (
    <div class="tk-over" data-tut="tickets" data-testid="ticket-stack" data-tix={phase} data-earned={earned} data-piles={piles} data-total={to} aria-label={t("tower.ticketsEarned", { n: earned })}>
      <span class="es-earned-label tk-label" style={pixelCentered(t("tower.ticketsLabel"), 1)}>
        {t("tower.ticketsLabel")}
      </span>
      {phase === "done" && crate}
      <div class="tk-row" aria-hidden="true" hidden={phase === "done" && !!crate}>
        <div class="tk-pile" ref={pile} style={{ width: `${pilesW}px` }} onAnimationEnd={landIn}>
          {Array.from({ length: n }, (_, i) => {
            const j = pileOf(i);
            const k = i - j * TICKET_STACK.pile;
            const x = j * (PILE_W + PILE_GAP);
            const toss = SPRAY[i % SPRAY.length]!;
            return (
              <span
                key={i}
                class="tk-fly"
                style={{
                  left: `${x + 1}px`,
                  "--ox": `${pilesW / 2 - (x + PILE_W / 2)}px`,
                  "--dx": `${toss.dx}px`,
                  "--dy": `${toss.dy}px`,
                  "--r": `${toss.r}deg`,
                  "--sy": `${-k * RISE}px`,
                  "--rs": `${i % 2 ? 2 : -2}deg`,
                  "--d": `${i * TOSS_GAP_MS}ms`,
                  // (Into the small ticket: the top one first, one every inGapMs; its middle's way there from where it lies.)
                  "--di": `${(n - 1 - i) * TICKET_STACK.inGapMs}ms`,
                  "--cx": `${x + 1 + 15}px`,
                  "--cy": `${MID_Y}px`,
                }}
              >
                <TicketIcon w={30} />
              </span>
            );
          })}
        </div>
        <span class="tk-count" style={{ "--d": `${landed}ms`, left: `calc(50% + ${pilesW / 2 + 10}px)` }}>
          +{earned}
        </span>
      </div>
      {/* (Your tickets: before this floor until they come in, then counting up by one to your total.) */}
      {/* (The ticket and its count centered as a pair at the total's width: the type's blank column after its last digit made up on the left.) */}
      <p class="tk-have" data-testid="ticket-total" style={{ paddingLeft: "0.125em" }}>
        <span class="tk-have-icon" ref={icon}>
          <TicketIcon w={22} />
        </span>
        {/* (As wide as the total's own digits from the first frame (the type's letters are 1 em each), so the ticket never moves as it counts.) */}
        <span class="tk-have-n" ref={count} style={{ width: `${String(to).length + 1}em` }}>{`×${phase === "done" ? to : from}`}</span>
      </p>
    </div>
  );
}
