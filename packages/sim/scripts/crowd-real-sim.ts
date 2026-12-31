/**
 * The crowd's room model on real people (nothing here ships): rooms of 50 drawn from what real rated players answered in one position
 * (crowd-real-judge.ts's file), and players put together from real answers of people of one strength, a different person each move. The
 * model's numbers come from the simulation's people (crowd-room-sim.ts fit), so nothing here was tuned on these.
 *
 *   npx tsx packages/sim/scripts/crowd-real-sim.ts <judged.jsonl,…> <players> [matches=30] [fit: mixed | real] [skip theory: 1]
 */
import { readFileSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { D, GRID, MODEL_FILE, PRICES, READS, classOf, fitModel, gauss, matchTable, perRead, recordOf, reseed, rng, roomChances, roomDifficulty, shapeMean, table, type Models, type Pos, type Read, type Room, type RoomPick } from "./crowd-room-sim.ts";

const files = process.argv[2]!.split(",");
const n = Number(process.argv[3] ?? 200);
const matches = Number(process.argv[4] ?? 30);
const PER = 12;
interface Real extends Pos {
  ans: [string, number][];
  theory: boolean;
  bySan: Map<number, string[]>;
}
const all: Real[] = files.flatMap((f) =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => {
      const r = JSON.parse(l) as { ply: number; fen: string; legal: number; theory: boolean; top: [string, number][]; extra: Record<string, number>; cheat: string[]; ans: [string, number][] };
      const exp = new Map<string, number>([...r.top, ...Object.entries(r.extra)]);
      const sorted = [...exp].sort((a, b) => b[1] - a[1]);
      const bestExp = sorted[0]![1];
      const losses = sorted.map(([, e]) => (bestExp - e) * 100);
      const gap = losses[1] ?? null;
      const bySan = new Map<number, string[]>();
      for (const [m, elo] of r.ans) {
        const b = Math.round(elo / 100) * 100;
        bySan.set(b, [...(bySan.get(b) ?? []), m]);
      }
      return {
        ply: r.ply, fen: r.fen, legal: r.legal, exp, worst: Math.min(...exp.values()), best: sorted[0]![0], bestExp, near: 0, gap, recapture: false, sh: {}, maxDepth: 0,
        cheat: r.cheat, top: sorted.slice(0, 8).map(([m]) => m), maia: null, diff: 0, theory: r.theory, ans: r.ans, bySan,
        x: [1, gap !== null && gap >= FAIRPLAY.duel.hardGap ? 1 : 0, losses.filter((l) => l <= FAIRPLAY.signals.foundLoss).length >= 2 ? 1 : 0],
      };
    }),
);
const skipTheory = process.argv[6] === "1";
const positions = all.filter((p) => (!skipTheory || !p.theory) && !(p.gap !== null && p.gap >= FAIRPLAY.signals.onlyGap));
reseed(77);
/** One room: 50 people's real answers here, their strengths N(1500, 350) as near as the answers allow. */
function room(p: Real): { rs: number[]; ms: string[] } {
  const rs: number[] = [];
  const ms: string[] = [];
  for (let tries = 0; rs.length < 50 && tries < 5000; tries++) {
    const [m, elo] = p.ans[Math.floor(rng() * p.ans.length)]!;
    // (Keep a real answer as often as the room's strengths ask for one that strong.)
    if (rng() > Math.exp(-0.5 * ((elo - 1500) / 350) ** 2)) continue;
    rs.push(D(elo));
    ms.push(m);
  }
  return { rs, ms };
}
/** What someone of this strength played here: a real answer from people within about 100 of it (null: nobody that strong). */
function answer(p: Real, elo: number): string | null {
  const b = Math.round((elo + 60 * gauss()) / 100) * 100;
  for (const at of [b, b - 100, b + 100, b - 200, b + 200]) {
    const ms = p.bySan.get(at);
    if (ms && ms.length >= 3) return ms[Math.floor(rng() * ms.length)]!;
  }
  return null;
}
let model = (JSON.parse(readFileSync(MODEL_FILE, "utf8")) as Record<string, Models>)[process.argv[5] === "real" ? "mixed" : (process.argv[5] ?? "mixed")]!;
let test = positions;
if (process.argv[5] === "real") {
  // (Fitted on every other position; read on the rest.)
  const fitOn = positions.filter((_, i) => i % 2 === 0);
  test = positions.filter((_, i) => i % 2 === 1);
  const roomsOf = (read: Read): Room[] => fitOn.flatMap((p) => [0, 1, 2].map(() => { const r = room(p); return { x: p.x, rs: r.rs, cs: r.ms.map((m) => classOf(p, read, m)) }; }));
  model = perRead((read) => fitModel(roomsOf(read), 3));
}
console.log(`${all.length} positions, ${all.reduce((t, p) => t + p.ans.length, 0)} real answers; ${test.length} read (${test.filter((p) => p.theory).length} known theory); the judge's best is the deep check's in ${Math.round((100 * test.filter((p) => p.cheat[0] === p.best).length) / test.length)}%`);
console.log("model", JSON.stringify(model, (_k, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)));

