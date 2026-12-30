import type { NetTowerPlan } from "@chessroyale/chess/squads";
import { BATTLE_TOWER } from "@chessroyale/core";
import { t } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";

/** What READY or START asks first (your own climb ends, or goes back floors, or turns into a squad climb), or null. */
export interface PlanAsk {
  heading: string;
  note: string;
  /** The squad heads-up (Dec 4): shown with its "Don't show this again" box, and only while it's due (tower.ts squadHeadsUp). */
  headsUp?: true;
}

/** The squad heads-up's words (tower.ts TOWER_WORDS: one copy, here for a pure module). */
export const squadWords = (say = t) => ({ heading: say("tower.headsUp"), note: say("tower.headsUpNote", { floor: BATTLE_TOWER.soloFloors }) });

/** A climb's floor, with its lives once one is spent (Nov 20): "9, 1 life left". */
const at = (plan: { floor: number; lives?: number }, say: typeof t): string => {
  const { floor, lives } = plan;
  if (lives === undefined || lives >= BATTLE_TOWER.lives) return `${floor}`;
  return lives <= 0 ? say("tower.floorNoLives", { floor }) : say("tower.floorLives", { floor, n: lives });
};
const sentences = (...all: (string | false)[]): string => all.filter(Boolean).join(" ");

/**
 * The plan's words for this device (`me`: your member id): what START does (`line`), the up button's words in the floor room (`up`), and
 * what READY or START asks first (`ask`): when it ends your own party climb, or takes it back floors you played alone (the director's call
 * on the review of #835, finding 10, asked first as for an end). The line names your own climb's floor and counts the others' (the delta
 * review of #835, finding 3: named with their floors, a four-member party's line grew past the three lines the clerk's card keeps for it,
 * and everything under it moved); who's in the party shows on its seats, and each is asked about their own climb as they READY.
 * `away`: the leader's name while they're away and may still come back to lead (Dec 30): a plan that isn't your run on together is theirs
 * to say (it may be their own solo climb), so it waits for them, never a new climb that would end yours.
 * A pure module (no app state), so the e2e measures these very words in the card's box (`say`: its own way to the words, outside the app).
 */
export function planWords(plan: NetTowerPlan | undefined, me: string | null, say = t, away: string | null = null): { line: string; up: string; ask: PlanAsk | null; ok: boolean } {
  if (!plan) return { line: "", up: say("tower.startParty"), ask: null, ok: false };
  if (away && plan.kind !== "continue") return { line: say("tower.waitingFor", { names: away }), up: say("tower.startParty"), ask: null, ok: false };
  if (plan.kind === "wait") return { line: fromServer(plan.message), up: say("tower.startParty"), ask: null, ok: false };
  // (Dec 4: the party plays its leader's solo climb, saved for them alone. Their START onto a floor after 10 turns it squad: the heads-up.)
  if (plan.kind === "host") {
    const mine = plan.host === me;
    return {
      // (Only the host is told it turns squad: a friend's own climbs and bests aren't touched.)
      line: mine ? sentences(say("tower.climbGoesOn", { floor: at(plan, say) }), !!plan.turns && say("tower.makesSquad")) : say("tower.joiningClimb", { name: plan.name, floor: at(plan, say) }),
      up: say("tower.upTo", { floor: plan.floor }),
      ask: mine && plan.turns ? { ...squadWords(say), headsUp: true } : null,
      ok: true,
    };
  }
  if (plan.kind === "continue") {
    const back = plan.back ?? [];
    const mine = back.find((b) => b.id === me)?.floor;
    const others = back.length - (mine === undefined ? 0 : 1);
    const goes = mine !== undefined ? say(others ? "tower.yoursBackMore" : "tower.yoursBack", { floor: mine, n: others }) : others > 0 && say("tower.climbsBack", { n: others });
    return {
      line: sentences(say("tower.togetherGoesOn", { floor: at(plan, say) }), goes),
      up: say("tower.upTo", { floor: plan.floor }),
      ask: mine === undefined ? null : { heading: say("tower.backAsk", { floor: plan.floor }), note: say("tower.backNote", { from: mine, floor: plan.floor }) },
      ok: true,
    };
  }
  const mine = plan.ends.find((e) => e.id === me)?.floor ?? null;
  const others = plan.ends.length - (mine === null ? 0 : 1);
  const ends = mine !== null ? say(others ? "tower.endsYoursMore" : "tower.endsYours", { floor: mine, n: others }) : others > 0 && say("tower.endsClimbs", { n: others });
  return {
    line: sentences(say("tower.newClimb"), ends),
    up: say("tower.newClimbUp"),
    ask: mine === null ? null : { heading: say("tower.newClimbAsk"), note: say("tower.newClimbNote", { floor: mine }) },
    ok: true,
  };
}

/** The party's leader's name while they're away (planWords' `away`), or null. */
export const leaderAway = (p: { leaderId: string | null; members: readonly { id: string; name: string; connected: boolean }[] } | null): string | null => {
  const lead = p?.members.find((m) => m.id === p.leaderId);
  return lead && !lead.connected ? lead.name : null;
};

/** The leader's plan line while some of the others haven't readied (START greyed): the plan, then how many (the seats' ✓ show who). */
export const planWaiting = (line: string, waiting: number, say = t): string => sentences(line, say("tower.notReady", { n: waiting }));
