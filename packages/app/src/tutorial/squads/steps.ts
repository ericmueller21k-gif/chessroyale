import { SQUADS } from "@chessroyale/core";
import { defaultClock, squadsVotes } from "@chessroyale/chess/squads";
import { squadName } from "../../squads-view.ts";
import type { Step } from "../types.ts";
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
/** A teammate's name (the unit test checks each one did what its line says). */
const mate = (d: SquadsDemo, seat: number) => d.client.nameOf(seatId(0, seat));

/** What he says in the beam of light. */
export const SQUADS_OPENING = [k("beam")];

/** The lesson, step by step (the script: notes/tutorial/squads.md on claude/director-notes). */
export const SQUADS_STEPS: readonly Step<SquadsDemo>[] = [
  // ---------------- Your squad ----------------
  { id: "squad", before: (d) => d.ctx.pawn.flyTo("sq-seat"), say: k("squad"), vars: () => ({ squad: squadName(0), friends: SQUADS.partyMax - 1 }), light: "sq-mine" },
  { id: "lobby", say: k("lobby"), vars: () => ({ squads: SQUADS.squadCount }), light: "sq-squads" },

  // ---------------- The votes ----------------
  { id: "vote-mode", before: (d) => (d.stage.openVote(0), d.play(700)), say: k("voteMode"), only: zone(0), after: (d) => d.vote(0) },
  { id: "vote-start", before: (d) => (d.stage.openVote(1), d.play(900)), say: k("voteStart"), only: zone(1), after: (d) => d.vote(1) },
  { id: "vote-clock", before: (d) => (d.stage.openVote(2), d.play(900)), say: k("voteClock"), vars: () => ({ clock: clock.label }), only: zone(2), after: (d) => d.vote(2) },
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
  { id: "first-move", before: (d) => d.half(), say: k("firstMove"), light: "sq-board", only: "square:e4@sq-board", after: (d) => d.move() },
  {
    id: "boards",
    before: async (d) => {
      await d.end(SQUADS.moveShowSeconds * 1000);
      await d.half();
      await d.end(SQUADS.moveShowSeconds * 1000);
    },
    say: k("boards"),
    light: "sq-boards",
  },
  { id: "order", say: k("order"), light: "sq-turns" },
  { id: "next-board", before: (d) => d.half(), say: k("nextBoard"), vars: (d) => ({ mate: mate(d, 1) }), light: "sq-board", only: "square:f3@sq-board", after: (d) => d.move() },
  { id: "clock", say: k("clock"), vars: () => ({ free: clock.delaySeconds }), light: "sq-clock" },
  { id: "clock-quick", say: k("clockQuick"), vars: () => ({ add: clock.incrementSeconds }), light: "sq-clock" },
  { id: "standings", say: k("standings"), light: "sq-standings" },
  { id: "relay-mate", skipAhead: true, before: (d) => d.ahead(8, "w"), say: k("relayMate"), light: "sq-board", only: "square:d5@sq-board", after: async (d) => (await d.move(), d.end(900)) },
  { id: "relay-won", say: k("relayWon"), vars: () => ({ boards: relayBoards, need: Math.floor(relayBoards / 2) + 1 }), light: ["sq-board", "sq-boards"] },
  { id: "bracket", before: (d) => (d.stage.endMatch(), d.play(300)), say: k("bracket"), vars: () => ({ out: squadName(1), next: squadName(2) }), light: "sq-bracket-r1m0" },

  // ---------------- Round 2, Pairs ----------------
  { id: "pairs", before: (d) => (d.stage.openMatch(1), d.play(400)), say: k("pairs"), vars: () => ({ boards: SQUADS.boards.pairs }), light: "sq-card" },
  {
    id: "pick",
    before: async (d) => {
      await d.half();
      d.stage.partnersPick();
      await d.play(400);
    },
    say: k("pick"),
    light: "sq-board",
    only: "square:d4@sq-board",
    after: (d) => d.move(),
  },
  { id: "pick-lock", say: k("lock"), only: "sq-lock", after: (d) => d.lockIn(SQUADS.pairRevealSeconds * 1000) },
  { id: "coin", say: k("coin"), vars: (d) => ({ mate: mate(d, 1) }), light: "sq-board" },
  {
    id: "same",
    skipAhead: true,
    before: (d) => {
      d.ahead(1, "b");
      d.stage.partnersPick();
    },
    say: k("same"),
    light: "sq-board",
    only: "square:d5@sq-board",
    after: (d) => d.move(),
  },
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
  {
    id: "final-vote",
    skipAhead: true,
    before: (d) => {
      d.ahead(11, "w");
      d.stage.partnersPick();
    },
    say: k("finalVote"),
    light: "sq-board",
    only: "square:h7@sq-board",
    after: (d) => d.move(),
  },
  { id: "final-lock", say: k("lockVote"), only: "sq-lock", after: (d) => d.lockIn(2400) },
  { id: "final-won", say: k("finalWon"), light: "sq-board" },
  { id: "rank", before: (d) => (d.stage.endMatch(), d.play(300)), say: k("rank"), light: "sq-place" },
  { id: "autochess", say: k("autochess"), light: [] },
];

