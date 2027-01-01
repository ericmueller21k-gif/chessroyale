import { useEffect, useState } from "preact/hooks";
import { BATTLE_TOWER, TICKET_STACK, bestMoveTickets, crateDef, crateName, floorBossCount, floorTickets, floorUnlocks, stackTickets } from "@chessroyale/core";
import { partOf } from "../boss-side.ts";
import { floorOutcome, floorRating, livesLeftWords, livesOf, lostWords, towerApi, type FloorOutcome, type TicketsPaid, type TowerEnd } from "../tower.ts";
import { CRATE_ART } from "../components/RewardBox.tsx";
import { TicketsEarned } from "../components/Ticket.tsx";
import { pixelCentered } from "../pixel-type.ts";
import type { GameView } from "../game.ts";
import { refreshUnlocks } from "../unlocks.ts";
import { loadTowerAhead } from "../town/tower-ahead.ts";
import { Fit } from "../components/Fit.tsx";
import { asEnglish, t } from "../i18n/index.ts";
import { Beaten } from "./TowerBar.tsx";

/** The next floor's line: "Next: floor 9 · 2 bosses · rating 1270". */
const nextLine = (floor: number) => t("tower.next", { floor, n: floorBossCount(floor), rating: floorRating(floor) });

/** A floor not won, short, for the end screen's headline line (Eric, Nov 20): "Floor 4 lost · 1 life left". */
const shortNotWon = (outcome: FloorOutcome | "left", floor: number, lives: number) =>
  t(outcome === "drawn" ? "tower.shortDrawn" : outcome === "left" ? "tower.shortLeft" : "tower.shortLost", { floor, lives: livesLeftWords(lives) });

/**
 * A climb that has ended (Dec 20, Eric: "when it ends ... it looks kind of like the same"): the floor it ended on, the floors cleared and
 * the bosses beaten on the way (this climb's, floor 1's first), and whether it set a new best (null: not known yet, the server's word to
 * come; never for a party's climb, whose best is the server's alone).
 */
export interface TowerClimbView {
  floor: number;
  cleared: number;
  bosses: readonly string[];
  newBest: boolean | null;
}

/** A tower floor's end, as its end screen shows it: the headline's line and tone, the line under it, the result's state. */
export interface TowerEndView {
  /** The headline's title in place of "Defeat" or "Victory!": "Climb over" once the climb has ended (Dec 20). */
  title?: string;
  /** The climb, once it has ended (its last life spent, or the top): the end screen's summary (TowerClimb). */
  climb?: TowerClimbView;
  /** The headline's line: "Floor 3 cleared!", "Floor 4 lost · 1 life left" (never the tower's floor count). */
  line: string;
  /** The same in English: its place under the title is the English one's in every language (EndHeadline). */
  lineEn: string;
  tone: "win" | "loss" | "draw";
  /** Under it, by the button: "Next: floor 4 · 3 bosses · rating 660", the recap, or "Saving your run…" (a won floor's: none, Dec 10). */
  sub: string;
  /** The server couldn't take the result: why (a won floor shows it in the tickets' place). */
  error?: string;
  /** The result's state, for its box's `data-tower-result`. */
  state: string;
  party: boolean;
  /** The button waits for the server's word (a solo floor's). */
  waiting: boolean;
  /**
   * The floor's tickets (Dec 5; Dec 10, in the XP's box: TowerTickets): `stack`, the match was won here, so they come; `tickets`, what the floor paid, once known (a solo floor's: the server's answer, `total` your tickets now; a party floor's:
   * the floor's own count, its match room paying it, `total` null).
   */
  stack: boolean;
  tickets?: { earned: number; total: number | null; best?: number };
  /** A party's floor won on your own copy: this floor, whose crate (if it paid you one) is named with its tickets. */
  crateOn?: number;
}

/** The best moves you found on this floor, as the match counted them (the boss view's `bestMoves`, yours by your seat's id). */
function bestFound(match: GameView): number {
  const me = match.standings().find((s) => s.isYou)?.id;
  return me ? bestMoveTickets(match.boss?.bestMoves?.[me]) : 0;
}

