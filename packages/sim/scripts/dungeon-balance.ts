/**
 * The token maze's balance (Eric, Dec 19: "simulate 1000 or so ... a balanced amount of tokens to have and to get throughout the dungeon";
 * re-run on Dec 21's maze: director-notes `notes/briefs/dungeon-balance-rerun.md`). `npm run sim:dungeon` writes reports/dungeon-balance.md:
 * the best line (an exact search, the roll as chance), what the fights alone allow (worked out exactly), then 1,000 runs per bot and rating
 * at the switch-on settings through the game's own rules (packages/sim/src/dungeon/), today's live settings beside them, the pair measured,
 * and one small sweep over the start. About 2 minutes on 4 cores.
 *
 * `-- --runs 300` for a quicker look.
 */
import { fork } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { DUNGEON_TOKENS, MATCH_CHALLENGES, pickChallenges } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../../app/src/dungeon-tokens/maze.ts";
import { groupOf, placeOf, walkable, type MazeData, type Piece } from "../../app/src/dungeon-tokens/rules.ts";
import type { Token } from "../../app/src/dungeon-tokens/state.ts";
import { mainOrder, solve, type Target } from "../src/dungeon/bestline.ts";
import { challengeChance, fightCap, presentValue, winChance, withKnobs, type Knobs } from "../src/dungeon/model.ts";
import { BOTS, Moves, TOKENS, deadEnds, playRun, viewBox, type BotName } from "../src/dungeon/run.ts";
import { runCell, type Cell, type Scenario } from "../src/dungeon/sweep.ts";

const arg = (k: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const RUNS = Number(arg("runs") ?? 1000);
const RATINGS = [800, 1200, 1600];

/**
 * The limited start: the switch-on line beside `DUNGEON_TOKENS.start` in settings.ts (a comment until the maze pays the match challenges'
 * rewards), read from the file so the sim follows it.
 */
function switchOnStart(): Record<Token, number> {
  const src = readFileSync(new URL("../../core/src/settings.ts", import.meta.url), "utf8");
  const at = src.indexOf("export const DUNGEON_TOKENS");
  const m = /\/\/ start: \{([^}]*)\}/.exec(src.slice(at));
  if (at < 0 || !m) throw new Error("settings.ts: no switch-on start line beside DUNGEON_TOKENS.start");
  const out = {} as Record<Token, number>;
  for (const t of TOKENS) {
    const x = new RegExp(`${t}: (\\d+)`).exec(m[1]!);
    if (!x) throw new Error(`settings.ts: the switch-on start line has no ${t}`);
    out[t] = Number(x[1]);
  }
  return out;
}

// ---- The settings run ----
const START = switchOnStart();
const ON: Knobs = { start: START, stuck: "held", outOfTokens: "over" };
const scaled = (k: number): Record<Token, number> => Object.fromEntries(TOKENS.map((t) => [t, Math.max(1, Math.round(START[t] * k))])) as Record<Token, number>;
const startText = (s: Record<Token, number>) => TOKENS.map((t) => s[t]).join("/");
/** The maze with one minion's Maia changed, or the pair taken out (its two tiles made path). */
const withMaia = (base: MazeData, letter: string, maia: number): MazeData => ({ ...base, minions: { ...base.minions, [letter]: { ...base.minions[letter]!, maia } } });
const pairLetters = Object.entries(HOLIDAY_MAZE.minions)
  .filter(([, m]) => m.pair)
  .map(([k]) => k);
