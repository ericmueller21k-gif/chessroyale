import type { NetTowerPlan } from "@chessroyale/chess/squads";
import { BATTLE_TOWER } from "@chessroyale/core";

/** What READY or START asks first (your own climb ends, or goes back floors, or turns into a squad climb), or null. */
export interface PlanAsk {
  heading: string;
  note: string;
  /** The squad heads-up (Dec 4): shown with its "Don't show this again" box, and only while it's due (tower.ts squadHeadsUp). */
  headsUp?: true;
}

/** The squad heads-up's words (tower.ts TOWER_WORDS: one copy, here for a pure module). */
const HEADS_UP = {
  heading: "Heads up:",
  note: `Playing with others after floor ${BATTLE_TOWER.soloFloors} turns this climb into a squad climb. It will count for your squad best instead of your solo best.`,
} as const;
export { HEADS_UP as SQUAD_HEADS_UP };

/** "1 party climb", "3 party climbs". */
const climbs = (n: number) => `${n} party climb${n === 1 ? "" : "s"}`;

/**
 * The plan's words for this device (`me`: your member id): what START does (`line`), the up button's words in the floor room (`up`), and
 * what READY or START asks first (`ask`): when it ends your own party climb, or takes it back floors you played alone (the director's call
 * on the review of #835, finding 10, asked first as for an end). The line names your own climb's floor and counts the others' (the delta
 * review of #835, finding 3: named with their floors, a four-member party's line grew past the three lines the clerk's card keeps for it,
 * and everything under it moved); who's in the party shows on its seats, and each is asked about their own climb as they READY.
 * A pure module (no app state), so the e2e measures these very words in the card's box.
 */
export function planWords(plan: NetTowerPlan | undefined, me: string | null): { line: string; up: string; ask: PlanAsk | null; ok: boolean } {
  if (!plan) return { line: "", up: "START", ask: null, ok: false };
  if (plan.kind === "wait") return { line: plan.message, up: "START", ask: null, ok: false };
  // (Dec 4: the party plays its leader's solo climb, saved for them alone. Their START onto a floor after 10 turns it squad: the heads-up.)
  if (plan.kind === "host") {
    const mine = plan.host === me;
    const lives = plan.lives === undefined || plan.lives >= BATTLE_TOWER.lives ? "" : plan.lives <= 0 ? ", no lives left" : `, ${plan.lives} ${plan.lives === 1 ? "life" : "lives"} left`;
    // (Only the host is told it turns squad: a friend's own climbs and bests aren't touched.)
    const squad = plan.turns && mine ? " Playing it together makes it a squad climb." : "";
    return {
      line: mine ? `Your climb goes on: floor ${plan.floor}${lives}.${squad}` : `You're joining ${plan.name}'s climb: floor ${plan.floor}${lives}.${squad}`,
      up: `Up to floor ${plan.floor}`,
      ask: mine && plan.turns ? { ...HEADS_UP, headsUp: true } : null,
      ok: true,
    };
  }
  if (plan.kind === "continue") {
    const back = plan.back ?? [];
    const mine = back.find((b) => b.id === me)?.floor;
    const others = back.length - (mine === undefined ? 0 : 1);
    const goes =
      mine !== undefined ? ` Yours goes back from floor ${mine}${others ? `, and ${others} more` : ""}.` : others ? ` ${climbs(others)} go${others === 1 ? "es" : ""} back to it.` : "";
    // (Its lives once one is spent, Nov 20: "Your climb together goes on: floor 9, 1 life left.")
    const lives = plan.lives === undefined || plan.lives >= BATTLE_TOWER.lives ? "" : plan.lives <= 0 ? ", no lives left" : `, ${plan.lives} ${plan.lives === 1 ? "life" : "lives"} left`;
    return {
      line: `Your climb together goes on: floor ${plan.floor}${lives}.${goes}`,
      up: `Up to floor ${plan.floor}`,
      ask: mine === undefined ? null : { heading: `Back to floor ${plan.floor}?`, note: `Your climb goes back from floor ${mine} to floor ${plan.floor}, where your party left off. Your best floors stay.` },
      ok: true,
    };
  }
  const mine = plan.ends.find((e) => e.id === me)?.floor ?? null;
  const others = plan.ends.length - (mine === null ? 0 : 1);
  const ends = mine !== null ? ` It ends yours on floor ${mine}${others ? `, and ${others} more` : ""}.` : others ? ` It ends ${climbs(others)}.` : "";
  return {
    line: `A new climb from floor 1.${ends}`,
    up: "New climb: floor 1",
    ask: mine === null ? null : { heading: "Start a new climb?", note: `Your party climb on floor ${mine} ends, and this party starts on floor 1.` },
    ok: true,
  };
}

/** The leader's plan line while some of the others haven't readied (START greyed): the plan, then how many (the seats' ✓ show who). */
export const planWaiting = (line: string, waiting: number): string => `${line} ${waiting} not ready yet.`;