/** Boingo's towers on this floor (Dec 14): the tickets their heights pay, on any end but a leave (core stackTickets). */
function towerFound(match: GameView): number {
  return match.boss ? stackTickets(partOf(match.boss, "clown").powers?.stackHeights ?? []) : 0;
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
  const lined = () => free
    ? t("tower.leftWaits", { floor })
    : status === "top"
      ? won
        ? t("tower.top")
        : t(outcome === "drawn" ? "tower.topDrawn" : "tower.topLost", { floor })
      : status === "open"
        ? won
          ? t("tower.cleared", { floor })
          : shortNotWon(outcome, floor, lives)
        : shortNotWon(outcome, floor, 0);
  // (The climb over, its last life spent or the top reached (Dec 20): "Climb over" and its summary, from the floors this device knows; the
  // new best once the server has said it, against the solo best the floor began with.)
  const over = !free && status !== "open";
  const climb: TowerClimbView | undefined = over
    ? { floor, cleared: play.beaten.length + (won ? 1 : 0), bosses: [...play.beaten.flat(), ...(won ? play.bosses : [])], newBest: said ? !said.squad && said.best > play.best : null }
    : undefined;
  const best = end ? (end.best ? t(end.squad ? "tower.bestSquad" : "tower.bestSolo", { floor: end.best }) : t(end.squad ? "tower.noBestSquad" : "tower.noBestSolo")) : "";
  const sub = !end ? t("tower.saving") : (end.error ?? (status === "open" ? nextLine(free ? floor : n) : [lostWords(end.lost), best].filter(Boolean).join(". ")));
  // (The tickets' box from the match's own win, before the server answers; what it paid once it has. Boingo's towers pay on a loss or a
  // draw too, Dec 14: then the box shows them alone.)
  const tower = !left ? towerFound(match) : 0;
  const paid: TicketsPaid | undefined = won || tower ? said?.tickets : undefined;
  return {
    ...(status === "out" && !free ? { title: t("tower.climbOver") } : {}),
    ...(climb ? { climb } : {}),
    line: lined(),
    lineEn: asEnglish(lined),
    tone: won ? "win" : outcome === "drawn" && !left ? "draw" : "loss",
    sub,
    state: free ? "free" : status === "open" ? (won ? "won" : "lost") : status,
    party: false,
    waiting: !end,
    stack: !left && (played === "won" || tower > 0),
    ...(end?.error ? { error: end.error } : {}),
    ...(paid ? { tickets: paid } : {}),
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
  const tower = !left ? towerFound(match) : 0;
  const lives = won ? going : going - 1;
  const top = floor >= BATTLE_TOWER.floors && lives >= 0;
  const lined = () => left
    ? t("tower.youLeft", { floor })
    : top && won
      ? t("tower.top")
      : won
        ? t("tower.cleared", { floor })
        : shortNotWon(outcome, floor, Math.max(0, lives));
  // (Whose climb it saves: everyone's copy, or a host's solo climb (Dec 4).)
  const tp = match.towerParty!;
  const saved = tp.mine === "solo" ? t("tower.savedYours") : tp.mine === "none" ? (tp.host ? t("tower.savedNamed", { name: tp.host }) : t("tower.savedHost")) : t("tower.savedAll");
  // (Not for a leaver: their own leave is what their climb keeps, never the party's result.)
  const sub = left ? "" : !top && lives >= 0 ? nextLine(floor + 1) : saved;
  // (The party's climb over (Dec 20): its summary as a solo climb's, from the floors the party's strip knows.)
  const over = !left && (top || lives < 0);
  return {
    ...(!left && !top && lives < 0 ? { title: t("tower.climbOver") } : {}),
    ...(over ? { climb: { floor, cleared: tp.beaten.length + (won ? 1 : 0), bosses: [...tp.beaten.flat(), ...(won ? tp.bosses : [])], newBest: null } } : {}),
    line: lined(),
    lineEn: asEnglish(lined),
    tone: won ? "win" : outcome === "drawn" && !left ? "draw" : "loss",
    sub,
    state: left ? "out" : top ? "top" : won ? "won" : lives >= 0 ? "lost" : "out",
    party: true,
    waiting: false,
    // (A party floor's tickets: each member's own, paid by the match room as it writes their climb (server tower.ts partyFloorWrite); none
    // for someone helping in another's climb (`mine` "none": no climb of theirs moved, as no crate or best).)
    // (Boingo's towers on it, Dec 14: theirs on any end but a leave, the room's count.)
    stack: (won || tower > 0) && tp.mine !== "none",
    ...(won && tp.mine === "party" ? { crateOn: floor } : {}),
    ...((won || tower > 0) && tp.mine !== "none" ? { tickets: { earned: (won ? floorTickets(floor) + bestFound(match) : 0) + tower, total: null, best: won ? bestFound(match) : 0 } } : {}),
  };
}

/** The crate a floor paid: its picture and "+1 Winter Crate", in the tickets' type. */
function CrateGot({ id }: { id: string }) {
  const Art = CRATE_ART[crateDef(id)?.look ?? "winter"];
  return (
    <p class="tk-have tk-crate" data-testid="tower-crate">
      <span class="tk-crate-art" aria-hidden="true">
        <Art />
      </span>
      <span>{t("results.gotCrates", { n: 1, crate: crateName(id) })}</span>
    </p>
  );
}

/**
 * A won floor's tickets, in the end screen's "XP EARNED" box (Eric, Dec 10: components/Ticket.tsx TicketsEarned), once the XP's sequence has
 * run (`go`; Eric, Dec 7: the tickets come after the bar, never with it) and the floor has paid them. A party floor's room pays each
 * member's own, so your total is asked once (the room has written it by the time the XP has run; no answer: it counts this floor's). The
 * floor not saved: why, in the XP's place. A guest the server didn't pay: nothing, the XP stays.
 */
export function TowerTickets({ end, go }: { end: TowerEndView; go: boolean }) {
  // (Never held back for good: a rewards sequence that hasn't ended by now (its XP never came) lets the tickets go anyway.)
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (go) return;
    const t = setTimeout(() => setLate(true), TICKET_STACK.waitMs);
    return () => clearTimeout(t);
  }, [go]);
  const paid = !!end.tickets;
  const [have, setHave] = useState<{ tickets: number | null; crate?: string } | undefined>(undefined);
  // (Asked once the XP has come, never as the screen opens: the room writes the floor's pay before the XP's.)
  const ask = end.party && paid && (go || late);
  useEffect(() => {
    if (!ask) return;
    let on = true;
    void towerApi.shop().then((a) => {
      if (!on) return;
      const crate = a.ok && end.crateOn !== undefined && a.body.crate?.floor === end.crateOn ? a.body.crate.id : undefined;
      setHave({ tickets: a.ok && typeof a.body.tickets === "number" ? a.body.tickets : null, ...(crate ? { crate } : {}) });
    });
    return () => {
      on = false;
    };
  }, [ask]);
  if (!(go || late) || !end.stack) return null;
  if (end.tickets) {
    const total = end.party ? have?.tickets : end.tickets.total;
    return total === undefined ? null : <TicketsEarned earned={end.tickets.earned} total={total} crate={have?.crate && <CrateGot id={have.crate} />} />;
  }
  return end.error ? <TicketsEarned earned={0} total={null} note={end.error} /> : null;
}

