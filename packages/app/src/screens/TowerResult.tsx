import { useEffect, useState } from "preact/hooks";
import { BATTLE_TOWER, TICKET_STACK, bestMoveTickets, floorBossCount, floorTickets, floorUnlocks } from "@chessroyale/core";
import { floorOutcome, floorRating, livesLeftWords, livesOf, lostWords, type FloorOutcome, type TicketsPaid, type TowerEnd } from "../tower.ts";
import { TicketStack } from "../components/Ticket.tsx";
import type { GameView } from "../game.ts";
import { refreshUnlocks } from "../unlocks.ts";
import { loadTowerAhead } from "../town/tower-ahead.ts";

/** The next floor's line: "Next: floor 9 · 2 bosses · rating 1270". */
const nextLine = (n: number) => `Next: floor ${n} · ${floorBossCount(n)} ${floorBossCount(n) === 1 ? "boss" : "bosses"} · rating ${floorRating(n)}`;

/** A floor not won, short, for the end screen's headline line (Eric, Nov 20): "Floor 4 lost · 1 life left". */
const shortNotWon = (outcome: FloorOutcome | "left", floor: number, lives: number) =>
  `Floor ${floor} ${outcome === "drawn" ? "drawn" : outcome === "left" ? "left" : "lost"} · ${livesLeftWords(lives)}`;

/** A tower floor's end, as its end screen shows it: the headline's line and tone, the line under it, the result's state. */
export interface TowerEndView {
  /** The headline's line: "Floor 3 cleared!", "Floor 4 lost · 1 life left" (never the tower's floor count). */
  line: string;
  tone: "win" | "loss" | "draw";
  /** Under it, by the button: "Next: floor 4 · 3 bosses · rating 660", the recap, or "Saving your run…". */
  sub: string;
  /** The result's state, for its box's `data-tower-result`. */
  state: string;
  party: boolean;
  /** The button waits for the server's word (a solo floor's). */
  waiting: boolean;
  /**
   * The floor's tickets (Dec 5): `stack`, the match was won here, so the stack's box is kept from the start (nothing moves when they
   * come); `tickets`, what the floor paid, once known (a solo floor's: the server's answer, `total` your tickets now; a party floor's:
   * the floor's own count, its match room paying it, `total` null).
   */
  stack: boolean;
  tickets?: { earned: number; total: number | null; best?: number };
  /**
   * The best moves this floor pays for (v2, Dec 7, phase C; at most TOWER_SHOP.bestMove.perFloor): the match's own count, known as it
   * ends, so the stack's line for them is there from the start (nothing moves when the server answers). 0: none, no line.
   */
  bestMoves: number;
}

/** The best moves you found on this floor, as the match counted them (the boss view's `bestMoves`, yours by your seat's id). */
function bestFound(match: GameView): number {
  const me = match.standings().find((s) => s.isYou)?.id;
  return me ? bestMoveTickets(match.boss?.bestMoves?.[me]) : 0;
}

/**
 * A tower floor's result (PR 10; PR 11b, Eric, Nov 19: "After the round ends, it's like a victory or defeat screen, like it normally is.
 * And then it takes you back."; the end screen, Nov 20: its line in the headline): the floor and the run, its result sent to the server
 * (once), and one button, "Back to the Battle Tower" (Eric, Nov 22: not "the tower", which could read as leaving it; greyed until the server answers), into the floor room: won, the elevator open to the next
 * floor. Lost, drawn or left (counted) with a life to spend (Eric, Nov 20: "it just takes you on to the next match, and it just
 * counts"): "Floor 8 lost · 1 life left", the elevator open too; with none, the run over, its floors lost listed (the recap). Until the
 * server answers, the run's lives going in say which (the server's word then stands). A leave the server made free: "Floor 8 left · it
 * waits", back to the lobby. Null for a match that isn't a tower floor.
 */
