/**
 * The token maze's balance (Eric, Dec 19: "simulate 1000 or so ... a balanced amount of tokens to have and to get throughout the dungeon").
 * `npm run sim:dungeon` writes reports/dungeon-balance.md: the best line (an exact search, the roll as chance), then 1,000 runs per bot,
 * rating and setting through the game's own rules (packages/sim/src/dungeon/). About 3 minutes on 4 cores.
 *
 * `-- --runs 300` for a quicker look.
 */
import { fork } from "node:child_process";
import { writeFileSync } from "node:fs";
import { DUNGEON_TOKENS, MATCH_CHALLENGES, pickChallenges } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../../app/src/dungeon-tokens/maze.ts";
import { placeOf, type MazeData, type Piece } from "../../app/src/dungeon-tokens/rules.ts";
import { solve, type Target } from "../src/dungeon/bestline.ts";
import { challengeChance, presentValue, winChance, withKnobs, type Knobs } from "../src/dungeon/model.ts";
import { BOTS, Moves, deadEnds, playRun, type BotName } from "../src/dungeon/run.ts";
import { runCell, type Cell, type Scenario } from "../src/dungeon/sweep.ts";

const arg = (k: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const RUNS = Number(arg("runs") ?? 1000);
const RATINGS = [800, 1200, 1600];

// ---- The settings swept (the recommendation first) ----
const withHolly = (maia: number, base: MazeData = HOLIDAY_MAZE): MazeData => ({ ...base, minions: { ...base.minions, H: { ...base.minions.H!, maia } } });
const noPickups: MazeData = { ...HOLIDAY_MAZE, rows: HOLIDAY_MAZE.rows.map((r) => r.replace(/[nxrq]/g, ".")) };
const REC_START = { pawn: 22, knight: 6, bishop: 6, rook: 7, queen: 3 };
const RULES: Knobs = { stuck: "held", outOfTokens: "over" };
const REC_MAZE = withHolly(900);
const P0 = DUNGEON_TOKENS.presents;
const presents = (f: (e: (typeof P0)[number]) => number) => P0.map((e) => ({ ...e, weight: f(e) }));
const SCENARIOS: Scenario[] = [
  { id: "rec", label: "**Recommended**: start 22/6/6/7/3, presents and rewards as today, the two rule changes, Holly at 900", knobs: { ...RULES, start: REC_START }, maze: REC_MAZE },
  { id: "today", label: "Today's rules (an empty tray walks the free king) with the recommended start, Holly at 1200", knobs: { start: REC_START }, maze: HOLIDAY_MAZE },
  { id: "today-unlimited", label: "Today exactly: unlimited tokens, today's rules, Holly at 1200", knobs: {}, maze: HOLIDAY_MAZE },
  { id: "holly1200", label: "Recommended, but Holly at 1200 (today's maze)", knobs: { ...RULES, start: REC_START }, maze: HOLIDAY_MAZE },
  { id: "stuck-any", label: "Recommended, but a stuck roll rolls again from every piece (today's stuck rule)", knobs: { stuck: "any", outOfTokens: "over", start: REC_START }, maze: REC_MAZE },
  { id: "start-4", label: "Start 4 pawns fewer (18/6/6/7/3)", knobs: { ...RULES, start: { ...REC_START, pawn: 18 } }, maze: REC_MAZE },
  { id: "start+4", label: "Start 4 pawns more (26/6/6/7/3)", knobs: { ...RULES, start: { ...REC_START, pawn: 26 } }, maze: REC_MAZE },
  { id: "start-old", label: "Start as the commented line today (8/2/2/3/1)", knobs: { ...RULES, start: { pawn: 8, knight: 2, bishop: 2, rook: 3, queen: 1 } }, maze: REC_MAZE },
  { id: "rewards0", label: "No match rewards", knobs: { ...RULES, start: REC_START }, maze: REC_MAZE, rewardMult: 0 },
  { id: "rewards2", label: "Match rewards doubled", knobs: { ...RULES, start: REC_START }, maze: REC_MAZE, rewardMult: 2 },
  { id: "challenges-hard", label: "Challenges half as likely (odds x0.5)", knobs: { ...RULES, start: REC_START }, maze: REC_MAZE, challengeScale: 0.5 },
  { id: "presents-kind", label: "Presents never bad (no coal, lost token or trap)", knobs: { ...RULES, start: REC_START, presents: presents((e) => (e.kind === "tokens" ? e.weight : 0)) }, maze: REC_MAZE },
  { id: "presents-harsh", label: "Presents' bad outcomes twice as likely", knobs: { ...RULES, start: REC_START, presents: presents((e) => (e.kind === "tokens" ? e.weight : 2 * e.weight)) }, maze: REC_MAZE },
  { id: "king2", label: "The roll lights the king twice as often", knobs: { ...RULES, start: REC_START, roll: { ...DUNGEON_TOKENS.roll, king: 2 } }, maze: REC_MAZE },
  { id: "king0.5", label: "The roll lights the king half as often", knobs: { ...RULES, start: REC_START, roll: { ...DUNGEON_TOKENS.roll, king: 0.5 } }, maze: REC_MAZE },
  { id: "no-pickups", label: "No pieces to pick up", knobs: { ...RULES, start: REC_START }, maze: withHolly(900, noPickups) },
  { id: "start+2", label: "Start 2 pawns more (24/6/6/7/3)", knobs: { ...RULES, start: { ...REC_START, pawn: 24 } }, maze: REC_MAZE },
  {
    id: "presents-rich",
    label: "Richer presents (3 pawns, or 2 of a knight, bishop or rook, or a queen; the bad ones as today) and 2 pawns fewer (20/6/6/7/3)",
    knobs: { ...RULES, start: { ...REC_START, pawn: 20 }, presents: P0.map((e) => (e.kind === "tokens" ? { ...e, n: e.piece === "pawn" ? 3 : e.piece === "queen" ? 1 : 2 } : e)) },
    maze: REC_MAZE,
  },
];

// ---- Workers: each runs its share of the cells and sends them back ----
if (process.argv.includes("--worker")) {
  const jobs = JSON.parse(arg("jobs")!) as [number, BotName, number][];
  const out: Cell[] = jobs.map(([s, bot, rating]) => runCell(SCENARIOS[s]!, bot, rating, RUNS));
  process.send!(out, () => process.exit(0));
} else await main();

async function main() {
  const t0 = Date.now();
  const lines: string[] = [];
  const say = (s = "") => lines.push(s);
  const pct = (x: number) => `${(100 * x).toFixed(0)}%`;
  const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");

  // ---- Part 1: the best line ----
  const P = placeOf(HOLIDAY_MAZE);
  const moves = new Moves(P);
  const best = solve(P, moves);
  const heat = new Float64Array(P.w * P.d);
  const N = 5000;
  const pockets = deadEnds(P);
  const lines1 = withKnobs({}, () => Array.from({ length: N }, (_, i) => playRun(P, moves, pockets, { bot: "careful", rating: 1200, seed: 100000 + i, policy: best, alwaysWin: true, heat })));
  const tok = lines1.map((r) => r.spent.pawn + r.spent.knight + r.spent.bishop + r.spent.rook + r.spent.queen).sort((a, b) => a - b);
  const q = (x: number) => tok[Math.floor(x * (tok.length - 1))]!;
  const mean = (f: (r: (typeof lines1)[number]) => number) => lines1.reduce((a, r) => a + f(r), 0) / N;
  const sd = Math.sqrt(tok.reduce((a, x) => a + (x - mean((r) => r.spent.pawn + r.spent.knight + r.spent.bishop + r.spent.rook + r.spent.queen)) ** 2, 0) / N);
  // Each place's detour: the best line that also takes it, against the best line.
  const pv = presentValue();
  const targets: (Target & { what: string; gain: number })[] = [
    ...P.presents.map((t) => ({ tile: t, what: `present (${t.c}, ${t.r})`, gain: pv.gain - pv.lose })),
    ...P.pickups.map((t) => ({ tile: { c: t.c, r: t.r }, pickup: t.piece, what: `${t.piece} to pick up (${t.c}, ${t.r})`, gain: 1 })),
  ];
  const detours = targets.map((t) => ({ ...t, cost: solve(P, moves, t).start - best.start }));
  const fightP = (r: number, m: number) => winChance(r, m);

  say("# The token maze's balance (Dec 19)");
  say();
  say(`\`npm run sim:dungeon\` (packages/sim/scripts/dungeon-balance.ts; the sim in packages/sim/src/dungeon/), ${RUNS} runs per bot, rating and setting. Brief:`);
  say("director-notes `notes/briefs/maze-balance.md`. Decision: docs/decisions/2026-12-19-maze-balance.md.");
  say();
  say("Every move, roll, present, pickup, lost fight and stuck roll goes through the game's own code (state.ts `startMove`, `endWalk`, `land`,");
  say("`settle`, `rollAfter`, `openPresent`, `grab`; rules.ts `reachable`, `stopOf`); the settings swept are put on the real `DUNGEON_TOKENS` for");
  say("their runs. Only a fight's result and a match's challenges are modeled (below). The bots see only what the fog shows (`Run.seen`).");
  say();
  say("## What the sim found");
  say();
  say("1. **Today a run can't run out of tokens.** With no pawn token and no token for the lit piece, the roll is \"stuck\" and is rolled again for");
  say("   free until the king, who's always free. So an empty tray walks the king one tile a move forever, and a tray with no pawns but one other");
  say("   token does the same. Tokens only change how many moves a run takes; whether it reaches Santa is decided by the fights alone (the `today`");
  say("   rows: every bot the same). For tokens to matter, two rule changes (both settings, off by default in this PR):");
  say("   - `stuck: \"held\"`: a stuck roll lights one of the pieces you hold a token for that can move, else the king (the map's bad luck is still");
  say("     covered, but an empty pawn count no longer means free king moves).");
  say("   - `outOfTokens: \"over\"`: with no tokens left at all, the run starts over, as a second lost fight does.");
  say("2. **The fights cap the 1200 player at about 60%.** Holly (Maia 1200) is a coin flip for a 1200 player, and a draw counts as a loss. With");
  say("   one extra life no token setting can bring the careful 1200 player to 85%. Holly at 900 puts the cap near 88%. That's a maze edit for Eric");
  say("   (below); the recommendation assumes it.");
  say(`3. **The best line is cheap**: ${best.start.toFixed(1)} tokens on average from the start (${q(0.1)} to ${q(0.9)} over the rolls), about ${f1(mean((r) => r.moves))} moves,`);
  say("   so a perfect run has more than half the recommended start to spare before any present or match reward.");
  const finding4 = lines.length;
  say();

  say("## The best line");
  say();
  say("An exact search (value iteration) over the tile, the last move's way, the lit piece and the minions beaten, with the map known, every fight");
  say("won, unlimited tokens, and the roll as chance by its weights (rolled again for free when neither the pawn nor the lit piece can move, as");
  say("`rollAfter` does). A king's move is free; any other spends a token. The side boss is never fought. Its policy then played through the game's");
  say(`own code ${N} times (presents and pickups opened as they come):`);
  say();
  say(`- Expected tokens from the start: **${best.start.toFixed(2)}** (the search); played: ${mean((r) => r.spent.pawn + r.spent.knight + r.spent.bishop + r.spent.rook + r.spent.queen).toFixed(2)}, sd ${sd.toFixed(1)}, 10th/50th/90th percentile ${q(0.1)} / ${q(0.5)} / ${q(0.9)}, fewest ${tok[0]}, most ${tok[tok.length - 1]}.`);
  say(`- By piece (average uses): ${(["pawn", "knight", "bishop", "rook", "queen", "king"] as Piece[]).map((k) => `${k} ${mean((r) => r.spent[k]).toFixed(1)}`).join(", ")} (the king's are free).`);
  say(`- Moves ${f1(mean((r) => r.moves))}; presents opened on the way ${mean((r) => r.opened).toFixed(2)}, pieces picked up ${mean((r) => r.pickups).toFixed(2)}.`);
  say("- With limited tokens the same line works from fewer of the rarer pieces: it uses whatever the roll lights, and the pawn otherwise.");
  say();
  say("The tiles the best line walks: `#` woods, `@` walked in at least half the runs, `+` in 10 to 50%, `.` other path, letters as in maze.ts.");
  say();
  say("```");
  for (let r = P.d - 1; r >= 0; r--) {
    let s = "";
    for (let c = 0; c < P.w; c++) {
      const ch = HOLIDAY_MAZE.rows[P.d - 1 - r]![c]!;
      const h = heat[r * P.w + c]! / N;
      s += ch === "." || ch === "i" ? (h >= 0.5 ? "@" : h >= 0.1 ? "+" : ch) : ch;
    }
    say(`${s}  ${String(r).padStart(2)}`);
  }
  say("```");
  say();
  say("**Detours:** the best line made to take each place first, against the best line (expected tokens). A present's worth is its expected");
  say(`tokens less a lost token (${(pv.gain - pv.lose).toFixed(2)}: ${pv.gain.toFixed(2)} in, ${pv.lose.toFixed(2)} lost; a trap, ${pct(pv.trap)}, also sends you back two tiles). A`);
  say("piece picked up is worth one token, and it lights itself next.");
  say();
  say("| Place | Detour (tokens) | Worth | Pays? |");
  say("|---|---|---|---|");
  for (const d of detours) say(`| ${d.what} | ${d.cost.toFixed(2)} | ${d.gain.toFixed(2)} | ${d.cost <= d.gain ? "yes" : "no"} |`);
  say(`| the golden present (1, 8) | behind the side boss | nothing yet | no: the boss at 1800 beats a 1200 player ${pct(1 - fightP(1200, 1800))} of the time |`);
  say();
  say("**Fights:** a won match pays its challenges' rewards (below). The main four can't be skipped. Expected match tokens a won fight, by rating:");
  say();
  say("| Minion (Maia) | " + RATINGS.map((r) => `${r}: win / tokens`).join(" | ") + " |");
  say("|---|" + RATINGS.map(() => "---").join("|") + "|");
  const order = [...P.minions].sort((a, b) => a.maia - b.maia);
  for (const m of [...order.filter((x) => !x.side), { ...HOLIDAY_MAZE.minions.H!, name: "Holly, recommended", maia: 900 }, ...order.filter((x) => x.side)])
    say(`| ${m.name} (${m.maia}) | ` + RATINGS.map((r) => `${pct(fightP(r, m.maia))} / ${expectedReward(r - m.maia).toFixed(2)}`).join(" | ") + " |");
  say();

  // ---- Part 2: the sweeps, on 4 workers ----
  const jobs: [number, BotName, number][] = [];
  SCENARIOS.forEach((_, s) => BOTS.forEach((b) => RATINGS.forEach((r) => jobs.push([s, b, r]))));
  const W = 4;
  const parts = Array.from({ length: W }, (_, i) => jobs.filter((_, j) => j % W === i));
  const cells = (
    await Promise.all(
      parts.map(
        (part) =>
          new Promise<Cell[]>((ok, bad) => {
            const ch = fork(process.argv[1]!, ["--worker", "--jobs", JSON.stringify(part), "--runs", String(RUNS)], { execArgv: process.execArgv });
            ch.on("message", (m) => ok(m as Cell[]));
            ch.on("error", bad);
          }),
      ),
    )
  ).flat();
  const cell = (s: string, b: BotName, r: number) => cells.find((c) => c.scenario === s && c.bot === b && c.rating === r)!;
  const ci = (c: Cell) => `${pct(c.reached)} (${pct(c.ci[0])}-${pct(c.ci[1])})`;

  const rc = (b: BotName) => cell("rec", b, 1200);
  const more = (b: BotName) => cell("start+4", b, 1200);
  lines.splice(
    finding4,
    0,
    "4. **The careless bot can't be put at 30 to 40% while the typical one is at 60 to 70%.** Running out is a sharp edge: the careless bot",
    `   makes about ${pct(rc("careless").moves[0] / rc("typical").moves[0] - 1)} more moves than the typical one, so a budget the typical bot clears ${pct(rc("typical").reached)} of the time leaves the careless one`,
    `   short most of the time (${pct(rc("careless").reached)} at 1200). Four more pawns bring the careless one to ${pct(more("careless").reached)} and the typical one to ${pct(more("typical").reached)}.`,
    "5. **Match rewards are the biggest source after the start**, and the maze doesn't pay them yet. Without them the typical 1200 player reaches",
    `   Santa ${pct(cell("rewards0", "typical", 1200).reached)} of the time: switch the limits on together with the rewards, not before.`,
    "6. **Most presents don't repay their detour** (the table below): a present gives 0.6 tokens on average, and the pockets they sit in cost",
    "   1 to 8 tokens to visit. Richer presents with two fewer starting pawns play about the same and make the near ones worth taking.",
  );
  say("## The recommendation's runs");
  say();
  say(`${SCENARIOS[0]!.label}. Target (the director): the careful 1200 player 85 to 90% with few tokens to spare, the typical 60 to 70%, the careless 30 to 40%.`);
  say();
  say("| Bot | Rating | Reaches Santa (95% CI) | Fights / tokens ended it | Tokens left at Santa (≤3 left) | Moves | Fights lost | Dead ends | Stuck rolls (runs) | Moves with none left |");
  say("|---|---|---|---|---|---|---|---|---|---|");
  for (const b of BOTS)
    for (const r of RATINGS) {
      const c = cell("rec", b, r);
      say(`| ${b} | ${r} | ${ci(c)} | ${pct(c.ends.fights)} / ${pct(c.ends.tokens)}${c.ends.wander ? ` (lost ${pct(c.ends.wander)})` : ""} | ${f1(c.left[0])} ± ${f1(c.left[1])} (${pct(c.tight)}) | ${f1(c.moves[0])} | ${c.lost.toFixed(2)} | ${c.deadEnds.toFixed(1)} | ${c.stuckMoves.toFixed(2)} (${pct(c.stuckRuns)}) | ${c.brokeMoves.toFixed(1)} |`);
    }
  say();
  say("\"Stuck rolls\": moves after which neither the pawn nor the lit piece could be used, so a piece you hold was lit for free (`stuck: \"held\"`);");
  say("no run is ever left with no move while it holds a token. A run with none left ends (`outOfTokens: \"over\"`).");
  say();
  say("**Where the tokens came from and went** (averages a run, every run, the recommendation):");
  say();
  say("| Bot | Rating | Start | Presents | Lost to presents | Pieces picked up | Matches | Spent: pawn / knight / bishop / rook / queen | King moves (free) |");
  say("|---|---|---|---|---|---|---|---|---|");
  for (const b of BOTS)
    for (const r of RATINGS) {
      const c = cell("rec", b, r);
      const s = c.spent;
      say(`| ${b} | ${r} | ${c.income.start.toFixed(0)} | +${c.income.presents.toFixed(1)} | -${c.income.presentLoss.toFixed(1)} | +${c.income.pickups.toFixed(1)} | +${c.income.matches.toFixed(1)} | ${[s.pawn, s.knight, s.bishop, s.rook, s.queen].map((x) => x.toFixed(1)).join(" / ")} | ${s.king.toFixed(1)} |`);
    }
  say();
  say("## The sweeps");
  say();
  say("Each row changes one thing from the recommendation (or shows today). Reaches Santa (95% CI), and the share ended by running out of tokens.");
  say();
  for (const r of RATINGS) {
    say(`**Rating ${r}**`);
    say();
    say("| Setting | Careful | Typical | Careless | Careful left at Santa |");
    say("|---|---|---|---|---|");
    for (const s of SCENARIOS) {
      const cs = BOTS.map((b) => cell(s.id, b, r));
      say(`| ${s.label} | ${cs.map((c) => `${ci(c)}, out ${pct(c.ends.tokens)}`).join(" | ")} | ${f1(cs[0]!.left[0])} |`);
    }
    say();
  }
  say("## How it's modeled");
  say();
  say("- **Fights:** won at the Elo expected score of the player's rating against the minion's Maia rating, less half of 5% draws (a draw costs a");
  say("  life in the maze). The stand-in boss's own powers and how Maia's ratings compare with ours aren't modeled; if the fights play harder");
  say("  than their Maia number, every reach rate here drops, the careful one most.");
  say("- **Match challenges:** each match deals three by the real kit (`pickChallenges`), each done in a won match at an estimated chance by its");
  say("  kind and the rating gap (model.ts `CHALLENGE_ODDS`; there's no game data yet), paid by the real table (`MATCH_CHALLENGES`) only when the");
  say("  mandatory one is done (`clearNeedsMandatory`, `payOnlyWhenCleared`). A won match beats the minion whatever its challenges; a lost one pays");
  say(`  nothing. The maze doesn't pay them yet (\`FightAsk.matchChallenges\` is waiting on its wiring). At an even match a won fight pays ${expectedReward(0).toFixed(2)} tokens on average.`);
  say("- **Bots:** the careful one heads for Santa once seen, else the edge of what it's seen (north first), takes a present or a piece only on a");
  say("  short detour, values its rarer tokens more, uses a free king when it's lit, and never goes for the golden present. The typical one heads");
  say("  for the unexplored, treats every token alike, takes presents within 7 tiles, picks one of its four best moves a quarter of the time, and");
  say("  goes for the golden present in 30% of runs. The careless one picks at random among moves that gain ground, opens every present it sees");
  say("  (the golden one too, until the side boss beats it once).");
  say(`- **Dead ends:** the side corridors left when every path tile with one way out is taken away again and again (${new Set([...pockets].filter((x) => x >= 0)).size} pockets).`);
  say();
  say("## The map (for Eric)");
  say();
  say("- **Holly is the wall.** At Maia 1200 she beats a 1200 player about half the time; with the other three, a 1200 player keeps the extra");
  say("  life only 60% of the way. Holly at 900 (the same as Sprout) brings the careful 1200 player to the target. Two lives instead would do it too,");
  say("  but that's Eric's rule (one extra life).");
  say("- **The minions don't follow your rating.** A 800 player rarely gets past Sprout and Holly; a 1600 player is never troubled. If the maze");
  say("  should feel the same for everyone, the minions' Maia could be set from the player's rating (for example 400, 300, 200 and 100 below it).");
  say("- **Dead ends cost little.** The pawn can't go south, so the south-facing pockets (the two by the start, the golden present's and the one");
  say("  under the corridor) need a lit piece to enter and the pawn walks back out north; the north-facing ones (the rooms' pockets with a present and a");
  say("  piece) are cheap. None traps a run: with a token in hand a stuck roll lights one that can move.");
  say("- **The golden present** costs a life for anyone who goes for it below about 1700 and grants nothing yet, so only the careless and some");
  say("  typical runs go. That's as designed, but its prize should be worth the risk once it's granted.");
  say();
  say(`Run time: ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
  writeFileSync("reports/dungeon-balance.md", lines.join("\n") + "\n");
  console.log(`reports/dungeon-balance.md (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}

/** A won match's expected reward tokens at a rating gap (the real kit's deal, averaged over many seeds). */
function expectedReward(gap: number): number {
  let sum = 0;
  const n = 4000;
  for (let s = 0; s < n; s++) {
    // (The same draw as model.ts `matchRewards`, but in expectation.)
    const list = pickChallenges(s);
    const ps = list.map((c) => challengeChance(c.id, gap));
    const pMand = list.reduce((a, c, i) => (c.mandatory ? a * ps[i]! : a), 1);
    for (let i = 0; i < list.length; i++) {
      const c = list[i]!;
      const pays = c.mandatory ? ps[i]! : pMand * ps[i]!;
      sum += (MATCH_CHALLENGES.clearNeedsMandatory ? pays : ps[i]!) * c.reward.count;
    }
  }
  return sum / n;
}
