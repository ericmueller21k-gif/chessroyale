/**
 * Rush's champions between the small players (packages/sim/src/rush/), on every core at once (docs/areas/rush.md, "Champions"):
 *   npx tsx packages/sim/scripts/rush-champions.ts worth [battles a champion, 200]   a deck with two of him in place of its own two nearest in cost, against the same deck without him: two good players
 *   npx tsx packages/sim/scripts/rush-champions.ts lives [battles, 300]              how long each one stays out against a good player who goes for him, his ults, and what a stay of his does to the score
 *   npx tsx packages/sim/scripts/rush-champions.ts decks [battles a pair, 200]       the four ready-made decks against each other: two good players
 *   npx tsx packages/sim/scripts/rush-champions.ts quiet [battles, 200]              the longest stretch without a point, a good player against the computer
 *   npx tsx packages/sim/scripts/rush-champions.ts taps [battles, 40]                someone who only taps, at 1.2, 3 and 4.5 seconds, and the 4.5-second beginner
 * `of=sawyer,bigboy`: only these. `sawyer.ult.fills=200 bigboy.hp=90 champs.speed=30`: tries numbers. `deck1=dash,dash,…`: tries a ready-made deck.
 * SHIFT=100000: other battles than the ones the numbers were set with.
 */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { RUSH } from "@chessroyale/core";
import { championDeck, championDef, CHAMPIONS, type ChampionId } from "@chessroyale/chess/rush";
import { battle, type Who } from "../src/rush/battles.ts";
import { STEPS } from "../src/rush/tapper.ts";
import { beginner, tappers, WAYS, type Way } from "../src/rush/ways.ts";

const args = process.argv.slice(2);
const mode = args[0] ?? "worth";
const given = args.slice(1).find((a) => /^\d+$/.test(a));
const of = args.find((a) => a.startsWith("of="))?.slice(3).split(",");
const SHIFT = Number(process.env.SHIFT ?? 0);

const decks = [0, 1, 2, 3].map((i) => championDeck(i));
for (const [path, value] of args.filter((a) => a.includes("=") && !a.startsWith("of=")).map((a) => a.split("=") as [string, string])) {
  if (/^deck\d$/.test(path)) {
    decks[Number(path[4])] = value.split(",").map((id) => championDef(id).id);
    continue;
  }
  const [whose, ...keys] = path.split(".");
  const last = keys.pop()!;
  const at = keys.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], whose === "champs" ? RUSH.champs : championDef(whose!)) as Record<string, unknown>;
  if (!at || !(last in at || ["hp", "wide"].includes(last))) throw new Error(`no such number: ${path}`);
  at[last] = JSON.parse(value);
}

const good = WAYS[0]!;
/** One who goes for a champion twice as often as the good player does. */
const hunter: Way = { ...good, name: "goes for him", hunts: 60 };

interface Job { a: Who; c: Who; champs?: [ChampionId[], ChampionId[]]; seed: number }
interface Stay { champ: ChampionId; side: 0 | 1; steps: number; beaten: boolean; ults: number; swing: number }
interface Out { winner: 0 | 1 | null; why: string; minutes: number; lead: number; lead1: number; quiet: number; stays: Stay[]; played: [ChampionId[], ChampionId[]]; lost: [all: number, champs: number] }

function play({ a, c, champs, seed }: Job): Out {
  const out: Stay[] = [];
  const now = new Map<number, Stay & { from: number }>();
  const played: Out["played"] = [[], []];
  const lost: Out["lost"] = [0, 0];
  /** The step a champion last did something to a piece. */
  const reached = new Map<number, number>();
  let [last, quiet] = [0, 0];
  const r = battle(a, c, seed, 15000, {
    ...(champs && { champs }),
    watch: (b, events) => {
      const lead = b.sides[0].points - b.sides[1].points;
      for (const e of events) {
        if (e.e === "crossed") last = b.tick;
        else if (e.e === "part" || e.e === "shotHit") for (const id of e.units) reached.set(id, b.tick);
        else if (e.e === "fieldHit") reached.set(e.unit, b.tick);
        else if (e.e === "champIn") {
          now.set(e.id, { champ: e.champ, side: e.side, steps: 0, beaten: false, ults: 0, swing: 0, from: lead });
          played[e.side].push(e.champ);
        } else if (e.e === "ult") now.get(e.id)!.ults++;
        else if (e.e === "champGone") Object.assign(now.get(e.id)!, { beaten: true });
      }
      // (A piece a champion held, marked or hurt in the last second and a half is his, and one he turned in this step.)
      for (const e of events) {
        if (e.e !== "turned" && !(e.e === "gone" && (e.why === "beaten" || e.why === "zapped"))) continue;
        lost[0]++;
        if (b.tick - (reached.get(e.unit) ?? -99) <= (e.e === "turned" ? 0 : 30)) lost[1]++;
      }
      quiet = Math.max(quiet, b.tick - last);
      for (const [id, s] of now) {
        s.steps++;
        if (!s.beaten && !b.over) continue;
        const { from, ...stay } = s;
        out.push({ ...stay, swing: (lead - from) * (s.side ? -1 : 1) });
        now.delete(id);
      }
    },
  });
  return { winner: r.winner, why: r.why, minutes: r.minutes, lead: r.points[0] - r.points[1], lead1: r.lead1, quiet: quiet / STEPS, stays: out, played, lost };
}

