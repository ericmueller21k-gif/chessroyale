/**
 * The case reader's people, step 1 (docs/areas/fairplay.md): where the games of a fresh sample of one month's players are in Lichess's open
 * database (database.lichess.org, CC0). Fresh: never the eighth of all players the earlier runs drew from (anticheat-real's `sampled`), nor
 * a player whose tag the ideas helper listed (USED). Kept: a sixteenth of the other players by a hash of the name, and everyone seen at
 * STRONG or more in STRONG_RANGES ranges of the month. A row holds no moves: the game's place in the file and what choosing players needs.
 * The cache (packages/sim/data/anticheat-real/<month>/people/) is never committed, and nothing here prints a name.
 *
 *   ANTICHEAT_MONTH=2026-06 npx tsx packages/sim/scripts/anticheat-people/find.ts strong | rows [procs=4]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { CACHE, fnv1a, sampled, type GameRec } from "../anticheat-real/common.ts";
import { CHUNK, chunkGames, fileSize } from "../anticheat-real/scan.ts";

export const DIR = CACHE + "people/";
export const STRONG = 2400;
const STRONG_RANGES = 12;
const ME = new URL(import.meta.url).pathname;

/** Four hex digits that stand for a player in the list of those already used (each matches hundreds of accounts, so it points at nobody). */
export const usedTag = (name: string): string => (fnv1a(name.toLowerCase() + "#used") >>> 16).toString(16).padStart(4, "0");
const used = (): Set<string> => new Set(existsSync(DIR + "used.txt") ? (readFileSync(DIR + "used.txt", "utf8").match(/[0-9a-f]{4}/g) ?? []) : []);
/** Whose games this run keeps. */
export function keeper(strong: ReadonlySet<string>): (name: string) => boolean {
  return (name) => !sampled(name) && (fnv1a(name.toLowerCase()) % 16 === 3 || strong.has(name.toLowerCase()));
}
/** A string's own copy: one cut from a frame's text keeps the whole 35 MB frame in memory for as long as it's held. */
const own = (s: string): string => Buffer.from(s, "utf8").toString("utf8");

/** time, clock, rating before, opponent's, score, side (0 White), range, place among the range's games, check of the moves, plies, tag of the first 16 plies */
export type Row = [number, string, number, number, number, 0 | 1, number, number, number, number, number];
export const checkOf = (san: string): number => fnv1a(san) & 0xffff;

async function strong(k: number, of: number): Promise<void> {
  const size = fileSize();
  const n = Math.ceil(size / CHUNK);
  const names = new Set<string>();
  for (let i = k; i < STRONG_RANGES; i += of)
    await chunkGames(Math.floor(((i + 0.5) / STRONG_RANGES) * n), size, DIR + `raw-${process.pid}.zst`, (r) => {
      if (r[5] >= STRONG && !sampled(r[3])) names.add(own(r[3].toLowerCase()));
      if (r[6] >= STRONG && !sampled(r[4])) names.add(own(r[4].toLowerCase()));
    }, true, () => true);
  writeFileSync(DIR + `strong-${k}.json`, JSON.stringify([...names]));
}

export const strongNames = (): Set<string> => new Set([0, 1, 2, 3].flatMap((k) => JSON.parse(readFileSync(DIR + `strong-${k}.json`, "utf8")) as string[]));

async function rows(k: number, of: number): Promise<void> {
  const size = fileSize();
  const n = Math.ceil(size / CHUNK);
  const keep = keeper(strongNames());
  const skip = used();
  // (PEOPLE_BACK: from the month's end, for more processes beside a run going forward: whichever reaches a range first reads it.)
  for (let j = k; j < n; j += of) {
    const c = process.env.PEOPLE_BACK ? n - 1 - j : j;
    const file = DIR + `rows-${c}.json.gz`;
    if (existsSync(file)) continue;
    for (let attempt = 0; ; attempt++) {
      const by: Record<string, Row[]> = {};
      const titles: Record<string, string> = {};
      const clocks = new Map<string, string>();
      let games = 0;
      try {
        await chunkGames(c, size, DIR + `raw-${process.pid}.zst`, (r: GameRec, _at, seen) => {
          games++;
          const plies = r[12].length;
          let clock = clocks.get(r[2]);
          if (clock === undefined) clocks.set((clock = own(r[2])), clock);
          const open = fnv1a(r[11].split(" ", 16).join(" "));
          for (const side of [0, 1] as const) {
            const name = r[side ? 4 : 3];
            if (!keep(name) || skip.has(usedTag(name))) continue;
            const key = own(name.toLowerCase());
            (by[key] ??= []).push([r[1], clock, r[side ? 6 : 5], r[side ? 5 : 6], side ? 1 - r[9] : r[9], side, c, seen, checkOf(r[11]), plies, open]);
            if (r[side ? 8 : 7]) titles[key] = own(r[side ? 8 : 7]);
          }
        }, true, keep);
        writeFileSync(file + `.${process.pid}`, gzipSync(JSON.stringify({ c, by, titles }), { level: 3 }));
        renameSync(file + `.${process.pid}`, file);
        console.log(`${new Date().toISOString().slice(11, 19)} range ${c} of ${n}: ${games} games, ${Object.keys(by).length} players`);
        break;
      } catch (e) {
        console.error(`range ${c}: ${String(e)}`);
        if (attempt >= 3) throw e;
      }
    }
  }
}

if (process.argv[1]?.endsWith("anticheat-people/find.ts")) {
  const [mode, a, b] = process.argv.slice(2);
  mkdirSync(DIR, { recursive: true });
  if (b !== undefined) await (mode === "strong" ? strong : rows)(Number(a), Number(b));
  else {
    const procs = mode === "strong" ? 4 : Number(a ?? 4);
    const codes = await Promise.all(Array.from({ length: procs }, (_, k) => new Promise<number>((r) => spawn("npx", ["tsx", ME, mode!, String(k), String(procs)], { stdio: "inherit" }).on("exit", (c) => r(c ?? 1)))));
    console.log(`${mode}: exit codes ${codes.join(" ")}`);
    process.exit(Math.max(...codes));
  }
}