export function useTowerEnd(match: GameView): TowerEndView | null {
  const play = match.tower;
  const [end, setEnd] = useState<TowerEnd | null>(null);
  useEffect(() => {
    if (!play) return;
    let on = true;
    // (A win of a floor that unlocks a boss, the Stranger's: the picker's cards asked again. His notice comes after his farewell in the
    // floor room, which the server's word starts: Town.tsx, unlocks.ts showUnlockNotice. The result is sent first, never held.)
    void play.settle().then((e) => {
      if (e.outcome === "won" && !e.error && floorUnlocks(play.floor, play.bosses).length) refreshUnlocks();
      if (on) setEnd(e);
    });
    return () => {
      on = false;
    };
  }, [play]);
  const p = match.phase;
  // (Dec 9, Eric: "quietly load the Battle Tower floor room AND the tower's main lobby room ... while the result screen shows": a slice a
  // frame, so "Back to the Battle Tower" opens it with no card. town/tower-ahead.ts.)
  const aheadFloor = p.kind === "results" ? (play?.floor ?? match.towerParty?.floor ?? 0) : 0;
  useEffect(() => {
    if (aheadFloor) loadTowerAhead(aheadFloor);
  }, [aheadFloor]);
  const left = p.kind === "results" && !!p.left;
  if (match.towerParty && !play) return partyEnd(match, left);
  if (!play) return null;
  const floor = play.floor;
  // (The run after this floor, and the floor's result: the server's word once it has taken the result (a floor counted lost on another
  // device while this one won it stays lost: the review of #839, finding 2); until then (or if it couldn't be sent), the match's, and
  // as the lives going in say. Resigning after your 2nd move is a loss as the tower counts it.)
  const said = end && !end.error ? end : null;
  const played = p.kind === "results" && p.bossResult && !left ? floorOutcome(p.bossResult) : "lost";
  const outcome = said && said.outcome !== "left" ? said.outcome : played;
  const won = !left && outcome === "won";
  // (A leave the server made free (the floor's bosses rested since it began: the review of #839, finding 6): nothing spent, the same
  // floor waits; Town takes you to the lobby.)
  const free = left && !!said?.free;
  const lives = said ? said.lives : won ? play.lives : Math.max(0, play.lives - 1);
  const on = won || play.lives > 0;
  const status = said ? said.status : on && floor >= BATTLE_TOWER.floors ? "top" : on ? "open" : "out";
  const n = floor + 1;
  const line = free
    ? `Floor ${floor} left · it waits`
    : status === "top"
      ? won
        ? "Top of the tower!"
        : `Floor ${floor} ${outcome === "drawn" ? "drawn" : "lost"} · the top!`
      : status === "open"
        ? won
          ? `Floor ${floor} cleared!`
          : shortNotWon(outcome, floor, lives)
        : `Run over on floor ${floor}`;
  const best = end ? `Best ${end.squad ? "squad" : "solo"}: ${end.best ? `floor ${end.best}` : "none yet"}` : "";
  const sub = !end ? "Saving your run…" : (end.error ?? (status === "open" ? nextLine(free ? floor : n) : [lostWords(end.lost), best].filter(Boolean).join(". ")));
  // (The tickets' box from the match's own win, before the server answers; what it paid once it has.)
  const paid: TicketsPaid | undefined = won ? said?.tickets : undefined;
  return {
    line,
    tone: won ? "win" : outcome === "drawn" && !left ? "draw" : "loss",
    sub,
    state: free ? "free" : status === "open" ? (won ? "won" : "lost") : status,
    party: false,
    waiting: !end,
    stack: !left && played === "won",
    ...(paid ? { tickets: paid } : {}),
    bestMoves: !left && played === "won" ? bestFound(match) : 0,
  };
}

/**
 * A party floor's end (Nov 20; docs/decisions/2026-11-20-tower-party.md): the floor in its line (the party's win, its loss or draw, or
 * your leave), and one button, "Back to the Battle Tower": into the floor room with your party (its room has written every member's copy:
 * town/Town.tsx reads yours there).
 */
