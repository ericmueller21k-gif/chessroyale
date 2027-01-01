/**
 * The hardest honest people, step 3: who is of which kind (README.md's rules), and the plan of their games to judge. Names stay in the
 * cache; what's printed is counts.
 *   rank <work dir>                       the kinds seen in the games: each person's place, the ones to look up (`look.json`)
 *   plan <work dir> <name> <kinds> <per kind> <from> <to>   the judged sides of those kinds (clean accounts only), in the order to judge
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { createInterface } from "node:readline";
import { gzipSync } from "node:zlib";
import { RANKED_1V1, glickoUpdate, rdAfterIdle } from "@chessroyale/core";
import { duelAnchor, duelGameAnchored } from "@chessroyale/anticheat";
import { ROOT, fnv1a } from "../anticheat-real/common.ts";
import type { Planned } from "../anticheat-people/score.ts";
import type { Game, Person } from "./features.ts";
import { KINDS, type Chosen, type Kind } from "./kinds.ts";

type Label = { mark: string; created?: number; perfs?: Record<string, [number, number, number]> };
const R = RANKED_1V1.rating;
const [mode, dir, ...rest] = process.argv.slice(2) as [string, string, ...string[]];
const load = <T,>(f: string): T => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as T;
const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
const cand = !process.argv[1]?.endsWith("choose.ts") ? null! : load<{ imp: [string, number, number][]; new: [string, number][]; back: [string, number, number][]; gap: [string, string, number, string, number, number][]; pool: string[] }>("cand.json");

/** A chosen person's games as the plan names them: the level each is read at, as the game would set it. */
export function planned(x: Chosen): Planned[] {
  // (A new account's deviation narrows game by game, as ours does.)
  const isNew = x.kind === "new and strong";
  let rd: number = isNew ? R.startRd : x.idle !== undefined ? rdAfterIdle(R.minRd, x.idle) : R.minRd;
  return x.games.map((g, n) => {
    const d = rd;
    if (isNew || x.idle !== undefined) rd = glickoUpdate({ rating: g.rating, rd }, { rating: g.opp, rd: R.minRd }, g.score).rd;
    const own = duelAnchor({ r: g.rating, rd: d }, g.then === null ? null : { r: g.then, rd: R.minRd });
    // (Two levels for these, both priced: as if rated by the weaker speed, or settled all along, and as the game would read them.)
    const two = x.as !== undefined || x.idle !== undefined;
    const level = x.as !== undefined ? duelAnchor({ r: x.as, rd: d }, null) : two ? duelAnchor({ r: g.rating, rd: R.minRd }, null) : own;
    const top = two ? own : g.then !== null && !own.above && duelGameAnchored({ level: own.level, rating: g.rating, rd: d }) ? duelAnchor({ r: g.rating, rd: Math.min(d, R.minRd) }, null) : null;
    return { p: x.p, n, day: Math.round(((g.ts - x.games[0]!.ts) / 86400) * 100) / 100, tc: g.tc, speed: g.speed as Planned["speed"], side: g.side ? "b" : "w", rating: g.rating, opp: g.opp, score: g.score, rd: Math.round(d), then: g.then, level: level.level, above: level.above, ...(top ? { top: top.level, topAbove: top.above } : {}), lv: [...new Set([level.level, ...(two ? [own.level] : [])])] };
  });
}

async function* people(): AsyncGenerator<Person> {
  for (const f of readdirSync(`${dir}/feat`).filter((x) => /^people-\d\.jsonl$/.test(x)))
    for await (const l of createInterface({ input: createReadStream(`${dir}/feat/${f}`) })) yield JSON.parse(l) as Person;
}
/** The games read: the first 30 in the speed they play most, when there are 25 or more. */
const first = (games: Game[], from = 1): { speed: string; games: Game[] } | null => {
  const g = games.filter((x) => x.n >= from).slice(0, 45);
  const count = new Map<string, number>();
  for (const x of g) count.set(x.speed, (count.get(x.speed) ?? 0) + 1);
  const speed = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  const main = g.filter((x) => x.speed === speed).slice(0, 30);
  return speed && main.length >= 25 ? { speed, games: main } : null;
};

