/**
 * Rush's balance: the small players against each other and against the computer, on every core at once. Writes tables to the screen.
 *   npx tsx packages/sim/scripts/rush-balance.ts <ways|pieces|spam|levels|decks|reader|stops|line> [battles a pair, 60] [bar.perStep=20 pieces.rook.hp=250 ... to try numbers]
 */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { RUSH } from "@chessroyale/core";
import type { Result, Who } from "../src/rush/battles.ts";
import { ALL_PIECES, beginner, likes, only, reads, WAYS, without, type Way } from "../src/rush/ways.ts";

export interface Job { a: Who; c: Who; seeds: [number, number] }

/** Tries numbers: "pieces.rook.hp=250". Before the rules load, since the cards' prices are worked out from them as they do. */
function tryNumbers(args: readonly string[]): void {
  for (const [path, value] of args.map((a) => a.split("=") as [string, string])) {
    // "costs=0.7": every piece's notch at so much of its price.
    if (path === "costs") {
      for (const p of Object.values(RUSH.pieces) as { notchCost: number }[]) p.notchCost = Math.round(p.notchCost * Number(value));
      continue;
    }
    const keys = path.split(".");
    const last = keys.pop()!;
    const at = keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], RUSH) as Record<string, number>;
    if (!(last in at)) throw new Error(`no such setting: ${path}`);
    // (A list: "levelSteps=900,2100".)
    (at as Record<string, unknown>)[last] = value.includes(",") ? value.split(",").map(Number) : Number(value);
  }
}

const tries = process.argv.slice(2).filter((a) => a.includes("="));
tryNumbers(tries);

if (process.send) {
  const { battle } = await import("../src/rush/battles.ts");
  process.on("message", (m: { i: number; job: Job }) => {
    const out: Result[] = [];
    for (let s = m.job.seeds[0]; s < m.job.seeds[1]; s++) {
      // Every seed is played from both ends of the board, with the first of the pair counted as side 0.
      const r = s % 2 ? battle(m.job.a, m.job.c, s) : flip(battle(m.job.c, m.job.a, s));
      out.push(r);
    }
    process.send!({ i: m.i, out });
  });
}

function flip(r: Result): Result {
  const two = <T>([x, y]: [T, T]): [T, T] => [y, x];
  return { ...r, winner: r.winner === null ? null : r.winner === 0 ? 1 : 0, points: two(r.points), behind: two(r.behind), lead1: -r.lead1, full: two(r.full), cardBar: two(r.cardBar), cards: two(r.cards), parts: two(r.parts) };
}

/** Battles given to a core at once: few, since a reader's take seconds. */
const PART = 4;

async function run(jobs: readonly Job[]): Promise<Result[][]> {
  const cut = jobs.flatMap((j, at) => Array.from({ length: Math.ceil((j.seeds[1] - j.seeds[0]) / PART) }, (_, k) => ({ at, job: { ...j, seeds: [j.seeds[0] + k * PART, Math.min(j.seeds[1], j.seeds[0] + k * PART + PART)] as [number, number] } })));
  const out: Result[][] = jobs.map(() => []);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(cut.length, availableParallelism()) }, () => new Promise<void>((done, fail) => {
    const child = fork(new URL(import.meta.url).pathname, tries, { execArgv: process.execArgv });
    const give = (): void => {
      if (next >= cut.length) return void child.disconnect();
      child.send({ i: next, job: cut[next++]!.job });
    };
    child.on("message", (m: { i: number; out: Result[] }) => { out[cut[m.i]!.at]!.push(...m.out); give(); });
    child.on("exit", (code) => (code ? fail(new Error(`a part stopped with ${code}`)) : done()));
    give();
  })));
  return out;
}

const pct = (n: number, of: number): string => (of ? `${Math.round((100 * n) / of)}%` : "-");
const wins = (rs: readonly Result[]): number => rs.reduce((n, r) => n + (r.winner === 0 ? 1 : r.winner === null ? 0.5 : 0), 0);
const mean = (xs: readonly number[]): number => xs.reduce((n, x) => n + x, 0) / Math.max(1, xs.length);
const at = (xs: readonly number[], q: number): number => [...xs].sort((p, r) => p - r)[Math.min(xs.length - 1, Math.floor(q * xs.length))]!;

