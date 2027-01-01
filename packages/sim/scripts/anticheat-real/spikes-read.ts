/**
 * spikes.ts's games, read: how much evidence a game holds at best for each kind of cheater, how many games that means, and three simple
 * ideas beside version 1 at the same honest rate. Nothing here is live, and everybody here was used before: an idea that looks good
 * still has to meet fresh people once.
 *   OUT=<spikes.ts's folder> npx tsx packages/sim/scripts/anticheat-real/spikes-read.ts [ceiling | ideas | honest]
 * Careers: a person's own games drawn again and again. That makes somebody with one odd game in 12 look odd for life, so each honest
 * person's games are moved toward everybody's average by as much as 12 games can't tell (`steady`); RAW=1 leaves them as drawn.
 */
import { readFileSync, readdirSync } from "node:fs";
import { FAIRPLAY } from "@chessroyale/core";
import { rndOf } from "./release-options.ts";
import type { Career, Games, Kept } from "./spikes.ts";

const o = FAIRPLAY.duel.odds;
const OUT = process.env.OUT ?? "spikes-out";
const [CAREER, WINDOW] = [100, 40];
const AT = [5, 10, 20, 40];
const rows = <T>(part: string): T[] => readdirSync(OUT).filter((f) => new RegExp(`^${part}-\\d+\\.jsonl$`).test(f)).flatMap((f) => readFileSync(`${OUT}/${f}`, "utf8").split("\n").filter(Boolean)).map((l) => JSON.parse(l) as T);
const all = rows<Games>("games");
const rnd = rndOf(21);
const one = <T>(v: readonly T[]): T => v[Math.floor(rnd() * v.length)]!;
const mean = (v: readonly number[]) => v.reduce((t, x) => t + x, 0) / Math.max(1, v.length);
const at = (v: readonly number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]!;
const OWN = "their own moves";
const MAIN = ["spikes of 2 to 8, 4 games in 5", "spikes of 2 to 8, half the games", "the best move on 3 moves in 10"];
const ENGINES = ["Stockfish 19, full network", "Stockfish 16, phone"];
/** (spikes.ts keeps 12 tries of each of a cheater's games.) */
const TRIES = 12;
const planted = (g: Games) => !honestKinds.has(g.kind);
const honestKinds = new Set([OWN, "first 4 readable moves learned", "first 8 readable moves learned"]);
/** Cheaters only where there are 10 or more different games to draw from. */
const enough = new Set(all.filter((g) => planted(g) && g.games.length >= 10 * TRIES).map((g) => g.who));
const of = (engine: string, kind: string) => all.filter((g) => g.engine === engine && g.kind === kind && (!planted(g) || enough.has(g.who)));

// The best run's usual size grows with the moves a game has to find one in: an honest game's average, by the moves read (even people), a cut.
const honest = of("", OWN);
const usual = [0, 1, 2].map((c) => {
  const v = honest.filter((_, i) => i % 2 === 0).flatMap((p) => p.games.filter((g) => g.left[c]).map((g) => [Math.log(1 + g.left[c]!), g.run[c]!] as const));
  const [mx, my] = [mean(v.map((x) => x[0])), mean(v.map((x) => x[1]))];
  const b = mean(v.map((x) => (x[0] - mx) * (x[1] - my))) / mean(v.map((x) => (x[0] - mx) ** 2));
  return [b, my - b * mx] as const;
});
type Number1 = (g: Kept) => number;
/** The best run of the moves past the cut, less what an honest game's comes to and `more`. (A game with no move there says nothing.) */
const run = (c: number, more: number): Number1 => (g) => (g.left[c] ? g.run[c]! - (usual[c]![1] + usual[c]![0] * Math.log(1 + g.left[c]!)) - more : 0);

