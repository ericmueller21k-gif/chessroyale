/**
 * The 50 v 50's votes during the game (CROWD_MIDGAME, Eric, Dec 3; docs/decisions/2026-12-03-crowd-midgame-votes.md): how much longer each
 * option makes a game, at one setting (Blitz), through the real runner (MatchRunner.applyMidgame, the cuts, the move limit).
 *
 *   npx tsx packages/sim/scripts/crowd-midgame-sim.ts [games=100] [out=reports/crowd-midgame.md]
 *
 * Each game is 100 bots, played as the lobby and solo play it, with the first vote's option forced after the first cut (bots don't vote:
 * a lobby of bots alone always plays on, Continue, and Same time). The judge is a stand-in (a stable number for every legal move), fast
 * enough to play hundreds of games here; it only decides which moves are played, and a restart's length is set by the cuts' move numbers.
 * Minutes come from the plies played and two models of a turn: a lobby of people (every turn runs to the move's limit, the slowest picker)
 * and one person with bots (a turn runs to that person's pick, about half the limit, or the bots' 5 s on the other side), plus the reveal
 * (CROWD_MIDGAME.revealSeconds). The time vote changes no move: its minutes are the 4 v 4 onward's plies at the doubled limit.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CROWD_CUTS, CROWD_MIDGAME, DEFAULT_SETTINGS, PREGAME_VOTES, modeSettings, mulberry32, restartMinutes, type Settings } from "@chessroyale/core";
import { MatchRunner, legalMoves, moveNumber, type EngineLike, type Opening } from "@chessroyale/chess";
import { readFileSync } from "node:fs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const args = process.argv.slice(2);
const GAMES = Number(args.find((a) => a.startsWith("games="))?.split("=")[1] ?? 100);
const OUT = args.find((a) => a.startsWith("out="))?.split("=")[1] ?? "reports/crowd-midgame.md";
const library = JSON.parse(readFileSync(`${root}packages/chess/data/openings.json`, "utf8")) as Opening[];

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const judge: EngineLike = {
  async topMoves(fen, n) {
    return legalMoves(fen)
      .map((move) => ({ move, expected: 0.3 + 0.4 * hash(fen + move) }))
      .sort((a, b) => b.expected - a.expected)
      .slice(0, n);
  },
  async scoreMoves(fen, moves) {
    return moves.map((move) => ({ move, expected: 0.3 + 0.4 * hash(fen + move) }));
  },
};

const blitz = PREGAME_VOTES.find((v) => v.id === "speed")!.options.find((o) => o.id === "blitz")!.patch;
const settings: Settings = { ...DEFAULT_SETTINGS, ...modeSettings("crowd"), augments: true, ...blitz };
const cap = settings.moveClockSeconds;
const reveal = CROWD_MIDGAME.revealSeconds;
// A turn, by the lobby: everyone a person (to the move's limit), or one person with bots (their pick about half the limit; the bots' side 5 s).
const plyPeople = (limit: number) => limit + reveal;
const plyOne = (limit: number) => (limit / 2 + Math.min(limit, 5)) / 2 + reveal;

interface Game {
  plies: number;
  pliesFrom4v4: number;
  endMove: number;
  reached1v1: boolean;
}

async function play(option: "continue" | "random" | "restart", seed: number): Promise<Game> {
  const entrants = Array.from({ length: 100 }, (_, i) => ({ id: `b${i}`, name: `B${i}`, isBot: true, skill: 1 + (i % 20) }));
  const runner = new MatchRunner({ settings, rng: mulberry32(seed), engines: [judge], library, entrants });
  let plies = 0;
  let pliesFrom4v4 = 0;
  let cuts = 0;
  while (!runner.isOver()) {
    if (runner.endGameIfOver()) break;
    runner.deal();
    await runner.score(new Map());
    plies++;
    if (cuts >= CROWD_MIDGAME.timeAfterCut) pliesFrom4v4++;
    if (runner.endGameIfOver()) break;
    if (runner.stageComplete()) {
      runner.endStage();
      cuts++;
      if (cuts === CROWD_MIDGAME.restartAfterCut) runner.applyMidgame("restart", option);
    }
  }
  const board = runner.boards.get(runner.state.boards[0]!)!;
  return { plies, pliesFrom4v4, endMove: moveNumber(board.fen), reached1v1: cuts >= CROWD_CUTS.length };
}

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const r1 = (x: number) => Math.round(x * 10) / 10;
const results: Record<string, Game[]> = {};
const t0 = Date.now();
const OPTIONS = { continue: "Continue", random: "Random opening", restart: "Restart" } as const;
for (const option of ["continue", "random", "restart"] as const) {
  results[option] = [];
  for (let g = 0; g < GAMES; g++) results[option]!.push(await play(option, 1000 + g));
  console.log(`${option}: ${GAMES} games, ${r1(mean(results[option]!.map((x) => x.plies)) / 2)} moves on average (${Math.round((Date.now() - t0) / 1000)} s)`);
}
const basePlies = mean(results.continue!.map((x) => x.plies));
const rows = (["continue", "random", "restart"] as const).map((option) => {
  const games = results[option]!;
  const plies = mean(games.map((x) => x.plies));
  const reached = Math.round(mean(games.map((x) => (x.reached1v1 ? 1 : 0))) * 100);
  return `| ${OPTIONS[option]} | ${r1(plies / 2)} | ${r1((plies - basePlies) / 2)} | ${reached}% | ${r1(((plies - basePlies) * plyPeople(cap)) / 60)} | ${r1(((plies - basePlies) * plyOne(cap)) / 60)} |`;
});
const early = 100 - Math.round(mean(Object.values(results).flat().map((x) => (x.reached1v1 ? 1 : 0))) * 100);
const base = results.continue!;
const from4 = mean(base.map((x) => x.pliesFrom4v4));
const timeRows = [
  `| Same time | ${r1((from4 * plyPeople(cap)) / 60)} | ${r1((from4 * plyOne(cap)) / 60)} |`,
  `| Double time | ${r1((from4 * plyPeople(cap * CROWD_MIDGAME.doubleBy)) / 60)} | ${r1((from4 * plyOne(cap * CROWD_MIDGAME.doubleBy)) / 60)} |`,
  `| Extra time | ${r1((from4 * plyPeople(cap)) / 60)} + at most ${r1((8 * CROWD_MIDGAME.extraTimes * CROWD_MIDGAME.extraSeconds) / 60)} | ${r1((from4 * plyOne(cap)) / 60)} + at most ${r1((CROWD_MIDGAME.extraTimes * CROWD_MIDGAME.extraSeconds) / 60)} |`,
];
const report = `# The 50 v 50's votes during the game: how much longer each option makes a game

Made by \`packages/sim/scripts/crowd-midgame-sim.ts\` (${GAMES} games an option, Blitz: at most ${cap} s a move), Dec 3, 2026. Design and
calls: [docs/decisions/2026-12-03-crowd-midgame-votes.md](../docs/decisions/2026-12-03-crowd-midgame-votes.md).

**Who wins with bots:** bots don't vote in these two votes, so a lobby of bots alone always plays on (Continue) at the same time (Same
time): ${GAMES} of ${GAMES} here. Only people change the game.

**"Play on or start over?"** after the first cut (move ${CROWD_CUTS[0]!.after}). Moves are the game's (both sides). Minutes come from two
models of a turn: a lobby of people (every turn to the move's limit, ${cap} s, + ${reveal} s of reveal) and one person with bots (about
${r1(plyOne(cap))} s a turn). A game that plays on takes about ${r1((basePlies * plyPeople(cap)) / 60)} minutes in the first and
${r1((basePlies * plyOne(cap)) / 60)} in the second.

| Option | Moves played | Moves added | Reached the 1 v 1 | Minutes added, people | Minutes added, one person |
| --- | --- | --- | --- | --- | --- |
${rows.join("\n")}

The restart cards say "about ${restartMinutes(settings, 0)} min" (Restart) and "about ${restartMinutes(settings, 4)} min" (Random opening) at Blitz
(\`restartMinutes\`: ${Math.round(CROWD_MIDGAME.thinkShare * 100)}% of the limit + ${reveal} s a turn), between the two models above.

**"How much time from here?"** after the cut to ${CROWD_CUTS[CROWD_MIDGAME.timeAfterCut - 1]!.keep} a side (move ${CROWD_CUTS[CROWD_MIDGAME.timeAfterCut - 1]!.after}): the
time vote changes no move, only how long the ${r1(from4 / 2)} moves from the 4 v 4 on take. Minutes from there to the end:

| Option | Minutes, people | Minutes, one person |
| --- | --- | --- |
${timeRows.join("\n")}

Extra time's "at most" is every player using both extras (bots never do; a person only when their move's time runs out with no pick).

The stand-in judge decides only which moves are played; with it ${early}% of games ended before the 1 v 1. With the real judge some games
end early (3-15% in the rework's design), which shortens every option alike.
`;
writeFileSync(OUT.startsWith("/") ? OUT : `${root}${OUT}`, report);
console.log(`wrote ${OUT}`);