const main = process.argv[1]?.endsWith("choose.ts");
if (main && mode === "rank") {
  const pool = new Set(cand.pool);
  const rows: { k: string; speed: string; v: Partial<Record<Kind, number>>; rating: number }[] = [];
  for await (const x of people()) {
    if (!pool.has(x.k)) continue;
    const r = first(x.games);
    if (!r) continue;
    const g = r.games;
    const sum = (f: (y: Game) => number) => g.reduce((t, y) => t + f(y), 0);
    const own = Math.max(1, sum((y) => y.f.own));
    const rec = g.flatMap((y) => y.f.rec);
    const left = g.map((y) => y.f.left).filter((y): y is number => y !== null);
    // (Their own first four moves, whatever the opponent plays: how many of their games with that color start the way most do.)
    const starts = [0, 1].map((side) => {
      const n = new Map<string, number>();
      const mine = g.filter((y) => y.side === side).map((y) => y.san.split(" ").slice(0, 8).filter((_, i) => i % 2 === side).join(" "));
      for (const m of mine) n.set(m, (n.get(m) ?? 0) + 1);
      return mine.length >= 8 ? Math.max(...n.values()) / mine.length : null;
    });
    rows.push({ k: x.k, speed: r.speed, rating: median(g.map((y) => y.rating)), v: {
      theory: sum((y) => y.f.theory) / g.length,
      ...(starts[0] !== null && starts[1] !== null ? { "one opening": (starts[0]! + starts[1]!) / 2 + fnv1a(x.k) / 1e13 } : {}),
      premove: sum((y) => y.f.zero) / own,
      ...(rec.length >= 15 ? { "mouse-slow": median(rec) + rec.reduce((a, b) => a + b, 0) / rec.length / 1000 } : {}),
      ...(left.length >= 10 ? { "very slow": -left.reduce((a, b) => a + b, 0) / left.length } : {}),
      "very fast": -median(g.map((y) => y.f.mid)) - sum((y) => y.f.mid) / g.length / 1000,
    } });
  }
  const top: Partial<Record<Kind, string[]>> = {};
  for (const kind of ["theory", "one opening", "premove", "mouse-slow", "very slow", "very fast"] as const) {
    const out: { k: string; at: number }[] = [];
    for (const speed of ["bullet", "blitz", "rapid"]) {
      const of = rows.filter((x) => x.speed === speed && x.v[kind] !== undefined).sort((a, b) => b.v[kind]! - a.v[kind]!);
      const n = Math.floor(of.length / 100);
      of.slice(0, n).forEach((x) => out.push({ k: x.k, at: fnv1a(x.k + "#pick") }));
      if (n) console.log(`${kind}, ${speed}: ${of.length} people, middle ${of[Math.floor(of.length / 2)]!.v[kind]!.toFixed(3)}, top 1% from ${of[n - 1]!.v[kind]!.toFixed(3)} (${n}), their middle rating ${median(of.slice(0, n).map((x) => x.rating))}`);
    }
    top[kind] = out.sort((a, b) => a.at - b.at).map((x) => x.k);
  }
  const taken = new Set(Object.values(top).flat());
  top.control = rows.filter((x) => !taken.has(x.k)).sort((a, b) => fnv1a(a.k + "#pick") - fnv1a(b.k + "#pick")).slice(0, 400).map((x) => x.k);
  writeFileSync(`${dir}/top.json`, JSON.stringify(top));
  writeFileSync(`${dir}/rows.json`, JSON.stringify(rows));
  console.log(`${rows.length} people in the pool with 25+ games in one speed`);
}