/** Each person's games as one number each, moved toward everybody's average by the share of their own average that is luck. */
function steady(people: readonly Games[], f: Number1): number[][] {
  const v = people.map((p) => p.games.map(f));
  if (process.env.RAW) return v;
  const means = v.map(mean);
  const middle = mean(means);
  const within = mean(v.map((x, i) => x.reduce((t, y) => t + (y - means[i]!) ** 2, 0) / Math.max(1, x.length - 1)));
  // (How much of an average is luck goes by the different games in it. One game's tries differ from each other less than two games do, so they're averaged first.)
  const luck = v.map((x, i) => within / (planted(people[i]!) ? x.length / TRIES : x.length));
  const between = Math.max(0, mean(means.map((m) => (m - middle) ** 2)) - mean(luck));
  return v.map((x, i) => { const s = Math.sqrt(between / (between + luck[i]! || 1)); return x.map((y) => y - (1 - s) * (means[i]! - middle)); });
}
/** The most any row of up to WINDOW games in a row adds up to, after each game. */
function best(v: readonly number[]): number[] {
  const upTo = [0];
  let top = -Infinity;
  return v.map((x, i) => { upTo.push(upTo[i]! + x); for (let k = Math.max(0, i + 1 - WINDOW); k <= i; k++) top = Math.max(top, upTo[i + 1]! - upTo[k]!); return top; });
}
/** Version 1's two-game rule on a career: how far past its nearest bar, after each game (both readings; no lift from results). */
function rule(games: readonly Kept[]): number[] {
  const read: Kept[] = [];
  let top = -Infinity;
  return games.map((g) => {
    if (g.n < o.minMoves) return top;
    read.push(g);
    [o.bars, o.mix.bars].forEach((bars, r) => bars.forEach((bar, i) => {
      const v = read.slice(-(i + 2));
      if (bar === null || v.length < i + 2 || !v.some((x) => x.nLate)) return;
      top = Math.max(top, Math.min(v.reduce((t, x) => t + x.all[r]!, 0) - bar, v.reduce((t, x) => t + x.late[r]!, 0) - o.late.least));
    }));
    return top;
  });
}
/** The value this share of careers passes: the top 2 in 100 carried on as an exponential. */
function barAt(tops: readonly number[], share: number): number {
  const s = [...tops].sort((a, b) => b - a);
  const k = Math.max(5, Math.round(s.length / 50));
  const q = s[k]!;
  return share >= k / s.length ? s[Math.round(share * s.length)]! : q + mean(s.slice(0, k).map((x) => x - q)) * Math.log(k / s.length / share);
}
const pc = (v: number) => `${(100 * v).toFixed(v && v < 0.0995 ? 1 : 0)}%`;
const DRAWS = Number(process.env.DRAWS ?? 20);
/** A person's careers: each one's highest, by the numbers asked for. */
const careers = (v: readonly number[][], draws = DRAWS) => v.map((games) => Array.from({ length: draws }, () => best(Array.from({ length: CAREER }, () => one(games))).at(-1)!));