function pick(p: Real, r: ReturnType<typeof room>, move: string): RoomPick {
  const c = {} as RoomPick["c"];
  const h = {} as RoomPick["h"];
  for (const read of READS) {
    const mod = model[read];
    c[read] = classOf(p, read, move);
    const cs = r.ms.map((m) => classOf(p, read, m));
    const a = mod.prior.map((w, t) => roomDifficulty(shapeMean(w, p), mod.sd[t]!, mod.slope[t]!, r.rs, cs.map((x) => (x <= t ? 1 : 0)), -1));
    const shape = table((d) => roomChances(mod.prior.map((w, t) => [shapeMean(w, p), mod.sd[t]! ** 2] as const), d, mod));
    h[read] = { room: table((d) => roomChances(a, d, mod)), shape, maia: shape };
  }
  return { c, h };
}

// How often real people of each strength play the read's best, against what the room says they would.
const SHOW = (process.env.SHOW ?? "either") as Read;
console.log("\nreal people's chance of the read's best / its top 3 or near, by strength: actual (the room's; the shape's)");
for (const elo of [1000, 1200, 1400, 1600, 1800, 2000, 2200]) {
  const t = [0, 0, 0, 0, 0, 0];
  let k = 0;
  const g = Math.max(0, Math.min(GRID.length - 1, Math.round((elo - 1000) / 100)));
  for (const p of test) {
    const m = answer(p, elo);
    if (!m) continue;
    const x = pick(p, room(p), m);
    k++;
    const [ro, sh] = [x.h[SHOW].room, x.h[SHOW].shape];
    t[0]! += x.c[SHOW] === 0 ? 1 : 0;
    t[1]! += ro[g * 4]!;
    t[2]! += sh[g * 4]!;
    t[3]! += x.c[SHOW] <= 1 ? 1 : 0;
    t[4]! += ro[g * 4]! + ro[g * 4 + 1]!;
    t[5]! += sh[g * 4]! + sh[g * 4 + 1]!;
  }
  const f = (i: number) => (t[i]! / k).toFixed(3);
  console.log(`  ${elo}: ${f(0)} (${f(1)}; ${f(2)})   ${f(3)} (${f(4)}; ${f(5)})   n ${k}`);
}

type Kind = { name: string; honest: boolean; elo: number; climb?: number; engine?: (p: Real, own: string) => string | null };
const app = (p: Real) => (rng() < 0.85 ? p.cheat[0]! : (p.cheat[1] ?? p.cheat[0]!));
const KINDS: Kind[] = [
  ...[1000, 1200, 1400, 1600, 1800, 2000, 2200].map((elo) => ({ name: `real ${elo}`, honest: true, elo })),
  { name: "real 1300, improving 500", honest: true, elo: 1300, climb: 500 },
  { name: "Every move, real 1500", honest: false, elo: 1500, engine: (p) => app(p) },
  ...[0.2, 0.3, 0.4].map((q) => ({ name: `Engine on ${q * 100}%, real 1500`, honest: false, elo: 1500, engine: (p: Real) => (rng() < q ? app(p) : null) })),
  { name: "Engine on 30%, real 1900", honest: false, elo: 1900, engine: (p) => (rng() < 0.3 ? app(p) : null) },
  { name: "Another engine on 30%, real 1500", honest: false, elo: 1500, engine: (p) => (rng() < 0.3 ? p.best : null) },
  { name: "Another engine every move, real 1500", honest: false, elo: 1500, engine: (p) => p.best },
  { name: "2nd or 3rd choice, real 1500", honest: false, elo: 1500, engine: (p) => p.cheat[rng() < 0.5 ? 1 : 2] ?? p.cheat[0]! },
  { name: "Engine when its own move is a mistake", honest: false, elo: 1500, engine: (p, own) => (classOf(p, "judge", own) === 3 ? app(p) : null) },
];
const HOR = [5, 10, 20, 30].filter((k) => k <= matches);
for (const kind of KINDS)
  for (let i = 0; i < (kind.honest ? n * 2 : n); i++) {
    // (Positions in a new order for each player, none twice until all are used.)
    const order = [...test.keys()];
    for (let a = order.length - 1; a > 0; a--) {
      const b = Math.floor(rng() * (a + 1));
      [order[a], order[b]] = [order[b]!, order[a]!];
    }
    const off = 60 * gauss();
    let at = 0;
    const picks: RoomPick[][] = [];
    for (let m = 0; m < matches; m++) {
      const form = 60 * gauss();
      const ps: RoomPick[] = [];
      for (let q = 0; q < PER; q++) {
        const p = test[order[at++ % order.length]!]!;
        const own = answer(p, kind.elo + off + form + ((kind.climb ?? 0) * m) / matches);
        if (!own) continue;
        ps.push(pick(p, room(p), kind.engine?.(p, own) ?? own));
      }
      picks.push(ps);
    }
    const rec: Record<string, number[]> = {};
    for (const read of READS)
      for (const price of PRICES.filter((x) => x !== "maia")) {
        const run = { b30: 0, t30: 0 };
        let s: Float64Array | null = null;
        picks.forEach((ps, m) => {
          const t = matchTable(ps, read, price);
          s ??= new Float64Array(t.length);
          for (let j = 0; j < t.length; j++) s[j]! += t[j]!;
          if (m >= 2) {
            const r = recordOf(s);
            run.b30 = Math.max(run.b30, r.best);
            run.t30 = Math.max(run.t30, r.both);
          }
          if (HOR.includes(m + 1)) for (const k of ["b30", "t30"] as const) (rec[`${read}.${price}.${k}`] ??= []).push(Math.round(run[k] * 100) / 100);
        });
      }
    console.log(JSON.stringify({ k: kind.name, h: kind.honest, lv: HOR.map(() => 0), rec, n: at }));
  }
