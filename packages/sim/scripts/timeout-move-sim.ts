/**
 * The timeout move (TIMEOUT_MOVE; Eric, Dec 2: "a move that ... doesn't lose you the game, but it shouldn't be like a top engine
 * move"): how good the move played when your time runs out is, against the old rules and against a typical player's own move.
 *
 *   npx tsx packages/sim/scripts/timeout-move-sim.ts <games> <seed> [engines]
 *
 * Positions come from games the bots play against each other (each side a bot of the bot lobby's ratings: BOT_LOBBY, mean 1150),
 * every ply from the 6th to the 70th. At each, Stockfish at the judge's nodes (engineNodes) scores its top botCandidateMoves (8),
 * as the judge does; any other move a rule plays is scored the same way. Each rule's move is drawn there, and its loss (points
 * against the best), whether it gives away 15 or more (CROWD_BOTS' blunder line; passing up a piece the other side hung counts),
 * whether it leaves a piece (3 pawns or more by the exchange check) to be taken, whether it spoils the game (the best kept 0.3 or
 * more, it leaves under 0.2), whether it throws a win (the best kept 0.75 or more, it leaves under 0.5), and whether it's the
 * engine's best or one of its top 3. Results: reports/timeout-move.md (by hand).
 */
import { BOT_LOBBY, DEFAULT_SETTINGS, TIMEOUT_MOVE, botPick, botSkillForRating, mulberry32, type Rng, type TimeoutMoveSettings } from "@chessroyale/core";
import { START_FEN, applyMove, gameEnd, legalMoves, materialSlips, timeoutChoices, type MoveScore, type ScoredMove } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";

const [gamesArg, seedArg, enginesArg] = process.argv.slice(2);
const games = Number(gamesArg ?? 8);
const seed = Number(seedArg ?? 1);
const engineCount = Number(enginesArg ?? 3);
const TOP = DEFAULT_SETTINGS.botCandidateMoves;
const WIDE = 6;

type Rule = (fen: string, top: readonly ScoredMove[], legal: readonly string[], rng: Rng, lastTo: string | null, wide: readonly ScoredMove[]) => string;
const pickOf = (xs: readonly string[], rng: Rng) => xs[Math.floor(rng() * xs.length)]!;
/** A fixed hash (0-1) for a seeded, repeatable sample. */
const hashOf = (x: string) => {
  let h = 2166136261;
  for (const c of x) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
const player = (rating: number): Rule => (_fen, top, legal, rng) => botPick(rng, top, botSkillForRating(rating), legal, DEFAULT_SETTINGS);
const timeout = (patch: Partial<TimeoutMoveSettings> = {}): Rule => (fen, top, _l, rng) => pickOf(timeoutChoices(fen, null, top, { ...TIMEOUT_MOVE, ...patch }), rng);
const T = TIMEOUT_MOVE;
const RULES: Record<string, Rule> = {
  [`the timeout move (shipped: skip ${T.skipTop}, ${T.minLoss} to ${T.lossCap} points, kept within ${T.keepMargin}, drop at most ${T.maxDrop})`]: timeout(),
  "the timeout move, no floor (minLoss 0)": timeout({ minLoss: 0 }),
  "the timeout move, 8 to 15 points": timeout({ minLoss: 8 }),
  "the timeout move, 6 to 20 points": timeout({ lossCap: 20 }),
  "the timeout move, kept within 15 (keepMargin 15)": timeout({ keepMargin: 15 }),
  "the timeout move, any drop (maxDrop 100)": timeout({ maxDrop: 100 }),
  // (Moves outside the judge's top 8 have no numbers when the timeout move is drawn: these reach for them, by the exchange check alone.)
  "the band, else a safe move outside the top 8": (fen, top, legal, rng) => {
    const from = timeoutChoices(fen, null, top);
    const inBand = from.every((m) => { const l = top.find((t) => t.move === m)!.loss - top[0]!.loss; return l >= T.minLoss && l <= T.lossCap; });
    const outside = legal.filter((m) => !top.some((t) => t.move === m));
    return pickOf(inBand || !outside.length ? from : timeoutChoices(fen, outside, []), rng);
  },
  // (A follow-up, not shipped: the judge also scores up to WIDE safe moves outside its top 8 on a turn nobody picked; the rule as shipped over them.)
  [`the judge also scoring ${WIDE} safe moves outside its top 8 (a follow-up)`]: (fen, _t, _l, rng, _lt, wide) => pickOf(timeoutChoices(fen, null, wide), rng),
  "a safe move outside the top 8": (fen, top, legal, rng) => {
    const outside = legal.filter((m) => !top.some((t) => t.move === m));
    return pickOf(outside.length ? timeoutChoices(fen, outside, []) : timeoutChoices(fen, null, top), rng);
  },
  "the timeout move without numbers (Squads, the recapture)": (fen, _t, _l, rng, lastTo) => pickOf(timeoutChoices(fen, null, [], T, { lastTo }), rng),
  "the timeout move without numbers, no recapture": (fen, _t, _l, rng) => pickOf(timeoutChoices(fen, null, []), rng),
  "old: Dash's flag (top 4)": (_f, top, _l, rng) => pickOf(top.slice(0, 4).map((m) => m.move), rng),
  "old: 50 v 50's miss (top 5)": (_f, top, _l, rng) => pickOf(top.slice(0, 5).map((m) => m.move), rng),
  "old: any legal move (Squads)": (_f, _t, legal, rng) => pickOf(legal, rng),
  "a player of 900": player(900),
  "a player of 1150 (the bot lobby's mean)": player(1150),
  "a player of 1500": player(1500),
};

interface Tally {
  n: number;
  loss: number;
  blunders: number;
  hung: number;
  best: number;
  top3: number;
  spoiled: number;
  thrown: number;
  losses: number[];
}
const tallies: Record<string, Tally> = Object.fromEntries(Object.keys(RULES).map((k) => [k, { n: 0, loss: 0, blunders: 0, hung: 0, best: 0, top3: 0, spoiled: 0, thrown: 0, losses: [] }]));

/** A normal draw of the bot lobby's ratings (BOT_LOBBY.ratings), held in its range. */
function lobbyRating(rng: Rng): number {
  const r = BOT_LOBBY.ratings;
  const z = Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-9))) * Math.cos(2 * Math.PI * rng());
  return Math.max(r.min, Math.min(r.max, r.mean + r.sd * z));
}

