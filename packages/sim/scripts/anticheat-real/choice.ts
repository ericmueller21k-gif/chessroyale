/**
 * Fair play on real games, the move-choice read: the 1 v 1 check counts each move as near the engine's best, good or a mistake. This
 * measures reading the move itself instead: how likely each legal move is for a person at the level, against how likely it is for an
 * engine's reader. Fresh players (a month no earlier run read), in a fit half and a held-out half (common.ts splitOf).
 *   - `plan`: clean players by rating band and the month's marked ones, their first games in their main clock, from whatever ranges of the
 *     month scan.ts has read so far (each game once). Writes the cache's sides.jsonl, game by game over all the players, so a partial
 *     judging run holds every player's first games.
 *   - then `judge.ts run <slot> <slots>` judges them (the game's judge, Maia's prices and her 20 likeliest moves).
 *
 *   ANTICHEAT_MONTH=2026-07 npx tsx packages/sim/scripts/anticheat-real/choice.ts plan
 */
import { spawnSync } from "node:child_process";
import { createReadStream, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { RANKED_1V1 } from "@chessroyale/core";
import { duelAnchor } from "@chessroyale/anticheat";
import { CACHE, fnv1a, groupOf, sampled, speedOf, splitOf, type GameRec } from "./common.ts";
import { toUci, type Side } from "./judge.ts";
import type { Label } from "./labels.ts";

const GAMES = Number(process.env.CHOICE_GAMES ?? 20);
const PER_BAND = Number(process.env.CHOICE_BAND ?? 40);
/** Rating bands by the median rating of the games read. */
export const CHOICE_BANDS = [0, 1200, 1500, 1800, 2100, 2400, 4000];
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

function ask(ids: string[]): { status: number; body: string } {
  const r = spawnSync("curl", ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-H", "Accept: application/json", "-A", "research-script", "--data-binary", "@-", "-w", "\n%{http_code}", "https://lichess.org/api/users?profile=false"], { input: ids.join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const out = r.stdout ?? "";
  const i = out.lastIndexOf("\n");
  return { status: Number(out.slice(i + 1)) || 0, body: out.slice(0, i) };
}

/** Lichess's public labels (slow.ts's way: 300 a request, one at a time, a minute after a refusal), kept in the cache. */
async function labelsFor(names: string[]): Promise<Record<string, Label>> {
  const file = CACHE + "labels.json";
  const labels: Record<string, Label> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const todo = [...new Set(names)].filter((k) => !labels[k]);
  for (let i = 0; i < todo.length; ) {
    const ids = todo.slice(i, i + 300);
    const r = ask(ids);
    if (r.status !== 200) {
      console.log(`status ${r.status}: waiting a minute`);
      await sleep(60);
      continue;
    }
    const seen = new Set<string>();
    for (const u of JSON.parse(r.body) as { id: string; tosViolation?: boolean; disabled?: boolean; closed?: boolean; seenAt?: number; createdAt?: number; title?: string }[]) {
      seen.add(u.id);
      labels[u.id] = { tos: !!u.tosViolation, disabled: !!(u.disabled || u.closed), seen: u.seenAt ?? null, created: u.createdAt ?? null, title: u.title ?? "", perfs: {} };
    }
    for (const id of ids) if (!seen.has(id)) labels[id] = { tos: false, disabled: false, seen: null, created: null, title: "", perfs: {}, missing: true };
    i += ids.length;
    writeFileSync(file, JSON.stringify(labels));
    if (i < todo.length) await sleep(20);
  }
  return labels;
}

const median = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!;

async function* games(): AsyncGenerator<GameRec> {
  const done = readdirSync(CACHE).flatMap((f) => (/^done-\d+$/.test(f) ? [Number(f.slice(5))] : [])).sort((a, b) => a - b);
  console.log(`${done.length} ranges read`);
  for (const c of done) for await (const l of createInterface({ input: createReadStream(CACHE + `games-${c}.jsonl.gz`).pipe(createGunzip()) })) if (l) yield JSON.parse(l) as GameRec;
}

async function plan(): Promise<void> {
  // Pass 1: each player's games a speed (time and rating only).
  const by = new Map<string, Record<string, [number, number][]>>();
  for await (const r of games()) {
    const sp = speedOf(r[2])!;
    for (const [name, rating, title] of [[r[3], r[5], r[7]], [r[4], r[6], r[8]]] as const) {
      if (!sampled(name) && !title) continue;
      const k = name.toLowerCase();
      let a = by.get(k);
      if (!a) by.set(k, (a = {}));
      (a[sp] ??= []).push([r[1], rating]);
    }
  }
  const main = new Map<string, { speed: string; list: [number, number][] }>();
  for (const [k, per] of by) {
    const [speed, list] = Object.entries(per).sort((a, b) => b[1].length - a[1].length)[0]!;
    if (list.length >= GAMES) main.set(k, { speed, list: list.sort((a, b) => a[0] - b[0]) });
  }
  const bandOf = (k: string) => {
    const m = median(main.get(k)!.list.slice(0, GAMES).map((x) => x[1]));
    return CHOICE_BANDS.findIndex((lo, i) => m >= lo && m < CHOICE_BANDS[i + 1]!);
  };
  const order = [...main.keys()].sort((a, b) => fnv1a(a + "#choice") - fnv1a(b + "#choice"));
  const cands: string[][] = CHOICE_BANDS.slice(0, -1).map(() => []);
  for (const k of order) {
    const b = bandOf(k);
    if (cands[b]!.length < PER_BAND * (b === 5 ? 3 : 1.3)) cands[b]!.push(k);
  }
  console.log(`${by.size} players, ${main.size} with ${GAMES}+ games in their main speed; asked for ${cands.map((c) => c.length).join(" ")}`);
  const labels = await labelsFor([...cands.flat(), ...order.slice(0, 1800)]);
  const group = (k: string) => groupOf(labels[k]);
  const picked = new Map<string, "clean" | "gone" | "marked">();
  for (const [b, c] of cands.entries()) for (const k of c.filter((k) => group(k) === "clean").slice(0, PER_BAND * (b === 5 ? 2 : 1))) picked.set(k, "clean");
  for (const k of order.slice(0, 1800)) {
    const g = group(k);
    if (g === "gone" || g === "marked") picked.set(k, g);
  }
  // Pass 2: their games as sides.
  const at = new Map<string, Map<number, number>>();
  for (const k of picked.keys()) at.set(k, new Map(main.get(k)!.list.map(([t], n) => [t, n])));
  const out: Side[] = [];
  const R = RANKED_1V1.rating;
  for await (const r of games()) {
    for (const side of ["w", "b"] as const) {
      const key = r[side === "w" ? 3 : 4].toLowerCase();
      const n = at.get(key)?.get(r[1]);
      if (n === undefined || n >= GAMES || speedOf(r[2]) !== main.get(key)!.speed) continue;
      const moves = toUci(r[11].split(" "));
      if (!moves) continue;
      const [base, inc] = r[2].split("+").map(Number) as [number, number];
      const clock = r[12].map((_, i) => (i >= 2 ? r[12][i - 2]! : base));
      const think = r[12].map((c, i) => Math.max(0, Math.round((clock[i]! - c + (i >= 2 ? inc : 0)) * 1000)));
      const rating = side === "w" ? r[5] : r[6];
      const a = duelAnchor({ r: rating, rd: R.minRd }, null);
      out.push({ key, group: picked.get(key)!, split: splitOf(key), title: labels[key]?.title ?? "", g: r[0], at: r[1], tc: r[2], side, n, rating, opp: side === "w" ? r[6] : r[5], score: side === "w" ? r[9] : 1 - r[9], then: null, level: a.level, above: a.above, rd: R.minRd, moves, think, clock, ev: null, term: r[10] });
    }
  }
  const rank = new Map([...picked.keys()].sort((a, b) => fnv1a(a + "#run") - fnv1a(b + "#run")).map((k, i) => [k, i]));
  const block = (s: Side) => Math.floor(s.n / 5);
  out.sort((a, b) => block(a) - block(b) || rank.get(a.key)! - rank.get(b.key)! || a.n - b.n);
  writeFileSync(CACHE + "sides.jsonl", out.map((s) => JSON.stringify(s)).join("\n") + "\n");
  const count = (g: string) => [...picked.values()].filter((x) => x === g).length;
  console.log(`clean ${count("clean")}, marked ${count("marked")}, marked and gone ${count("gone")}; ${out.length} sides`);
}

if (process.argv[2] === "plan") await plan();

/**
 * `alt <slot> <slots>`: the top 3 of another engine than the judge's (the full network, CHOICE_ALT_NODES) at the counted plies of the
 * judged clean sides, for the engine users planted on them: their engine isn't the judge's, as a real one's isn't.
 */
const ALT = Number(process.env.CHOICE_ALT_NODES ?? 300_000);
async function alt(slot: number, slots: number): Promise<void> {
  const { createNodeEngine, STOCKFISH_FULL_BUILD } = await import("@chessroyale/chess/node");
  const { duelPositions } = await import("@chessroyale/chess/duel");
  const { duelSkip } = await import("@chessroyale/anticheat");
  const { appendFileSync } = await import("node:fs");
  const engine = await createNodeEngine({ nodes: ALT, hashMb: 64 }, STOCKFISH_FULL_BUILD);
  const file = CACHE + `alt-${slot}.jsonl`;
  const lines = (re: RegExp) => readdirSync(CACHE).filter((f) => re.test(f)).flatMap((f) => readFileSync(CACHE + f, "utf8").split("\n").filter(Boolean));
  const done = new Set(lines(/^alt-\d+\.jsonl$/).map((l) => (JSON.parse(l) as { id: string }).id));
  const sides = new Map(readFileSync(CACHE + "sides.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Side).filter((s) => s.group === "clean").map((s) => [s.key + ":" + s.g, s]));
  for (;;) {
    let did = 0;
    const judged = lines(/^judged-\d+\.jsonl$/);
    for (let i = slot; i < judged.length; i += slots) {
      let o: { key: string; g: string; plies: { ply: number; m?: Parameters<typeof duelSkip>[0] }[] };
      try {
        o = JSON.parse(judged[i]!) as typeof o;
      } catch {
        continue;
      }
      const id = o.key + ":" + o.g;
      const s = sides.get(id);
      if (!s || done.has(id)) continue;
      const fens = duelPositions(s.moves);
      const top: Record<number, string[]> = {};
      for (const j of o.plies) if (j.m && duelSkip(j.m) === null) top[j.ply] = (await engine.topMovesAt(fens[j.ply]!, 3, ALT)).map((x) => x.move);
      appendFileSync(file, JSON.stringify({ id, top }) + "\n");
      done.add(id);
      did++;
    }
    if (!did) break;
  }
  engine.close();
  process.exit(0);
}
if (process.argv[2] === "alt") await alt(Number(process.argv[3]), Number(process.argv[4]));
