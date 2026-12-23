import { SQUADS } from "@chessroyale/core";
import { defaultClock, squadsVotes } from "@chessroyale/chess/squads";
import { squadName } from "../../squads-view.ts";
import type { Line, Step } from "../types.ts";
import type { SquadsDemo } from "./demo.ts";
import { seatId } from "./server.ts";

const k = (name: string) => `tutorial.squads.${name}`;
const clock = defaultClock();
const relayBoards = SQUADS.boards.relay;
/** The vote zone the lesson lights: the vote's own default. */
const zone = (index: number) => {
  const v = squadsVotes()[index]!;
  return `vote-zone-${v.options[v.defaultOption]!.id}`;
};
/** All of a vote's, and the squads' list beside them: his box keeps off them, so it's under the choices. */
const zones = (index: number) => [...squadsVotes()[index]!.options.map((o) => `vote-zone-${o.id}`), "sq-standings"];
/** A teammate's name (the unit test checks each one did what its line says). */
const mate = (d: SquadsDemo, seat: number) => d.client.nameOf(seatId(0, seat));

/** A computer's squad list, too long for a low window: scrolled past your pinned row, so all eight squads show whole, then back to its top. */
async function listFrom(d: SquadsDemo, to: "all" | "top"): Promise<void> {
  const rows = globalThis.document?.querySelector<HTMLElement>(".tut-stage .sq-standings-rows");
  const first = rows?.querySelector<HTMLElement>(".sq-pin + *");
  if (!rows || !first || rows.scrollHeight <= rows.clientHeight) return;
  const past = first.getBoundingClientRect().top - rows.getBoundingClientRect().top + rows.scrollTop - 8;
  rows.scrollTo({ top: to === "all" ? past : 0, behavior: d.ctx.reduced ? "auto" : "smooth" });
  await d.ctx.wait(400);
}

/** What he says in the beam of light. */
export const SQUADS_OPENING: readonly Line[] = [{ k: k("beam"), vars: { size: SQUADS.squadSize } }];

type Move = Pick<Step<SquadsDemo>, "id" | "say" | "vars" | "skipAhead" | "before" | "after">;
/** A move on your big board: its piece, then its square (his words stay up). `after` is played once both are tapped. */
const move = (uci: string, { after = (d) => d.move(), ...step }: Move): Step<SquadsDemo>[] => [
  { ...step, light: "sq-board", only: `square:${uci.slice(0, 2)}@sq-board` },
  { id: `${step.id}-to`, light: "sq-board", only: `square:${uci.slice(2, 4)}@sq-board`, after },
];

