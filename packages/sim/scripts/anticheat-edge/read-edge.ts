/**
 * The hardest honest people, step 5: every finished 1 v 1 reading on them, kind by kind. Prints totals only.
 *   - today's `duelLevel` after every game, and which of its checks spoke first;
 *   - the guard at 4: a review stands only when the moves past each game's first 4 judged ones say 20 to 1 by themselves;
 *   - `refit+move late` (from ply 24) and `refit+move after` (from the 5th judged move) at today's bars, frozen on other people (FITS);
 *   - the ideas lane's two Readers over all their games (hard moves; every move): over 3 is 20 to 1.
 *
 *   FITS=<frozen.json> npx tsx packages/sim/scripts/anticheat-edge/read-edge.ts <work dir> <dir of sealed files> [more dirs]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { duelLevel, duelMoveRatio, duelSecondRatio, duelSkip, mixtureFit, type DuelMove } from "@chessroyale/anticheat";
import { duelMove, gameInput, ranked, replaced } from "../anticheat-real/analyze.ts";
import { maiaChance, toUci, type Judged, type Side } from "../anticheat-real/judge.ts";
import { sealedFiles, unseal } from "../anticheat-real/seal.ts";
import { allEvidence, hardEvidence, moveRatio, nums, whichMove, type Fits } from "../anticheat-ideas/reading.ts";
import type { Ply } from "../anticheat-people/score.ts";
import { planned } from "./choose.ts";
import { KINDS, type Chosen, type Kind } from "./kinds.ts";

const D = FAIRPLAY.duel;
const [dir, ...from] = process.argv.slice(2) as [string, ...string[]];
const frozen = JSON.parse(readFileSync(process.env.FITS!, "utf8")) as { raw: { plain: { near: Fits["near"]; ok: Fits["ok"] }; seat: number[] } };
const F: Fits = { near: frozen.raw.plain.near, ok: frozen.raw.plain.ok, seat: frozen.raw.seat };
const MIN = Number(process.env.MIN ?? 25);

const judged = new Map<string, Ply[]>();
for (const d of from)
  for (const f of sealedFiles(d, "edge-"))
    for (const l of unseal(f, `${dir}/key/key.pem`)) {
      const o = JSON.parse(l) as { p: number; n: number; plies: Ply[] };
      judged.set(`${o.p}|${o.n}`, o.plies);
    }
const only = process.env.ONLY?.split(",").map(Number);
const chosen = (JSON.parse(readFileSync(`${dir}/chosen.json`, "utf8")) as Chosen[]).filter((c) => !only || only.includes(c.p));

interface Counted { m: DuelMove; j: Judged; s: Side; crit: boolean }
interface Career { kind: string; who: Chosen; above: boolean; games: { s: Side; all: DuelMove[]; counted: Counted[] }[] }
/** A person's games as the check holds them. `as`: "own" reads one speed's people at their own level, "weak" at their weaker speed's. */
function career(c: Chosen, as?: "own" | "weak"): Career | null {
  const games: Career["games"] = [];
  for (const [n, g] of c.games.entries()) {
    const plies = judged.get(`${c.p}|${n}`);
    if (!plies) break;
    const plan = sidesOf.get(`${c.p}|${n}`)!;
    const s = { ...plan, key: String(c.p), group: "clean", split: 1, title: "", g: `${c.p}-${n}`, at: g.ts, moves: toUci(g.san.split(" "))!, think: [], clock: [], ev: null } as unknown as Side;
    const [base, inc] = g.tc.split("+").map(Number) as [number, number];
    s.clock = g.clk.map((_, i) => (i >= 2 ? g.clk[i - 2]! : base));
    // (A tournament's "berserk" is half the clock and no increment.)
    const gave = [0, 1].map((i) => g.clk[i]! <= base * 0.55);
    s.think = g.clk.map((v, i) => Math.max(0, Math.round((s.clock[i]! - v + (i >= 2 && !gave[i % 2] ? inc : 0)) * 1000)));
    if (as === "own") Object.assign(s, { level: s.top!, above: !!s.topAbove });
    if (as === "weak" && c.as !== undefined) Object.assign(s, { rating: c.as, then: null });
    if (as === "weak" && c.idle !== undefined) Object.assign(s, { rd: 60 });
    if (as) delete s.top, delete s.topAbove;
    const counted: Counted[] = [];
    const all: DuelMove[] = [];
    for (const p of plies) {
      const j = { ...p, maia: p.maia?.[as === "own" ? s_lv(plan).indexOf(s.level) : s_lv(plan).indexOf(plan.level)] } as unknown as Judged;
      if (as === "own" && j.humanTop) j.human = j.humanTop;
      if (as) delete j.humanTop;
      const m = duelMove(s, j);
      if (!m) continue;
      all.push(m);
      if (duelSkip(m) === null) counted.push({ m, j, s, crit: duelMoveRatio(m, s.level).crit });
    }
    games.push({ s, all, counted });
  }
  // (IN_RANGE=1: a person whose first game is in Maia's range keeps only the games that are. ONLY=<numbers>: just these people.)
  if (process.env.IN_RANGE && !games[0]?.s.above) games.splice(0, games.length, ...games.filter((g) => !g.s.above));
  return games.length >= MIN ? { kind: c.kind + (as !== "weak" ? "" : c.idle !== undefined ? SETTLED : WEAKER), who: c, above: games[0]!.s.above, games } : null;
}
const WEAKER = " (rated by the weaker speed)";
const SETTLED = " (rated as if never away)";
const s_lv = (s: { lv?: number[] }) => s.lv ?? [];
const sidesOf = new Map(chosen.flatMap((c) => planned(c).map((s) => [`${c.p}|${s.n}`, s] as const)));