/**
 * The floor's line under the rewards and its one button (live as soon as the server has the result: Eric, "buttons work at all times").
 * A won floor has no line (Dec 10: its tickets are shown in the XP's box, what's next in the floor room); the button is the gold arcade
 * one (mockup D), its words "Back to the tower" on screen and its name "Back to the Battle Tower" (Nov 22: never read as leaving it).
 */
export function TowerResult({ end, onBack }: { end: TowerEndView; onBack: () => void }) {
  return (
    <div class="tw-result" data-tower-result={end.state} data-tower-party={end.party ? "" : undefined}>
      {end.climb && <TowerClimb climb={end.climb} />}
      {!end.stack && end.sub && <p class="tw-result-sub">{end.sub}</p>}
      <div class="actions">
        <button type="button" class="btn tw-back" data-tut="tower-back" aria-label={t("tower.backLabel")} disabled={end.waiting} onClick={onBack}>
          <span class="tw-back-arrow" aria-hidden="true" />
          <span class="tw-back-words" style={pixelCentered(t("tower.back").toUpperCase())}>
            <Fit k="tower.back" />
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * A climb's summary as it ends (Dec 20, Eric: "I feel like we need like an extra screen, like or like a little bit more on the end game
 * screen"): the floor reached and the floors cleared, big, side by side; the bosses beaten on the way, their small portraits (the last
 * few, the rest counted: TowerBar.tsx Beaten); and "New best!" once the server has said so, its row kept either way so nothing moves.
 * One box, the end screen's width (--es-col).
 */
export function TowerClimb({ climb }: { climb: TowerClimbView }) {
  return (
    <div class="tw-climb" data-testid="tw-climb">
      <p class="tw-climb-title">{t("tower.yourClimb")}</p>
      <div class="tw-climb-stats">
        <div class="tw-climb-stat" data-testid="tw-climb-floor">
          <b style={pixelCentered(String(climb.floor))}>{climb.floor}</b>
          <span>{t("tower.floorReached")}</span>
        </div>
        <div class="tw-climb-stat" data-testid="tw-climb-cleared">
          <b style={pixelCentered(String(climb.cleared))}>{climb.cleared}</b>
          <span>{t("tower.floorsCleared", { n: climb.cleared })}</span>
        </div>
      </div>
      <div class="tw-climb-bosses" data-testid="tw-climb-bosses">
        {climb.bosses.length ? <Beaten ids={climb.bosses} max={CLIMB_FACES} /> : <span class="tw-climb-none">{t("tower.noneBeaten")}</span>}
      </div>
      <p class="tw-climb-best" data-testid="tw-climb-best" style={climb.newBest ? undefined : { visibility: "hidden" }}>
        {t("tower.newBest")}
      </p>
    </div>
  );
}

/** The most bosses' portraits a climb's summary shows (the last ones; the rest counted, "+12"): one row in the box's width on a phone. */
const CLIMB_FACES = 9;