/** The lesson, step by step (the script: notes/tutorial/squads.md on claude/director-notes). */
export const SQUADS_STEPS: readonly Step<SquadsDemo>[] = [
  // ---------------- Your squad ----------------
  { id: "squad", before: (d) => d.ctx.pawn.flyTo("sq-seat"), say: k("squad"), vars: () => ({ squad: squadName(0), friends: SQUADS.partyMax - 1 }), light: "sq-mine" },
  { id: "lobby", say: k("lobby"), vars: () => ({ squads: SQUADS.squadCount }), light: "sq-squads" },

  // ---------------- The votes ----------------
  { id: "vote-mode", before: (d) => (d.stage.openVote(0), d.play(700)), say: k("voteMode"), only: zone(0), clearWide: zones(0), after: (d) => d.vote(0) },
  { id: "vote-start", before: (d) => (d.stage.openVote(1), d.play(900)), say: k("voteStart"), only: zone(1), clearWide: zones(1), after: (d) => d.vote(1) },
  { id: "vote-clock", before: (d) => (d.stage.openVote(2), d.play(900)), say: k("voteClock"), vars: () => ({ clock: clock.label }), only: zone(2), clearWide: zones(2), after: (d) => d.vote(2) },
  { id: "voted", say: k("voted"), vars: () => ({ clock: clock.label }), light: `vote-card-${clock.id}`, after: (d) => (d.stage.leaveVote(1000), d.play(1000)) },

  // ---------------- Round 1, Relay ----------------
  {
    id: "relay",
    before: async (d) => {
      d.stage.drawBracket();
      d.stage.openMatch(0);
      await d.play(400);
    },
    say: k("relay"),
    vars: () => ({ them: squadName(1), boards: relayBoards, need: Math.floor(relayBoards / 2) + 1 }),
    light: "sq-card",
  },
  ...move("e2e4", { id: "first-move", before: (d) => d.half(), say: k("firstMove") }),
  {
    id: "boards",
    before: async (d) => {
      await d.end(SQUADS.moveShowSeconds * 1000);
      await d.half();
      await d.end(SQUADS.moveShowSeconds * 1000);
    },
    say: [k("boards"), k("boardsWatch")],
    light: "sq-boards",
  },
  { id: "order", say: k("order"), light: "sq-turns" },
  ...move("g1f3", { id: "next-board", before: (d) => d.half(), say: k("nextBoard"), vars: (d) => ({ mate: mate(d, 1) }) }),
  { id: "clock", say: [k("clock"), k("clockFree")], vars: () => ({ free: clock.delaySeconds }), light: "sq-clock" },
  { id: "clock-quick", say: k("clockQuick"), vars: () => ({ add: clock.incrementSeconds }), light: "sq-clock" },
  { id: "standings", before: (d) => listFrom(d, "all"), say: k("standings"), light: "sq-standings", after: (d) => listFrom(d, "top") },
  ...move("c3d5", { id: "relay-mate", skipAhead: true, before: (d) => d.ahead(8, "w"), say: k("relayMate"), after: async (d) => (await d.move(), d.end(900)) }),
  { id: "relay-won", say: k("relayWon"), vars: () => ({ boards: relayBoards, need: Math.floor(relayBoards / 2) + 1 }), light: ["sq-board", "sq-boards"] },
  { id: "bracket", before: (d) => (d.stage.endMatch(), d.play(300)), say: k("bracket"), vars: () => ({ out: squadName(1), next: squadName(2) }), light: "sq-bracket-r1m0" },

  // ---------------- Round 2, Pairs ----------------
  { id: "pairs", before: (d) => (d.stage.openMatch(1), d.play(400)), say: k("pairs"), vars: () => ({ boards: SQUADS.boards.pairs }), light: "sq-card" },
  ...move("d2d4", {
    id: "pick",
    before: async (d) => {
      await d.half();
      d.stage.partnersPick();
      await d.play(400);
    },
    say: k("pick"),
  }),
  { id: "pick-lock", say: k("lock"), only: "sq-lock", after: (d) => d.lockIn(SQUADS.pairRevealSeconds * 1000) },
  { id: "coin", say: k("coin"), vars: (d) => ({ mate: mate(d, 1) }), light: "sq-board" },
  ...move("d8d5", {
    id: "same",
    skipAhead: true,
    before: (d) => {
      d.ahead(1, "b");
      d.stage.partnersPick();
    },
    say: k("same"),
  }),
  { id: "same-lock", say: k("lockAgain"), only: "sq-lock", after: (d) => d.lockIn(SQUADS.pairRevealSeconds * 1000) },
  { id: "token", say: k("token"), vars: () => ({ tokens: SQUADS.tokens.perMatch }), light: "sq-tokens" },

  // ---------------- The final ----------------
  {
    id: "final",
    skipAhead: true,
    before: (d) =>
      d.client.skipTo((s) => {
        s.endMatch({ winner: 0, points: [2, 0] });
        s.openMatch(2);
      }),
    say: k("final"),
    light: "sq-card",
  },
  ...move("h3h7", {
    id: "final-vote",
    skipAhead: true,
    before: (d) => {
      d.ahead(11, "w");
      d.stage.partnersPick();
    },
    say: k("finalVote"),
  }),
  { id: "final-lock", say: k("lockVote"), only: "sq-lock", after: (d) => d.lockIn(2400) },
  { id: "final-won", say: k("finalWon"), light: "sq-board" },
  { id: "rank", before: (d) => (d.stage.endMatch(), d.play(300)), say: k("rank"), light: "sq-place" },
  { id: "autochess", say: k("autochess"), light: [] },
];

