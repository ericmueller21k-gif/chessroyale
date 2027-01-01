/**
 * The crowd modes' watch bar on real people (nothing here ships): a match score of exactly `levels.watch` counted as watched, as today, or
 * only one over it. People: a scored part of the case reader's (anticheat-people/score.ts's lines), 30 games each. A 50 v 50 match is one
 * game of theirs, in a room of 49 others played by Maia; a Squads match is 20 judged picks in a row, with no room. No deep check, and no
 * times (the players' clocks aren't ours). Engine users are the same people with another engine's first choice put in.
 *
 *   npx tsx packages/sim/scripts/anticheat-squads/real-watch.ts prep <lines.jsonl> <out.jsonl> <worker> <workers> [games a person]
 *   npx tsx packages/sim/scripts/anticheat-squads/real-watch.ts GAMES=10 … read <prepared.jsonl>... [--kinds <people.json>]   # people with fewer than GAMES games are left out
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { DEFAULT_SETTINGS, FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { HumanUciEngine, legalMoves } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { matchSignals, playerLevel, referenceStrength, type FairLevel, type FairMove, type LevelInput } from "@chessroyale/anticheat";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOM } from "./real.ts";

/** What this reads of a scored side. */
interface Line {
  p: number;
  n: number;
  side: "w" | "b";
  rating: number;
  moves: string[];
  plies: { ply: number; decided?: boolean; scores?: [string, number][]; more?: [string, number][]; other?: string[] }[];
}
/** One judged pick: `s` the judge's scores (its best 8, then the pick and any other move scored), `e` the other engine's first choice, `room` what people of each of `ROOM` play. */
export interface Pick {
  ply: number;
  legal: number;
  move: string;
  last: string;
  s: [string, number][];
  e: string;
  room: [string, number][][];
}
export interface Game {
  p: number;
  n: number;
  rating: number;
  picks: Pick[];
}

async function prep(file: string, out: string, w: number, n: number, games: number): Promise<void> {
  const lines = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Line).filter((l) => l.plies && l.moves && l.n < games);
  // (Everybody's first games first, so a run stopped early holds every person about equally far.)
  lines.sort((a, b) => a.n - b.n || a.p - b.p);
  const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Game).map((g) => `${g.p}:${g.n}`) : []);
  const light = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  const full = await createNodeEngine({ nodes: 60_000, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const maia = new HumanUciEngine(maiaProcess());
  if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error ?? "no reason"}`);
  const t0 = Date.now();
  let count = 0;
  for (const l of lines.filter((_, i) => i % n === w)) {
    if (done.has(`${l.p}:${l.n}`)) continue;
    const fens = duelPositions(l.moves);
    const g: Game = { p: l.p, n: l.n, rating: l.rating, picks: [] };
    for (const q of l.plies) {
      if (!q.scores || q.ply < FAIRPLAY.signals.bookPlies) continue;
      const best = Math.max(...q.scores.map((x) => x[1]));
      const legal = legalMoves(fens[q.ply]!).length;
      if (legal <= 1 || best >= 1 - FAIRPLAY.signals.decided || best <= FAIRPLAY.signals.decided) continue;
      const fen = fens[q.ply]!;
      const s: [string, number][] = [...q.scores, ...(q.more ?? []).filter((x) => !q.scores!.some((y) => y[0] === x[0]))];
      const e = q.other?.[0] ?? (await full.topMoves(fen, 1))[0]!.move;
      if (!s.some((x) => x[0] === e)) s.push(...(await light.scoreMoves(fen, [e])).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4] as [string, number]));
      const room: Pick["room"] = [];
      for (const level of ROOM) room.push(((await maia.candidates(fen, level, null, { temperature: 0, topP: 1, multipv: 20 }))?.moves ?? []).filter((x, i) => i === 0 || x.p >= 0.005).map((x) => [x.move, Math.round(x.p * 1e3) / 1e3]));
      g.picks.push({ ply: q.ply, legal, move: l.moves[q.ply]!, last: l.moves[q.ply - 1]!.slice(2, 4), s, e, room });
    }
    appendFileSync(out, JSON.stringify(g) + "\n");
    if (++count % 50 === 0) console.log(`${count} games, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}

const OTHERS = 49;
let rng = mulberry32(21);
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const draw = (ms: readonly [string, number][]) => {
  let x = rng() * ms.reduce((t, m) => t + m[1], 0);
  return (ms.find((m) => (x -= m[1]) < 0) ?? ms[0]!)[0];
};
/** The pick as the lobby stores it. (Marked a premove, which leaves only its time out.) */
export function asMove(q: Pick, move: string, others: number): FairMove {
  const scored = new Map(q.s);
  const high = Math.max(...scored.values());
  const judge = q.s.slice(0, FAIRPLAY.deep.candidates).map(([, e]) => Math.max(0, (high - e) * 100)).sort((a, b) => a - b);
  const loss = (m: string) => (scored.has(m) ? Math.max(0, (high - scored.get(m)!) * 100) : Math.max(FAIRPLAY.signals.foundLoss + 0.01, judge.at(-1)!));
  let found = 0;
  for (let i = 0; i < others; i++) {
    const elo = 1500 + 350 * gauss();
    const k = ROOM.reduce((b, x, j) => (Math.abs(x - elo) < Math.abs(ROOM[b]! - elo) ? j : b), 0);
    if (loss(draw(q.room[k]!)) <= FAIRPLAY.signals.foundLoss) found++;
  }
  const best = q.s.find(([, e]) => e === high)![0];
  return {
    ply: q.ply, fen: "", move, best, loss: Math.round(loss(move) * 100) / 100, bestExp: high, near: judge.filter((x) => x <= FAIRPLAY.signals.nearPoints).length, gap: judge.length > 1 ? judge[1]! : null,
    crowd: others, crowdFound: found, thinkMs: 0, away: 0, premove: true, legal: q.legal, ...(best.slice(2, 4) === q.last ? { recapture: true } : {}),
  };
}

