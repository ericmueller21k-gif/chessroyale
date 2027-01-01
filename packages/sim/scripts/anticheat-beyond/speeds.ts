/**
 * Fair play beyond the moves, part 1: how far apart one honest person's strengths at bullet (1+1 and 2+1), blitz and rapid are, and what a
 * gap that holds over many games says (notes/briefs/anticheat-actor.md, helper B). Ratings and results only, from Lichess's open database
 * (CC0); no engine.
 *   - `scan <slot> <slots> <ranges>`: every player's games in each speed, from `ranges` stretches of the month side by side (so a person
 *     has many games there): each game's time, rating before, the opponent's and the result. Cached, never committed.
 *   - `labels`: Lichess's public marks for the players with EACH games or more in two speeds (marked accounts aren't honest people).
 *   - `read`: each person's strength in a speed is the rating their results there point to (`strength`). The slower one is read against what
 *     their faster one says (a line fitted on one half of the people, read on the other). An actor is joined from two real people: a
 *     stronger one's slow games and a weaker one's fast games, so nothing about the act itself can give it away.
 * Prints totals only, never a name.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/speeds.ts scan 0 4 24 | labels | read
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { CACHE, MONTH, fnv1a, splitOf } from "../anticheat-real/common.ts";
import { CHUNK, download, fileSize } from "../anticheat-real/scan.ts";
import { mean, quantile, sd } from "../anticheat-real/stats.ts";
import { zstdDecompressSync } from "node:zlib";

const DIR = CACHE + "beyond/";
mkdirSync(DIR, { recursive: true });
const SPEEDS = ["bullet", "blitz", "rapid"] as const;
type Speed = (typeof SPEEDS)[number];
/** HunChess's clocks by Lichess's: 1+0 and 1+1 to 2+1 are bullet, 3+0 to 5+3 blitz, 7+2 to 15+10 rapid. */
function speed(tc: string): Speed | null {
  const [b, i] = tc.split("+").map(Number) as [number, number];
  const est = b + 40 * i;
  if (!Number.isFinite(est) || b < 60) return null;
  return est < 180 ? "bullet" : est < 480 ? "blitz" : est < 1500 ? "rapid" : null;
}
/** One player's games in a speed: [time, rating before, opponent's rating, result]. */
type Row = [number, number, number, number];

async function scan(slot: number, slots: number, ranges: number): Promise<void> {
  const size = fileSize();
  // (Side by side from the middle of the month: the same people over the same days.)
  const first = Math.floor(size / CHUNK / 2);
  for (let c = slot; c < ranges; c += slots) {
    const out = DIR + `speeds-${c}.json`;
    if (existsSync(out)) continue;
    const from = (first + c) * CHUNK;
    const tmp = tmpdir() + `/beyond-${c}.zst`;
    await download(from, Math.min(size, from + CHUNK), tmp);
    const buf = readFileSync(tmp);
    const head = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 4, 0, 0, 0]);
    const by: Record<string, Partial<Record<Speed, Row[]>>> = {};
    let games = 0;
    for (let at = buf.indexOf(head); at >= 0 && at + 12 <= buf.length; ) {
      const n = buf.readUInt32LE(at + 8);
      if (at + 12 + n > buf.length) break;
      // (Headers only. A game cut by a frame's edge is left out.)
      for (const g of zstdDecompressSync(buf.subarray(at + 12, at + 12 + n)).toString("utf8").split("\n\n[Event ")) {
        const h = (k: string) => {
          const i = g.indexOf(`[${k} "`);
          return i < 0 ? "" : g.slice(i + k.length + 3, g.indexOf('"', i + k.length + 3));
        };
        const sp = speed(h("TimeControl"));
        const res = { "1-0": 1, "0-1": 0, "1/2-1/2": 0.5 }[h("Result")];
        const [w, b] = [Number(h("WhiteElo")), Number(h("BlackElo"))];
        if (!sp || res === undefined || !w || !b || h("WhiteTitle") === "BOT" || h("BlackTitle") === "BOT") continue;
        const t = Date.parse(`${h("UTCDate").replace(/\./g, "-")}T${h("UTCTime")}Z`) / 1000;
        games++;
        ((by[h("White").toLowerCase()] ??= {})[sp] ??= []).push([t, w, b, res]);
        ((by[h("Black").toLowerCase()] ??= {})[sp] ??= []).push([t, b, w, 1 - res]);
      }
      at = buf.indexOf(head, at + 12 + n);
    }
    writeFileSync(out, JSON.stringify(by));
    spawnSync("rm", ["-f", tmp]);
    console.log(`range ${c}: ${games} games, ${Object.keys(by).length} players`);
  }
}

