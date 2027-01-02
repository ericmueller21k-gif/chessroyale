/**
 * What an even game is worth to an honest player in the silent pool by mistake (the way out, Jan 2027): how many are out within 5, 10, 20
 * and 40 pool games, by how far apart the two ratings are. The people are the pool simulation's own (fairplay-pool-sim.ts, honest people by
 * the live rules), each from the moment they were pooled, `STAYS` stays each. A game is as long as a real one: its counted moves are a real
 * Lichess side's (duel-short-games.ts with GAPS), one rated near the player and that far above or below the other.
 * Three steps, each about a minute a part:
 *   SHARD=i/64 GAMES=10 GAPS=0,100,200,300,400 OUT=<games> npx tsx packages/sim/scripts/duel-short-games.ts
 *   POOL=1 POOL_WAYS=<people> POOL_PLAYERS=600 POOL_DRAWS=<seed> npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 *   AT=1000,1200,1400,1600,1800,2000,2200,2400 OUT=<met.json> npx tsx scripts/residents/spread-estimate.ts
 * then: POOL=1 POOL_WAYS=<people> POOL_WAYS_READ=1 WAYS_GAMES=<games> WAYS_MET=<met.json> npx tsx packages/sim/scripts/fairplay-duel-sim.ts
 * (WAYS_ONLY=<a row's name>,…: those rows; WAYS_PREP=1: people with engine-checked openings instead.)
 */
import { readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { duelLevel, duelSaid, poolRead, type AntiCheatSettings, type DuelGameInput, type DuelSettings } from "@chessroyale/anticheat";

/** A player as they stood when the live rules pooled them. */
export interface Pooled {
  kind: string;
  base: number;
  n: number;
  snapshot: { rating: number; rd: number };
  anchorThen: { r: number; rd: number } | null;
  floor: number | null;
}
interface SideRow {
  elo: number;
  opp: number;
  counted: number;
}
interface Lib {
  rng(): number;
  setSeed(seed: number): void;
  /** Their pool game `n` (0 the first), ending before its (`draw` + 1)th counted move. */
  game(q: Pooled, n: number, draw: () => number): DuelGameInput;
}

/** The release's three engine users (anticheat poolSays), each alone: how much likelier a person is than each, over these games. */
function accounts(games: readonly DuelGameInput[]): { share: number; some: number; other: number } {
  const e = TRIED.release.engine;
  const sum = { share: 0, some: 0, other: 0 };
  for (const g of games) {
    const said = duelSaid(g.deep?.length ? { ...g, moves: g.deep } : g);
    let every = 0;
    for (const m of said) {
      sum.share -= Math.log(1 - e.share + e.share * m.first);
      sum.other -= Math.log(1 - e.share + e.share * m.other);
      every += Math.log(m.first);
    }
    if (said.length) sum.some -= Math.log(1 - e.some + e.some * Math.exp(Math.min(every, 300)));
  }
  return sum;
}

/** (WAYS_RELEASE='{"evidence":1}': the release's settings tried in place of the live ones.) */
const TRIED = { ...FAIRPLAY.anticheat, release: { ...FAIRPLAY.anticheat.release, ...JSON.parse(process.env.WAYS_RELEASE ?? "{}") } } as AntiCheatSettings;
const STAYS = Number(process.env.WAYS_STAYS ?? 3);
const GAMES = 40;
/** How near (one standard deviation, in rating points) a real side's own rating is to the player's. */
const NEAR = 200;

export function playStays(dir: string, lib: Lib): void {
  const json = (d: string) => readdirSync(d).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(`${d}/${f}`, "utf8")));
  const prep = (p: Pooled) => p.kind.startsWith("Engine-checked");
  const files = json(dir) as { people: number; pooled: Pooled[] }[];
  const people = files.flatMap((f) => f.pooled).filter((p) => prep(p) === !!process.env.WAYS_PREP);
  const sides = (json(process.env.WAYS_GAMES!) as { rows: SideRow[] }[]).flatMap((f) => f.rows);
  const met = new Map(Object.entries(JSON.parse(readFileSync(process.env.WAYS_MET!, "utf8")) as Record<string, number[]>).map(([k, v]) => [Number(k), v]));
  // (600: what a 1800 or 2000 meets today; a row of its own, and "today" draws from it past 500.)
  const bins = [0, 100, 200, 300, 400, 600].filter((g) => sides.some((s) => Math.abs(Math.abs(s.opp - s.elo) - g) <= 25));
  const ofBin = new Map(bins.map((g) => [g, sides.filter((s) => Math.abs(Math.abs(s.opp - s.elo) - g) <= 25)]));

  /** A real side's counted moves: rated about `rating`, the other player `off` points above (or below, under 0). */
  const real = (rating: number, off: number): number => {
    const bin = bins.reduce((b, g) => (Math.abs(g - Math.abs(off)) < Math.abs(b - Math.abs(off)) ? g : b));
    const from = ofBin.get(bin)!.filter((s) => bin === 0 || Math.sign(s.opp - s.elo) === Math.sign(off));
    const w = from.map((s) => Math.exp(-(((s.elo - rating) / NEAR) ** 2) / 2) + 1e-9);
    let u = lib.rng() * w.reduce((t, x) => t + x, 0);
    return from[w.findIndex((x) => (u -= x) < 0)]?.counted ?? from.at(-1)!.counted;
  };
  const one = <T>(v: readonly T[]): T => v[Math.floor(lib.rng() * v.length)]!;
  const today = (rating: number) => one(met.get([...met.keys()].reduce((b, k) => (Math.abs(k - rating) < Math.abs(b - rating) ? k : b)))!);
  const coin = () => (lib.rng() < 0.5 ? 1 : -1);
  const rows: [string, (q: Pooled) => number][] = [
    ...bins.map((g): [string, (q: Pooled) => number] => [`${g}`, (q) => real(q.snapshot.rating, g * coin())]),
    ["today", (q) => real(q.snapshot.rating, today(q.snapshot.rating))],
    ["whole games", () => Infinity],
  ];
  const only = process.env.WAYS_ONLY?.split(",");

  const mean = (v: readonly number[]) => v.reduce((t, x) => t + x, 0) / Math.max(1, v.length);
  const pct = (v: readonly boolean[]) => `${Math.round(100 * mean(v.map(Number)))}%`;
  console.log(`${people.length} people pooled by mistake of ${files.reduce((t, f) => t + f.people, 0)}, ${STAYS} stays each; ${sides.length} real sides (${bins.map((g) => `${g}: ${ofBin.get(g)!.length}`).join(", ")})`);
  console.log("| Gap | Counted moves a game | Out within 5 | 10 | 20 | 40 | Locked | Still in after 10: too few moves | evidence short | reads at watch or above | After 20: too few | evidence short | watch |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const [name, counted] of rows) {
    if (only && !only.includes(name)) continue;
    lib.setSeed(77);
    const freed: number[] = [];
    let locked = 0;
    const moves: number[] = [];
    const at10: ReturnType<typeof accounts>[] = [];
    const atOut: number[] = [];
    const held = new Map([10, 20].map((n) => [n, [] as ("moves" | "evidence" | "watch")[]]));
    for (const q of people)
      for (let k = 0; k < STAYS; k++) {
        const games: DuelGameInput[] = [];
        let out = Infinity;
        for (let n = 1; n <= GAMES; n++) {
          games.unshift({ ...lib.game(q, n - 1, () => counted(q)), id: `p${n}` });
          const r = poolRead(games, q.snapshot.rating, n * 3_600_000 + 1, { again: false, locked: false, mode: "1v1" }, 0, TRIED);
          if (n === 1 || n === 5) moves.push((r.release?.all.moves ?? 0) / n);
          if (n === 10 || (n < 10 && r.action === "release")) at10.push(accounts(games));
          if (r.action === "release") {
            atOut.push(r.release!.all.moves);
            out = n;
            break;
          }
          if (r.action === "lock") {
            locked++;
            break;
          }
          if (held.has(n)) {
            const R = TRIED.release;
            const clean = duelLevel(games, q.snapshot.rating, n * 3_600_000 + 1, { ...FAIRPLAY.duel, windowGames: n, windowDays: Infinity } as DuelSettings).level === "none";
            held.get(n)!.push(r.release!.all.moves < R.moves ? "moves" : r.release!.all.person < R.evidence ? "evidence" : clean ? "evidence" : "watch");
          }
        }
        freed.push(out);
      }
    if (process.env.WAYS_WHY) {
      const q3 = (v: readonly number[]) => [0.25, 0.5, 0.75].map((x) => [...v].sort((a, b) => a - b)[Math.floor(x * v.length)]!.toFixed(1)).join(" / ");
      for (const k of ["share", "some", "other"] as const) console.log(`  after 10 games, a person over "${k}": ${q3(at10.map((x) => x[k]))} (quarters); the least of the three ${pct(at10.map((x) => x[k] === Math.min(x.share, x.some, x.other)))}`);
      // (Read too low: how far the level they really play at then is above the rating their pool games are read at.)
      const low = (q: Pooled) => (/Returning/.test(q.kind) ? q.base + 400 : /300 points/.test(q.kind) ? q.base + 5 * Math.min(q.n, 60) : /steeply/.test(q.kind) ? q.base + 10 * Math.min(q.n, 50) : q.base) - q.snapshot.rating;
      for (const [what, from, to] of [["read at their level or above it (under 75 points low)", -9999, 75], ["75 to 200 points too low", 75, 200], ["200 or more too low", 200, 9999]] as const) {
        const v = freed.filter((_, i) => { const x = low(people[Math.floor(i / STAYS)]!); return x >= from && x < to; });
        console.log(`  ${what}: ${v.length / STAYS} people, out within 5 / 10 / 20 / 40: ${[5, 10, 20, 40].map((n) => pct(v.map((x) => x <= n))).join(" / ")}`);
      }
      console.log(`  moves counted when let out: ${q3(atOut)}`);
    }
    const why = (n: number) => (["moves", "evidence", "watch"] as const).map((w) => pct(held.get(n)!.map((x) => x === w))).join(" | ");
    console.log(`| ${name} | ${mean(moves).toFixed(1)} | ${[5, 10, 20, 40].map((n) => pct(freed.map((x) => x <= n))).join(" | ")} | ${((100 * locked) / freed.length).toFixed(1)}% | ${why(10)} | ${why(20)} |`);
  }
}
