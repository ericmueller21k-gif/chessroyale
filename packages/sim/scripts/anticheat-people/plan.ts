/**
 * The case reader's people, step 2 (after find.ts): who is judged, and the plans the runners read.
 *   - `people`: the players with GAMES or more games in the month, by rating band and by the clock they play most, in an order drawn with a
 *     secret kept in the cache (nobody can work the sample out again from the names); the honest rows (new accounts, improvers, prepared
 *     openings, 2400 and over) topped up with extra players, marked as extras. Each is in one set only: learn, choose or exam.
 *   - `labels`: Lichess's public marks for them (labels.ts's way: 300 a request, 45 s apart): marked, closed or missing accounts leave the
 *     honest sets. A marked one is kept as a player of its own set, "marked", in learn and choose alone.
 *   - `cut <name> <sets> <from> <to> <shards>` (exam1, exam2: its two parts): games `from` to `to` of those sets' players as a plan (score.ts reads it): places in the
 *     public file and random numbers, never a name, a mark or a set.
 *     `kept`: the part of choose kept for one test alone (KEPT).
 *   - `marks <sets>`: the numbers of those sets' marked players and the days they were looked up.
 *   - `table <sets>`: those sets' player table (random number, set, band, clock, rows, weight; never a mark), sealed to each key in PEOPLE_PUB.
 */
import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { FAIRPLAY, RANKED_1V1, glickoUpdate } from "@chessroyale/core";
import { duelAnchor, duelGameAnchored } from "@chessroyale/anticheat";
import { MONTH, ROOT, fnv1a, speedOf } from "../anticheat-real/common.ts";
import { BULLET_11 } from "../anticheat-real/scan.ts";
import { Sealed } from "../anticheat-real/seal.ts";
import { DIR, usedTag, type Row } from "./find.ts";
import type { Planned, PlanRow } from "./score.ts";

const A = FAIRPLAY.duel.human.anchor;
const R = RANKED_1V1.rating;
const H = FAIRPLAY.duel.human;
const GAMES = 30;
/** Shorter games have next to nothing to judge. */
const MIN_PLIES = 24;
export const BANDS = [0, 1000, 1200, 1500, 1800, 2100, 2400, 4000];
/** Unmarked choose players kept for one clean test of the 50 v 50 rule (the set "kept"): the lowest random numbers, left out of every other part and table. */
export const KEPT = 250;
const CLOCKS = ["1+1", "bullet", "blitz", "rapid"] as const;
type Clock = (typeof CLOCKS)[number];
type Tag = "new" | "improver" | "prepared" | "strong" | "titled";
type Set_ = "learn" | "choose" | "exam";
interface Person {
  p: number;
  key: string;
  set: Set_;
  /** The exam's first third (its first exam) or the rest (its last), each spread over the bands and clocks. */
  part: 1 | 2;
  band: number;
  clock: Clock;
  tags: Tag[];
  /** Taken for its row, past the random draw (it counts for that row alone). */
  extra?: Tag;
  /** Read by the second engine too, so an engine user can be planted on them; the ones read on past GAMES games. */
  alt: boolean;
  /** How many of the month's players one player of this band and clock stands for (the random draw). */
  weight: number;
  rows: Row[];
  /** Where their games read begin (an improver's: at the climb). */
  from: number;
  /** Share of their games that open as an earlier one of theirs did, for 16 plies. */
  repeats: number;
}
const clockOf = (tc: string): Clock => (tc === BULLET_11 ? "1+1" : speedOf(tc)!);
const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!;
const num = (k: string, d: number) => Number(process.env[k] ?? d);
const SIZES: Record<Set_, number> = { learn: num("LEARN", 800), choose: num("CHOOSE", 750), exam: num("EXAM", 3000) };
/** Each honest row's fewest players in the exam, and in learn and choose together. */
const ROW_EXAM = num("ROW_EXAM", 200);
const ROW_LEARN = num("ROW_LEARN", 100);
/** The second engine's read (a third of a side's cost) is taken for one player in so many: those are the players engine users can be planted on. */
const ALT_OF = num("ALT_OF", 3);
/** More than needed, for the marked and closed accounts that leave. */
const SPARE = 1.12;

const usedTags = () => new Set(readFileSync(DIR + "used.txt", "utf8").match(/[0-9a-f]{4}/g) ?? []);

