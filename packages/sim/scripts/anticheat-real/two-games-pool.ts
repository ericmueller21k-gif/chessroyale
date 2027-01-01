/**
 * The silent pool for people read too low (the review of Jan 1, 2027): every one of J4's honest people as if the rule had moved them there
 * by mistake, playing 40 pool games drawn from their own, with Maia's chances of their good moves read `LOW` times smaller than she gives
 * them. Three rules: as first built (the odds over games in a row lock at their own bar), as it ships (they never lock, and a release still
 * needs them under it), and without the odds anywhere in the pool. Then J5's engine users the same way: who is let out.
 *   DATA=<J5's files> EDGE=<J4's even half> npx tsx packages/sim/scripts/anticheat-real/two-games-pool.ts
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelOdds, poolRead, type DuelGameInput, type DuelMove, type DuelSettings } from "@chessroyale/anticheat";
import { hardAt, users, type Side } from "./two-games-raw.ts";

type Counted = { ply: number; m?: Partial<DuelMove>; scores?: [string, number][]; human?: [number, number, number?] };
const counted = (file: string) => new Map(readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { p: number; n: number; plies: Counted[] }).map((g) => [`${g.p}|${g.n}`, new Map(g.plies.map((x) => [x.ply, x]))]));
/** The game's whole numbers: its moves as the odds read them, with the near-best and good chances of those every other check counts. */
function whole(s: Side, plies: Map<number, Counted> | undefined, low: number): DuelMove[] {
  return s.moves.map((m) => {
    const c = plies?.get(m.ply);
    const played = m.humanPlayed === undefined ? {} : { humanPlayed: m.humanPlayed / low };
    if (!c?.m || !c.human) return { ...m, ...played, human: undefined };
    return { ...c.m, ...m, near: c.m.near ?? m.near, recapture: c.m.recapture, human: [c.human[0] / low, c.human[1]] as [number, number], ...played } as DuelMove;
  });
}
let seed = 5;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const GAMES = 40;
const DRAWS = Number(process.env.DRAWS ?? 6);
const d = FAIRPLAY.duel;
const off = { ...d, odds: { ...d.odds, bars: [], mix: { ...d.odds.mix, bars: [] } } } as unknown as DuelSettings;
const RULES = ["as first built", "as it ships", "no odds in the pool"] as const;

function run(name: string, people: DuelMove[][][]) {
  const out = RULES.map(() => ({ locked: 0, freed: [] as number[] }));
  for (const p of people)
    for (let k = 0; k < DRAWS; k++) {
      const drawn = Array.from({ length: GAMES }, () => p[Math.floor(rnd() * p.length)]!);
      RULES.forEach((rule, i) => {
        const games: DuelGameInput[] = [];
        for (let n = 1; n <= GAMES; n++) {
          const moves = drawn[n - 1]!;
          const at = n * 3_600_000;
          games.unshift({ id: String(n), at, moves, deep: moves, source: "devices", score: 0.5, rating: 1500, opp: 1500, rd: 60, level: 1620, above: false });
          const read = poolRead(games, 1500, at + 1, { again: false, locked: false, mode: "1v1" }, 0, FAIRPLAY.anticheat, rule === "no odds in the pool" ? off : d);
          if (read.action === "lock" || (rule === "as first built" && duelOdds(games.slice(0, d.windowGames), games.slice(d.windowGames)).cross)) return void out[i]!.locked++;
          if (read.action === "release") return void out[i]!.freed.push(n);
        }
      });
    }
  const all = people.length * DRAWS;
  const pc = (n: number) => `${((100 * n) / all).toFixed(n && n / all < 0.1 ? 1 : 0)}%`;
  RULES.forEach((rule, i) => console.log(`| ${name} | ${people.length} | ${rule} | ${pc(out[i]!.locked)} | ${[10, 20, 40].map((n) => pc(out[i]!.freed.filter((x) => x <= n).length)).join(" | ")} |`));
}
const byWho = (v: readonly Side[], from: Map<string, Map<number, Counted>>, low: number) => {
  const m = new Map<string, DuelMove[][]>();
  for (const s of v) (m.get(s.who) ?? m.set(s.who, []).get(s.who)!).push(whole(s, from.get(`${s.who.slice(3)}|${s.n}`), low));
  return [...m.values()].filter((x) => x.length >= 5);
};
console.log(`${GAMES} pool games each, ${DRAWS} draws a person\n| Played by | People | Rule | Locked | Let out within 10 games | 20 | 40 |\n|---|---|---|---|---|---|---|`);
const j4 = counted(`${process.env.EDGE}/older.jsonl`);
for (const low of [1, 1.25, 1.5]) run(low === 1 ? "Honest, read right" : `Honest, read ${low} times too low`, byWho(hardAt(false), j4, low));
const j5 = counted(`${process.env.DATA}/games.jsonl`);
for (const e of ["our judge", "Stockfish 19, full network", "Stockfish 10", "Glaurung 2.2"]) run(e, byWho(users.get(e)!, j5, 1));