async function playGame(engine: Awaited<ReturnType<typeof createNodeEngine>>, g: number) {
  const rng = mulberry32(seed * 1000 + g);
  const ratings = [lobbyRating(rng), lobbyRating(rng)];
  let fen = START_FEN;
  const history: string[] = [];
  for (let ply = 0; ply < 70; ply++) {
    if (gameEnd(START_FEN, history)) break;
    const legal = legalMoves(fen);
    if (!legal.length) break;
    const raw: MoveScore[] = (await engine.topMoves(fen, TOP)).sort((a, b) => b.expected - a.expected);
    const best = raw[0]!;
    const top: ScoredMove[] = raw.map((m) => ({ move: m.move, expected: m.expected, loss: Math.max(0, (best.expected - m.expected) * 100) }));
    if (ply >= 5) {
      const lastTo = history.at(-1)?.slice(2, 4) ?? null;
      const safeOut = timeoutChoices(fen, legal.filter((m) => !top.some((t) => t.move === m)), []);
      const sample = [...safeOut].sort((a, b) => hashOf(fen + a) - hashOf(fen + b)).slice(0, WIDE);
      const more = sample.length ? await engine.scoreMoves(fen, sample) : [];
      const wide: ScoredMove[] = [...top, ...more.map((m) => ({ move: m.move, expected: m.expected, loss: Math.max(0, (best.expected - m.expected) * 100) }))].sort((a, b) => b.expected - a.expected);
      const picks = Object.fromEntries(Object.entries(RULES).map(([k, rule]) => [k, rule(fen, top, legal, mulberry32(seed * 7919 + g * 131 + ply), lastTo, wide)]));
      const outside = [...new Set(Object.values(picks))].filter((m) => !top.some((t) => t.move === m));
      const extra = outside.length ? await engine.scoreMoves(fen, outside) : [];
      const loss = new Map<string, number>([...top.map((m) => [m.move, m.loss] as const), ...extra.map((m) => [m.move, Math.max(0, (best.expected - m.expected) * 100)] as const)]);
      const hung = materialSlips(fen, best.move, Object.values(picks), 3);
      for (const [k, m] of Object.entries(picks)) {
        const t = tallies[k]!;
        const l = loss.get(m) ?? 0;
        t.n++;
        t.loss += l;
        t.losses.push(l);
        if (l >= 15) t.blunders++;
        if (hung.get(m) === "gave") t.hung++;
        if (m === best.move) t.best++;
        if (top.slice(0, 3).some((x) => x.move === m)) t.top3++;
        // (A game that wasn't lost (the best keeps 0.3 or more) made a lost one (under 0.2 after it).)
        if (best.expected >= 0.3 && best.expected - l / 100 < 0.2) t.spoiled++;
        // (A won game (the best keeps 0.75 or more) made level or worse (under 0.5 after it).)
        if (best.expected >= 0.75 && best.expected - l / 100 < 0.5) t.thrown++;
      }
    }
    // The game goes on by the side to move's own bot.
    const move = botPick(rng, top, botSkillForRating(ratings[ply % 2]!), legal, DEFAULT_SETTINGS);
    history.push(move);
    fen = applyMove(fen, move);
  }
}

const engines = await Promise.all(Array.from({ length: engineCount }, () => createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: 16 })));
let next = 0;
await Promise.all(
  engines.map(async (e) => {
    while (next < games) await playGame(e, next++);
  }),
);
for (const e of engines) e.close();
const pct = (x: number, n: number) => `${((100 * x) / Math.max(1, n)).toFixed(1)}%`;
console.log(`${games} games, seed ${seed}, ${Object.values(tallies)[0]!.n} positions; TIMEOUT_MOVE ${JSON.stringify(TIMEOUT_MOVE)}\n`);
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
console.log("| The move played | Mean loss (points) | Median loss | Loses 6+ | Gives away 15+ | Leaves a piece | Spoils the game | Throws a win | The engine's best | One of its top 3 |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for (const [k, t] of Object.entries(tallies)) console.log(`| ${k} | ${(t.loss / Math.max(1, t.n)).toFixed(1)} | ${median(t.losses).toFixed(1)} | ${pct(t.losses.filter((l) => l >= 6).length, t.n)} | ${pct(t.blunders, t.n)} | ${pct(t.hung, t.n)} | ${pct(t.spoiled, t.n)} | ${pct(t.thrown, t.n)} | ${pct(t.best, t.n)} | ${pct(t.top3, t.n)} |`);
process.exit(0);