/** Every player's games by speed over the ranges read, in time order. */
function load(): Map<string, Partial<Record<Speed, Row[]>>> {
  const all = new Map<string, Partial<Record<Speed, Row[]>>>();
  for (const f of readdirSync(DIR).filter((x) => /^speeds-\d+\.json$/.test(x)))
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(DIR + f, "utf8")) as Record<string, Partial<Record<Speed, Row[]>>>)) {
      const p = all.get(k) ?? {};
      for (const s of SPEEDS) if (v[s]) p[s] = [...(p[s] ?? []), ...v[s]!];
      all.set(k, p);
    }
  for (const p of all.values()) for (const s of SPEEDS) p[s]?.sort((a, b) => a[0] - b[0]);
  return all;
}

/** The rating these games' results point to, held near the rating they were played at by two draws' worth of games. */
export function strength(g: readonly Row[]): number {
  const start = mean(g.map((x) => x[1]));
  let r = start;
  for (let it = 0; it < 30; it++) {
    let d = 0;
    let h = 0;
    for (const [, , o, s] of [...g, [0, 0, start, 0.5] as Row, [0, 0, start, 0.5] as Row]) {
      const e = 1 / (1 + 10 ** ((o - r) / 400));
      d += s - e;
      h += (e * (1 - e) * Math.LN10) / 400;
    }
    r += Math.max(-200, Math.min(200, d / h));
  }
  return r;
}

const PAIRS: [Speed, Speed][] = [["rapid", "blitz"], ["rapid", "bullet"], ["blitz", "bullet"]];
const EACH = Number(process.env.EACH ?? 10);