function load(): Map<string, { title: string; rows: Row[] }> {
  const by = new Map<string, { title: string; rows: Row[] }>();
  const files = readdirSync(DIR).filter((f) => /^rows-\d+\.json\.gz$/.test(f));
  const used = usedTags();
  for (const f of files) {
    const o = JSON.parse(gunzipSync(readFileSync(DIR + f)).toString("utf8")) as { by: Record<string, Row[]>; titles: Record<string, string> };
    for (const [k, rs] of Object.entries(o.by)) {
      if (used.has(usedTag(k))) continue;
      const a = by.get(k) ?? { title: "", rows: [] };
      for (const r of rs) if (r[9] >= MIN_PLIES) a.rows.push(r);
      a.title ||= o.titles[k] ?? "";
      by.set(k, a);
    }
  }
  console.log(`${files.length} ranges, ${by.size} players`);
  for (const [k, a] of by) if (a.rows.length < GAMES) by.delete(k);
    else a.rows.sort((x, y) => x[0] - y[0] || x[6] - y[6] || x[7] - y[7]);
  return by;
}

/** Where a climb past the anchor's growth within its games ends in a clock they play, as the place in all their games (or -1). */
export function climb(rows: Row[]): number {
  const per = new Map<Clock, number[]>();
  for (const [i, r] of rows.entries()) {
    const l = per.get(clockOf(r[1])) ?? [];
    l.push(i);
    per.set(clockOf(r[1]), l);
    if (l.length > A.games && r[2] - rows[l[l.length - 1 - A.games]!]![2] > A.growth && i + GAMES <= rows.length) return i;
  }
  return -1;
}