type R = { r: number; crit: boolean };
const two = (g: R[]) => mixtureFit(g.filter((x) => x.crit).map((x) => x.r)).evidence + mixtureFit(g.filter((x) => !x.crit).map((x) => x.r)).evidence;
/** The highest a career ever reads, in shares of today's bars (1: a review), and the first game it does; with the guard beside it. */
function peak(games: R[][], second: number[][]): { top: number; at: number; guarded: number } {
  let top = 0;
  let at = -1;
  let guarded = -1;
  for (let k = 0; k < games.length; k++) {
    const g = games[k]!;
    const prev = k ? games[k - 1]! : [];
    let v = g.length >= D.fast.minCounted ? two(g) / D.fast.one : 0;
    if (k && g.length + prev.length >= D.fast.minCounted) v = Math.max(v, two([...prev, ...g]) / D.fast.two);
    const w0 = Math.max(0, k - D.windowGames + 1);
    if (games.slice(w0, k + 1).filter((x) => x.length >= D.minCounted).length >= D.minGames) {
      for (let n = Math.min(D.minRun, k + 1); n <= Math.min(D.slow.games, k + 1); n++) v = Math.max(v, (two(games.slice(k + 1 - n, k + 1).flat()) - Math.max(0, n - D.windowGames) * D.slow.step) / D.levels.review);
      v = Math.max(v, mixtureFit(second.slice(w0, k + 1).flat()).evidence / D.second.review);
    }
    top = Math.max(top, v);
    if (v >= 1 && at < 0) at = k;
    if (v >= 1 && guarded < 0 && later(games, second, k) >= Math.log(20)) guarded = k;
  }
  return { top, at, guarded };
}
const CUT = 4;
function later(games: R[][], second: number[][], k: number): number {
  let most = 0;
  for (let n = 1; n <= Math.min(D.windowGames, k + 1); n++) {
    most = Math.max(most, mixtureFit(games.slice(k + 1 - n, k + 1).flatMap((g) => g.slice(CUT).map((x) => x.r))).evidence);
    most = Math.max(most, mixtureFit(second.slice(k + 1 - n, k + 1).flatMap((g) => g.slice(CUT))).evidence);
  }
  return most;
}
export interface Out { kind: string; rating: number; level: number; above: boolean; n: number; moves: number; live: string; by: string | null; review: number; watch: number; liveTop: number; today: ReturnType<typeof peak>; late: ReturnType<typeof peak>; after: ReturnType<typeof peak>; hard: number; all: number; timing: number; fit: [number, number]; early: number; openers: number }
type Swap = (x: Counted, game: number, i: number) => DuelMove | null;
function readOne(c: Career, swap?: Swap): Out {
  const g = c.games.map((y, gi) => y.counted.map((x, i) => ({ ...x, m: swap?.(x, gi, i) ?? x.m })));
  const today = g.map((v) => v.map((x) => ({ r: duelMoveRatio(x.m, x.s.level).ratio, crit: x.crit })));
  const which = (x: Counted) => whichMove(F.seat, x.m, ranked(x.j), (mv) => maiaChance((x.j.maia ?? []).map(([move, p]) => ({ move, p })), mv, x.m.legal));
  const fitted = g.map((v) => v.map((x) => moveRatio(F, { m: x.m, which: which(x) }, x.s.level)));
  const second = g.map((v) => v.map((x) => duelSecondRatio(x.m, x.s.level)).map((x) => x ?? 1));
  const mix = (keep: (x: Counted, i: number) => boolean) => g.map((v, gi) => v.map((x, i) => ({ r: keep(x, i) ? today[gi]![i]!.r : fitted[gi]![i]!, crit: x.crit })));
  let review = -1;
  let watch = -1;
  let by: string | null = null;
  let live = "none";
  let liveTop = 0;
  let timing = 0;
  const inputs = c.games.map((y, gi) => gameInput(y.s, y.all.map((m) => g[gi]!.find((x) => x.m.ply === m.ply)?.m ?? m)));
  for (let k = 0; k < inputs.length; k++) {
    const v = duelLevel(inputs.slice(0, k + 1), inputs[k]!.rating ?? null, inputs[k]!.at + 1000);
    timing = v.signals.timing.score;
    liveTop = Math.max(liveTop, v.signals.evidence);
    if (v.level !== "none" && watch < 0) (watch = k), (by = v.signals.strongest?.by ?? null);
    if (v.level === "review" && review < 0) (review = k), (by = v.signals.strongest?.by ?? null);
    if (v.level === "review" || live === "none") live = v.level;
  }
  const N = g.map((v) => v.map((x) => nums(F, { m: x.m, which: which(x) }, x.s.level)));
  const flat = g.flat();
  const h = flat.map((x) => x.m.human![0]);
  const near = (v: Counted[]) => v.filter((x) => duelMoveRatio(x.m, x.s.level).outcome === 0).length;
  const first = g.flatMap((v) => v.slice(0, CUT));
  return {
    kind: c.kind, rating: c.games[0]!.s.rating, level: c.games[0]!.s.level, above: c.above, n: g.length, moves: flat.length, live, by, review, watch, liveTop, timing,
    today: peak(today, second), late: peak(mix((x) => x.m.ply < 24), second), after: peak(mix((_, i) => i < CUT), second),
    hard: hardEvidence(N), all: allEvidence(N),
    // (Near the best: as often as a person at the level, by Maia's own chances, and what was played; and for each game's first 4 judged moves.)
    fit: [h.reduce((a, b) => a + b, 0) / h.length, near(flat) / flat.length],
    early: near(first) / first.length - first.reduce((t, x) => t + x.m.human![0], 0) / first.length,
    openers: g.filter((v) => v.length >= 6 && v.slice(0, 6).every((x) => duelMoveRatio(x.m, x.s.level).outcome <= 1)).length / g.length,
  };
}