if (main && mode === "plan") {
  const [name, want, per, from, to] = [rest[0]!, rest[1]!.split(",") as Kind[], Number(rest[2]), Number(rest[3]), Number(rest[4])];
  const labels = load<Record<string, Label>>("labels.json");
  const top = load<Partial<Record<Kind, string[]>>>("top.json");
  const clean = (k: string) => labels[k]?.mark === "clean";
  const month = Date.parse("2025-09-01T00:00:00Z");
  const lists = { ...top } as Record<Kind, string[]>;
  const mix = (v: string[]) => v.sort((a, b) => fnv1a(a + "#pick") - fnv1a(b + "#pick"));
  lists["new and strong"] = mix(cand.new.map((x) => x[0]).filter((k) => (labels[k]?.created ?? 0) >= month - 30 * 86_400_000));
  const history = existsSync(`${dir}/history.json`) ? load<Record<string, number | null>>("history.json") : {};
  lists.back = mix(Object.entries(history).filter(([, d]) => d !== null && d >= 365).map(([k]) => k));
  lists.improver = mix(cand.imp.map((x) => x[0]));
  lists["one speed"] = mix(cand.gap.filter((x) => x[2] - x[4] >= 400).map((x) => x[0]));
  const rated = load<{ k: string; speed: string; rating: number }[]>("rows.json").filter((x) => (labels[x.k]?.perfs?.puzzle?.[2] ?? 0) >= 300).map((x) => ({ k: x.k, d: labels[x.k]!.perfs!.puzzle![0] - x.rating })).sort((a, b) => b.d - a.d);
  lists.tactics = mix(rated.slice(0, Math.ceil(rated.length / 33)).map((x) => x.k));
  if (rated.length) console.log(`tactics: ${rated.length} people with 300+ puzzles, middle ${median(rated.map((x) => x.d))} above their game rating, top 3% from ${rated[Math.ceil(rated.length / 33) - 1]!.d}`);
  const file = `${dir}/chosen.json`;
  const old = existsSync(file) ? load<Chosen[]>("chosen.json") : [];
  const ids = new Set(old.map((x) => x.p));
  const kindOf = new Map<string, Kind[]>();
  for (const kind of KINDS) for (const k of lists[kind] ?? []) kindOf.set(k, [...(kindOf.get(k) ?? []), kind]);
  const all = new Map<string, Person>();
  for await (const x of people()) if (kindOf.has(x.k) && clean(x.k)) all.set(x.k, x);
  const picked: Chosen[] = [];
  for (const kind of KINDS) {
    const looked = (lists[kind] ?? []).filter((k) => labels[k]);
    const mine = looked.filter((k) => kindOf.get(k)![0] === kind && all.has(k) && !old.some((o) => o.k === k));
    if (!want.includes(kind)) continue;
    const before = picked.length;
    for (const k of mine) {
      if (picked.length - before >= per) break;
      const x = all.get(k)!;
      const gap = cand.gap.find((g) => g[0] === k);
      const at = kind === "improver" ? cand.imp.find((y) => y[0] === k)![1] : 1;
      const r = kind === "one speed" ? { games: x.games.filter((g) => g.speed === gap![1]).slice(0, 30) } : first(x.games, at);
      if (!r || r.games.length < 25) continue;
      let p: number;
      do p = randomInt(100_000, 1_000_000);
      while (ids.has(p));
      ids.add(p);
      picked.push({ p, k, kind, also: kindOf.get(k)!.slice(1), ...(kind === "one speed" ? { as: gap![4] } : {}), ...(kind === "back" ? { idle: Math.round(history[k]!) } : {}), games: r.games });
    }
    console.log(`${kind}: ${lists[kind]!.length} fit, ${looked.length} looked up, marked or gone ${looked.filter((k) => !clean(k)).length}, chosen ${picked.length - before}`);
  }
  writeFileSync(file, JSON.stringify([...old, ...picked]));
  const rows: { at: number; r: unknown }[] = [];
  for (const x of picked) {
    for (const r of planned(x)) {
      if (r.n < from || r.n >= to) continue;
      const g = x.games[r.n]!;
      rows.push({ at: Math.floor(r.n / 6) * 1e6 + (fnv1a(`${x.p}|${r.n}`) % 1e6), r: [r, x.p % 3 === 0 || x.kind === "control" ? 1 : 0, g.san, g.clk] });
    }
  }
  rows.sort((a, b) => a.at - b.at);
  const to_ = ROOT + "packages/sim/data/anticheat-real-batch/";
  mkdirSync(to_, { recursive: true });
  writeFileSync(to_ + `edge-${name}.json.gz`, gzipSync(JSON.stringify(rows.map((x) => x.r)), { level: 9 }));
  console.log(`${name}: ${picked.length} people, ${rows.length} sides`);
}
