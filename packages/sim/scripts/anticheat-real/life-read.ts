/**
 * The pool over a player's whole life there: 100 games from their first pooling, in and out of the pool, under a ladder of releases (each
 * stay its own rule, then a person), on real players' games drawn again (their own, and with an engine's moves planted). Beside each other:
 * games with engine help played outside the pool, an honest player's games inside it, and who reaches a person. Also the release rule's grid
 * for one stay, and how many pool games a lock needs. The devices' numbers, a fixed rating. Prints rates only.
 *
 *   ANTICHEAT_MONTH=2026-07 LIFE_HALF=<0|1> LIFE_SLOT=<i>/<n> npx tsx packages/sim/scripts/anticheat-real/life-read.ts   (one part, to the cache)
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/life-read.ts tables <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelLevel, duelLockSettings, mixtureFit, type DuelSettings } from "@chessroyale/anticheat";
import { CACHE, fnv1a } from "./common.ts";
import { gameInput, replay } from "./analyze.ts";
import { load, type Person } from "./choice-read.ts";
import { counted, own, plant, PLANTS, PREPS, valued } from "./adding-read.ts";
import { cleanStay, stayGame, without, type Read, type StayGame } from "./release-rule.ts";

const D = FAIRPLAY.duel;
const LIFE = 100;
const RELEASE = FAIRPLAY.anticheat.release;
const HALF = process.env.LIFE_HALF ?? "all";
const PEOPLE = Number(process.env.LIFE_PEOPLE ?? 9999);
const HOUR = 3_600_000;

/** A release: at least so many games and counted moves, `bar` toward the person against each other account (0 games: today's release). */
interface Out {
  games: number;
  moves: number;
  bar: number;
  /** The bar on the games without their first 4 counted moves (left out: the same; Infinity: never let out on them). */
  later?: number;
  /** Still in the pool after so many games of this stay: a person looks (left out: never). */
  cap?: number;
  /** The counted moves of each game that can't bring anybody back by themselves (left out: 8). */
  cut?: number;
  /** The second or third choice story's own bar (left out: the same). */
  other?: number;
}
const TODAY: Out = { games: 0, moves: 0, bar: 0 };
/** A game drawn: as played, and whether the engine helped in it. */
interface Drawn {
  game: StayGame;
  helped: boolean;
}

/** One stay's games in order, its sums and verdicts worked out once each. */
class Stay {
  private readonly clean = new Map<string, boolean>();
  constructor(readonly gs: StayGame[]) {}
  private views(k: number): [string, Read[]][] {
    const w = this.gs.slice(0, k);
    return [["whole", w], ["after 4", w.map((g) => g.after[4])]];
  }
  private isClean(key: string, reads: Read[]): boolean {
    let c = this.clean.get(key);
    if (c === undefined) this.clean.set(key, (c = cleanStay([...reads].reverse(), this.gs[0]!.input.rating)));
    return c;
  }
  released(o: Out, k: number): boolean {
    if (o === TODAY) {
      if (this.gs[k - 1]!.toward.counted < RELEASE.minCounted) return false;
      const solid = this.gs.slice(0, k).filter((g) => g.toward.counted >= RELEASE.minCounted).slice(-RELEASE.games);
      return solid.length >= RELEASE.games && this.isClean(`today ${k}`, solid);
    }
    if (k < o.games) return false;
    return this.views(k).some(([name, r]) => {
      const sum = (f: (t: Read["toward"]) => number) => r.reduce((t, g) => t + f(g.toward), 0);
      const bar = name === "whole" ? o.bar : (o.later ?? o.bar);
      return sum((t) => t.counted) >= o.moves && Math.min(sum((t) => t.share), sum((t) => t.some)) >= bar && sum((t) => t.other) >= Math.min(bar, o.other ?? bar) && this.isClean(`${name} ${k}`, r);
    });
  }
  /** The pool game the shipped lock would close on, at `times` the review bars (Infinity: none in this stay). */
  lockAt(times: number): number {
    return new Watched(this.gs, duelLockSettings(times, D)).by(this.gs.length);
  }
  /** The first pool game, from the `games`th on, after which the stay stands `bar` toward an engine on nearly every move. */
  nearlyAt(bar: number, games: number, after: 0 | 4 | 8 = 0, laterBar = bar): number {
    let sum = 0;
    let later = 0;
    for (let k = 1; k <= this.gs.length; k++) {
      const g = this.gs[k - 1]!;
      sum += g.toward.nearly;
      // (The moves after a game's first ones have to say so on their own, so a prepared opening can't.)
      later += (after ? g.after[after] : g).toward.nearly;
      if (sum >= bar && later >= laterBar && k >= games) return k;
    }
    return Infinity;
  }
}

