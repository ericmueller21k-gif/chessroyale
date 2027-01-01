import type { Step } from "../types.ts";
import { QUIET, RUNS, type ClimbDemo } from "./climb.ts";
import type { DuelDemo, Point } from "./demo.ts";

/**
 * Part 2, 1 v 1, step by step (his lines: words/en.json). A step whose `before` stands the match at its moment can open on
 * its own (`&at=`). A move is two steps: its piece, then its square, his words staying up for the second.
 */

const say = (...names: string[]) => names.map((n) => `tutorial.duel.${n}`);
const at = (p: Point) => (d: DuelDemo) => d.show(p);

type DuelStep = Step<DuelDemo>;

/** Your move: the piece glows, then the square it goes to, then `play`. */
const yourMove = (id: string, line: string, uci: string, from: Point, play: (d: DuelDemo) => void | Promise<void>): DuelStep[] => [
  { id, say: say(line), only: `square:${uci.slice(0, 2)}`, before: at(from) },
  { id: `${id}-to`, only: `square:${uci.slice(2, 4)}`, before: at(from), after: play },
];

/** A step of the climb, on its own page. */
const climb = (id: string, lines: string[], before: (c: ClimbDemo) => Promise<void>): DuelStep => ({
  id: `climb-${id}`,
  say: say(...lines),
  clear: ["climb"],
  under: "climb-spot",
  before: (d) => before(d.climb),
});

/** What he says in the beam of light. */
export const DUEL_OPENING = say("intro");

const STEPS: readonly DuelStep[] = [
  { id: "versus", say: say("versus", "match"), light: "duel-pair", before: at("versus") },
  { id: "vote", say: say("vote"), only: "vote-zone-rapid", before: at("vote"), after: (d) => d.exchange("mine", "both") },
  { id: "meet", say: say("meet"), light: ["vote-zone-rapid", "vote-zone-bullet"], before: at("both") },
  { id: "control", say: say("control"), light: "vote-zone-blitz", before: at("result") },
  { id: "line", say: say("line"), only: "duel-line-good-luck", before: at("count"), after: (d) => d.countdown() },
  { id: "you", say: say("you"), light: ["duel-you", "duel-them"], before: at("play") },
  { id: "first", say: say("first"), light: "duel-status", before: at("play") },
  ...yourMove("e4", "e4", "e2e4", "play", (d) => d.exchange("e4", "e5")),
  { id: "clock", say: say("clock"), light: "duel-your-clock", before: at("e5") },
  ...yourMove("bc4", "bc4", "f1c4", "e5", (d) => d.exchange("bc4", "nc6")),
  { id: "added", say: say("added"), light: "duel-your-clock", before: at("nc6") },
  { id: "draw", say: say("draw"), light: "duel-draw", before: at("nc6") },
  { id: "resign", say: say("resign"), light: ["match-gear", "duel-resign"], before: at("nc6") },
  { id: "chat", say: say("chat"), light: "duel-chat", before: at("nc6") },
  // (Their answer is the impossible move, a beat after yours; he speaks once it has landed.)
  ...yourMove("qf3", "qf3", "d1f3", "nc6", (d) => d.exchange("qf3", "cheat", 1_400)),
  { id: "impossible", say: say("stop", "saw", "rooks"), light: "duel-board", before: at("cheat") },
  { id: "undo", say: say("undo"), only: "square:f3", before: at("cheat"), after: async (d) => (d.show("qf3"), d.pause(700)) },
  { id: "staged", say: say("staged", "servers"), light: "duel-board", before: at("qf3") },
  { id: "anticheat", say: say("anticheat"), light: "duel-board", before: at("qf3") },
  { id: "engine", say: say("engine"), light: "duel-board", before: (d) => d.helped() },
  { id: "third", say: say("third", "away"), light: "duel-board", before: (d) => d.third() },
  { id: "scored", say: say("scored"), skipAhead: true, clear: ["check", "check-board"], under: "check-board", before: (d) => d.file("agree") },
  { id: "wrong", say: say("wrong", "judged"), clear: ["check", "check-board"], under: "check-board", before: (d) => d.file("differ") },
  { id: "case", say: say("example"), skipAhead: true, clear: ["case-games", "case-one"], before: (d) => d.file("case") },
  { id: "lit", say: say("lit"), light: "case-games", before: (d) => d.file("case") },
  { id: "one", say: say("one"), light: ["case-game", "case-one"], before: (d) => d.file("case") },
  { id: "flagged", say: say("ten"), light: ["case-stamp", "case-games"], before: (d) => d.file("flagged") },
  { id: "acts", say: say("acts"), clear: ["case-games", "case-one", "case-stamp"], before: (d) => d.file("flagged") },
  { ...climb("every", ["climb.every"], (c) => c.start(RUNS.open)), skipAhead: true, before: (d) => (d.file("climb"), d.climb.start(RUNS.open)) },
  climb("acted", ["climb.acted", "climb.result"], (c) => c.act()),
  climb("half", ["climb.half"], (c) => c.start(RUNS.careful)),
  climb("quiet", ["climb.quiet"], (c) => c.climb(QUIET - 1)),
  climb("deeper", ["climb.deeper"], (c) => c.check()),
  climb("enough", ["climb.enough", "sooner"], (c) => c.act()),
  { id: "report", say: say("report"), skipAhead: true, only: "duel-their-name", before: at("qf3"), after: (d) => d.open("report") },
  { id: "sheet", say: say("sheet", "reads"), light: "report-sheet", before: (d) => d.open("report") },
  { id: "protect", say: say("protect"), only: "duel-your-rank", before: at("qf3"), after: (d) => d.open("ranks") },
  { id: "back", say: say("back"), light: "ranks-protect", before: (d) => d.open("ranks") },
  { id: "ranks", say: say("ranks", "divisions"), light: "ranks-list", before: (d) => d.open("ranks") },
  // (Your first capture: what you've taken is pointed at; Eric, Dec 30.)
  ...yourMove("take", "take", "c4d5", "d5", async (d) => (d.show("bxd5"), d.pause(700))),
  { id: "taken", say: say("taken"), light: "duel-your-taken", before: at("bxd5") },
  { id: "decline", say: say("offer", "decline"), only: "duel-decline", before: at("bc5"), after: at("declined") },
  ...yourMove("mate", "mate", "f3f7", "declined", async (d) => (d.show("mate"), d.pause(300))),
  // (The points count and the bar fills as he talks about them, in the light: Eric, Jan 1.)
  { id: "won", say: say("won"), light: "end-head", before: (d) => d.ended("wait") },
  { id: "points", say: say("points", "stronger"), light: ["end-earned", "end-plate"], before: (d) => d.ended("play") },
  { id: "placements", say: say("placements", "practice"), light: "end-plate", before: (d) => d.ended("end") },
  { id: "leave", say: say("leave", "done"), before: (d) => d.ended("end") },
];

export const DUEL_STEPS: readonly DuelStep[] = STEPS.map((s) => ({ ...s, vars: (d) => d.vars }));