function people(): void {
  if (existsSync(DIR + "people.json")) throw new Error("people.json is there already: the sample is drawn once");
  const secret = String(randomInt(2 ** 47));
  const by = load();
  const order = (k: string) => fnv1a(secret + k) * 65536 + (fnv1a(k + secret) & 0xffff);
  const all = [...by.entries()].map(([key, { title, rows }]) => {
    const first = rows.slice(0, GAMES);
    const count = CLOCKS.map((c) => first.filter((r) => clockOf(r[1]) === c).length);
    const clock = CLOCKS[count.indexOf(Math.max(...count))]!;
    const rating = median(first.filter((r) => clockOf(r[1]) === clock).map((r) => r[2]));
    const seen = new Set<number>();
    let again = 0;
    for (const r of rows.slice(0, 90)) if (seen.has(r[10] * 2 + r[5])) again++;
      else seen.add(r[10] * 2 + r[5]);
    return { key, title, rows, clock, band: BANDS.findIndex((b, i) => rating >= b && rating < BANDS[i + 1]!), repeats: again / Math.min(90, rows.length), at: climb(rows), fresh: first.some((r, i) => r[2] === R.start && !first.slice(0, i).some((x) => clockOf(x[1]) === clockOf(r[1]))) };
  });
  all.sort((a, b) => order(a.key) - order(b.key));
  const bar = [...all].map((x) => x.repeats).sort((a, b) => b - a)[Math.floor(all.length * 0.01)]!;
  const tagsOf = (x: (typeof all)[number]): Tag[] => [
    ...(x.fresh ? (["new"] as const) : []),
    ...(x.at >= 0 ? (["improver"] as const) : []),
    ...(x.repeats >= bar ? (["prepared"] as const) : []),
    ...(x.band === BANDS.length - 2 ? (["strong"] as const) : []),
    ...(x.title && x.title !== "LM" ? (["titled"] as const) : []),
  ];
  console.log(`${all.length} players with ${GAMES}+ games; prepared: ${(bar * 100).toFixed(0)}% or more of their games repeat an opening of theirs`);
  const out: Person[] = [];
  const taken = new Set<string>();
  const ids = new Set<number>();
  const nths = new Map<string, number>();
  const add = (x: (typeof all)[number], set: Set_, weight: number, extra?: Tag) => {
    let p: number;
    do p = randomInt(100_000, 1_000_000);
    while (ids.has(p));
    ids.add(p);
    taken.add(x.key);
    const like = `${set}|${extra ?? `${x.band}|${x.clock}`}`;
    const nth = (nths.get(like) ?? 0) + 1;
    nths.set(like, nth);
    out.push({ p, key: x.key, set, part: nth % 3 === 1 ? 1 : 2, alt: false, band: x.band, clock: x.clock, tags: tagsOf(x), ...(extra ? { extra } : {}), weight, rows: x.rows, from: extra === "improver" ? x.at : 0, repeats: x.repeats });
  };
  // The random draw: the same number from every band and clock (or all there are), the sets drawn one after the other from the one order.
  const cells = BANDS.slice(0, -1).flatMap((_, b) => CLOCKS.map((c) => all.filter((x) => x.band === b && x.clock === c)));
  for (const cell of cells) console.log(`band ${BANDS[cell[0]?.band ?? 0]}, ${cell[0]?.clock}: ${cell.length}`);
  const total = (SIZES.learn + SIZES.choose + SIZES.exam) * SPARE;
  let each = 0;
  while (cells.reduce((t, c) => t + Math.min(c.length, each), 0) < total && each < Math.max(...cells.map((c) => c.length))) each++;
  for (const cell of cells) {
    const got = cell.slice(0, each);
    // (A titled player may have been in the May run, whose eighth took every titled one: never in the exam.)
    got.forEach((x, i) => {
      const at = (i + 0.5) / got.length;
      const set: Set_ = at < SIZES.exam / (total / SPARE) ? "exam" : at < (SIZES.exam + SIZES.learn) / (total / SPARE) ? "learn" : "choose";
      add(x, x.title && set === "exam" ? "learn" : set, cell.length / got.length);
    });
  }
  for (const tag of ["new", "improver", "prepared", "strong"] as const)
    for (const [set, want] of [["exam", ROW_EXAM], ["learn", ROW_LEARN / 2], ["choose", ROW_LEARN / 2]] as const) {
      let have = out.filter((x) => x.set === set && x.tags.includes(tag) && (tag !== "improver" || x.from > 0)).length;
      for (const x of all) {
        if (have >= want * (tag === "new" ? 2 : SPARE)) break;
        if (taken.has(x.key) || !tagsOf(x).includes(tag) || (set === "exam" && x.title)) continue;
        add(x, set, 0, tag);
        have++;
      }
    }
  // (One in ALT_OF of each part's band and clock, or of its extra row: those with the most of 60 and 90 games first, else as drawn.)
  const groups = new Map<string, Person[]>();
  for (const x of out) {
    const k = `${x.set}${x.part}|${x.extra ?? `${x.band}|${x.clock}`}`;
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const depth = (x: Person) => [60, 90].filter((n) => x.rows.length - x.from >= n).length;
  for (const g of groups.values()) for (const x of [...g].sort((a, b) => depth(b) - depth(a)).slice(0, Math.ceil(g.length / ALT_OF))) x.alt = true;
  writeFileSync(DIR + "people.json", JSON.stringify(out));
  for (const set of ["learn", "choose", "exam"] as const) {
    const s = out.filter((x) => x.set === set);
    console.log(`${set}: ${s.length} players (${s.filter((x) => x.extra).length} extras), with 60+ games ${s.filter((x) => x.rows.length - x.from >= 60).length}, 90+ ${s.filter((x) => x.rows.length - x.from >= 90).length}; ${(["new", "improver", "prepared", "strong", "titled"] as const).map((t) => `${t} ${s.filter((x) => x.tags.includes(t)).length}`).join(", ")}`);
  }
}

interface Mark {
  mark: "clean" | "marked" | "closed" | "missing";
  created: number | null;
  asked: string;
}
const load_ = <T,>(f: string): T => JSON.parse(readFileSync(DIR + f, "utf8")) as T;
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

async function labels(): Promise<void> {
  const file = DIR + "marks.json";
  const marks: Record<string, Mark> = existsSync(file) ? load_("marks.json") : {};
  const todo = load_<Person[]>("people.json").map((x) => x.key).filter((k) => !marks[k]);
  for (let i = 0, gap = 45; i < todo.length; ) {
    const ids = todo.slice(i, i + 300);
    const r = spawnSync("curl", ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-A", "research-script", "--data-binary", "@-", "-w", "\n%{http_code}", "https://lichess.org/api/users?profile=false"], { input: ids.join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const at = r.stdout.lastIndexOf("\n");
    if (r.stdout.slice(at + 1) !== "200") {
      gap = Math.min(300, gap * 2);
      console.log(`status ${r.stdout.slice(at + 1)}: a minute, then every ${gap} s`);
      await sleep(60);
      continue;
    }
    const asked = new Date().toISOString().slice(0, 10);
    for (const id of ids) marks[id] = { mark: "missing", created: null, asked };
    for (const u of JSON.parse(r.stdout.slice(0, at)) as { id: string; tosViolation?: boolean; disabled?: boolean; closed?: boolean; createdAt?: number }[])
      marks[u.id] = { mark: u.tosViolation ? "marked" : u.disabled || u.closed ? "closed" : "clean", created: u.createdAt ?? null, asked };
    writeFileSync(file, JSON.stringify(marks));
    i += ids.length;
    if (i < todo.length) await sleep(gap);
  }
  const v = Object.values(marks);
  console.log((["clean", "marked", "closed", "missing"] as const).map((m) => `${m} ${v.filter((x) => x.mark === m).length}`).join(", "));
}

/** `choose` as two sets that never share a player: "kept", its KEPT unmarked players with the lowest random numbers, and "choose", the rest. */
export function keepBack<T extends { p: number; set: string; mark: { mark: string } }>(all: T[], sets: string[]): T[] {
  const kept = new Set(all.filter((x) => x.set === "choose" && x.mark.mark !== "marked").map((x) => x.p).sort((a, b) => a - b).slice(0, KEPT));
  return all.filter((x) => sets.includes(kept.has(x.p) ? "kept" : x.set));
}

/** The players a set really has: honest rows without the marked, closed or missing; a new account's row only when Lichess says it is one. */
function chosen(asked: string[]): (Person & { mark: Mark; isNew: boolean })[] {
  const sets = asked.map((s) => (s === "kept" ? "choose" : s));
  const marks = load_<Record<string, Mark>>("marks.json");
  const start = Date.parse(`${MONTH}-01T00:00:00Z`);
  // (A player another helper listed after the draw leaves the exam too; learn and choose stay as their first plans had them.)
  const used = usedTags();
  const all = load_<Person[]>("people.json").flatMap((x) => {
    const mark = marks[x.key];
    if (!mark || !(sets.includes(x.set) || sets.includes(x.set + x.part)) || mark.mark === "closed" || mark.mark === "missing" || (x.set === "exam" && (mark.mark === "marked" || used.has(usedTag(x.key))))) return [];
    const isNew = (mark.created ?? 0) >= start;
    if (x.extra === "new" && !isNew) return [];
    return [{ ...x, mark, isNew, tags: x.tags.filter((t) => t !== "new" || isNew) }];
  });
  // (The kept 250 are fixed before anyone listed since leaves, so nobody from another part takes their place.)
  const got = keepBack(all, [...asked, ...(sets.some((s) => s.startsWith("exam")) ? ["exam"] : [])]);
  return asked.includes("kept") ? got.filter((x) => x.set !== "choose" || !used.has(usedTag(x.key))) : got;
}

export function sides(x: Pick<Person, "p" | "rows" | "from"> & { isNew: boolean }, from: number, to: number): { r: Row; s: Planned }[] {
  const out: { r: Row; s: Planned }[] = [];
  const per = new Map<Clock, { ratings: number[]; rd: number }>();
  const t0 = x.rows[x.from]![0];
  for (const [i, r] of x.rows.entries()) {
    const c = clockOf(r[1]);
    const h = per.get(c) ?? { ratings: [], rd: x.isNew ? R.startRd : R.minRd };
    per.set(c, h);
    const then = h.ratings.length >= A.games ? h.ratings[h.ratings.length - A.games]! : null;
    const n = i - x.from;
    if (n >= from && n < to) {
      const a = duelAnchor({ r: r[2], rd: h.rd }, then === null ? null : { r: then, rd: R.minRd });
      const top = then !== null && !a.above && duelGameAnchored({ level: a.level, rating: r[2], rd: h.rd }) ? duelAnchor({ r: r[2], rd: Math.min(h.rd, R.minRd) }, null) : null;
      const lv = [...new Set([-400, 0, 400].map((d) => Math.max(1000, Math.min(2600, a.level + d))))].sort((p, q) => p - q);
      out.push({ r, s: { p: x.p, n, day: Math.round(((r[0] - t0) / 86400) * 100) / 100, tc: r[1], speed: speedOf(r[1]) ?? "bullet", side: r[5] ? "b" : "w", rating: r[2], opp: r[3], score: r[4], rd: Math.round(h.rd), then, level: a.level, above: a.above, ...(top ? { top: top.level, topAbove: top.above } : {}), lv } });
    }
    h.ratings.push(r[2]);
    if (x.isNew) h.rd = glickoUpdate({ rating: r[2], rd: h.rd }, { rating: r[3], rd: R.minRd }, r[4]).rd;
  }
  return out;
}

function writePlan(name: string, sets: string[], from: number, to: number, shards: number): void {
  // (ALT_ONLY: those with the second engine's read, who go on past the first games. PLAYERS, SKIP: a part of them, in the order of their random numbers, so it's as mixed as the whole.)
  // (A plan never says who is marked: they go in one mixed part, MIXED=1, with the last HOLD unmarked players; every other part has none.)
  // (LEVELS: Maia at these strengths instead of around the game's; NO_ALT: no second engine.)
  const levels = process.env.LEVELS?.split(",").map(Number);
  const able = chosen(sets).filter((x) => x.rows.length - x.from >= to && (!process.env.ALT_ONLY || x.alt)).sort((x, y) => x.p - y.p);
  const marked = able.filter((x) => x.mark.mark === "marked");
  const honest = able.filter((x) => x.mark.mark !== "marked");
  const hold = num("HOLD", 300);
  if (marked.length > hold / 5) throw new Error(`${marked.length} marked players need a HOLD of ${marked.length * 5} or more`);
  const cut = marked.length ? honest.length - hold : honest.length;
  const who = process.env.MIXED ? [...marked, ...honest.slice(cut)] : honest.slice(0, cut).slice(num("SKIP", 0), num("SKIP", 0) + num("PLAYERS", 1e9));
  const list = who.flatMap((x) => sides(x, from, to)).map(({ r, s }) => ({ r, s: levels ? { ...s, lv: levels } : s })).sort((a, b) => a.r[6] - b.r[6] || a.r[7] - b.r[7]);
  const cost = (x: { r: Row }) => 10 + Math.min(80, x.r[9]);
  const total = list.reduce((t, x) => t + cost(x), 0);
  const alt = new Set(who.filter((x) => x.alt && !process.env.NO_ALT).map((x) => x.p));
  let at = 0;
  const rows: PlanRow[] = list.map((x) => {
    const shard = Math.min(shards - 1, Math.floor((at / total) * shards));
    at += cost(x);
    return [shard, x.r[6], x.r[7], x.r[8], x.s, alt.has(x.s.p) ? 1 : 0];
  });
  const dir = ROOT + "packages/sim/data/anticheat-real-batch/";
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + `people-${name}.json.gz`, gzipSync(JSON.stringify({ shards, rows })));
  console.log(`${name}: ${who.length} players, ${rows.length} sides, ${shards} shards`);
}

/**
 * A set's sealed table. Lichess's marks are left out: they say something about real people, a commit stays reachable, and the plan beside
 * it says which games are whose. `marks` lists the marked players' numbers, to be told by message.
 */
function table(sets: string[]): void {
  const rows = chosen(sets).map((x) => ({ p: x.p, set: x.set, ...(x.set === "exam" ? { part: x.part } : {}), band: BANDS[x.band], clock: x.clock, tags: x.tags, ...(x.extra ? { extra: x.extra } : {}), weight: Math.round(x.weight * 10) / 10, repeats: Math.round(x.repeats * 100) / 100, games: Math.min(90, x.rows.length - x.from), alt: x.alt }));
  const pubs = (process.env.PEOPLE_PUB ?? "").split(",").filter(Boolean);
  if (!pubs.length) throw new Error("PEOPLE_PUB is not set: a table is only ever written sealed");
  pubs.forEach((pub, i) => new Sealed(DIR + `people-table-${sets.join("-")}-to${i}.sealed`, pub).line(JSON.stringify(rows)));
  console.log(`${sets.join(", ")}: ${rows.length} players, for ${pubs.length} readers`);
}

if (process.argv[1]?.endsWith("anticheat-people/plan.ts")) {
  const [mode, a, b, c, d, e] = process.argv.slice(2);
  if (mode === "people") people();
  else if (mode === "labels") await labels();
  else if (mode === "cut") writePlan(a!, b!.split(","), Number(c), Number(d), Number(e));
  else if (mode === "table") table(a!.split(","));
  else if (mode === "marks") {
    const who = chosen(a!.split(","));
    console.log(`looked up ${[...new Set(who.map((x) => x.mark.asked))].join(", ")}; marked: ${who.filter((x) => x.mark.mark === "marked").map((x) => x.p).join(" ") || "none"}`);
  } else console.log("people | labels | cut <name> <sets> <from> <to> <shards> | table <sets> | marks <sets>");
}