function read(files: string[], kinds: Map<number, string>): void {
  const by = new Map<number, Game[]>();
  for (const f of files) for (const l of readFileSync(f, "utf8").split("\n").filter(Boolean)) {
    const g = JSON.parse(l) as Game;
    by.set(g.p, [...(by.get(g.p) ?? []), g]);
  }
  const GAMES = Number(process.env.GAMES ?? 10);
  for (const [p, gs] of by) {
    if (gs.length < GAMES) by.delete(p);
    else by.set(p, gs.sort((a, b) => a.n - b.n).slice(0, GAMES));
  }
  type Plan = (i: number, k: number) => boolean;
  // (`k`: the pick's place among its game's, in Squads too; a run starts at a game's 5th.)
  const WHO: [string, Plan][] = [
    ["Honest", () => false],
    ["Honest, 4 moves of every game prepared", (_i, k) => k < 4],
    ["Engine on every pick", () => true],
    ...[0.5, 0.3].map((q): [string, Plan] => [`Engine on ${q * 100}%`, () => rng() < q]),
    ["A run of 6 a game", (_i, k) => k >= 4 && k < 10],
  ];
  const TODAY = FAIRPLAY.levels;
  const BARS = [TODAY, { ...TODAY, watch: TODAY.watch + 0.01 }];
  const pct = (x: number) => (100 * x).toFixed(1);
  for (const mode of ["50 v 50", "Squads"] as const) {
    const people = [...by.values()];
    const made = WHO.map(([name, plan]) => {
      rng = mulberry32(21);
      return people.map((gs) => {
        const picked = gs.map((g) => g.picks.map((q, k) => asMove(q, plan(k, k) ? q.e : q.move, mode === "Squads" ? 0 : OTHERS)));
        const flat = picked.flat();
        const matches = mode === "Squads" ? Array.from({ length: Math.floor(flat.length / 20) }, (_, i) => flat.slice(i * 20, i * 20 + 20)) : picked.filter((ms) => ms.length);
        const past: LevelInput[] = [];
        const scores: { score: number; jump: number; rest: number }[] = [];
        matches.forEach((ms, i) => {
          const rating = gs[mode === "Squads" ? 0 : Math.min(i, gs.length - 1)]!.rating;
          const s = matchSignals(ms, referenceStrength(past.slice(-10).map((x) => x.perf), rating));
          scores.push({ score: s.score, jump: s.parts.jump, rest: s.score - s.parts.jump });
          past.push({ ...s, at: i + 1 });
        });
        return { scores, past };
      });
    }).map((ps, i) => ({ name: WHO[i]![0], ps }));
    const all = made[0]!.ps.flatMap((p) => p.scores);
    const at = all.filter((s) => s.score === TODAY.watch);
    console.log(`\n${mode}: ${people.length} people, ${all.length} matches. Honest matches at exactly ${TODAY.watch}: ${at.length} (${pct(at.length / all.length)}%), ${at.filter((s) => s.rest === 0).length} of them the jump alone`);
    console.log("who | matches on watch: today, just over | people ever on watch | people at review or more");
    for (const { name, ps } of made) {
      const matches = BARS.map((b) => ps.flatMap((p) => p.scores).filter((s) => s.score >= b.watch).length / ps.flatMap((p) => p.scores).length);
      const ever = (want: FairLevel[]) => BARS.map((b) => ps.filter((p) => p.past.some((_, i) => want.includes(playerLevel(p.past.slice(0, i + 1), 1000, b).level))).length / ps.length);
      console.log(`${name} | ${matches.map(pct).join(", ")} | ${ever(["watch", "review", "ban"]).map(pct).join(", ")} | ${ever(["review", "ban"]).map(pct).join(", ")}`);
    }
    if (kinds.size) for (const kind of new Set(kinds.values())) {
      const own = made[0]!.ps.filter((_, i) => kinds.get(people[i]![0]!.p) === kind).flatMap((p) => p.scores);
      if (own.length) console.log(`  honest, ${kind}: ${own.length} matches, on watch ${BARS.map((b) => pct(own.filter((x) => x.score >= b.watch).length / own.length)).join(", ")}`);
    }
  }
}

if (process.argv[1]?.endsWith("real-watch.ts")) {
  const a = process.argv.slice(3);
  if (process.argv[2] === "prep") await prep(a[0]!, a[1]!, Number(a[2]), Number(a[3]), Number(a[4] ?? 99));
  else {
    const cut = a.indexOf("--kinds");
    read(cut < 0 ? a : a.slice(0, cut), new Map(cut < 0 ? [] : (JSON.parse(readFileSync(a[cut + 1]!, "utf8")) as [number, string][]).map((r) => [r[0], r[1]])));
  }
  process.exit(0);
}