if (process.send) process.on("message", (m: { i: number; jobs: Job[] }) => process.send!({ i: m.i, out: m.jobs.map(play) }));

/** Plays them all, a few to a core at a time, and gives them back in order. */
async function run(jobs: readonly Job[]): Promise<Out[]> {
  const PART = 4;
  const out: Out[] = Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise<void>((done, fail) => {
    const child = fork(new URL(import.meta.url).pathname, args, { execArgv: process.execArgv });
    const give = (): void => {
      if (next >= jobs.length) return void child.disconnect();
      child.send({ i: next, jobs: jobs.slice(next, next + PART).map((j) => ({ ...j, seed: j.seed + SHIFT })) });
      next += PART;
    };
    child.on("message", (m: { i: number; out: Out[] }) => { m.out.forEach((o, k) => (out[m.i + k] = o)); give(); });
    child.on("exit", (code) => (code ? fail(new Error(`a part stopped with ${code}`)) : done()));
    give();
  })));
  return out;
}

const pct = (n: number, all: number): string => (all ? `${Math.round((100 * n) / all)}%` : "-").padStart(5);
const mean = (xs: readonly number[]): number => xs.reduce((n, x) => n + x, 0) / Math.max(1, xs.length);
const at = (xs: readonly number[], q: number): number => [...xs].sort((p, r) => p - r)[Math.min(xs.length - 1, Math.floor(q * xs.length))] ?? NaN;
const won = (o: Out, side: 0 | 1): number => (o.winner === null ? 0.5 : o.winner === side ? 1 : 0);

