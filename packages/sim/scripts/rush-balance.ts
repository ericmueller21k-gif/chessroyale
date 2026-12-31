/**
 * Rush's balance: the small players against each other and against the computer, on every core at once. Writes tables to the screen.
 *   npx tsx packages/sim/scripts/rush-balance.ts <ways|pieces|mains|gg|spam|levels|decks|effects|reader|stops|line|attack|field|parts|search> [battles a pair, 60] [bar.perStep=20 pieces.rook.hp=250 ... to try numbers]
 */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { RUSH } from "@chessroyale/core";
import type { Result, Who } from "../src/rush/battles.ts";
import { ALL_PIECES, beginner, fits, likes, only, reads, WAYS, without, type Way } from "../src/rush/ways.ts";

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

const tries = process.argv.slice(2).filter((a) => a.includes("=") && !a.startsWith("of="));
/** "of=queen,broker": only these pieces. */
const of = process.argv.find((a) => a.startsWith("of="))?.slice(3).split(",");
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

/** SHIFT=100000: other battles than the ones the numbers were tuned on. */
const SHIFT = Number(process.env.SHIFT ?? 0);
/** Battles given to a core at once: few, since a reader's take seconds. */
const PART = 4;

async function run(all: readonly Job[]): Promise<Result[][]> {
  const jobs = all.map((j): Job => ({ ...j, seeds: [j.seeds[0] + SHIFT, j.seeds[1] + SHIFT] }));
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
      const ps = ALL_PIECES.filter((p) => !of || of.includes(p));
      const jobs = ps.flatMap((p): Job[] => [{ a: likes(p), c: good, seeds: [1, 1 + n] }, { a: without(p), c: good, seeds: [1, 1 + n] }]);
      const out = await run(jobs);
      console.log("piece     mostly it: wins   never it: wins  (against a good player; 50% is even)");
      ps.forEach((p, i) => console.log(p.padEnd(9), pct(wins(out[2 * i]!), n).padStart(14), pct(wins(out[2 * i + 1]!), n).padStart(16)));
      return;
    }
    case "gg": {
      // Two good players, twice as many battles.
      const [rs] = await run([{ a: good, c: good, seeds: [1, 1 + 2 * n] }]);
      console.log("good v good: " + shape(rs!));
      return;
    }
    case "heroes": {
      const h = WAYS.find((w) => w.name === "heroes")!;
      const rest = WAYS.filter((w) => ["good", "one, answers", "spread, ans.", "defends", "many cards"].includes(w.name));
      const out = await run([...rest.map((c): Job => ({ a: h, c, seeds: [1, 1 + n] })), { a: { ...good, deck: "heroes" }, c: good, seeds: [1, 1 + 2 * n] }]);
      console.log("saves for heroes, v " + rest.map((c, i) => `${c.name} ${pct(wins(out[i]!), n)}`).join(", ") + `; good with a deck of them v good ${pct(wins(out.at(-1)!), 2 * n)}`);
      return;
    }
    case "one": {
      const one = WAYS.find((w) => w.name === "one, answers")!;
      const rest = WAYS.filter((w) => ["good", "spread, ans.", "defends", "many cards"].includes(w.name));
      const out = await run(rest.map((c): Job => ({ a: one, c, seeds: [1, 1 + n] })));
      console.log("one file, and it answers, v " + rest.map((c, i) => `${c.name} ${pct(wins(out[i]!), n)}`).join(", "));
      return;
    }
    case "mains": {
      // Why each piece wins or loses as a side's main one: what becomes of it, and what the good player does with the bar meanwhile.
      const ps = ALL_PIECES.filter((p) => !of || of.includes(p));
      const out = await run(ps.map((p): Job => ({ a: likes(p), c: good, seeds: [1, 1 + n] })));
      console.log("mostly it  wins  points      minutes  whistle  sent  bar each  across  home  beaten  faded  net for 10 of the bar  bar full: its, the other's");
      ps.forEach((p, i) => {
        const rs = out[i]!;
        const t = rs.map((r) => r.parts[0][p]).filter((x) => x !== undefined);
        const sum = (f: keyof (typeof t)[number]): number => t.reduce((k, x) => k + x[f], 0);
        const sent = sum("sent");
        console.log(p.padEnd(9), pct(wins(rs), rs.length).padStart(5), `${mean(rs.map((r) => r.points[0])).toFixed(1)}:${mean(rs.map((r) => r.points[1])).toFixed(1)}`.padStart(11), at(rs.map((r) => r.minutes), 0.5).toFixed(1).padStart(8), pct(rs.filter((r) => r.why === "time").length, rs.length).padStart(8),
          (sent / rs.length).toFixed(1).padStart(5), (sum("bar") / Math.max(1, sent)).toFixed(0).padStart(9), pct(sum("across"), sent).padStart(7), pct(sum("home"), sent).padStart(5), pct(sum("beaten"), sent).padStart(7), pct(sum("faded"), sent).padStart(6),
          (((sum("for") - sum("against")) * 10000) / Math.max(1, sum("bar"))).toFixed(1).padStart(23), ...([0, 1] as const).map((k) => pct(mean(rs.map((r) => r.full[k] / (r.minutes * 1200))), 1).padStart(10)));
      });
      return;
    }
    case "spam": {
      const ps = ALL_PIECES.filter((p) => !of || of.includes(p));
      const same = await run([{ a: "normal", c: "normal", seeds: [2001, 2001 + n * 3] }]);
      console.log("computer normal v itself: " + shape(same[0]!));
      parts(same[0]!, [0, 1]);
      const against: Who[] = [good, "normal", "easy"];
      const jobs = ps.flatMap((p): Job[] => against.map((c) => ({ a: only(p), c, seeds: [1, 1 + n] })));
      const out = await run(jobs);
      console.log("only one piece, wins against: good, computer normal, computer easy");
      ps.forEach((p, i) => console.log(p.padEnd(9), ...against.map((_, k) => pct(wins(out[3 * i + k]!), n).padStart(8))));
      return;
    }
    case "levels": {
      const skills = ["easy", "normal", "hard"] as const;
      const jobs: Job[] = [...[beginner, good].flatMap((a) => skills.map((c): Job => ({ a, c, seeds: [1, 1 + n] }))), ...([["normal", "easy"], ["hard", "normal"]] as const).map(([a, c]): Job => ({ a, c, seeds: [1, 1 + n] })), ...skills.map((k): Job => ({ a: k, c: k, seeds: [1, 1 + n] }))];
      const out = await run(jobs);
      jobs.forEach((j, i) => {
        const rs = out[i]!;
        const name = (w: Who): string => (typeof w === "string" ? w : w.name);
        console.log(`${name(j.a)} v ${name(j.c)}`.padEnd(19), `wins ${pct(wins(rs), rs.length).padStart(4)}   half the battles over by ${at(rs.map((r) => r.minutes), 0.5).toFixed(1)}   8 ahead at 1:00 ${pct(rs.filter((r) => Math.abs(r.lead1) >= 8).length, rs.length)}`);
      });
      return;
    }
    case "reader": {
      const jobs: Job[] = [reads, { ...good, name: "no cards", cards: "none" as const }, WAYS.find((w) => w.name === "defends")!].map((c) => ({ a: reads, c, seeds: [1, 1 + n] }));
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
    case "attack": {
      // Is attacking worth it: three ways that hardly answer against two that do, what a stop costs, and how long the good ones take.
      const { stops } = await import("../src/rush/stops.ts");
      const way = (name: string): Way => WAYS.find((w) => w.name === name)!;
      const [rushes, holds] = [["one file", "spreads out", "one, answers", "spread, ans."].map(way), [way("defends"), good]];
      const jobs = rushes.flatMap((a) => holds.map((c): Job => ({ a, c, seeds: [1, 1 + n] })));
      const spams = (["pawn", "passer", "knight", "bishop", "king", "jester", "clock", "hand", "fork", "broker"] as const).flatMap((p) => ([good, "normal"] as const).map((c) => ({ p, c, seeds: [1, 1 + Math.ceil(n / 2)] as [number, number] })));
      const out = await run([...jobs, ...spams.map((x): Job => ({ a: only(x.p), c: x.c, seeds: x.seeds })), { a: good, c: good, seeds: [1, 1 + n] }]);
      const gg = out.at(-1)!;
      const worst = (c: Who): string => spams.map((x, i) => ({ ...x, w: wins(out[jobs.length + i]!) / Math.ceil(n / 2) })).filter((x) => x.c === c).sort((p, q) => q.w - p.w).slice(0, 3).map((x) => `${x.p} ${pct(x.w, 1)}`).join(", ");
      console.log(rushes.map((a, i) => `${a.name} ${pct(wins(out[2 * i]!), n)} v defends, ${pct(wins(out[2 * i + 1]!), n)} v good`).join(" | ")
        + ` | a stop costs ${pct(mean(stops(12, 1, 3).map((x) => Math.min(1, x.cost / x.price))), 1)} | good v good ${at(gg.map((r) => r.minutes), 0.5).toFixed(1)} min, whistle ${pct(gg.filter((r) => r.why === "time").length, n)}, points ${mean(gg.map((r) => r.points[0] + r.points[1])).toFixed(0)}\n   best with one piece alone: v good ${worst(good)}; v normal ${worst("normal")}`);
      return;
    }
    case "field": {
      // The ways that make sense, each against the others: nobody should be above half against all of them.
      await matrix(WAYS.filter((w) => !["one file", "spreads out", "attacks"].includes(w.name)), n);
      return;
    }
    case "parts": {
      // What each side of a rush does with its pieces.
      for (const a of [WAYS[1]!, WAYS[2]!]) {
        const [rs] = await run([{ a, c: WAYS.find((w) => w.name === "defends")!, seeds: [1, 1 + n] }]);
        console.log(`\n${a.name} v defends: ${mean(rs!.map((r) => r.points[0])).toFixed(0)} to ${mean(rs!.map((r) => r.points[1])).toFixed(0)}, half over by ${at(rs!.map((r) => r.minutes), 0.5).toFixed(1)}\n${a.name}:`);
        parts(rs!, [0]);
        console.log("defends:");
        parts(rs!, [1]);
      }
      return;
    }
    case "search": {
      // Looks for a way that beats the field: 40 at random, then the best few changed a little, three rounds. The last line is on fresh battles.
      const { dice } = await import("../src/rush/players.ts");
      const roll = dice(Number(process.env.SEED ?? 1));
      // ROLE=one: only ways that send everything up one file and hardly answer, against the two that hold.
      const rusher = process.env.ROLE === "one";
      const [defends, heroes] = ["defends", "heroes"].map((name) => WAYS.find((w) => w.name === name)!) as [Way, Way];
      const field: Who[] = rusher ? [good, defends] : [good, defends, heroes, "hard"];
      const role = (w: Way): Way => (rusher ? { ...w, where: "one", answer: Math.min(30, w.answer) } : w);
      const any = <T>(xs: readonly T[]): T => xs[roll(xs.length)]!;
      const random = (i: number): Way => ({ ...good, name: `r${i}`, where: any(["open", "open", "one", "spread", "any"] as const), keep: any([0, 1000, 2000, 4000, 7500]), answer: any([0, 30, 60, 95, 100]), answerFrom: any([1, 2, 3]), combos: any([0, 40, 80]), cards: any(["none", "sense", "all"] as const),
        attack: Object.fromEntries(ALL_PIECES.map((p) => [p, any([0, 0, 1, 3, 8])]).concat([[any(ALL_PIECES), 5]])) as Way["attack"] });
      const change = (w: Way, i: number): Way => {
        const r = random(i);
        const key = any(["where", "keep", "answer", "answerFrom", "combos", "cards", "attack", "attack", "attack"] as const);
        return { ...w, name: `r${i}`, ...(key === "attack" ? { attack: { ...w.attack, [any(ALL_PIECES)]: any([0, 1, 3, 8, 20]) } } : { [key]: r[key] }) };
      };
      const score = async (ways: readonly Way[], from: number, each: number): Promise<{ w: Way; s: number[] }[]> => {
        const out = await run(ways.flatMap((a) => field.map((c): Job => ({ a, c, seeds: [from, from + each] }))));
        return ways.map((w, i) => ({ w, s: field.map((_, k) => wins(out[i * field.length + k]!) / each) })).sort((p, q) => mean(q.s) - mean(p.s));
      };
      let top = await score(Array.from({ length: 40 }, (_, i) => role(random(i))), 1, 12);
      for (let round = 1; round <= 3; round++) top = await score([...top.slice(0, 6).map((t) => t.w), ...Array.from({ length: 24 }, (_, i) => role(change(top[i % 6]!.w, round * 100 + i)))], 1 + round * 1000, 16);
      console.log(`wins against ${field.map((f) => (typeof f === "string" ? f : f.name)).join(", ")}`);
      for (const { w, s } of await score(top.slice(0, 4).map((t) => t.w), 9001, n))
        console.log(s.map((x) => pct(x, 1).padStart(5)).join(""), `${w.where}, keep ${w.keep}, answer ${w.answer}% from ${w.answerFrom}, pairs ${w.combos}%, cards ${w.cards}: ${Object.entries(w.attack).filter(([, x]) => x).sort(([, x], [, y]) => y! - x!).map(([p, x]) => `${p} ${x}`).join(", ")}`);
      return;
    }
    case "effects": {
      const { CARDS } = await import("@chessroyale/chess/rush");
      const all = ["turn", "shove", "pull", "wall", "swap", "frozen", "stuck", "slowed", "burning", "damage", "zapSame", "unwind", "wind", "send", "bar", "draw"];
      const jobs = all.map((x): Job => ({ a: { ...good, name: x, deck: `do:${x}` }, c: good, seeds: [1, 1 + n] }));
      const out = await run(jobs);
      console.log("a deck of one effect's cards, wins against the ready-made decks");
      jobs.forEach((_, i) => console.log(`${all[i]!.padEnd(9)} ${String(CARDS.filter((c) => fits(`do:${all[i]!}`, c)).length).padStart(3)} cards   ${pct(wins(out[i]!), out[i]!.length)}`));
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