const e = (games: number, moves: number, bar = 2): Out => ({ games, moves, bar });
/** Each stay's release; past the last, a person. */
const LADDERS: Record<string, Out[]> = {
  "today: 10 solid, then a person": [TODAY],
  "8 games 60 moves, then a person": [e(8, 60)],
  "3 games 20 moves, then a person": [e(3, 20)],
  "4 games 30 moves, then a person": [e(4, 30)],
  "4 games 30 moves, 3.5 on later moves, then a person": [{ ...e(4, 30), later: 3.5 }],
  "4 games 30 moves, never on later moves, then a person": [{ ...e(4, 30), later: Infinity }],
  "3 games 20 moves, 8 games 60 moves, a person": [e(3, 20), e(8, 60)],
  "4 games 30 moves, 8 games 60 moves, a person": [e(4, 30), e(8, 60)],
  "4 games 30 moves, today's, a person": [e(4, 30), TODAY],
  "4 games 30 moves at 1, 8 games 60 moves, a person": [e(4, 30, 1), e(8, 60)],
};
/** These run once more with the other two changes too: the lock on nearly every move, and the way back in only when the later moves agree. */
const TOGETHER = "together: ";
for (const x of ["4 games 30 moves, then a person", "4 games 30 moves, 3.5 on later moves, then a person", "4 games 30 moves, never on later moves, then a person"]) LADDERS[TOGETHER + x] = LADDERS[x]!;
for (const [x, later] of [["3.5", 3.5], ["never", Infinity]] as [string, number][])
  for (const cap of [20, 30]) LADDERS[`${TOGETHER}${x} on later moves, a person after ${cap} games`] = [{ ...e(4, 30), later, cap }];
for (const cut of [4, 6]) LADDERS[`${TOGETHER}3.5 on later moves, a person after 20 games, later from ${cut}`] = [{ ...e(4, 30), later: 3.5, cap: 20, cut }];
/** What a game's moves after its first 8 counted ones must say by themselves, over the newest games, for a review to stand. */
const AGREE = 3;
const GRID: [string, Out][] = [3, 4, 6, 8].flatMap((g) => [20, 30, 40, 60].flatMap((m) => [1, 2].map((b): [string, Out] => [`${g} games, ${m} moves, ${b} toward a person`, e(g, m, b)])));
const LOCKS: [string, (s: Stay) => number][] = [
  ...[2, 1.5, 1.25, 1].map((t): [string, (s: Stay) => number] => [`the shipped lock at ${t} times`, (s) => s.lockAt(t)]),
  ...[3, 4].flatMap((g) => [8, 12, 16, 20].map((b): [string, (s: Stay) => number] => [`nearly every move, ${b}, ${g}+ games`, (s) => s.nearlyAt(b, g)])),
  ...([[4, 4], [4, 8], [8, 2], [8, 4], [8, 8]] as [4 | 8, number][]).map(([a, l]): [string, (s: Stay) => number] => [`nearly every move, 12, 3+ games, ${l} of it after the first ${a}`, (s) => s.nearlyAt(12, 3, a, l)]),
];

interface Row {
  kind: string;
  honest: boolean;
  half: 0 | 1;
  out: Record<string, number | null>;
  lock: Record<string, number | null>;
  life: Record<string, { helpedOut: number; inside: number; stays: number; person: number | null }>;
}
const fin = (x: number) => (x === Infinity ? null : x);

/** Whether the newest games' later moves say an engine by themselves (guard-read.ts's "after 8: 3", or after another number of counted moves). */
export function agrees(w: readonly Pick<Read, "input">[], cut = 8): boolean {
  const vs = w.slice(-D.windowGames).map((g) => counted(without([...g.input.moves], cut)).map((m) => valued(m, g.input.level!)));
  return [(v: ReturnType<typeof valued>) => v.first / v.person[v.outcome], (v: ReturnType<typeof valued>) => v.other / v.person[v.outcome]].some((f) => {
    const rs = vs.map((g) => g.map(f));
    return rs.some((_, i) => mixtureFit(rs.slice(i).flat()).evidence >= AGREE);
  });
}