/** Length, leads and comebacks over a set of battles. */
function shape(rs: readonly Result[]): string {
  const mins = rs.map((r) => r.minutes);
  // Once for each side that was ever 8 or more behind: did it still win?
  const down = rs.flatMap((r) => ([0, 1] as const).filter((s) => r.behind[s] >= 8).map((s) => r.winner === s));
  return `minutes ${at(mins, 0.1).toFixed(1)} / ${at(mins, 0.5).toFixed(1)} / ${at(mins, 0.9).toFixed(1)}, by the whistle ${pct(rs.filter((r) => r.why === "time").length, rs.length)}, 3 to 4 min ${pct(mins.filter((m) => m >= 3 && m <= 4).length, rs.length)}, `
    + `lead changes ${mean(rs.map((r) => r.leads)).toFixed(1)} (none in ${pct(rs.filter((r) => r.leads === 0).length, rs.length)}), won from 8 behind ${pct(down.filter(Boolean).length, down.length)} of ${down.length}, `
    + `8 ahead at 1:00 ${pct(rs.filter((r) => Math.abs(r.lead1) >= 8).length, rs.length)}, bar full ${pct(mean(rs.map((r) => (r.full[0] + r.full[1]) / 2 / (r.minutes * 1200))), 1)}`;
}

function parts(rs: readonly Result[], sides: readonly (0 | 1)[]): void {
  const all: Record<string, { sent: number; across: number; home: number; faded: number; beaten: number; bar: number; for: number; against: number }> = {};
  for (const r of rs) for (const s of sides) for (const [k, p] of Object.entries(r.parts[s])) {
    const t = (all[k.startsWith("hero:") ? "heroes" : k] ??= { sent: 0, across: 0, home: 0, faded: 0, beaten: 0, bar: 0, for: 0, against: 0 });
    for (const f of Object.keys(t) as (keyof typeof t)[]) t[f] += p[f];
  }
  const n = rs.length * sides.length;
  console.log("piece     sent a battle  across  home  beaten  faded  points for:against a battle  net points for 10 of the bar");
  for (const [k, p] of Object.entries(all).sort(([, x], [, y]) => y.sent - x.sent))
    console.log(k.padEnd(9), (p.sent / n).toFixed(1).padStart(9), pct(p.across, p.sent).padStart(11), pct(p.home, p.sent).padStart(5), pct(p.beaten, p.sent).padStart(7), pct(p.faded, p.sent).padStart(6),
      `${(p.for / n).toFixed(1)}:${(p.against / n).toFixed(1)}`.padStart(16), (p.bar ? ((p.for - p.against) * 10000) / p.bar : NaN).toFixed(1).padStart(20));
}

/** Every one against every other. The row's share of wins. */
async function matrix(ways: readonly Way[], n: number): Promise<{ all: Result[]; share: number[][] }> {
  const jobs: Job[] = [];
  for (let i = 0; i < ways.length; i++) for (let j = i; j < ways.length; j++) jobs.push({ a: ways[i]!, c: ways[j]!, seeds: [1, 1 + n] });
  const out = await run(jobs);
  const share = ways.map(() => ways.map(() => 0));
  jobs.forEach((j, k) => {
    const [p, q] = [ways.indexOf(j.a as Way), ways.indexOf(j.c as Way)];
    const w = wins(out[k]!) / n;
    share[p]![q] = p === q ? 0.5 : w;
    share[q]![p] = p === q ? 0.5 : 1 - w;
  });
  const short = ways.map((w) => w.name.slice(0, 10).padStart(11));
  console.log("wins of the row  " + short.join("") + "     mean   worst");
  ways.forEach((w, i) => {
    const others = share[i]!.filter((_, j) => j !== i);
    console.log(w.name.padEnd(17) + share[i]!.map((s, j) => (i === j ? "·" : `${Math.round(s * 100)}`).padStart(11)).join("") + `${Math.round(mean(others) * 100)}`.padStart(9) + `${Math.round(Math.min(...others) * 100)}`.padStart(8));
  });
  return { all: out.flat(), share };
}

