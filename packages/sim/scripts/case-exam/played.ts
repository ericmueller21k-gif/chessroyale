/**
 * Whole games played out for the exam (run.ts plants engine moves in real people's games, where the next position is still the real one;
 * here the game goes on from the engine's move and the other side answers it): Maia-3 against Maia-3 near its rating, honest players and
 * engine users of the open kinds, each side then judged and priced as the real ones are (anticheat-people/score.ts). Own rows in the
 * exam, never mixed with the real people's.
 *
 *   npx tsx packages/sim/scripts/case-exam/played.ts <players> [games=30] [seed=1]      # SHARD=i/N EXAM_PUB=<public keys, comma-separated>
 */
import { mkdirSync } from "node:fs";
import { Chess } from "chess.js";
import { FAIRPLAY, glickoUpdate, mulberry32 } from "@chessroyale/core";
import { Sealed } from "../anticheat-real/seal.ts";
import { judgeSide } from "../anticheat-real/judge.ts";
import { ROOT } from "../anticheat-real/common.ts";
import { OTHER_NODES, engines, type Planned } from "../anticheat-people/score.ts";
import { KINDS } from "./kinds.ts";
import { levelsOf, type Kind, type Line, type Row, type Spot } from "./lines.ts";

type Engines = Awaited<ReturnType<typeof engines>>;
/** Ratings the players play at, all within Maia's range. */
const LEVELS = [1100, 1300, 1500, 1700, 1900, 2100, 2300];
const RD = 60;
const MOST_PLIES = 160;
const NODES = 100_000;
const RESIGN = 8;
/** One in three is honest. */
const HONEST = 3;

export interface Played {
  answer: { p: number; kind: string | null; story?: Kind["story"]; band: number; engine: number[][] };
  lines: Line[];
}

/** One game from the first move: its moves, the result for the player, and the plies an engine chose. */
export async function playGame(
  e: Engines,
  o: { side: "w" | "b"; level: number; opp: number; ours: boolean; pick: ReturnType<Kind["start"]> | null; line: Line; past: readonly Line[] },
  rnd: () => number,
): Promise<{ moves: string[]; score: number; engine: number[] }> {
  const b = new Chess();
  const moves: string[] = [];
  const engine: number[] = [];
  let [k, bad, exp] = [0, 0, 0.5];
  const over = (score: number) => ({ moves, score, engine });
  while (!b.isGameOver() && moves.length < MOST_PLIES) {
    const fen = b.fen();
    const mine = b.turn() === o.side;
    const a = await e.maia.candidates(fen, mine ? o.level : o.opp, null, { temperature: 1, topP: 1, multipv: 20, seed: 1 + Math.floor(rnd() * 2 ** 31) });
    let move = a?.best;
    if (!move) throw new Error("Maia gave no move");
    if (mine && moves.length >= FAIRPLAY.signals.bookPlies) {
      const top = await e.engine.topMovesAt(fen, 8, NODES);
      const own = top.find((x) => x.move === move) ?? (await e.engine.scoreMoves(fen, [move]))[0];
      exp = Math.max(...top.map((x) => x.expected));
      // (Lost or won beyond doubt eight of their moves running: the loser resigns.)
      bad = exp <= 0.02 ? Math.min(0, bad) - 1 : exp >= 0.98 ? Math.max(0, bad) + 1 : 0;
      if (Math.abs(bad) >= RESIGN) return over(bad > 0 ? 1 : 0);
      if (o.pick && own && b.moves().length > 1) {
        const scored = [...top, ...(top.some((x) => x.move === move) ? [] : [own])].map((x) => ({ move: x.move, loss: Math.max(0, (exp - x.expected) * 100) }));
        const row = a!.moves.map((c): Row[number] => [c.move, c.p]);
        const sound = new Set(scored.filter((x) => x.loss <= FAIRPLAY.duel.goodLoss).map((x) => x.move));
        const theirs = o.ours ? top.slice(0, 3).map((x) => x.move) : (await e.other.topMovesAt(fen, 3, OTHER_NODES)).map((x) => x.move);
        const first = theirs.length > 1 && rnd() >= 0.85 ? [theirs[1]!, theirs[0]!, ...theirs.slice(2)] : theirs;
        const s: Spot = {
          ply: moves.length, game: o.past.length, k: k++, line: o.line, past: o.past, exp, loss: Math.max(0, (exp - own.expected) * 100),
          miss: Math.max(0, 1 - row.reduce((t, [m, p]) => t + (sound.has(m) ? p : 0), 0)), engine: first, scored, maia: row, rnd,
        };
        const chosen = o.pick(s);
        if (chosen !== null) {
          move = chosen;
          engine.push(moves.length);
        }
      }
    }
    b.move({ from: move.slice(0, 2), to: move.slice(2, 4), ...(move[4] ? { promotion: move[4] } : {}) });
    moves.push(move);
  }
  if (b.isCheckmate()) return over(b.turn() === o.side ? 0 : 1);
  return over(b.isGameOver() || Math.abs(exp - 0.5) < 0.3 ? 0.5 : exp > 0.5 ? 1 : 0);
}