/** The first game of `gs` (1 on) whose verdict over the newest games is a review at `d`, looked at only as far as asked. */
class Watched {
  private at = Infinity;
  private seen = 0;
  constructor(readonly gs: readonly StayGame[], private readonly d: DuelSettings, private readonly guard?: number) {}
  by(k: number): number {
    while (this.at === Infinity && this.seen < k) {
      const gs = this.gs.slice(Math.max(0, ++this.seen - Math.max(D.windowGames, D.slow.games)), this.seen);
      const w = gs.map((g) => g.input);
      if (duelLevel(w, w[0]!.rating, w.at(-1)!.at + 1, this.d).level === "review" && (!this.guard || agrees(gs, this.guard))) this.at = this.seen;
    }
    return this.at;
  }
}
/** A player's nth stay in the pool and nth time out of it: the same games whatever the ladder, so the ladders differ only by their rules. */
class Life {
  private readonly stays: { s: Stay; lock: Watched; nearly: number }[] = [];
  private readonly outs: { ds: Drawn[]; back: Watched; guarded: Record<number, Watched> }[] = [];
  constructor(private readonly draw: (inPool: boolean) => Drawn) {}
  stay(n: number) {
    return (this.stays[n] ??= (() => {
      const gs = Array.from({ length: LIFE }, (_, t) => stamped(this.draw(true).game, t));
      const s = new Stay(gs);
      return { s, lock: new Watched(gs, LOCK), nearly: s.nearlyAt(12, 3, 8, 2) };
    })());
  }
  out(n: number) {
    return (this.outs[n] ??= (() => {
      const ds = Array.from({ length: LIFE }, () => this.draw(false));
      const gs = ds.map((d, t) => stamped(d.game, t));
      return { ds, back: new Watched(gs, D), guarded: Object.fromEntries([4, 6, 8].map((c) => [c, new Watched(gs, D, c)])) };
    })());
  }
  live(ladder: Out[], together: boolean): Row["life"][string] {
    const r = { helpedOut: 0, inside: 0, stays: 0, person: null as number | null };
    for (let t = 0; t < LIFE; ) {
      const rule = ladder[r.stays];
      if (!rule) return { ...r, person: t };
      const { s, lock, nearly } = this.stay(r.stays);
      let k = 1;
      // (The lock over this stay, as the pool reads it: before the release.)
      for (; k <= LIFE - t; k++) {
        if ((together ? nearly : lock.by(k)) === k) return { ...r, inside: r.inside + k, person: t + k };
        if (s.released(rule, k)) break;
        if (k === rule.cap) return { ...r, inside: r.inside + k, person: t + k };
      }
      k = Math.min(k, LIFE - t);
      r.inside += k;
      t += k;
      const { ds, back, guarded } = this.out(r.stays++);
      const until = Math.min((together ? guarded[rule.cut ?? 8]! : back).by(LIFE - t), LIFE - t);
      r.helpedOut += ds.slice(0, until).filter((d) => d.helped).length;
      t += until;
    }
    return r;
  }
}
const LOCK = duelLockSettings(FAIRPLAY.anticheat.lockTimes, D) as DuelSettings;
const stamped = (g: StayGame, t: number): StayGame => {
  const on = <T extends Read>(r: T): T => ({ ...r, input: { ...r.input, at: 1.75e12 + t * HOUR, id: String(t) } });
  return { ...on(g), after: { 4: on(g.after[4]), 8: on(g.after[8]) } };
};

function rowOf(p: Person, name: string, honest: boolean, mine: Drawn[], pool: Drawn[], seed: number): Row {
  const from = (rnd: () => number) => (inPool: boolean) => (inPool ? pool : mine)[Math.floor(rnd() * mine.length)]!;
  const one = from(mulberry32(seed));
  const s = new Stay(Array.from({ length: 40 }, (_, t) => stamped(one(true).game, t)));
  const life = new Life(from(mulberry32(seed + 1)));
  const firstOut = (o: Out) => {
    for (let k = Math.max(1, o.games); k <= s.gs.length; k++) if (s.released(o, k)) return k;
    return null;
  };
  return {
    kind: name,
    honest,
    half: p.split,
    out: Object.fromEntries([["today", TODAY] as [string, Out], ...GRID].map(([n, o]) => [n, firstOut(o)])),
    lock: Object.fromEntries(LOCKS.map(([n, f]) => [n, fin(f(s))])),
    life: Object.fromEntries(Object.entries(LADDERS).map(([n, l]) => [n, life.live(l, n.startsWith(TOGETHER))])),
  };
}