function labels(): void {
  const keys = [...load()].filter(([, p]) => PAIRS.some(([a, b]) => (p[a]?.length ?? 0) >= EACH && (p[b]?.length ?? 0) >= EACH)).map(([k]) => k);
  const file = DIR + "labels.json";
  const out: Record<string, 0 | 1 | 2> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const ask = keys.filter((k) => out[k] === undefined).sort((a, b) => fnv1a(a) - fnv1a(b)).slice(0, Number(process.env.ASK ?? 9000));
  for (let i = 0; i < ask.length; i += 300) {
    const r = spawnSync("curl", ["-sS", "-X", "POST", "-H", "Content-Type: text/plain", "-A", "research-script", "--data-binary", "@-", "https://lichess.org/api/users?profile=false"], { input: ask.slice(i, i + 300).join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    let got: { id: string; tosViolation?: boolean; disabled?: boolean }[];
    try {
      got = JSON.parse(r.stdout);
    } catch {
      console.log(`refused after ${i}: run it again in a minute`);
      break;
    }
    for (const k of ask.slice(i, i + 300)) out[k] = 2;
    for (const u of got) out[u.id] = u.tosViolation ? 1 : u.disabled ? 2 : 0;
    spawnSync("sleep", ["1"]);
  }
  writeFileSync(file, JSON.stringify(out));
  const v = keys.map((k) => out[k]);
  console.log(`${keys.length} people with ${EACH}+ games in two speeds: ${v.filter((x) => x === 0).length} clean, ${v.filter((x) => x === 1).length} marked, ${v.filter((x) => x === 2).length} closed or missing, ${v.filter((x) => x === undefined).length} not asked`);
}

const [mode, a, b, c] = process.argv.slice(2);
if (process.argv[1]?.endsWith("speeds.ts")) {
  if (mode === "scan") await scan(Number(a), Number(b), Number(c));
  else if (mode === "labels") labels();
  else if (mode === "read") read();
  else throw new Error(`scan <slot> <slots> <ranges> | labels | read (${MONTH})`);
}

function read(): void {
  const all = load();
  const label: Record<string, 0 | 1 | 2> = existsSync(DIR + "labels.json") ? JSON.parse(readFileSync(DIR + "labels.json", "utf8")) : {};
  console.log(`${all.size} players seen`);
  for (const [slow, fast] of PAIRS)
    for (const each of [3, 10, 20, 50]) {
      const people = [...all].flatMap(([k, p]) => {
        const [x, y] = [p[slow], p[fast]];
        if ((x?.length ?? 0) < each || (y?.length ?? 0) < each) return [];
        // (The newest `each` in both, so every row rests on the same number of games.)
        return [{ k, half: splitOf(k), l: label[k], s: strength(x!.slice(-each)), f: strength(y!.slice(-each)) }];
      });
      const known = people.filter((x) => x.l !== undefined);
      const clean = known.filter((x) => x.l === 0);
      if (clean.length < 100) {
        console.log(`${slow} over ${fast}, ${each}+ each: ${people.length} people, ${clean.length} known clean: too few`);
        continue;
      }
      const line = ([0, 1] as const).map((h) => {
        const t = clean.filter((x) => x.half !== h);
        const [mf, ms] = [mean(t.map((x) => x.f)), mean(t.map((x) => x.s))];
        const k = t.reduce((q, x) => q + (x.f - mf) * (x.s - ms), 0) / t.reduce((q, x) => q + (x.f - mf) ** 2, 0);
        return (f: number) => ms + k * (f - mf);
      });
      const over = (x: { half: 0 | 1; s: number; f: number }) => x.s - line[x.half]!(x.f);
      const o = clean.map(over);
      const marked = known.filter((x) => x.l === 1).map(over);
      // (What luck alone gives a strength from this many games, both speeds: the rest is how much people really differ.)
      const luck = Math.sqrt(2 / (each * 0.2 * (Math.LN10 / 400) ** 2)) * (each / (each + 2));
      const beyond = Math.sqrt(Math.max(0, sd(o) ** 2 - luck ** 2));
      const at = [300, 400, 500, 600].map((d) => `${d}+: ${((1000 * o.filter((x) => x >= d).length) / o.length).toFixed(1)} (${o.filter((x) => x >= d).length} clean, ${marked.filter((x) => x >= d).length} marked)`);
      console.log(`${slow} over ${fast}, ${each} each: ${clean.length} clean, ${marked.length} marked; spread ${sd(o).toFixed(0)} (beyond luck ${beyond.toFixed(0)}), 99th / 99.9th percentile ${quantile(o, 0.99).toFixed(0)} / ${quantile(o, 0.999).toFixed(0)}; per 1,000 clean ${at.join(", ")}`);
      // (The other way round: what a point of slow strength says for the fast one; look.ts's SLOPE and STRAY.)
      const [ms, mf] = [mean(clean.map((x) => x.s)), mean(clean.map((x) => x.f))];
      const back = clean.reduce((q, x) => q + (x.s - ms) * (x.f - mf), 0) / clean.reduce((q, x) => q + (x.s - ms) ** 2, 0);
      const strong = clean.filter((x) => x.s >= 2100);
      console.log(`   ${fast} from ${slow}: ${back.toFixed(2)} a point, spread ${sd(clean.map((x) => x.f - mf - back * (x.s - ms))).toFixed(0)}; at 2100 and over ${strong.length} people, spread ${strong.length > 20 ? sd(strong.map((x) => x.f - mf - back * (x.s - ms))).toFixed(0) : "?"}`);
      // The actor: a stronger person's slow games, a weaker one's fast ones. The bar: 1 honest person in 1,000.
      const bar = quantile(o, 0.999);
      const near = (r: number, key: "s" | "f") => clean.filter((x) => Math.abs(x[key] - r) <= 60);
      const cells: string[] = [];
      for (const act of [2200, 2400])
        for (const real of [1200, 1600, 2000]) {
          // (`real` is their strength in the slow speed, so their fast games are those of somebody whose slow ones say `real`.)
          const [S, F] = [near(act, "s"), near(real, "s")];
          if (S.length < 15 || F.length < 15) {
            cells.push(`${real} as ${act}: too few`);
            continue;
          }
          let hit = 0;
          for (let i = 0; i < 2000; i++) {
            const x = S[fnv1a(`s${i}`) % S.length]!;
            const y = F[fnv1a(`f${i}`) % F.length]!;
            if (x.s - line[y.half]!(y.f) >= bar) hit++;
          }
          cells.push(`${real} as ${act}: ${Math.round(hit / 20)}%`);
        }
      console.log(`   past the 1 in 1,000 bar (${bar.toFixed(0)}): ${cells.join(", ")}`);
    }
}