type Story = "80" | "50" | "30";
const STORIES: [string, Story][] = [[MAIN[0]!, "80"], [MAIN[1]!, "50"], [MAIN[2]!, "30"], ["spikes of 2 to 4, 4 games in 5", "80"], ["spikes of 6 to 8, 4 games in 5", "80"]];
function ceiling(): void {
  const kept = new Map<string, { hv: number[][]; bars: number[] }>();
  const ranges: string[] = [];
  /** One set of bars a story (and engine, where it's known), from the same honest careers wherever it's used; and how far they move with other honest people. */
  const bar = (engine: string, name: string, f: Number1) => {
    const k = `${engine}|${name}`;
    const had = kept.get(k);
    if (had) return had;
    const hv = steady(of(engine, OWN), f);
    const tops = careers(hv);
    const again = Array.from({ length: 200 }, () => { const t = tops.map(() => one(tops)).flat(); return [barAt(t, 0.001), barAt(t, 0.004)]; });
    const r = (i: number) => { const v = again.map((x) => x[i]!); return `${at(v, 0.025).toFixed(1)} to ${at(v, 0.975).toFixed(1)}`; };
    const made = { hv, bars: [6.9, barAt(tops.flat(), 0.001), barAt(tops.flat(), 0.004)] };
    ranges.push(`| ${name.replace("|", ", story ")}${engine && `, ${engine}`} | ${hv.length} | ${made.bars[1]!.toFixed(1)} (${r(0)}) | ${made.bars[2]!.toFixed(1)} (${r(1)}) |`);
    return kept.set(k, made).get(k)!;
  };
  console.log(`How much a game holds (natural log; 6.9 is 1,000 to 1): the kind's true story against the person's, and the games until it's enough`);
  console.log(`"Known": the engine and its settings known, which nobody has. "Ours": the same story by our judge's numbers, as version 1 has them.`);
  console.log(`Three bars: 6.9 (Maia exactly right about the person, cheating from game 1), and 1 honest person in 1,000 and 4 in 1,000 over 100 games by real people's own games.\n`);
  console.log(`| Engine | They play | Read by | A game adds: mean (median, top tenth) | An honest game: mean | Bar at 1 / 4 in 1,000 | Games until half are past 6.9 | until half / 8 in 10 are past 1 in 1,000 | past 4 in 1,000 | Past 1 in 1,000 within ${AT.join(" / ")} |\n|---|---|---|---|---|---|---|---|---|---|`);
  for (const engine of ENGINES) for (const [kind, story] of STORIES) for (const name of ["known", "ours"] as const) {
    const f: Number1 = (g) => (name === "known" ? g[`k${story}`] : g[`j${story}`][0]!);
    const { hv, bars } = bar(name === "known" ? engine : "", `${name}|${story}`, f);
    const cheats = of(engine, kind);
    const cv = steady(cheats, f);
    const first = bars.map((bar, i) => cv.flatMap((v) => Array.from({ length: 10 }, () => {
      const draw = Array.from({ length: 200 }, () => one(v));
      if (i === 0) { let t = 0; const n = draw.findIndex((x) => (t += x) >= bar); return n < 0 ? 999 : n + 1; }
      const n = best(draw).findIndex((x) => x >= bar);
      return n < 0 ? 999 : n + 1;
    })));
    const games = (v: number[], q: number) => { const x = at(v, q); return x > 200 ? "over 200" : String(x); };
    const v = cheats.flatMap((p) => p.games.map(f));
    console.log(`| ${engine} | ${kind} | ${name} | ${mean(v).toFixed(2)} (${at(v, 0.5).toFixed(2)}, ${at(v, 0.9).toFixed(1)}) | ${mean(hv.flat()).toFixed(2)} | ${bars[1]!.toFixed(1)} / ${bars[2]!.toFixed(1)} | ${games(first[0]!, 0.5)} | ${games(first[1]!, 0.5)} / ${games(first[1]!, 0.8)} | ${games(first[2]!, 0.5)} / ${games(first[2]!, 0.8)} | ${AT.map((n) => pc(first[1]!.filter((x) => x <= n).length / first[1]!.length)).join(" / ")} |`);
  }
  console.log(`\nThe bars, with other honest people drawn (95% range)\n| Story | Honest people | 1 in 1,000 | 4 in 1,000 |\n|---|---|---|---|\n${ranges.join("\n")}`);
}