async function part(i: number, n: number): Promise<void> {
  // (LIFE_EXTRA: a local module's own kinds, `KINDS`.)
  const extra = process.env.LIFE_EXTRA ? ((await import(process.env.LIFE_EXTRA)) as { KINDS: { name: string; moves: (p: Person, seed: number) => ReturnType<typeof own> }[] }).KINDS : [];
  const all = load().filter((p) => p.group === "clean" && p.rating < 2380 && p.games.length >= 10 && (HALF === "all" || p.split === Number(HALF)));
  const people = all.filter((p) => p.set === "R" || p.set === "U").slice(0, PEOPLE);
  const rows: Row[] = [];
  for (const p of people.filter((x) => (fnv1a(x.key + "#life") >>> 16) % n === i)) {
    const seed = fnv1a(p.key) % 1e6;
    const drawn = (moves: ReturnType<typeof own>, base: ReturnType<typeof own>, honest: boolean): Drawn[] =>
      p.games.map((g, x) => ({ game: stayGame(gameInput(g.side, moves[x]!)), helped: !honest && moves[x]!.some((m, y) => m.rank !== base[x]![y]!.rank || m.loss !== base[x]![y]!.loss) }));
    const base = own(p);
    const mine = drawn(base, base, true);
    if (p.set === "U") {
      rows.push(rowOf(p, "honest, rated 200 under their strength", true, mine, mine, seed));
      continue;
    }
    // (Honest players who are pooled are the ones who look most like an engine: marked by how near their own games come to a review.)
    const r = replay(p.games.map((g, x) => gameInput(g.side, base[x]!)));
    const near = Math.max(r.fastMax / D.fast.one, r.runMax / D.levels.review);
    const h = rowOf(p, "honest at random", true, mine, mine, seed);
    rows.push(h, { ...h, kind: `near ${near.toFixed(4)}` });
    [...PREPS, ...PLANTS].forEach((k, j) => {
      const with_ = drawn(plant(p, k, seed + 7919 * j), base, PREPS.includes(k));
      rows.push(rowOf(p, k.name, PREPS.includes(k), with_, with_, seed + j));
      if (k.name === "every move" || k.name === "30% of moves") rows.push(rowOf(p, `${k.name}, off while pooled`, false, with_, mine, seed + j));
    });
    for (const [j, k] of extra.entries()) {
      const with_ = drawn(k.moves(p, seed + 6007 * (j + 1)), base, false);
      rows.push(rowOf(p, k.name, false, with_, with_, seed + 50 + j), rowOf(p, `${k.name}, off while pooled`, false, with_, mine, seed + 50 + j));
    }
  }
  writeFileSync(CACHE + `life-${HALF}-${i}of${n}.json`, JSON.stringify(rows));
  console.log(`part ${i}: ${rows.length} rows`);
}

function tables(n: number): void {
  let rows = Array.from({ length: n }, (_, i) => JSON.parse(readFileSync(CACHE + `life-${HALF}-${i}of${n}.json`, "utf8")) as Row[]).flat();
  const near = rows.filter((r) => r.kind.startsWith("near ")).sort((a, b) => Number(b.kind.slice(5)) - Number(a.kind.slice(5)));
  rows = [...rows.filter((r) => !r.kind.startsWith("near ")), ...near.slice(0, Math.ceil(near.length / 5)).map((r) => ({ ...r, kind: "honest, the fifth nearest a review" }))];
  const kinds = [...new Set(rows.map((r) => r.kind))].sort((a, b) => Number(b.startsWith("honest")) - Number(a.startsWith("honest")));
  const of = (k: string) => rows.filter((r) => r.kind === k);
  const pct = (xs: (number | null)[], k: number) => Math.round((100 * xs.filter((x) => x !== null && x <= k).length) / xs.length);
  const mean = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
  const mid = (xs: (number | null)[]) => [...xs].map((x) => x ?? Infinity).sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
  const table = (title: string, names: string[], cell: (rs: Row[], name: string) => string) => {
    console.log(`\n${title}\n| rule | ${kinds.map((k) => `${k} (${of(k).length})`).join(" | ")} |\n|---|${kinds.map(() => "---|").join("")}`);
    for (const x of names) console.log(`| ${x} | ${kinds.map((k) => cell(of(k), x)).join(" | ")} |`);
  };
  table("(1) Out of one stay by 4 / 6 / 10 / 40 games, %", Object.keys(rows[0]!.out).filter((x) => new RegExp(process.env.LIFE_GRID ?? ".").test(x)), (rs, x) => [4, 6, 10, 40].map((k) => pct(rs.map((r) => r.out[x]!), k)).join("/"));
  table("(3) 100 games from the first pooling: helped games outside the pool, games inside, % to a person", Object.keys(LADDERS), (rs, x) => {
    const l = rs.map((r) => r.life[x]!);
    return `${mean(l.map((y) => y.helpedOut))} / ${mean(l.map((y) => y.inside))} / ${pct(l.map((y) => y.person), LIFE)}%`;
  });
  table("(4) Locked in one stay of 40 by 3 / 4 / 6 / 40 games, %, median", LOCKS.map(([x]) => x), (rs, x) => {
    const l = rs.map((r) => r.lock[x]!);
    const m = mid(l);
    return `${[3, 4, 6, 40].map((k) => pct(l, k)).join("/")} m${m === Infinity ? "–" : m}`;
  });
}
if (process.argv[1]?.endsWith("life-read.ts")) {
  if (process.argv[2] === "tables") tables(Number(process.argv[3] ?? 4));
  else await part(...((process.env.LIFE_SLOT ?? "0/1").split("/").map(Number) as [number, number]));
}
