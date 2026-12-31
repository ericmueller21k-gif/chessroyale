/**
 * One player's evidence over several modes, a prototype (nothing here ships): the same table of strength and engine share kept for every
 * mode (crowd-room-sim.ts matchTable: 50 v 50 priced by the room, 1 v 1 by Maia at each strength, Squads by the position's shape), read
 * mode by mode and added up. Each player plays the modes in turn.
 *
 *   npx tsx packages/sim/scripts/crowd-modes-sim.ts <players> <rounds: one match of each mode> [seed]
 */
import { readFileSync } from "node:fs";
import { MODEL_FILE, KINDS, classOf, fixedPrices, gauss, loadGames, maiaPick, matchTable, playMatch, recordOf, reseed, rng, sfPick, type Kind, type Models, type Player, type Pos, type RoomPick } from "./crowd-room-sim.ts";

const n = Number(process.argv[2] ?? 40);
const rounds = Number(process.argv[3] ?? 10);
const model = (JSON.parse(readFileSync(MODEL_FILE, "utf8")) as Record<string, Models>).mixed!;
reseed(5);
const games = loadGames("a");
reseed(4000 + Number(process.argv[4] ?? 1));
const counts = (p: Pos) => p.ply >= 8 && p.legal > 1 && p.bestExp > 0.03 && p.bestExp < 0.97 && !(p.gap !== null && p.gap >= 20) && !p.recapture;

/** A game's own picks with no room: `every` nth of their moves (1 v 1: all of them; Squads: a player's turn in about three). */
function alone(game: Pos[], color: number, pl: Player, m: number, every: number): RoomPick[] {
  const elo = pl.kind.elo + pl.off + ((pl.kind.climb ?? 0) * m) / rounds + 100 * gauss();
  const out: RoomPick[] = [];
  game
    .filter((p) => p.ply % 2 === color && counts(p))
    .forEach((pos, i) => {
      if (i % every) return;
      const own = pl.kind.person === "sf" ? sfPick(pos, elo) : maiaPick(pos, elo, pl.kind.person === "likeliest");
      const move = pl.kind.engine?.(pos, own, pl.rate, out.length) ?? own;
      pos.fixed ??= fixedPrices(pos, model);
      const h = { judge: { ...pos.fixed.judge, room: pos.fixed.judge.shape }, deep: { ...pos.fixed.deep, room: pos.fixed.deep.shape }, either: { ...pos.fixed.either, room: pos.fixed.either.shape } };
      out.push({ c: { judge: classOf(pos, "judge", move), deep: classOf(pos, "deep", move), either: classOf(pos, "either", move) }, h });
    });
  return out;
}