const noPair = (base: MazeData): MazeData => ({ ...base, rows: base.rows.map((r) => [...r].map((ch) => (pairLetters.includes(ch) ? "." : ch)).join("")) });
const hollyLetter = Object.entries(HOLIDAY_MAZE.minions).find(([, m]) => m.id === HOLIDAY_MAZE.last?.after)![0];
const HOLLY900 = withMaia(HOLIDAY_MAZE, hollyLetter, 900);
/** The start sweep's scales (x1 is the switch-on run itself). */
const SWEEP = [0.5, 0.75, 0.9, 1, 1.5, 2];
const SCENARIOS: Scenario[] = [
  { id: "on", label: `The switch-on settings: start ${startText(START)}, \`stuck: "held"\`, \`outOfTokens: "over"\`, the maze as on main`, knobs: ON, maze: HOLIDAY_MAZE },
  { id: "today", label: "Today exactly: unlimited tokens, `stuck: \"any\"`, `outOfTokens: \"play\"`", knobs: {}, maze: HOLIDAY_MAZE },
  { id: "nopair", label: "The switch-on settings, the pair taken out", knobs: ON, maze: noPair(HOLIDAY_MAZE) },
  { id: "holly900", label: "The switch-on settings, Holly at 900", knobs: ON, maze: HOLLY900 },
  { id: "holly900-nopair", label: "The switch-on settings, Holly at 900 and the pair taken out", knobs: ON, maze: noPair(HOLLY900) },
  ...SWEEP.filter((k) => k !== 1).map((k): Scenario => ({ id: `x${k}`, label: `Start x${k} (${startText(scaled(k))})`, knobs: { ...ON, start: scaled(k) }, maze: HOLIDAY_MAZE })),
];
/** Which cells each scenario runs: every rating for the switch-on and today's settings, a 1200 player for the rest. */
const ratingsOf = (id: string) => (id === "on" || id === "today" ? RATINGS : [1200]);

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
  const used = (r: (typeof lines1)[number]) => TOKENS.reduce((a, t) => a + r.spent[t], 0);
  const tok = lines1.map(used).sort((a, b) => a - b);
  const q = (x: number) => tok[Math.floor(x * (tok.length - 1))]!;
  const mean = (f: (r: (typeof lines1)[number]) => number) => lines1.reduce((a, r) => a + f(r), 0) / N;
  const sd = Math.sqrt(tok.reduce((a, x) => a + (x - mean(used)) ** 2, 0) / N);
  const toLast = mean((r) => r.spentToLast);
  // Each place's detour: the best line that also takes it, against the best line.
  const pv = presentValue();
  const wallSide = P.wall ? [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dc, dr]) => ({ c: P.wall!.c + dc!, r: P.wall!.r + dr! })).find((t) => walkable(P, t.c, t.r) && !P.minions.some((m) => m.c === t.c && m.r === t.r)) : undefined;
  const targets: (Target & { what: string; gain: string; pays: (cost: number) => string })[] = [
    ...P.presents.map((t) => ({ tile: t, what: `present (${t.c}, ${t.r})`, gain: (pv.gain - pv.lose).toFixed(2), pays: (c: number) => (c <= pv.gain - pv.lose ? "yes" : "no") })),
    ...P.pickups.map((t) => ({ tile: { c: t.c, r: t.r }, pickup: t.piece, what: `${t.piece} to pick up (${t.c}, ${t.r})`, gain: "1.00", pays: (c: number) => (c <= 1 ? "yes" : "no") })),
    ...(wallSide ? [{ tile: wallSide, what: `standing by the Snowman's wall of ice (${wallSide.c}, ${wallSide.r})`, gain: "boss tokens, not maze tokens", pays: () => "not a token question" }] : []),
  ];
  const detours = targets.map((t) => ({ ...t, cost: solve(P, moves, t).start - best.start }));

  // ---- Part 2: the runs, on 4 workers ----
  const jobs: [number, BotName, number][] = [];
  SCENARIOS.forEach((s, i) => BOTS.forEach((b) => ratingsOf(s.id).forEach((r) => jobs.push([i, b, r]))));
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
  const ciBeat = (c: Cell) => `${pct(c.beat)} (${pct(c.beatCi[0])}-${pct(c.beatCi[1])})`;
  const cap = (maze: MazeData, r: number, lives?: number) => fightCap(placeOf(maze), r, lives);
  const order = mainOrder(P);
  const nameOf = (id: string) => groupOf(P, P.minions.find((m) => m.id === id)!).map((m) => m.name).join(" and ");
  const on = (b: BotName, r = 1200) => cell("on", b, r);

  say("# The token maze's balance (Dec 21, re-run on today's maze)");
  say();
  say(`\`npm run sim:dungeon\` (packages/sim/scripts/dungeon-balance.ts; the sim in packages/sim/src/dungeon/), ${RUNS} runs per bot and rating. Briefs:`);
  say("director-notes `notes/briefs/maze-balance.md` (Dec 19) and `notes/briefs/dungeon-balance-rerun.md` (Dec 21). Decisions:");
  say("docs/decisions/2026-12-19-maze-balance.md and docs/decisions/2026-12-21-maze-balance-rerun.md.");
  say();
  say("Every move, roll, present, pickup, fight's result, stuck roll and gift goes through the game's own code (state.ts `startMove`, `endWalk`,");
  say("`land`, `settle`, `rollAfter`, `openPresent`, `grab`, `wallAs`; rules.ts `reachable`, `stopOf`, `sightOf`, `wallOn`); each run's settings are put on");
  say("the real `DUNGEON_TOKENS` for their runs. Only a fight's result and a match's challenges are modeled (below). **\"Reaches Santa\"** counts a");
  say("run whose walk Santa's sight stops, so his arrival plays and his fight starts; whether the player then beats him is its own column.");
  say();
  say(`**The settings.** Main has unlimited tokens with \`stuck: "${DUNGEON_TOKENS.stuck}"\` and \`outOfTokens: "${DUNGEON_TOKENS.outOfTokens}"\`, so today tokens can't decide a run. The`);
  say(`headline runs use the switch-on settings instead: the commented start line beside \`DUNGEON_TOKENS.start\` (${startText(START)}: pawn, knight, bishop,`);
  say("rook, queen), with `stuck: \"held\"` and `outOfTokens: \"over\"`, which go on together. The maze is main's: Jingle 600, Tinsel 700, Sprout 900, the");
  say("pair Cocoa and Nutmeg at 900 each (Eric, Dec 20), Holly 1200 with her gift of 25 pawns, Santa 1800, and the Snowman's wall of ice standing.");
  say("Match rewards are paid as the challenges' table says, though the maze doesn't pay them yet (`TokenMaze`'s `matchChallenges` is waiting).");
  say();
  const findingsAt = lines.length;

  // ---- The fights alone ----
  say("## What the fights alone allow");
  say();
  say("Worked out exactly for a player who never runs out of tokens: each fight is played until it's won, and the second lost fight ends the run");
  say("(one extra life). The pair is one fight that needs both boards. This is the most any token setting can give.");
  say();
  const capRows: [string, MazeData, number?][] = [
    ["Today's maze", HOLIDAY_MAZE],
    ["The pair taken out", noPair(HOLIDAY_MAZE)],
    ["Holly at 900", HOLLY900],
    ["Holly at 900, the pair taken out", noPair(HOLLY900)],
    ["Today's maze, two extra lives", HOLIDAY_MAZE, DUNGEON_TOKENS.lives + 1],
    ["Holly at 900, two extra lives", HOLLY900, DUNGEON_TOKENS.lives + 1],
  ];
  say("| Maze | " + RATINGS.map((r) => `${r}: reaches Santa / beats him`).join(" | ") + " |");
  say("|---|" + RATINGS.map(() => "---").join("|") + "|");
  for (const [label, maze, lives] of capRows) say(`| ${label} | ` + RATINGS.map((r) => `${pct(cap(maze, r, lives).reach)} / ${pct(cap(maze, r, lives).beat)}`).join(" | ") + " |");
  say();
  say("Each fight's win chance and a won match's expected reward tokens:");
  say();
  say("| Fight (Maia) | " + RATINGS.map((r) => `${r}: win / tokens`).join(" | ") + " |");
  say("|---|" + RATINGS.map(() => "---").join("|") + "|");
  for (const id of order) {
    const g = groupOf(P, P.minions.find((m) => m.id === id)!);
    const win = (r: number) => g.reduce((x, m) => x * winChance(r, m.maia), 1);
    const boss = g.some((m) => m.boss);
    say(`| ${g.map((m) => `${m.name} (${m.maia})`).join(" and ")} | ` + RATINGS.map((r) => `${pct(win(r))} / ${boss ? "ends the run" : expectedReward(r - g[0]!.maia).toFixed(2)}`).join(" | ") + " |");
  }
  say();

  // ---- The best line ----
  say("## The best line");
  say();
  say("An exact search (value iteration) over the tile, the last move's way, the lit piece and the minions beaten, with the map known, every fight");
  say("won, unlimited tokens, and the roll as chance by its weights (rolled again for free when neither the pawn nor the lit piece can move, as");
  say("`rollAfter` does). A king's move is free; any other spends a token. It ends on the move Santa's sight stops (his fight won ends the run).");
  say(`The wall of ice stands, so the side boss is never met. Its policy then played through the game's own code ${N} times (presents and pickups`);
  say("opened as they come):");
  say();
  say(`- Expected tokens from the start: **${best.start.toFixed(2)}** (the search); played: ${mean(used).toFixed(2)}, sd ${sd.toFixed(1)}, 10th/50th/90th percentile ${q(0.1)} / ${q(0.5)} / ${q(0.9)}, fewest ${tok[0]}, most ${tok[tok.length - 1]}.`);
  say(`- Before Holly's fight is won: ${toLast.toFixed(1)}; on the last stretch after it: ${(mean(used) - toLast).toFixed(1)} (her gift is 25 pawns).`);
  say(`- By piece (average uses): ${(["pawn", "knight", "bishop", "rook", "queen", "king"] as Piece[]).map((k) => `${k} ${mean((r) => r.spent[k]).toFixed(1)}`).join(", ")} (the king's are free).`);
  say(`- Moves ${f1(mean((r) => r.moves))}; presents opened on the way ${mean((r) => r.opened).toFixed(2)}, pieces picked up ${mean((r) => r.pickups).toFixed(2)}.`);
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
  for (const d of detours) say(`| ${d.what} | ${d.cost.toFixed(2)} | ${d.gain} | ${d.pays(d.cost)} |`);
  say();
  say("The Snowman's side path is a detour the bots skip: breaking his wall spends 5 boss tokens from the account, which a maze run doesn't hold");
  say("and this sim doesn't model, and his fight is at 1800 (a 1200 player wins it about " + pct(winChance(1200, 1800)) + " of the time).");
  say();

  // ---- The switch-on runs ----
  say("## The switch-on settings' runs");
  say();
  say(`${SCENARIOS[0]!.label}. Targets (Dec 19): the careful 1200 player 85 to 90%, the typical 60 to 70%, the careless 30 to 40%.`);
  say();
  const lostCols = order.map((id) => (id === "santa" ? "Santa" : nameOf(id).includes(" and ") ? "the pair" : nameOf(id)));
  say(`| Bot | Rating | Reaches Santa (95% CI) | Beats him | Fights / tokens ended it | Tokens left at Santa (≤3 left) | Moves to Santa | Fights lost a run: ${lostCols.join(" / ")} | Dead ends | Stuck rolls a run (runs with one) |`);
  say("|---|---|---|---|---|---|---|---|---|---|");
  for (const b of BOTS)
    for (const r of RATINGS) {
      const c = on(b, r);
      say(`| ${b} | ${r} | ${ci(c)} | ${ciBeat(c)} | ${pct(c.ends.fights)} / ${pct(c.ends.tokens)}${c.ends.wander ? ` (lost ${pct(c.ends.wander)})` : ""} | ${f1(c.left[0])} ± ${f1(c.left[1])} (${pct(c.tight)}) | ${f1(c.moves[0])} | ${order.map((id) => (c.lostBy[id] ?? 0).toFixed(2)).join(" / ")} | ${c.deadEnds.toFixed(1)} | ${c.stuckMoves.toFixed(2)} (${pct(c.stuckRuns)}) |`);
    }
  say();
  say("\"Ended by fights\" counts a run's second lost fight, Santa's included (\"Beats him\" is the rest of the runs that reach him). \"Stuck rolls\":");
  say("moves after which neither the pawn nor the lit piece could be used, so a piece you hold a token for was lit for free (`stuck: \"held\"`). No");
  say(`run was ever left with no move${BOTS.every((b) => RATINGS.every((r) => !on(b, r).ends.wander)) ? "" : " but the ones marked lost"}; a run with no tokens left starts over (\`outOfTokens: "over"\`).`);
  say();
  say("**Where the tokens came from and went** (averages a run, every run; spent before Holly, the runs that reach Santa):");
  say();
  say("| Bot | Rating | Start | Presents | Lost to presents | Pieces picked up | Matches | Holly's gift | Spent before Holly | Spent: pawn / knight / bishop / rook / queen | King moves (free) |");
  say("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const b of BOTS)
    for (const r of RATINGS) {
      const c = on(b, r);
      const s = c.spent;
      say(`| ${b} | ${r} | ${c.income.start.toFixed(0)} | +${c.income.presents.toFixed(1)} | -${c.income.presentLoss.toFixed(1)} | +${c.income.pickups.toFixed(1)} | +${c.income.matches.toFixed(1)} | +${c.income.gifts.toFixed(1)} | ${f1(c.spentToLast)} | ${[s.pawn, s.knight, s.bishop, s.rook, s.queen].map((x) => x.toFixed(1)).join(" / ")} | ${s.king.toFixed(1)} |`);
    }
  say();

  // ---- Today exactly ----
  say("## Today's live settings");
  say();
  say(`${SCENARIOS[1]!.label}: tokens never run out, so only the fights (and a bot lost in the maze) end a run.`);
  say();
  say("| Bot | " + RATINGS.map((r) => `${r}: reaches Santa / beats him / moves to Santa`).join(" | ") + " |");
  say("|---|" + RATINGS.map(() => "---").join("|") + "|");
  for (const b of BOTS) say(`| ${b} | ` + RATINGS.map((r) => `${ci(cell("today", b, r))} / ${pct(cell("today", b, r).beat)} / ${f1(cell("today", b, r).moves[0])}`).join(" | ") + " |");
  say(`| the fights alone | ` + RATINGS.map((r) => `${pct(cap(HOLIDAY_MAZE, r).reach)} / ${pct(cap(HOLIDAY_MAZE, r).beat)} / -`).join(" | ") + " |");
  say();

  // ---- The pair ----
  say("## The pair, measured (a 1200 player)");
  say();
  say("Cocoa and Nutmeg at 900 each (Eric, Dec 20: \"900 is good\"), against the same maze without them, at the switch-on settings; and the same with");
  say("Holly at 900, the maze the director's estimate (87% down to about 72%) was made on.");
  say();
  say("| Maze | The fights alone | Careful | Typical | Careless |");
  say("|---|---|---|---|---|");
  for (const [id, label, maze] of [["on", "Today's maze (Holly 1200)", HOLIDAY_MAZE], ["nopair", "Today's, the pair taken out", noPair(HOLIDAY_MAZE)], ["holly900", "Holly at 900", HOLLY900], ["holly900-nopair", "Holly at 900, the pair taken out", noPair(HOLLY900)]] as const)
    say(`| ${label} | ${pct(cap(maze, 1200).reach)} | ${BOTS.map((b) => ci(cell(id, b, 1200))).join(" | ")} |`);
  say();

  // ---- The start sweep ----
  say("## The start, swept (a 1200 player)");
  say();
  say("Every piece's start scaled together from the switch-on line (rounded, at least 1), the rest as the switch-on settings. Reaches Santa (95% CI),");
  say("and the share of runs that ran out of tokens.");
  say();
  say("| Start | Careful | Typical | Careless | Careful's tokens left at Santa |");
  say("|---|---|---|---|---|");
  for (const k of SWEEP) {
    const cs = BOTS.map((b) => cell(k === 1 ? "on" : `x${k}`, b, 1200));
    say(`| x${k} (${startText(scaled(k))}) | ${cs.map((c) => `${ci(c)}, out ${pct(c.ends.tokens)}`).join(" | ")} | ${f1(cs[0]!.left[0])} |`);
  }
  say();

  // ---- How it's modeled ----
  say("## How it's modeled");
  say();
  say("- **Fights:** won at the Elo expected score of the player's rating against the minion's Maia rating, less half of 5% draws (a draw costs a");
  say("  life in the maze). A pair's fight is won only if both boards are, so its chance is the two boards' multiplied. The bosses' powers, and how");
  say("  Maia's ratings compare with ours, aren't modeled; if the fights play harder than their Maia number, every reach rate here drops.");
  say("- **Santa:** his sight stops your walk and his fight starts; a run counts as reaching him there. His fight is played as a minion's (a loss");
  say("  costs the extra life and puts you back where the move started, so a run with its life left meets him twice).");
  say("- **Match challenges:** each won match deals three by the real kit (`pickChallenges`), each done at an estimated chance by its kind and the");
  say("  rating gap (model.ts `CHALLENGE_ODDS`; still no game data), paid by the real table (`MATCH_CHALLENGES`) only when the mandatory one is done.");
  say(`  The pair's two-board match pays one set. A lost match pays nothing. At an even match a won fight pays ${expectedReward(0).toFixed(2)} tokens on average.`);
  const v = viewBox();
  say(`- **What a bot sees:** what the screen shows round every tile it walks: ${v.ahead} tiles ahead (the fog's clear edge, \`fogNear\`), ${v.side} to each side`);
  say(`  and ${v.behind} behind (run.ts \`viewBox\`), plus the minimap. Since Dec 19 the minimap keeps only the tiles beside your walk (\`reveal\` ${DUNGEON_TOKENS.reveal}), which`);
  say("  is less than a player saw on the way.");
  say("- **Bots:** the careful one heads for Santa's door once seen, else the edge of what it's seen (north first), takes a present or a piece only");
  say("  on a short detour, values its rarer tokens more and uses a free king when it's lit. The typical one heads for the unexplored, treats every");
  say("  token alike, takes presents within 7 tiles and picks one of its four best moves a quarter of the time. The careless one picks at random");
  say("  among moves that gain ground and opens every present it sees. None breaks the Snowman's wall (boss tokens; see the detours).");
  say(`- **Dead ends:** the side corridors left when every path tile with one way out is taken away again and again (${new Set([...pockets].filter((x) => x >= 0)).size} pockets you can walk into).`);
  say();
  say(`Run time: ${((Date.now() - t0) / 1000).toFixed(0)} s.`);

  // ---- The findings, at the top ----
  const capToday = cap(HOLIDAY_MAZE, 1200).reach;
  const capH = cap(HOLLY900, 1200).reach;
  const capHnp = cap(noPair(HOLLY900), 1200).reach;
  const capNp = cap(noPair(HOLIDAY_MAZE), 1200).reach;
  const cl = on("careless");
  const sweepCell = (k: number, b: BotName) => cell(k === 1 ? "on" : `x${k}`, b, 1200);
  // (The sweep's start where the typical player's share of the careful one's is nearest the targets' middle: 65% of 87.5%.)
  const gapK = SWEEP.reduce((a, k) => (Math.abs(sweepCell(k, "typical").reached / sweepCell(k, "careful").reached - 65 / 87.5) < Math.abs(sweepCell(a, "typical").reached / sweepCell(a, "careful").reached - 65 / 87.5) ? k : a));
  const today = (b: BotName) => cell("today", b, 1200);
  // (The careless bot's tokens to Santa at its pace: its moves there with tokens unlimited, less its free king moves.)
  const carelessNeed = today("careless").moves[0] - today("careless").spent.king;
  const gift = Object.values(HOLIDAY_MAZE.minions).find((m) => m.gives)?.gives?.pawn ?? 0;
  const deep = detours.filter((d) => d.what.startsWith("present") && d.cost > 5);
  const findings = [
    "## What it found",
    "",
    "**Why it read 0%.** Three changes to the maze since Dec 19, none of them a bug in the game:",
    "",
    "1. **Santa became a fight** (Dec 19, after the first report). The sim counted a run as a success only when it ended, and a run now ends",
    `   only by beating Santa at Maia 1800, which a 1200 player does about ${pct(winChance(1200, 1800))} of the time and an 800 player never. The sim now counts a run as`,
    "   reaching Santa when his sight stops it, and reports beating him on its own.",
    "2. **The minimap went from 4 tiles to 1** (`reveal`, Dec 19: \"the map shows only what's beside your walk\"). The bots planned from the",
    "   minimap alone, so every path tile beside the woods looked unexplored: the careful bot paced two tiles of the first room for its whole run",
    "   (400 moves), and the others wandered about 150 moves and ran out of tokens. The bots now see what the screen shows (above).",
    "3. **The Snowman's wall of ice** (#1587) blocks moves, but the bots' own path-finding walked through it toward the golden present and never",
    "   got there. The wall now blocks their path-finding too, and with it standing the bots skip his side path.",
    "",
    "A unit test now walks every bot and the best line from the start to Santa on the real map, so a map change that breaks the sim fails a test.",
    "",
    "**The numbers** (a 1200 player, the switch-on settings):",
    "",
    `- Careful reaches Santa ${ci(on("careful"))}, typical ${ci(on("typical"))}, careless ${ci(cl)}. Targets: 85 to 90%, 60 to 70%, 30 to 40%.`,
    `- **The fights cap it at ${pct(capToday)}.** With Holly at 1200, the pair at 900 and one extra life, a 1200 player who never runs out of tokens reaches`,
    `  Santa ${pct(capToday)} of the time. No token setting can bring the careful or the typical player into range. The careful bot sits at that cap: it`,
    `  meets Santa with ${f1(on("careful").left[0])} tokens in hand, ${gift} of them Holly's gift, having spent ${f1(on("careful").spentToLast)} before her against a start of ${startText(START).split("/").reduce((a, x) => a + Number(x), 0)}.`,
    `- **The pair, measured:** taking it out raises the 1200 player's cap from ${pct(capToday)} to ${pct(capNp)} (careful bot ${pct(cell("nopair", "careful", 1200).reached)}). The director's 87% to 72% was`,
    `  with Holly at 900, where the cap goes from ${pct(capHnp)} to ${pct(capH)} with the pair (careful bot ${pct(cell("holly900-nopair", "careful", 1200).reached)} to ${pct(cell("holly900", "careful", 1200).reached)}): the estimate holds there.`,
    `- **Tokens bind only the careless player.** The typical bot ran out in ${pct(on("typical").ends.tokens)} of its runs; the careless one in ${pct(cl.ends.tokens)}. The careless bot opens`,
    "  every present it sees, and since Dec 20 the pawn can step back south, so it walks into every pocket, one or two tiles a move. Without",
    `  presents or pickups it needs about 70 moves to reach Santa (unlimited tokens); with them about ${today("careless").moves[0].toFixed(0)}, about ${carelessNeed.toFixed(0)} tokens, three times the`,
    `  start. A present gives ${(pv.gain - pv.lose).toFixed(1)} tokens on average; even twice the start (x2) brings the careless player to only ${pct(sweepCell(2, "careless").reached)}.`,
    `- **The best line costs ${best.start.toFixed(1)} tokens** on average (${q(0.1)} to ${q(0.9)} over the rolls), ${toLast.toFixed(1)} of them before Holly, so a perfect run keeps more`,
    `  than half the start. Holly's 25 pawns are far more than the last stretch needs (${(mean(used) - toLast).toFixed(1)} on the best line).`,
    "",
    "**What would fix it** (none of it is a plain number in `DUNGEON_TOKENS` that brings the typical 1200 player into range, so this PR changes",
    "no settings):",
    "",
    `- **The fights, for Eric.** Holly at 900 puts the 1200 player's cap at ${pct(capH)}, and a second extra life at ${pct(cap(HOLIDAY_MAZE, 1200, DUNGEON_TOKENS.lives + 1).reach)}; both together at`,
    `  ${pct(cap(HOLLY900, 1200, DUNGEON_TOKENS.lives + 1).reach)}. The careful target (85 to 90%) needs both; with one of them, the targets would have to come down to about ${pct(capH)} for the`,
    "  careful player. Holly at 1200 and one extra life are both Eric's calls, so this PR changes neither.",
    `- **The careless player, for Eric.** Its 30 to 40% can't be met with tokens: a start big enough for it would make the maze free for`,
    "  everyone else. The presents cost it the run, because the deep ones sit at the ends of long pockets: on the best line, the presents at",
    `  ${deep.map((d) => `(${d.tile.c}, ${d.tile.r})`).join(", ")} cost ${Math.floor(Math.min(...deep.map((d) => d.cost)))} to ${Math.ceil(Math.max(...deep.map((d) => d.cost)))} tokens each to visit and give ${(pv.gain - pv.lose).toFixed(1)}. Moving those presents to the mouths of their pockets, or`,
    "  making presents give more, is the fix; both are map or present edits, which this run didn't sweep.",
    `- **The gap between the careful and typical players.** At the switch-on start the typical one is close to the careful one (${pct(on("typical").reached)} against`,
    `  ${pct(on("careful").reached)}). In the sweep, x${gapK} (${startText(scaled(gapK))}) gives the typical player ${pct(sweepCell(gapK, "typical").reached)} against the careful one's ${pct(sweepCell(gapK, "careful").reached)}, about the targets' ratio.`,
    "  That's worth setting once the fights are settled, since it scales with the cap.",
    `- **Santa himself** (Maia 1800) is almost never beaten by a 1200 player (${pct(winChance(1200, 1800))} a fight); a 1600 player who reaches him beats him in ${pct(on("careful", 1600).beat / on("careful", 1600).reached)} of`,
    "  runs, the extra life included. Reaching him is what the targets count, so this is only a note.",
    "",
  ];
  lines.splice(findingsAt, 0, ...findings);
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