const careers = chosen.flatMap((c) => (c.as !== undefined || c.idle !== undefined ? [career(c, "own"), career(c, "weak")] : [career(c)])).filter((c): c is Career => c !== null);
if (process.env.SIDES_OUT) {
  // (The ideas lane's format, for the sum's script: a folder a kind, and all of them together. No second engine's reading: a move that can't be played, so nobody's an engine user there.)
  const own = careers.filter((c) => !c.kind.includes("("));
  const fewest = Number(process.env.FEWEST ?? 30);
  const sizes = new Map<string, number>();
  for (const c of own) sizes.set(c.kind, (sizes.get(c.kind) ?? 0) + 1);
  const name = (k: string) => (k === "everybody" ? k : sizes.get(k)! >= fewest ? k.replaceAll(" ", "-") : "the-small-kinds");
  for (const k of new Set([...own.map((c) => name(c.kind)), "everybody"])) {
    const to = `${process.env.SIDES_OUT}/${k}/ideas/`;
    mkdirSync(to, { recursive: true });
    const in_ = own.filter((c) => k === "everybody" || name(c.kind) === k);
    writeFileSync(to + "sides.jsonl", in_.flatMap((c) => c.games.map((g) => JSON.stringify({ ...g.s, set: c.kind === "improver" ? "I" : "R" }))).join("\n") + "\n");
    writeFileSync(to + "judged-0.jsonl", in_.flatMap((c) => c.games.map((g, n) => JSON.stringify({ key: String(c.who.p), g: g.s.g, plies: judged.get(`${c.who.p}|${n}`)!.map((p) => ({ ...p, maia: p.maia?.[s_lv(sidesOf.get(`${c.who.p}|${n}`)!).indexOf(g.s.level)], other: (p as { other?: string[] }).other?.length ? (p as { other?: string[] }).other : ["none"] })) }))).join("\n") + "\n");
    writeFileSync(to + "labels.json", JSON.stringify(Object.fromEntries(in_.map((c) => [String(c.who.p), { tos: false }]))));
    console.log(`written: ${k}, ${in_.length} people`);
  }
}
const out = careers.map((c) => readOne(c));
writeFileSync(`${dir}/read.json`, JSON.stringify(out));
const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const q = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))] ?? NaN;
const names = [...KINDS, ("one speed" + WEAKER) as Kind, ("back" + SETTLED) as Kind].filter((k) => out.some((o) => o.kind === k));
console.log(`${new Set(careers.map((c) => c.who.p)).size} people with ${MIN}+ games read, ${careers.reduce((t, c) => t + c.games.length, 0)} sides\n`);
console.log("| Kind | people (past Maia's range) | middle rating | today: watch or review / review (by) | with the guard | `late`, guard | `after`, guard | hard moves over 1 / 3, highest | all games over 1 / 3, highest | timing score, middle / highest | near the best: expected, played | first 4 judged moves over expected |\n|" + " --- |".repeat(12));
for (const k of [...names, "everybody, as the game reads them"]) {
  const v = out.filter((o) => (k.startsWith("everybody") ? !o.kind.includes("(") : o.kind === k));
  const r = v.filter((o) => !o.above);
  const by = [...new Set(v.map((o) => (o.live === "none" ? null : o.by)))].filter((x) => x).map((x) => `${x} ${v.filter((o) => o.live !== "none" && o.by === x).length}`).join(", ");
  const n = (f: (o: Out) => boolean, of = r) => of.filter(f).length;
  const ev = (key: "hard" | "all") => `${n((o) => o[key] > 1)} / ${n((o) => o[key] > 3)}, ${Math.max(...r.map((o) => o[key])).toFixed(1)}`;
  console.log(`| ${k} | ${v.length} (${v.length - r.length}) | ${q(v.map((o) => o.rating), 0.5)} | ${n((o) => o.live !== "none", v)} / ${n((o) => o.live === "review", v)}${by ? ` (${by})` : ""} | ${n((o) => o.today.guarded >= 0)} | ${n((o) => o.late.at >= 0)}, ${n((o) => o.late.guarded >= 0)} | ${n((o) => o.after.at >= 0)}, ${n((o) => o.after.guarded >= 0)} | ${ev("hard")} | ${ev("all")} | ${q(v.map((o) => o.timing), 0.5).toFixed(1)} / ${Math.max(...v.map((o) => o.timing)).toFixed(1)} | ${(100 * avg(v.map((o) => o.fit[0]))).toFixed(1)}%, ${(100 * avg(v.map((o) => o.fit[1]))).toFixed(1)}% | ${(100 * avg(v.map((o) => o.early))).toFixed(1)} |`);
}
console.log("\nHow near the bars they come (share of today's bars, the highest over their games): middle / 90 in 100 / highest");
for (const k of names) {
  const r = out.filter((o) => o.kind === k && !o.above);
  console.log(`| ${k} | ${(["today", "late", "after"] as const).map((m) => [0.5, 0.9].map((p) => q(r.map((o) => o[m].top), p).toFixed(2)).concat(Math.max(...r.map((o) => o[m].top)).toFixed(2)).join(" / ")).join(" | ")} |`);
}
// The ideas lane's two Readers in full (only the range they can read in: Maia's).
console.log("\nThe two Readers over all their games: people / over 1 / 2 / 3 / 5 / the five highest\n| Kind | hard moves | all games |\n|---|---|---|");
for (const k of [...names, "everybody, as the game reads them"]) {
  const r = out.filter((o) => (k.startsWith("everybody") ? !o.kind.includes("(") : o.kind === k) && !o.above);
  const cell = (key: "hard" | "all") => `${r.length}: ${[1, 2, 3, 5].map((b) => r.filter((o) => o[key] > b).length).join(" / ")}; ${r.map((o) => o[key]).sort((a, b) => b - a).slice(0, 5).map((v) => v.toFixed(1)).join(", ")}`;
  console.log(`| ${k} | ${cell("hard")} | ${cell("all")} |`);
}
// How often real people start the way a prepared game would: the first 4, 6 and 8 counted moves all near the best, against what Maia expects of their level.
console.log("\nGames whose first 4 / 6 / 8 counted moves are all near the best: share played (share expected); people who do the first 6 in over a quarter / half of their games\n| Kind | 4 | 6 | 8 | people |\n|---|---|---|---|---|");
for (const k of [...names, "everybody, as the game reads them"]) {
  const who = careers.filter((c) => !c.above && (k.startsWith("everybody") ? !c.kind.includes("(") : c.kind === k));
  const run = (c: Career, n: number) => c.games.filter((g) => g.counted.length >= n).map((g) => ({ did: g.counted.slice(0, n).every((x) => duelMoveRatio(x.m, x.s.level).outcome === 0), p: g.counted.slice(0, n).reduce((t, x) => t * x.m.human![0], 1) }));
  const cell = (n: number) => { const g = who.flatMap((c) => run(c, n)); return `${(100 * g.filter((x) => x.did).length / Math.max(1, g.length)).toFixed(1)}% (${(100 * avg(g.map((x) => x.p))).toFixed(1)}%)`; };
  const often = (bar: number) => who.filter((c) => { const g = run(c, 6); return g.length >= 5 && g.filter((x) => x.did).length > bar * g.length; }).length;
  console.log(`| ${k} | ${cell(4)} | ${cell(6)} | ${cell(8)} | ${often(0.25)} / ${often(0.5)} of ${who.length} |`);
}
if (process.env.USERS) {
  // Engine users planted on the people the second engine read: what each reading, and each rule, still finds.
  const able = careers.filter((c) => !c.above && !c.kind.includes("(") && c.games.every((g) => g.counted.every((x) => x.j.other?.length)));
  console.log(`\nEngine users planted on ${able.length} of them: found (of ${2 * able.length})\n| Engine on | today | today, guard | late | late, guard | after | after, guard | hard moves over 3 | all games over 3 |\n|${" --- |".repeat(9)}`);
  const both: string[] = [];
  for (const share of [1, 0.4, 0.3, 0.2]) {
    const v = able.flatMap((c, i) => [0, 1].map((d) => {
      const rnd = mulberry32(7919 * i + d + Math.round(share * 1000));
      return readOne(c, (x) => (rnd() < share ? replaced(x.s, x.j, x.j.other![0]!) : null));
    }));
    const n = (f: (o: Out) => boolean) => v.filter(f).length;
    console.log(`| ${share * 100}% of moves | ${n((o) => o.today.at >= 0)} | ${n((o) => o.today.guarded >= 0)} | ${n((o) => o.late.at >= 0)} | ${n((o) => o.late.guarded >= 0)} | ${n((o) => o.after.at >= 0)} | ${n((o) => o.after.guarded >= 0)} | ${n((o) => o.hard > 3)} | ${n((o) => o.all > 3)} |`);
    // (The rule tried: a review by `late` or `after` stands only while the every-move Reader, over all their games, doesn't speak for them.)
    both.push(`| ${share * 100}% of moves | ${n((o) => o.late.at >= 0)}, ${n((o) => o.late.at >= 0 && o.all > 0)} | ${n((o) => o.after.at >= 0)}, ${n((o) => o.after.at >= 0 && o.all > 0)} | ${n((o) => o.hard > 3)}, ${n((o) => o.hard > 3 && o.all > 0)} |`);
  }
  // (Everybody here, the one-speed people read both ways.)
  const r = out.filter((o) => !o.above);
  const near = (m: "late" | "after") => [0.5, 0.7].map((b) => `${r.filter((o) => o[m].top >= b).length}, ${r.filter((o) => o[m].top >= b && o.all > 0).length}`).join("; ");
  console.log(`\nTwo that agree: found by it, and with the every-move Reader above 0 too\n| | late | after | hard moves over 3 |\n|---|---|---|---|\n${both.join("\n")}\n| honest within half / seven tenths of the bar | ${near("late")} | ${near("after")} | over 1: ${out.filter((o) => !o.above && o.hard > 1).length}, ${out.filter((o) => !o.above && o.hard > 1 && o.all > 0).length} |`);
}