const cost = (id: ChampionId): number => championDef(id).cost;
/** The ready-made deck without him, filled up again to ten with those nearest in cost to him that it hasn't got. */
function without(id: ChampionId, i: number): ChampionId[] {
  const deck = decks[i]!.filter((c) => c !== id);
  const rest = CHAMPIONS.map((c) => c.id).filter((c) => c !== id && !deck.includes(c)).sort((p, q) => Math.abs(cost(p) - cost(id)) - Math.abs(cost(q) - cost(id)));
  return [...deck, ...rest.slice(0, 10 - deck.length)];
}
/** Two of him in place of the two nearest in cost. */
function withTwo(id: ChampionId, deck: readonly ChampionId[]): ChampionId[] {
  const near = [...deck].sort((p, q) => Math.abs(cost(p) - cost(id)) - Math.abs(cost(q) - cost(id)));
  return [id, id, ...near.slice(2)];
}
/** Mixed by the seed: a deck is played in its order. */
function shuffled(deck: readonly ChampionId[], seed: number): ChampionId[] {
  let n = (seed * 2654435761) >>> 0;
  const from = [...deck];
  return deck.map(() => {
    n = (Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return from.splice((n >>> 8) % from.length, 1)[0]!;
  });
}

async function main(): Promise<void> {
  const chosen = CHAMPIONS.filter((c) => !of || of.includes(c.id));
  if (mode === "worth") {
    const n = Number(given ?? 200);
    const jobs = chosen.flatMap((c) => Array.from({ length: n }, (_, i): Job => {
      const deck = without(c.id, (i >> 1) % 4);
      const seed = 7001 + (i >> 1);
      const [his, theirs] = [shuffled(withTwo(c.id, deck), seed * 2), shuffled(deck, seed * 2 + 1)];
      return { a: good, c: good, champs: i % 2 ? [theirs, his] : [his, theirs], seed };
    }));
    const out = await run(jobs);
    console.log("cost champion        wins   by (points)  played");
    chosen.forEach((c, k) => {
      const rs = out.slice(k * n, k * n + n).map((o, i) => ({ w: won(o, (i % 2) as 0 | 1), by: o.lead * (i % 2 ? -1 : 1), in: o.played[i % 2]!.filter((x) => x === c.id).length }));
      console.log(`${c.cost}    ${c.name.padEnd(14)}${pct(rs.reduce((s, r) => s + r.w, 0), n)}   ${mean(rs.map((r) => r.by)).toFixed(1).padStart(6)}   ${mean(rs.map((r) => r.in)).toFixed(1).padStart(6)}`);
    });
  } else if (mode === "lives") {
    const n = Number(given ?? 300);
    for (const them of [good, hunter]) {
      // (The one who brings them is the good player, with decks of everyone in turn.)
      const all = CHAMPIONS.map((c) => c.id);
      const out = await run(Array.from({ length: n }, (_, i): Job => ({ a: good, c: them, champs: [shuffled(all, i * 2 + 1).slice(0, 10), shuffled(all, i * 2 + 2).slice(0, 10)], seed: 3001 + i })));
      const stays = out.flatMap((o) => o.stays).filter((s) => s.side === 0);
      console.log(`\nagainst ${them.name}: ${(mean(out.map((o) => o.played[0].length))).toFixed(1)} champions a battle, median ${at(out.map((o) => o.minutes), 0.5).toFixed(1)} min,${pct(out.filter((o) => o.why === "time").length, n)} to the whistle, wins${pct(out.reduce((s, o) => s + won(o, 0), 0), n)}, champions' share of what's beaten or turned${pct(out.reduce((s, o) => s + o.lost[1], 0), out.reduce((s, o) => s + o.lost[0], 0))}`);
      console.log("cost champion         out   stays: half  nine in ten  over 40 s  beaten  ults   the score moves by: mean  a tenth over");
      for (const c of chosen) {
        const his = stays.filter((s) => s.champ === c.id);
        const secs = his.map((s) => s.steps / STEPS);
        console.log(`${c.cost}    ${c.name.padEnd(14)}${String(his.length).padStart(6)}${at(secs, 0.5).toFixed(0).padStart(13)}${at(secs, 0.9).toFixed(0).padStart(13)}${pct(secs.filter((x) => x > 40).length, his.length).padStart(11)}${pct(his.filter((s) => s.beaten).length, his.length).padStart(8)}${mean(his.map((s) => s.ults)).toFixed(1).padStart(6)}${mean(his.map((s) => s.swing)).toFixed(1).padStart(26)}${at(his.map((s) => s.swing), 0.9).toFixed(0).padStart(14)}`);
      }
    }
  } else if (mode === "decks") {
    const n = Number(given ?? 200);
    const pairs = [0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].filter((j) => j > i).map((j) => [i, j] as const));
    const out = await run(pairs.flatMap(([i, j]) => Array.from({ length: n }, (_, k): Job => {
      const seed = 5001 + (k >> 1);
      const two = [shuffled(decks[i]!, seed * 2), shuffled(decks[j]!, seed * 2 + 1)] as const;
      return { a: good, c: good, champs: k % 2 ? [two[1], two[0]] : [two[0], two[1]], seed };
    })));
    const share = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
    pairs.forEach(([i, j], p) => {
      const w = out.slice(p * n, p * n + n).reduce((s, o, k) => s + won(o, (k % 2) as 0 | 1), 0);
      [share[i]![j], share[j]![i]] = [w, n - w];
    });
    console.log("deck   against 0     1     2     3    all");
    share.forEach((row, i) => console.log(`${i}         ${row.map((w, j) => (i === j ? "    ·" : pct(w, n))).join(" ")}  ${pct(row.reduce((s, w) => s + w, 0), 3 * n)}   ${decks[i]!.join(" ")}`));
  } else if (mode === "quiet") {
    const n = Number(given ?? 200);
    const against: Who[] = ["easy", "normal", "hard", good];
    const out = await run(against.flatMap((c) => Array.from({ length: n }, (_, i): Job => ({ a: good, c, seed: 1 + i }))));
    console.log("a good player against    the longest stretch without a point: middle  one in ten is over  over 2 min   wins  minutes  whistle");
    against.forEach((c, k) => {
      const rs = out.slice(k * n, k * n + n);
      const q = rs.map((o) => o.quiet);
      console.log(`${(typeof c === "string" ? c : c.name).padEnd(24)}${at(q, 0.5).toFixed(0).padStart(45)}${at(q, 0.9).toFixed(0).padStart(20)}${pct(q.filter((x) => x > 120).length, n).padStart(12)}${pct(rs.reduce((s, o) => s + won(o, 0), 0), n).padStart(7)}${at(rs.map((o) => o.minutes), 0.5).toFixed(1).padStart(9)}${pct(rs.filter((o) => o.why === "time").length, n).padStart(9)}`);
    });
  } else if (mode === "taps") {
    const n = Number(given ?? 40);
    const skills = ["easy", "normal", "hard"] as const;
    const ways = [1.2, 3, 4.5].map((every) => ({ name: `taps every ${every} s`, all: tappers(every) }));
    const rows = [...ways, { name: "beginner, 4.5 s", all: [beginner(4.5)] }];
    for (const { name, all } of rows) {
      const each = all.length === 1 ? n * 5 : n;
      const out = await run(skills.flatMap((c) => all.flatMap((a) => Array.from({ length: each }, (_, i): Job => ({ a, c, seed: 1 + i })))));
      console.log(name.padEnd(20) + skills.map((c, k) => {
        const rs = out.slice(k * all.length * each, (k + 1) * all.length * each);
        const by = all.map((_, w) => pct(rs.slice(w * each, w * each + each).filter((o) => o.winner === 0).length, each).trim());
        return `${c}${pct(rs.filter((o) => o.winner === 0).length, rs.length)}${all.length > 1 ? ` (${by.join(" ")})` : `, ${at(rs.map((o) => o.lead1), 0.5)} at 1:00`}`;
      }).join("   "));
    }
  } else throw new Error(`no such table: ${mode}`);
}

if (!process.send) await main();