/** A blitz player's times: a few seconds, longer in the middle, never more than the clock allows. */
function times(n: number, relay: ReadonlySet<number>, rnd: () => number): { think: number[]; clock: number[] } {
  const [think, clock, left] = [[] as number[], [] as number[], [300, 300]];
  for (let i = 0; i < n; i++) {
    const s = relay.has(i) ? 3 + 9 * rnd() : (i < 12 ? 2 : i < 60 ? 7 : 4) * Math.exp(1.4 * (rnd() + rnd() + rnd() - 1.5));
    const t = Math.min(s, left[i % 2]! / 8);
    clock.push(Math.round(left[i % 2]! * 100) / 100);
    think.push(Math.round(t * 1000));
    left[i % 2]! += 3 - t;
  }
  return { think, clock };
}

/** A player's games in a row, their rating moving with the results, then judged. */
export async function playCareer(e: Engines, p: number, kind: Kind | null, start: number, games: number, rnd: () => number): Promise<Played> {
  const pick = kind ? kind.start(rnd) : null;
  const [ours, relays] = [rnd() < 0.25, rnd() < 0.5];
  const past: Line[] = [];
  const engine: number[][] = [];
  let rating = start;
  for (let n = 0; n < games; n++) {
    const opp = Math.round(rating + 80 * (rnd() - 0.5));
    const l = levelsOf(Math.round(rating), RD, start);
    const lv = [...new Set([-400, 0, 400].map((d) => Math.max(1000, Math.min(2600, l.level + d))))].sort((x, y) => x - y);
    const side = rnd() < 0.5 ? "w" : "b";
    const plan = { p, n, day: n / 3, tc: "300+3", speed: "blitz" as const, side: side as "w" | "b", rating: Math.round(rating), opp, score: 0.5, rd: RD, then: start, ...l, lv };
    const blank = { ...plan, term: "Normal", moves: [], think: [], clock: [], plies: [] } as Line;
    const g = await playGame(e, { side: plan.side, level: start, opp: Math.max(1000, Math.min(2600, opp)), ours, pick, line: blank, past }, rnd);
    const t = times(g.moves.length, new Set(relays ? g.engine : []), rnd);
    const line = { ...plan, score: g.score, term: "Normal", moves: g.moves, ...t, plies: await judged(e, { ...plan, score: g.score }, g.moves) } as Line;
    past.push(line);
    engine.push(g.engine);
    rating = glickoUpdate({ rating, rd: RD }, { rating: opp, rd: RD }, g.score).rating;
  }
  return { answer: { p, kind: kind?.name ?? null, ...(kind ? { story: kind.story } : {}), band: start, engine }, lines: past };
}

/** The game's own judging and pricing, by the way the real people's games go through it. */
async function judged(e: Engines, plan: Planned, moves: string[]): Promise<Line["plies"]> {
  const plies = await judgeSide({ side: plan.side, level: plan.level, moves }, e.engine, async () => e.maia, { ...(plan.top !== undefined ? { top: plan.top } : {}), keepMaia: false, levels: plan.lv });
  return plies.map(({ maiaLv, maia: _, ...j }) => ({ ...j, ...(maiaLv ? { maia: maiaLv } : {}) })) as Line["plies"];
}

async function main(players: number, games: number, seed: number): Promise<void> {
  const [k, n] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const pubs = (process.env.EXAM_PUB ?? "").split(",").filter(Boolean);
  if (!pubs.length) throw new Error("EXAM_PUB is not set");
  const out = ROOT + "reports/case-exam/";
  mkdirSync(out, { recursive: true });
  const files = pubs.map((pub, i) => new Sealed(out + `played-${k}-to${i}.sealed`, pub));
  const e = await engines();
  const t0 = Date.now();
  let done = 0;
  for (let p = k; p < players; p += n) {
    const at = Math.floor(p / HONEST);
    const kind = p % HONEST === 0 ? null : KINDS[(p - 1 - at) % KINDS.length]!;
    const from = LEVELS.filter((l) => !kind?.rated || (l >= kind.rated[0] && l <= kind.rated[1]));
    const got = await playCareer(e, p + 1, kind, from[(at * 3 + (p % HONEST)) % from.length]!, games, mulberry32(Math.imul(seed * 10_007 + p + 1, 0x9e3779b1) >>> 0));
    files.forEach((f) => f.line(JSON.stringify(got)));
    done++;
    console.log(`shard ${k}/${n}: ${done} players, ${((Date.now() - t0) / 1000 / done / games).toFixed(1)} s a game`);
  }
  process.exit(0);
}
if (process.argv[1]?.endsWith("case-exam/played.ts")) await main(Number(process.argv[2]), Number(process.argv[3] ?? 30), Number(process.argv[4] ?? 1));