async function main(): Promise<void> {
  const what = process.argv[2] ?? "ways";
  const n = Number(process.argv.slice(3).find((a) => /^\d+$/.test(a)) ?? 60);
  if (tries.length) console.log("trying", tries.join(" "));
  const good = WAYS[0]!;
  switch (what) {
    case "ways": {
      const { all } = await matrix(WAYS, n);
      console.log("\n" + shape(all));
      const same = await run([{ a: good, c: good, seeds: [1001, 1001 + n * 4] }]);
      console.log("good v good: " + shape(same[0]!) + "\n");
      parts(same[0]!, [0, 1]);
      return;
    }
    case "pieces": {
      const jobs = ALL_PIECES.flatMap((p): Job[] => [{ a: likes(p), c: good, seeds: [1, 1 + n] }, { a: without(p), c: good, seeds: [1, 1 + n] }]);
      const out = await run(jobs);
      console.log("piece     mostly it: wins   never it: wins  (against a good player; 50% is even)");
      ALL_PIECES.forEach((p, i) => console.log(p.padEnd(9), pct(wins(out[2 * i]!), n).padStart(14), pct(wins(out[2 * i + 1]!), n).padStart(16)));
      return;
    }
    case "spam": {
      const same = await run([{ a: "normal", c: "normal", seeds: [2001, 2001 + n * 3] }]);
      console.log("computer normal v itself: " + shape(same[0]!));
      parts(same[0]!, [0, 1]);
      const against: Who[] = [good, "normal", "easy"];
      const jobs = ALL_PIECES.flatMap((p): Job[] => against.map((c) => ({ a: only(p), c, seeds: [1, 1 + n] })));
      const out = await run(jobs);
      console.log("only one piece, wins against: good, computer normal, computer easy");
      ALL_PIECES.forEach((p, i) => console.log(p.padEnd(9), ...against.map((_, k) => pct(wins(out[3 * i + k]!), n).padStart(8))));
      return;
    }
    case "levels": {
      const jobs: Job[] = [beginner, good, { ...good, name: "no cards", cards: "none" }].flatMap((a) => (["easy", "normal", "hard"] as const).map((c): Job => ({ a: a as Way, c, seeds: [1, 1 + n] })));
      const out = await run(jobs);
      jobs.forEach((j, i) => console.log(`${(j.a as Way).name.padEnd(9)} v ${String(j.c).padEnd(7)} wins ${pct(wins(out[i]!), n).padStart(4)}   ${shape(out[i]!)}`));
      return;
    }
    case "reader": {
      const jobs: Job[] = [reads, { ...good, name: "no cards", cards: "none" as const }, WAYS[3]!].map((c) => ({ a: reads, c, seeds: [1, 1 + n] }));
      const out = await run(jobs);
      jobs.forEach((j, i) => console.log(`reader v ${(j.c as Way).name.padEnd(9)} wins ${pct(wins(out[i]!), n).padStart(4)}   ${shape(out[i]!)}`));
      console.log("reader v reader:");
      parts(out[0]!, [0, 1]);
      return;
    }
    case "stops": {
      const { stops } = await import("../src/rush/stops.ts");
      for (const spare of [0, 1, 3]) {
      const [soon, late] = [stops(12, spare), stops(60, spare)];
      console.log(`\nsent with ${spare} notches to spare\npiece          price   least that stops it: answered 0.6 s after      3 s after`);
      soon.forEach((a, i) => {
        const cell = (x: typeof a): string => (x.answer ? `${x.answer} ${x.cost} (${Math.round((100 * x.cost) / x.price)}%)` : "nothing alone").padStart(24);
        console.log(a.piece.padEnd(9), String(a.price).padStart(14), " ".repeat(12), cell(a), cell(late[i]!));
      });
      }
      return;
    }
    case "line": {
      // A few numbers for one set of settings, to try many sets.
      const jobs: Job[] = [{ a: good, c: good, seeds: [1, 1 + 2 * n] }, { a: good, c: "hard", seeds: [1, 1 + n] }, { a: beginner, c: beginner, seeds: [1, 1 + n] }, { a: beginner, c: "easy", seeds: [1, 1 + n] }, { a: beginner, c: "normal", seeds: [1, 1 + n] }];
      const out = await run(jobs);
      console.log("                    wins  minutes (a tenth, half, nine tenths)  whistle  3-4 min  leads change  won from 8 behind  8 ahead at 1:00");
      jobs.forEach((j, i) => {
        const rs = out[i]!;
        const mins = rs.map((r) => r.minutes);
        const down = rs.flatMap((r) => ([0, 1] as const).filter((s) => r.behind[s] >= 8).map((s) => r.winner === s));
        console.log(`${(j.a as Way).name} v ${typeof j.c === "string" ? j.c : j.c.name}`.padEnd(19), pct(wins(rs), rs.length).padStart(4), `${at(mins, 0.1).toFixed(1)} / ${at(mins, 0.5).toFixed(1)} / ${at(mins, 0.9).toFixed(1)}`.padStart(18),
          pct(rs.filter((r) => r.why === "time").length, rs.length).padStart(27), pct(mins.filter((m) => m >= 3 && m <= 4).length, rs.length).padStart(8), mean(rs.map((r) => r.leads)).toFixed(1).padStart(13), pct(down.filter(Boolean).length, down.length).padStart(18), pct(rs.filter((r) => Math.abs(r.lead1) >= 8).length, rs.length).padStart(16));
      });
      return;
    }
    case "decks": {
      const decks = [undefined, "heroes", "actions", "upgrades", "stop", "low"] as const;
      await matrix([...decks.map((deck): Way => ({ ...good, name: deck ?? "ready-made", ...(deck ? { deck } : {}) })), { ...good, name: "none", cards: "none" }], n);
      return;
    }
  }
}

if (!process.send) await main();