const CUT = ["every move", "past each game's first 4", "past each game's first 8"];
const IDEAS: [string, Number1][] = [0, 1, 2].flatMap((c): [string, Number1][] => [
  [`1. best run, summed: ${CUT[c]}`, run(c, 1)],
  [`2. light use, 3 in 10, summed: ${CUT[c]}`, (g) => g.j30[c]!],
  [`3. a run somewhere in 4 games of 5, summed: ${CUT[c]}`, (g) => g.j80[c]!],
]);
type Life = { rule: number[]; idea: number[][] };
/** One career: version 1's margin and each idea's highest after AT games, or after the whole career. */
function life(games: readonly Kept[], moved: readonly number[][], picks: readonly number[], when: readonly number[]): Life {
  const r = rule(picks.map((i) => games[i]!));
  return { rule: when.map((n) => r[n - 1]!), idea: moved.map((v) => { const b = best(picks.map((i) => v[i]!)); return when.map((n) => b[n - 1]!); }) };
}
function ideas(): void {
  const moved = IDEAS.map(([, f]) => steady(honest, f));
  const draw = (n: number, of: number) => Array.from({ length: n }, () => Math.floor(rnd() * of));
  const H = honest.map((p, i) => Array.from({ length: DRAWS }, () => life(p.games, moved.map((v) => v[i]!), draw(CAREER, p.games.length), [CAREER])));
  const cheats = MAIN.map((kind) => ENGINES.flatMap((e) => { const ps = of(e, kind); const mv = IDEAS.map(([, f]) => steady(ps, f)); return ps.map((p, j) => ({ who: p.who, lives: Array.from({ length: 6 }, () => life(p.games, mv.map((v) => v[j]!), draw(40, p.games.length), AT)) })); }));
  /** The rule's own honest rate on these people, and bars that share that rate out. */
  const rateOf = (h: typeof H) => mean(h.flat().map((x) => +(x.rule[0]! >= 0)));
  const bars = (h: typeof H, rate: number) => {
    const flat = h.flat();
    const r = flat.map((x) => x.rule[0]!);
    return { ruleHalf: barAt(r, rate / 2), rule: barAt(r, rate), idea: IDEAS.map((_, i) => { const v = flat.map((x) => x.idea[i]![0]!); return { half: barAt(v, rate / 2), full: barAt(v, rate) }; }) };
  };
  // (The rule's own rate on these careers is few careers of fewer people: 4 in 1,000, fairplay.md's number, is used for everybody.)
  const RATE = Number(process.env.RATE ?? 0.004);
  const now = bars(H, RATE);
  console.log(`${honest.length} honest people, ${DRAWS} careers of ${CAREER} games each. The two-game rule as it stands moves ${(1000 * rateOf(H)).toFixed(1)} in 1,000 of these careers (no lift from results). Every row below is set at ${1000 * RATE} in 1,000 by the same careers: the rule's bars move by ${now.rule.toFixed(1)} alone, by ${now.ruleHalf.toFixed(1)} where it shares the rate with an idea.`);
  const caught = (set: (typeof cheats)[number], bar: (x: Life, n: number) => boolean) => AT.map((_, n) => mean(set.flatMap((p) => p.lives.map((x) => +bar(x, n)))));
  // (The range: honest people and cheaters drawn again, and every bar set again.)
  const again = Array.from({ length: 200 }, () => { const h = H.map(() => one(H)); return { b: bars(h, RATE), c: cheats.map((set) => set.map(() => one(set))) }; });
  console.log(`\n| At ${1000 * RATE} in 1,000 | ${MAIN.map((k) => `${k}: within ${AT.join(" / ")} (within 20, 95% range)`).join(" | ")} |\n|---|${MAIN.map(() => "---|").join("")}`);
  const row = (name: string, hit: (b: typeof now) => (x: Life, n: number) => boolean) => {
    console.log(`| ${name} | ${MAIN.map((_, k) => {
      const v = again.map((a) => caught(a.c[k]!, hit(a.b))[2]!).sort((x, y) => x - y);
      return `${caught(cheats[k]!, hit(now)).map(pc).join(" / ")} (${pc(v[5]!)} to ${pc(v[194]!)})`;
    }).join(" | ")} |`);
  };
  row("the two-game rule's odds", (b) => (x, n) => x.rule[n]! >= b.rule);
  IDEAS.forEach(([name], i) => {
    row(`${name}, alone`, (b) => (x, n) => x.idea[i]![n]! >= b.idea[i]!.full);
    row(`${name}, beside the rule`, (b) => (x, n) => x.rule[n]! >= b.ruleHalf || x.idea[i]![n]! >= b.idea[i]!.half);
  });
  console.log(`\nWhat it does to honest people, per 1,000 over ${CAREER} games at those bars (each idea alone at its full bar)\n| Who | People | The rule | ${IDEAS.map((x) => x[0]).join(" | ")} |\n|---|---|---|${IDEAS.map(() => "---|").join("")}`);
  const groups = new Map<string, number[]>();
  honest.forEach((p, i) => { for (const k of new Set([p.set, ...p.kinds])) (groups.get(k) ?? groups.set(k, []).get(k)!).push(i); });
  const line = (name: string, h: typeof H) => console.log(`| ${name} | ${h.length} | ${[mean(h.flat().map((x) => +(x.rule[0]! >= now.rule))), ...IDEAS.map((_, i) => mean(h.flat().map((x) => +(x.idea[i]![0]! >= now.idea[i]!.full))))].map((v) => (1000 * v).toFixed(1)).join(" | ")} |`);
  line("everybody", H);
  for (const [k, v] of groups) if (v.length >= 8) line(k, v.map((i) => H[i]!));
  for (const n of [4, 8]) {
    const ps = of("", `first ${n} readable moves learned`);
    // (Moved by as much as the same person's own games are: what they learned stays in.)
    const h = ps.map((p) => { const i = honest.findIndex((x) => x.who === p.who); const m = IDEAS.map(([, f], j) => { const v = honest[i]!.games.map(f); const by = mean(moved[j]![i]!) - mean(v); return p.games.map((g) => f(g) + by); }); return Array.from({ length: 6 }, () => life(p.games, m, draw(CAREER, p.games.length), [CAREER])); });
    line(`the first ${n} readable moves learned, in every game`, h);
  }
}
/** The same careers read by version 1's every check, as it stands and with its two-game bars higher, and by the ideas. */
function beside(): void {
  const rs = rows<Career>("beside");
  const RATE = Number(process.env.RATE ?? 0.002);
  const moved = IDEAS.map(([, f]) => steady(honest, f));
  const index = new Map(honest.map((p, i) => [p.who, i]));
  const tops = IDEAS.map((_, i) => careers(moved[i]!));
  const mine = rs.filter((r) => r.kind === OWN);
  const people = [...new Set(mine.map((r) => r.who))];
  const own = people.map((who) => mine.filter((r) => r.who === who).map((r) => ({ now: r.now !== null, raised: r.raised !== null, idea: moved.map((v) => best(r.picks!.map((n) => v[index.get(who)!]![n]!)).at(-1)!) })));
  const per = (v: (typeof own)[number][], is: (x: (typeof own)[number][number]) => boolean) => 1000 * mean(v.flat().map((x) => +is(x)));
  const range = (is: (x: (typeof own)[number][number]) => boolean) => { const v = Array.from({ length: 300 }, () => per(own.map(() => one(own)), is)).sort((a, b) => a - b); return `${v[7]!.toFixed(1)} to ${v[292]!.toFixed(1)}`; };
  const bars = tops.map((v) => barAt(v.flat(), RATE));
  /** How far a cheater's games move toward everybody's average, as honest people's do. */
  const shift = new Map(MAIN.flatMap((kind) => ENGINES.flatMap((e) => { const ps = of(e, kind); const mv = IDEAS.map(([, f]) => steady(ps, f)); return ps.map((p, j) => [`${p.who}|${e}|${kind}`, IDEAS.map(([, f], i) => mv[i]![j]![0]! - f(p.games[0]!))] as const); })));
  const cheats = MAIN.map((kind) => { const v = rs.filter((r) => r.kind === kind && enough.has(r.who)); const who = [...new Set(v.map((r) => r.who))]; return who.map((w) => v.filter((r) => r.who === w).map((r) => ({ now: r.now ?? 999, raised: r.raised ?? 999, idea: IDEAS.map(([, f], i) => { const by = shift.get(`${r.who}|${r.engine}|${kind}`)![i]!; return best(r.games!.map((g) => f(g) + by)); }) }))); });
  type C = (typeof cheats)[number][number][number];
  const cell = (k: number, hit: (x: C, n: number) => boolean) => {
    const share = (v: C[][], n: number) => mean(v.flat().map((x) => +hit(x, n)));
    const again = Array.from({ length: 200 }, () => share(cheats[k]!.map(() => one(cheats[k]!)), 20)).sort((a, b) => a - b);
    return `${AT.map((n) => pc(share(cheats[k]!, n))).join(" / ")} (${pc(again[5]!)} to ${pc(again[194]!)})`;
  };
  console.log(`\nVersion 1 by every check, and the ideas beside it. An idea's bar: ${1000 * RATE} honest people in 1,000 over 100 games by itself. Range: cheaters drawn again, bars held.`);
  console.log(`| | Honest per 1,000 over 100 games (range) | ${MAIN.map((k) => `${k}: within ${AT.join(" / ")} (within 20, range)`).join(" | ")} |\n|---|---|${MAIN.map(() => "---|").join("")}`);
  const line = (name: string, h: (x: (typeof own)[number][number]) => boolean, c: (x: C, n: number) => boolean) => console.log(`| ${name} | ${per(own, h).toFixed(1)} (${range(h)}) | ${MAIN.map((_, k) => cell(k, c)).join(" | ")} |`);
  line("version 1 today", (x) => x.now, (x, n) => x.now <= n);
  line("version 1, its two-game bars 1.5 higher", (x) => x.raised, (x, n) => x.raised <= n);
  IDEAS.forEach(([name], i) => line(`version 1 today and ${name} (bar ${bars[i]!.toFixed(1)})`, (x) => x.now || x.idea[i]! >= bars[i]!, (x, n) => x.now <= n || x.idea[i]![n - 1]! >= bars[i]!));
  IDEAS.forEach(([name], i) => line(`its two-game bars 1.5 higher and ${name}`, (x) => x.raised || x.idea[i]! >= bars[i]!, (x, n) => x.raised <= n || x.idea[i]![n - 1]! >= bars[i]!));
  // The checks on the script: a person's moves put in the same places, at the same bars.
  console.log(`\nA person's moves put in the same places (an idea that fires here reads the putting in, not the engine): over each bar within 20 games\n| Put in | ${IDEAS.map((x) => x[0]).join(" | ")} |\n|---|${IDEAS.map(() => "---|").join("")}`);
  for (const kind of ["3 moves in 10 drawn as a person's (a check)", "spikes drawn as a person's (a check)"]) { const v = of("", kind); console.log(`| ${kind}, ${v.length} people | ${IDEAS.map(([, f], i) => pc(mean(v.flatMap((p) => { const g = p.games.map(f); return Array.from({ length: 10 }, () => +(best(Array.from({ length: 20 }, () => one(g))).at(-1)! >= bars[i]!)); })))).join(" | ")} |`); }
  console.log(`\nHonest people in their own games, in their real order (nothing drawn again): over each bar\n| People, games | ${IDEAS.map((x) => x[0]).join(" | ")} |\n|---|${IDEAS.map(() => "---|").join("")}`);
  console.log(`| ${honest.length}, ${honest.reduce((t, p) => t + p.games.length, 0)} | ${IDEAS.map(([, f], i) => { const t = honest.map((p) => best(p.games.map(f)).at(-1)!).sort((a, b) => b - a); return `${t.filter((x) => x >= bars[i]!).length} (bar ${bars[i]!.toFixed(1)}; highest ${t.slice(0, 3).map((x) => x.toFixed(1)).join(", ")})`; }).join(" | ")} |`);
}
/** The groups read too low, by version 1 and by light use past the first 8 beside it at a fixed bar (BAR): careers from spikes.ts with GROUPS, in CAREERS. */
function groups(): void {
  const bar = Number(process.env.BAR ?? 11.1);
  const light = IDEAS.findIndex(([n]) => n.startsWith("2.") && n.endsWith("first 8"));
  const moved = steady(honest, IDEAS[light]![1]);
  const rs = readdirSync(process.env.CAREERS!).filter((f) => f.startsWith("beside-")).flatMap((f) => readFileSync(`${process.env.CAREERS}/${f}`, "utf8").split("\n").filter(Boolean)).map((l) => JSON.parse(l) as Career);
  const by = new Map<string, Map<string, [boolean, boolean][]>>();
  for (const r of rs) {
    const v = moved[honest.findIndex((p) => p.who === r.who)]!;
    const hit: [boolean, boolean] = [r.now !== null, best(r.picks!.map((n) => v[n]!)).at(-1)! >= bar];
    for (const k of r.kinds) { const g = by.get(k) ?? by.set(k, new Map()).get(k)!; (g.get(r.who) ?? g.set(r.who, []).get(r.who)!).push(hit); }
  }
  console.log(`Light use's bar: ${bar}. Per 1,000 honest people over ${CAREER} games (range with others of the group drawn; people with any such career)\n| Group | People | Careers each | Version 1 today | The sum by itself | Either |\n|---|---|---|---|---|---|`);
  for (const [k, g] of by) if (g.size >= 8) {
    const people = [...g.values()];
    const cell = (f: (x: [boolean, boolean]) => boolean) => { const s = people.map((v) => mean(v.map((x) => +f(x)))); const t = Array.from({ length: 500 }, () => 1000 * mean(s.map(() => one(s)))).sort((a, b) => a - b); return `${(1000 * mean(s)).toFixed(1)} (${t[12]!.toFixed(0)} to ${t[487]!.toFixed(0)}; ${s.filter(Boolean).length})`; };
    console.log(`| ${k} | ${g.size} | ${people[0]!.length} | ${cell((x) => x[0])} | ${cell((x) => x[1])} | ${cell((x) => x[0] || x[1])} |`);
  }
}
const step = process.argv[2];
if (step === "groups") groups();
if (!step || step === "ceiling") ceiling();
if (!step || step === "ideas") ideas();
if (!step || step === "beside") beside();
