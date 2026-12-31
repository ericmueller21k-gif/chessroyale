/**
 * The way out of the silent pool, by judged moves: a pooled player's pool games read after each one, on real players' games (their own,
 * and with an engine's moves planted), under today's rule and under rules that add up moves over every game, short ones too. A player's
 * judged games are drawn again at random to make a longer stay. Prints rates only.
 *
 * The games' numbers are the devices' (the pool reads the deep check's), so the rules are compared with each other here; the pool sim has
 * the live rule's own rates.
 *
 *   ANTICHEAT_MONTH=2026-07 RELEASE_HALF=<0|1> npx tsx packages/sim/scripts/anticheat-real/release-read.ts   (a rule picked on 0, counted on 1)
 */
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelLevel, type DuelGameInput, type DuelSettings } from "@chessroyale/anticheat";
import { fnv1a } from "./common.ts";
import { gameInput } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { counted, own, plant, PLANTS, PREPS, valued } from "./adding-read.ts";

const D = FAIRPLAY.duel;
const STAY = Number(process.env.RELEASE_STAY ?? 40);
interface PoolGame {
  input: DuelGameInput;
  counted: number;
  /** Σ log of how much likelier the moves are from the person than from an engine's reader on `SHARE` of them. */
  human: number;
}
const SHARE = 0.3;

/** Clean together, below watch, as today's release reads them (every game given, however old). */
const clean = (gs: PoolGame[]) => {
  const at = gs[0]!.input.at;
  return duelLevel(gs.map((g) => g.input), gs[0]!.input.rating, at + 1000, { ...D, windowGames: gs.length, windowDays: Infinity } as DuelSettings).level === "none";
};
type Rule = (newestFirst: PoolGame[]) => boolean;
const byMoves = (m: number): Rule => (gs) => gs.reduce((t, g) => t + g.counted, 0) >= m && clean(gs);
const byEvidence = (b: number, m: number): Rule => (gs) => gs.reduce((t, g) => t + g.counted, 0) >= m && gs.reduce((t, g) => t + g.human, 0) >= b && clean(gs);
const RULES: Record<string, Rule> = {
  "today: 10 solid games": (gs) => {
    const solid = gs.filter((g) => g.counted >= FAIRPLAY.anticheat.release.minCounted).slice(0, 10);
    return solid.length >= 10 && clean(solid);
  },
  "80 moves": byMoves(80),
  "120 moves": byMoves(120),
  "160 moves": byMoves(160),
  "60 moves, 3 toward human": byEvidence(3, 60),
  "60 moves, 4.5 toward human": byEvidence(4.5, 60),
  "60 moves, 6 toward human": byEvidence(6, 60),
};

function stay(p: Person, moves: ReturnType<typeof own>, seed: number): PoolGame[] {
  const rnd = mulberry32(seed);
  const each = p.games.map((g, i) => {
    const vs = counted(moves[i]!).map((m) => valued(m, g.side.level));
    return { input: gameInput(g.side, moves[i]!), counted: vs.length, human: vs.reduce((t, v) => t + Math.log(v.person[v.outcome] / ((1 - SHARE) * v.person[v.outcome] + SHARE * v.first)), 0) };
  });
  const at = each[0]!.input.at;
  return Array.from({ length: STAY }, (_, t) => {
    const g = each[Math.floor(rnd() * each.length)]!;
    return { ...g, input: { ...g.input, at: at + t * 3_600_000, id: String(t) } };
  });
}

function main(): void {
  const people = load().filter((p) => p.group === "clean" && p.rating < 2380 && p.games.length >= 10 && (process.env.RELEASE_HALF === undefined || p.split === Number(process.env.RELEASE_HALF))).slice(0, Number(process.env.RELEASE_PEOPLE ?? 120));
  const random = people.filter((p) => p.set === "R");
  const kinds: [string, Person[], ((p: Person, s: number) => ReturnType<typeof own>)][] = [
    ["honest at random", random, own],
    ["honest, rated 200 under their strength", people.filter((p) => p.set === "U"), own],
    ...[...PREPS, ...PLANTS].map((k): [string, Person[], (p: Person, s: number) => ReturnType<typeof own>] => [k.name, random, (p, s) => plant(p, k, s)]),
  ];
  console.log(`| who | players | ${Object.keys(RULES).join(" | ")} |\n|---|---|${Object.keys(RULES).map(() => "---|").join("")}`);
  for (const [name, ps, moves] of kinds) {
    if (!ps.length) continue;
    const stays = ps.map((p, i) => stay(p, moves(p, fnv1a(p.key) % 1e6), i + 1));
    const cells = Object.values(RULES).map((rule) => {
      const at = stays.map((gs) => {
        for (let k = 3; k <= STAY; k++) if (rule(gs.slice(0, k).reverse())) return k;
        return Infinity;
      });
      const s = [...at].sort((a, b) => a - b);
      const share = (n: number) => `${Math.round((100 * at.filter((x) => x <= n).length) / at.length)}%`;
      const mid = s[Math.floor(s.length / 2)]!;
      return `${share(12)} by 12, ${share(STAY)} by ${STAY}; median ${mid === Infinity ? "never" : mid}`;
    });
    console.log(`| ${name} | ${ps.length} | ${cells.join(" | ")} |`);
  }
}
if (process.argv[1]?.endsWith("release-read.ts")) main();