/** People as Maia plays (1 v 1 prices against her); an engine user in every mode, or in one alone. */
const some = (k: string) => KINDS.find((x) => x.name === k)!;
type Who = { name: string; honest: boolean; kind: Kind; only?: "crowd" | "duel" | "squads" };
const WHO: Who[] = [
  ...["maia 1100", "maia 1400", "maia 1700", "maia 2000", "maia 2300", "maia 2600", "likeliest 2000", "likeliest 2400", "maia 1400, improving 500", "maia 1900, improving 500"].map((k) => ({ name: k, honest: true, kind: some(k) })),
  ...["Engine on 20% of moves, maia 1500", "Engine on 30% of moves, maia 1500", "Engine on 40% of moves, maia 1500", "Engine on 30% of moves, maia 1900", "Another engine on 30% of moves, maia 1500", "2nd or 3rd choice every move, maia 1500"].map((k) => ({ name: k, honest: false, kind: some(k) })),
  ...(["crowd", "duel", "squads"] as const).map((only) => ({ name: `Engine on 40% of moves, in ${only} alone`, honest: false, kind: some("Engine on 40% of moves, maia 1500"), only })),
];
const plain = some("maia 1400");
const people = WHO.flatMap((w) => Array.from({ length: w.honest ? n * 2 : n }, () => ({ w, off: 60 * gauss(), tables: { crowd: [] as Float64Array[], duel: [] as Float64Array[], squads: [] as Float64Array[] } })));
const as = (p: (typeof people)[number], mode: "crowd" | "duel" | "squads"): Player => {
  const own = p.w.only && p.w.only !== mode ? { ...plain, elo: p.w.kind.elo } : p.w.kind;
  return { kind: own, off: p.off, rate: own.rate ?? 0, matches: [] };
};
for (let m = 0; m < rounds; m++) {
  for (let i = people.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [people[i], people[j]] = [people[j]!, people[i]!];
  }
  for (let i = 0; i < people.length; i += 20) {
    const ps = people.slice(i, i + 20).map((p) => ({ p, pl: as(p, "crowd") }));
    playMatch(games[(m * 3 + i / 20) % games.length]!, ps.map((x) => x.pl), m, rounds, { person: "mixed", mean: 1500, sd: 350 }, model);
    for (const { p, pl } of ps) p.tables.crowd.push(matchTable(pl.matches[0]!.room, "deep", "room"));
  }
  for (const p of people) {
    const g = () => games[Math.floor(rng() * games.length)]!;
    p.tables.duel.push(matchTable(alone(g(), rng() < 0.5 ? 0 : 1, as(p, "duel"), m, 1), "deep", "maia"));
    p.tables.squads.push(matchTable(alone(g(), rng() < 0.5 ? 0 : 1, as(p, "squads"), m, 3), "judge", "shape"));
  }
}
const add = (ts: readonly Float64Array[]) => ts.reduce((s, t) => (t.forEach((x, i) => (s[i]! += x)), s), new Float64Array(ts[0]!.length));
const read = people.map((p) => {
  const best = { crowd: 0, duel: 0, squads: 0, sum: 0 };
  for (let m = 2; m < rounds; m++) {
    const parts = { crowd: add(p.tables.crowd.slice(0, m + 1)), duel: add(p.tables.duel.slice(0, m + 1)), squads: add(p.tables.squads.slice(0, m + 1)) };
    for (const k of ["crowd", "duel", "squads"] as const) best[k] = Math.max(best[k], recordOf(parts[k]).both);
    best.sum = Math.max(best.sum, recordOf(add([parts.crowd, parts.duel, parts.squads])).both);
  }
  return { w: p.w, best };
});
const honest = read.filter((r) => r.w.honest);
const modes = ["crowd", "duel", "squads", "sum"] as const;
// (A shared cost: the three modes read alone may flag together as many honest players as the sum does.)
const bar = (k: (typeof modes)[number], per1000: number) => [...honest].map((r) => r.best[k]).sort((a, b) => b - a)[Math.floor((per1000 * honest.length) / 1000)]! + 0.01;
for (const per of [3, 10]) {
  const B = { crowd: bar("crowd", per / 3), duel: bar("duel", per / 3), squads: bar("squads", per / 3), sum: bar("sum", per) };
  console.log(`\n${honest.length} honest players, ${rounds} matches of each mode, about ${per} per 1,000 flagged; bars ${JSON.stringify(B, (_k, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))}`);
  console.log("who | crowd alone | 1 v 1 alone | Squads alone | any of the three | added up");
  for (const w of WHO) {
    const rs = read.filter((r) => r.w === w);
    const f = (g: (r: (typeof read)[number]) => boolean) => `${((100 * rs.filter(g).length) / rs.length).toFixed(0)}%`;
    if (w.honest && !rs.some((r) => modes.some((k) => r.best[k] >= B[k]))) continue;
    console.log(`${w.name} | ${f((r) => r.best.crowd >= B.crowd)} | ${f((r) => r.best.duel >= B.duel)} | ${f((r) => r.best.squads >= B.squads)} | ${f((r) => (["crowd", "duel", "squads"] as const).some((k) => r.best[k] >= B[k]))} | ${f((r) => r.best.sum >= B.sum)}`);
  }
}
