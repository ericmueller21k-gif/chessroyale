import { useEffect, useRef, useState } from "preact/hooks";
import type { GameView, Standing } from "../game.ts";
import { clockShown } from "../clock-text.ts";
import { t } from "../i18n/index.ts";

/** Seconds left on your move at which the small clock turns red. */
export const URGENT_SECONDS = 5;
/** Your bank (time left in the game) shows red below this. */
const LOW_BANK_MS = 60_000;

/** A move clock that's running: its start and deadline, and whether it's yours (your team's turn). */
export interface TurnClock {
  startsAt: number;
  deadline: number;
  /** Your own move clock (your turn): it goes red near zero and your bank runs down with it. */
  yours: boolean;
  /** You've moved: your bank stops where it was, and the seconds left are only the others' (never red). */
  done?: boolean;
  /** Extra time (CROWD_MIDGAME): your move's own time ended here; past it the seconds are your extra 30 s, which your bank doesn't pay for. */
  paidUntil?: number;
}

/** Crowd 50 v 50's Extra time on the clock: how many extra 30 s you have left of the `total` you got, and whether one is running. */
export interface ExtraClock {
  left: number;
  total: number;
  on: boolean;
}

/**
 * The small clock at the board's top right, in the line above the board (never over the squares): the seconds left on
 * this move and your bank, your time left in the game (the leaderboard's BANK). The seconds turn red under 5 s on your
 * own move; the bank under a minute. With no move clock running (the reveal), a dash keeps the seconds' place.
 * No labels (they didn't fit beside the line above the board): "12s" and "9:50" read apart by their formats, and the
 * bank is the same number as the leaderboard's BANK column. The full words are its title and label.
 */
export function BoardClock({ match, you, turn, extra }: { match: GameView; you: Standing | undefined; turn: TurnClock | null; extra?: ExtraClock }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!turn) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [!!turn]);
  // Your bank stops when you move (what's left of your thinking time is kept).
  const doneAt = useRef<number | null>(null);
  if (turn?.done && doneAt.current === null) doneAt.current = Math.min(now, turn.deadline);
  if (!turn?.done) doneAt.current = null;

  // (Your row comes from the screen, which reads the standings anyway: this redraws ten times a second.)
  const me = you;
  const runs = !!turn?.yours && !!me && !me.out;
  const thought = runs ? Math.max(0, Math.min(doneAt.current ?? now, turn!.paidUntil ?? Infinity) - turn!.startsAt) : 0;
  // (Each move adds a few seconds to the bank before its clock starts, as the scoreboard's Bank does.)
  const bank = !me || me.out ? null : runs ? Math.max(0, me.bankMs + match.settings.timeIncrementSeconds * 1000 - thought) : me.bankMs;
  const secs = turn ? Math.max(0, Math.ceil((turn.deadline - Math.max(now, turn.startsAt)) / 1000)) : null;
  // (On extra time the clock is amber; red only near the end of the last one.)
  const urgent = secs !== null && runs && !turn!.done && secs <= URGENT_SECONDS && !(extra && extra.left > 0);
  const onExtra = !!extra?.on && runs && !turn!.done;
  const low = bank !== null && bank < LOW_BANK_MS;
  if (secs === null && bank === null) return null;
  const label = [
    secs !== null ? t(onExtra ? "match.clockExtra" : "match.clockMove", { n: secs }) : null,
    bank !== null ? t("match.clockBank", { time: clockShown(bank) }) : null,
    extra ? t("match.clockExtras", { n: extra.left }) : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div data-tut="clock" class={`board-clock edge-over${urgent ? " urgent" : ""}${onExtra ? " extra" : ""}${turn && !runs ? " theirs" : ""}${turn?.done ? " done" : ""}`} title={label} aria-label={label}>
      {/* (Its place kept with a dash when no move clock runs (the reveal), so the clock keeps its width: Eric's "nothing shifts".) */}
      {secs !== null ? (
        <span class="bc-turn">
          {secs}
          <small>s</small>
        </span>
      ) : (
        <span class="bc-turn idle" aria-hidden="true">
          –
        </span>
      )}
      {bank !== null && (
        <span class={`bc-bank${low ? " low" : ""}`}>{clockShown(bank)}</span>
      )}
      {extra && (
        <span class="bc-extra" aria-hidden="true">
          {"●".repeat(Math.max(0, extra.left))}
          {extra.total > extra.left && <i>{"●".repeat(extra.total - Math.max(0, extra.left))}</i>}
        </span>
      )}
    </div>
  );
}
