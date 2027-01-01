/**
 * The case reader's exam, from the sealed games to the marks (lines.ts, kinds.ts, score.ts). Everything it reads and writes stays in the
 * cache (`packages/sim/data/anticheat-real/`, never committed): players' games are only ever uploaded sealed.
 *
 *   npx tsx packages/sim/scripts/case-exam/run.ts make <sealed dir> <table.sealed> <key.pem> <out dir> [--per 100] [--seed 1] --marked <12,34 or none> [--kinds <file>#<list>,…] [--played <sealed dir>]
 *     # (--marked: the numbers of the players who aren't known to be honest: in the answers as such, and no engine user is made from them; --played: played.ts's players too)
 *     # players.jsonl.gz (honest and planted, one player's games together) and answers.jsonl
 *   npx tsx packages/sim/scripts/case-exam/run.ts today <out dir>                       # today's rules: today.jsonl
 *   npx tsx packages/sim/scripts/case-exam/run.ts marks <out dir> <reader's 30,60,90 files> [--kept a,b]
 */
import { appendFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createGzip, gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { basename, resolve } from "node:path";
import { finished } from "node:stream/promises";
import { parseArgs } from "node:util";
import { mulberry32 } from "@chessroyale/core";
import { duelLevel } from "@chessroyale/anticheat";
import { unseal } from "../anticheat-real/seal.ts";
import { KINDS } from "./kinds.ts";
import type { Played } from "./played.ts";
import { clocked, duelInput, plant, ready, type Kind, type Line } from "./lines.ts";
import { GAMES, honest, marks, gain, rows, type Reading, type Sitter, type Upto } from "./score.ts";

/** The player table's row (anticheat-people/plan.ts `table`, one sealed line), what the exam uses of it. */
export interface Person {
  p: number;
  set: string;
  part?: number;
  band: number | string;
  clock: string;
  tags: string[];
  extra?: string;
  weight: number;
  /** In the third with the second engine's read, whose games engine users are planted in (more active players than the rest). */
  alt?: boolean;
  marked?: boolean;
}
/** One line of the answers. */
export interface Answer {
  p: number;
  set: string;
  /** A real player's mark, clean or marked (no story), or a planted one's story and kind. */
  mark?: string;
  story?: Kind["story"];
  kind?: string;
  base: number;
  engine?: number[][];
  tags: string[];
  band: number | string;
  weight: number;
  alt?: boolean;
}

const BUCKETS = 32;
const PLAYED = "played out";
/** Kinds with runs (Eric's spikes) are planted this many times as often. */
const SPIKES = 2;

/** The players of one set of people: each honest one, and `per` engine users a kind planted in the games of those with a second engine's read. */
export function* cast(people: Iterable<{ who: Person; lines: Line[] }>, bases: ReadonlyMap<number, readonly Kind[]>, number: (key: string) => number, seed: number): Generator<{ answer: Answer; lines: Line[] }> {
  for (const { who, lines } of people) {
    const own = [...lines].sort((a, b) => a.n - b.n);
    const same = { set: who.set, base: number(`${who.p}`), tags: who.tags, band: who.band, alt: !!who.alt };
    const shown = (ls: readonly Line[], p: number) => ls.map((l, n) => ready(l, p, n));
    yield { answer: { p: same.base, ...same, mark: who.marked ? "marked" : "clean", weight: who.extra ? 0 : who.weight }, lines: shown(own, same.base) };
    for (const kind of bases.get(who.p) ?? []) {
      const p = number(`${who.p}:${kind.name}`);
      const made = plant(own, kind, mulberry32((Math.imul(p, 0x9e3779b1) ^ seed) >>> 0));
      yield { answer: { p, ...same, story: kind.story, kind: kind.name, engine: made.engine, weight: 0 }, lines: shown(made.lines, p) };
    }
  }
}

/** Which kinds are planted in whose games: `per` people a kind (fewer when fewer are rated where it plays), everybody used about as often. */
export function castOf(people: readonly { p: number; rating: number }[], kinds: readonly Kind[], per: number, rnd: () => number): Map<number, Kind[]> {
  const out = new Map<number, Kind[]>();
  const order = people.map((x) => [rnd(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const used = new Map(order.map((x) => [x.p, 0]));
  // (The kinds only some can play first: the rest then go to whoever was used least.)
  for (const k of [...kinds].sort((a, b) => Number(!!b.rated) - Number(!!a.rated))) {
    const can = order.filter((x) => !k.rated || (x.rating >= k.rated[0] && x.rating <= k.rated[1])).sort((a, b) => used.get(a.p)! - used.get(b.p)!);
    for (const { p } of can.slice(0, k.story === "spikes" ? SPIKES * per : per)) {
      out.set(p, [...(out.get(p) ?? []), k]);
      used.set(p, used.get(p)! + 1);
    }
  }
  return out;
}

/** A few games can't be read (1 in 60 of the first part): a player with nine in ten of them counts as having them all. */
const enough = (games: number, g: Upto): boolean => games >= 0.9 * g;

/** Today's rules on a player: reviewed at any point within their first 30, 60 and 90 games (missing: fewer games). */
export function today(lines: readonly Line[]): Partial<Record<Upto, Reading>> {
  const games = lines.map(duelInput);
  let first = Infinity;
  for (let i = 0; i < games.length && first === Infinity; i++)
    if (duelLevel(games.slice(Math.max(0, i - 40), i + 1), games[i]!.rating, games[i]!.at + 1000).level === "review") first = i;
  return Object.fromEntries(GAMES.filter((g) => enough(games.length, g)).map((g) => [g, { flag: first < g }]));
}

const rowsOf = <T>(file: string): T[] => (file.endsWith(".gz") ? gunzipSync(readFileSync(file)).toString("utf8") : readFileSync(file, "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);

/** Lines put into files by player, so that no more than one part of the players is in memory at once. */
function buckets(dir: string) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const file = (i: number) => `${dir}/${i}.jsonl`;
  return {
    put: (p: number, rows: readonly unknown[]) => appendFileSync(file(p % BUCKETS), rows.map((r) => JSON.stringify(r) + "\n").join("")),
    *all(): Generator<Line[]> {
      for (let i = 0; i < BUCKETS; i++) {
        if (!existsSync(file(i))) continue;
        const by = new Map<number, Line[]>();
        for (const l of rowsOf<Line>(file(i))) by.set(l.p, [...(by.get(l.p) ?? []), l]);
        yield* by.values();
      }
    },
    done: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** The sealed parts under a folder, by file name whatever folders they came in: the same parts, table, kinds and seed give everybody the same files. */
const parts = (dir: string) => readdirSync(dir, { recursive: true }).map(String).filter((x) => x.endsWith(".sealed") && !basename(x).startsWith("people-table")).sort((x, y) => (basename(x) < basename(y) ? -1 : 1));

export async function make(sealed: string, table: string, key: string, out: string, per: number, seed: number, marked: ReadonlySet<number>, kinds: Kind[], played?: string): Promise<void> {
  const rnd = mulberry32(seed);
  const people = new Map((JSON.parse(unseal(table, key).join("")) as Person[]).map((x) => [x.p, { ...x, marked: marked.has(x.p) }]));
  for (const p of marked) if (!people.has(p)) throw new Error(`marked player ${p} isn't in the table`);
  mkdirSync(out, { recursive: true });
  const raw = buckets(`${out}/raw`);
  const games = new Map<number, number>();
  const second = new Set<number>();
  const first = new Map<number, Line>();
  let bad = 0;
  for (const f of parts(sealed))
    for (const text of unseal(`${sealed}/${f}`, key)) {
      const l = JSON.parse(text) as Line & { error?: string };
      if (l.error || !people.has(l.p)) {
        bad++;
        continue;
      }
      games.set(l.p, (games.get(l.p) ?? 0) + 1);
      if (l.plies.some((j) => j.other?.length)) second.add(l.p);
      if (!first.has(l.p) || l.n < first.get(l.p)!.n) first.set(l.p, { ...l, plies: [], moves: [], think: [], clock: [] });
      raw.put(l.p, [clocked(l)]);
    }
  const full = [...second].filter((p) => enough(games.get(p)!, 30) && !people.get(p)!.marked).sort((a, b) => a - b).map((p) => ({ p, rating: first.get(p)!.rating }));
  const bases = castOf(full, kinds, per, rnd);
  const numbers = new Map<string, number>();
  const taken = new Set<number>();
  const number = (k: string): number => {
    let p = numbers.get(k);
    while (p === undefined || (!numbers.has(k) && taken.has(p))) p = 1 + Math.floor(rnd() * 2 ** 31);
    numbers.set(k, p);
    taken.add(p);
    return p;
  };
  // (Into files by their new number, so an engine user doesn't sit beside the player they were made from.)
  const seated = buckets(`${out}/seated`);
  const answers: Answer[] = [];
  const all = function* () {
    for (const lines of raw.all()) yield { who: people.get(lines[0]!.p)!, lines };
  };
  for (const s of cast(all(), bases, number, seed)) {
    answers.push(s.answer);
    seated.put(s.answer.p, s.lines);
  }
  // Whole games played out (played.ts), honest players and engine users: rows of their own.
  let whole = 0;
  for (const f of played ? parts(played) : [])
    for (const text of unseal(`${played}/${f}`, key)) {
      const { answer: a, lines } = JSON.parse(text) as Played;
      const p = number(`played:${a.p}`);
      answers.push({ p, set: "exam", base: p, tags: [PLAYED], band: a.band, alt: false, weight: 0, ...(a.kind ? { story: a.story!, kind: a.kind, engine: a.engine } : { mark: "clean" }) });
      seated.put(p, lines.map((l, n) => ready(l, p, n)));
      whole++;
    }
  const gz = createGzip();
  const file = gz.pipe(createWriteStream(`${out}/players.jsonl.gz`));
  for (const lines of seated.all()) if (!gz.write(lines.map((l) => JSON.stringify(l) + "\n").join(""))) await new Promise((r) => gz.once("drain", r));
  gz.end();
  await finished(file);
  const text = answers.sort((a, b) => a.p - b.p).map((a) => JSON.stringify(a) + "\n").join("");
  writeFileSync(`${out}/answers.jsonl`, text);
  raw.done();
  // (Seated stays: `today` reads it a part at a time.)
  console.log(`${games.size} people (${second.size} with the second engine's read, ${full.length} with 30 games), ${answers.length - games.size - whole} engine users, ${whole} players of whole games, ${bad} lines left out; answers ${createHash("sha256").update(text).digest("hex").slice(0, 16)}`);
}

/** A program's answers by player: one for each who sat, a yes or no and a chance, or it isn't scored at all. */
export function answered(rows: readonly { p: number | string; flag: boolean; engine: number; enough: boolean }[], sat: readonly number[]): Map<number, Reading> {
  const out = new Map<number, Reading>();
  const who = new Set(sat);
  for (const r of rows) {
    const p = Number(r.p);
    if (!who.has(p) || out.has(p)) throw new Error(`a program's answers: player ${r.p} is ${who.has(p) ? "there twice" : "unknown"}`);
    if (typeof r.flag !== "boolean" || typeof r.enough !== "boolean" || !(r.engine >= -1e-6 && r.engine <= 1 + 1e-6)) throw new Error(`a program's answers: player ${r.p}'s can't be read`);
    out.set(p, { flag: r.flag, engine: Math.min(1, Math.max(0, r.engine)), enough: r.enough });
  }
  if (out.size < who.size) throw new Error(`a program's answers: ${who.size - out.size} of ${who.size} players are missing`);
  return out;
}

async function main(): Promise<void> {
  const { values: v, positionals: a } = parseArgs({ allowPositionals: true, options: { per: { type: "string" }, seed: { type: "string" }, marked: { type: "string" }, kinds: { type: "string" }, kept: { type: "string" }, played: { type: "string" } } });
  if (a[0] === "make") {
    if (v.marked === undefined) throw new Error("--marked is missing: the marked players' numbers, or --marked none");
    // (--kinds: lists in files outside the repository, added to the open ones.)
    const more = await Promise.all((v.kinds ?? "").split(",").filter(Boolean).map(async (x) => {
      const [f, name] = x.split("#") as [string, string];
      return ((await import(pathToFileURL(resolve(f)).href)) as Record<string, Kind[]>)[name]!;
    }));
    await make(a[1]!, a[2]!, a[3]!, a[4]!, Number(v.per ?? 100), Number(v.seed ?? 1), new Set((v.marked === "none" ? [] : v.marked.split(",")).map(Number)), [...KINDS, ...more.flat()], v.played);
  } else if (a[0] === "today") {
    const out: string[] = [];
    for (let i = 0; i < BUCKETS; i++) {
      const f = `${a[1]}/seated/${i}.jsonl`;
      if (!existsSync(f)) continue;
      const by = new Map<number, Line[]>();
      for (const l of rowsOf<Line>(f)) by.set(l.p, [...(by.get(l.p) ?? []), l]);
      for (const [p, lines] of by) out.push(JSON.stringify({ p, at: today(lines) }));
    }
    writeFileSync(`${a[1]}/today.jsonl`, out.join("\n") + "\n");
    console.log(`today's rules: ${out.length} players`);
  } else if (a[0] === "marks") {
    const now = new Map(rowsOf<{ p: number; at: Partial<Record<Upto, Reading>> }>(`${a[1]}/today.jsonl`).map((r) => [r.p, r.at]));
    const answers = rowsOf<Answer>(`${a[1]}/answers.jsonl`);
    if (answers.some((x) => x.mark === "marked")) throw new Error("an exam has no marked players");
    const files = a[2]!.split(",");
    if (files.length !== GAMES.length) throw new Error("marks: one file each for the first 30, 60 and 90 games");
    const reader = files.map((f) => answered(rowsOf(f), answers.map((x) => x.p)));
    const everybody = answers.map((x): Sitter => ({
      p: x.p, base: x.base, kind: x.kind ?? null, rating: Number(x.band) || 0, speed: "", tags: x.tags, weight: x.weight,
      at: Object.fromEntries(GAMES.flatMap((g, i) => {
        const [t, r] = [now.get(x.p)?.[g], reader[i]?.get(x.p)];
        return t && r ? [[g, { today: t, reader: r }]] : [];
      })) as Sitter["at"],
    }));
    const sitters = everybody.filter((s) => !s.tags.includes(PLAYED));
    const kept = (v.kept ?? "").split(",").filter(Boolean);
    const light = KINDS.filter((k) => k.light).map((k) => k.name);
    const spikes = KINDS.filter((k) => k.story === "spikes").map((k) => k.name);
    for (const m of marks(sitters, { kept, spikes, light, rows: ["new", "improver", "prepared", "strong"] })) console.log(`${m.met ? "met " : "MISS"}  ${m.mark}: ${m.seen}`);
    for (const line of rows(sitters, { light })) console.log(line);
    const third = new Set(answers.filter((x) => x.alt).map((x) => x.p));
    for (const g of GAMES) {
      const [h, same] = [honest(sitters.filter((s) => s.weight > 0), g), honest(sitters.filter((s) => third.has(s.p)), g)];
      console.log(`honest, ${g} games: per 1,000 of the month's players ${h.weighted.reader.toFixed(1)} (today's ${h.weighted.today.toFixed(1)}); in the third engine users come from ${same.reader} of ${same.n} (today's ${same.today})`);
    }
    // (A player's band is its lowest rating: the table's own bands.)
    for (const [name, low, high] of [["under 1200", 0, 1200], ["1200 to 1800", 1200, 1800], ["1800 to 2400", 1800, 2400], ["2400 and over", 2400, 9999]] as const) {
      const band = sitters.filter((s) => s.rating >= low && s.rating < high);
      const [h, c] = [honest(band, 30), gain(band, 30)];
      console.log(`${name}: honest ${h.reader} of ${h.n} (today's ${h.today}); catch ${(100 * c.today).toFixed(0)} to ${(100 * c.reader).toFixed(0)}% of ${c.n}, gain ${(100 * c.low).toFixed(0)} to ${(100 * c.high).toFixed(0)}`);
    }
    const whole = everybody.filter((s) => s.tags.includes(PLAYED) && !light.includes(s.kind ?? ""));
    if (whole.length) {
      const [h, c] = [honest(whole, 30), gain(whole, 30)];
      console.log(`whole games played out: honest ${h.reader} of ${h.n} (today's ${h.today}); catch ${(100 * c.today).toFixed(0)} to ${(100 * c.reader).toFixed(0)}% of ${c.n}, gain ${(100 * c.low).toFixed(0)} to ${(100 * c.high).toFixed(0)}`);
    }
  } else throw new Error("run.ts make | today | marks");
}
if (process.argv[1]?.endsWith("case-exam/run.ts")) await main();
