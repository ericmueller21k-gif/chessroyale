import type { Key } from "../../i18n/index.ts";
import type { DuelDemo, Point } from "./demo.ts";

/**
 * Part 2, 1 v 1, step by step (the script: `tutorial.duel.*` in en.json). A step whose `before` stands the match at its moment can open on
 * its own (`&at=`). A move is two steps: its piece, then its square, his words staying up for the second.
 */

const say = (...names: string[]) => names.map((n) => `tutorial.duel.${n}` as Key);
const at = (p: Point) => (d: DuelDemo) => d.show(p);

export interface DuelStep {
  id: string;
  say?: readonly Key[];
  light?: string | readonly string[];
  only?: string;
  before?: (d: DuelDemo) => void | Promise<void>;
  after?: (d: DuelDemo) => void | Promise<void>;
}

/** Your move: the piece glows, then the square it goes to, then `play`. */
const yourMove = (id: string, line: string, uci: string, from: Point, play: (d: DuelDemo) => void | Promise<void>): DuelStep[] => [
  { id, say: say(line), only: `sq-${uci.slice(0, 2)}`, before: at(from) },
  { id: `${id}-to`, only: `sq-${uci.slice(2, 4)}`, before: at(from), after: play },
];

export const DUEL_STEPS: readonly DuelStep[] = [
  { id: "versus", say: say("intro", "versus", "match"), light: "duel-pair", before: at("versus") },
  { id: "vote", say: say("vote"), only: "duel-zone-blitz", before: at("vote"), after: (d) => d.exchange("mine", "both") },
  { id: "meet", say: say("meet"), light: ["duel-zone-blitz", "duel-zone-rapid"], before: at("both") },
  { id: "control", say: say("control"), light: "duel-zone-blitz", before: at("result") },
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
  { id: "undo", say: say("undo"), only: "sq-f3", before: at("cheat"), after: async (d) => (d.show("qf3"), d.wait(700)) },
  { id: "staged", say: say("staged", "servers"), light: "duel-board", before: at("qf3") },
  { id: "anticheat", say: say("anticheat", "help", "levels", "flagged", "together", "person"), before: at("qf3") },
  { id: "report", say: say("report"), only: "duel-their-name", before: at("qf3"), after: (d) => d.open("report") },
  { id: "sheet", say: say("sheet", "reads"), light: "report-sheet", before: (d) => d.open("report") },
  { id: "protect", say: say("protect"), only: "duel-your-rank", before: at("qf3"), after: (d) => d.open("ranks") },
  { id: "back", say: say("back"), light: "ranks-protect", before: (d) => d.open("ranks") },
  { id: "ranks", say: say("ranks", "divisions"), light: "ranks-list", before: (d) => d.open("ranks") },
  { id: "decline", say: say("offer", "decline"), only: "duel-decline", before: at("bc5"), after: at("declined") },
  ...yourMove("mate", "mate", "f3f7", "declined", async (d) => (d.show("mate"), d.wait(300))),
  { id: "won", say: say("won"), light: "end-head", before: at("mate") },
  { id: "points", say: say("points", "stronger"), light: "end-plate", before: at("mate") },
  { id: "placements", say: say("placements", "practice"), light: "end-plate", before: at("mate") },
  { id: "leave", say: say("leave", "done"), before: at("mate") },
];