function partyEnd(match: GameView, left: boolean): TowerEndView {
  const p = match.phase;
  const outcome = p.kind === "results" && p.bossResult ? floorOutcome(p.bossResult) : "lost";
  const won = !left && outcome === "won";
  const floor = match.towerParty!.floor;
  // (The party's lives after this floor (Nov 20): the room writes the party's result to every copy, one life spent on each for a loss or
  // a draw. Your own leave: free or counted by your moves, your copy's alone (the floor room reads it).)
  const going = livesOf(match.towerParty!.lives);
  const lives = won ? going : going - 1;
  const top = floor >= BATTLE_TOWER.floors && lives >= 0;
  const line = left
    ? `You left floor ${floor}`
    : top && won
      ? "Top of the tower!"
      : won
        ? `Floor ${floor} cleared!`
        : lives >= 0
          ? shortNotWon(outcome, floor, lives)
          : `Climb over on floor ${floor}`;
  // (Whose climb it saves: everyone's copy, or a host's solo climb (Dec 4).)
  const tp = match.towerParty!;
  const saved = tp.mine === "solo" ? "Your climb is saved with the party's result." : tp.mine === "none" ? `${tp.host ?? "The host"}'s climb is saved with the party's result.` : "Every member's climb is saved with the party's result.";
  const sub = !left && !top && lives >= 0 ? nextLine(floor + 1) : saved;
  return {
    line,
    tone: won ? "win" : outcome === "drawn" && !left ? "draw" : "loss",
    sub,
    state: left ? "out" : top ? "top" : won ? "won" : lives >= 0 ? "lost" : "out",
    party: true,
    waiting: false,
    // (A party floor's tickets: each member's own, paid by the match room as it writes their climb (server tower.ts partyFloorWrite); none
    // for someone helping in another's climb (`mine` "none": no climb of theirs moved, as no crate or best).)
    stack: won && tp.mine !== "none",
    ...(won && tp.mine !== "none" ? { tickets: { earned: floorTickets(floor) + bestFound(match), total: null, best: bestFound(match) } } : {}),
    bestMoves: won && tp.mine !== "none" ? bestFound(match) : 0,
  };
}

/** The floor's line under the rewards and its one button (live as soon as the server has the result: Eric, "buttons work at all times"). */
export function TowerResult({ end, go = true, onBack }: { end: TowerEndView; /** The end screen's XP has filled: the tickets can fly (Dec 7). */ go?: boolean; onBack: () => void }) {
  // (Never held back for good: a rewards sequence that hasn't ended by now (its XP never came) lets the tickets go anyway.)
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (go) return;
    const t = setTimeout(() => setLate(true), TICKET_STACK.waitMs);
    return () => clearTimeout(t);
  }, [go]);
  const fly = go || late;
  return (
    <div class="tw-result" data-tower-result={end.state} data-tower-party={end.party ? "" : undefined}>
      {/* (A won floor's tickets, shot out and settled into one stack: Eric, Dec 5. Its box from the start; drawn again once paid. The floor's
          line goes beside the stack, under its count, so the stack adds no row: the review of #1276, m1.) */}
      {end.stack ? (
        <TicketStack
          key={end.tickets && fly ? "paid" : "wait"}
          go={fly}
          earned={end.tickets?.earned ?? 0}
          total={end.tickets?.total ?? null}
          bestMoves={end.bestMoves ? (end.tickets?.best ?? end.bestMoves) : 0}
          under={<p class="tw-result-sub">{end.sub}</p>}
        />
      ) : (
        <p class="tw-result-sub">{end.sub}</p>
      )}
      <div class="actions">
        <button type="button" class="btn btn-primary" style={{ whiteSpace: "nowrap" }} disabled={end.waiting} onClick={onBack}>
          Back to the Battle Tower
        </button>
      </div>
    </div>
  );
}
