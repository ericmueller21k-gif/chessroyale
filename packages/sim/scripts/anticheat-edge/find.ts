/**
 * The honest people a check would get wrong (the 1 v 1's hardest honest players), step 1: one month of Lichess's open database
 * (database.lichess.org, CC0), the games of a quarter of its players by a hash of the name. Never the eighth the earlier runs drew from
 * (anticheat-real's `sampled`) nor the sixteenth the case reader's exams draw from. As much of the month from its start as there is time for (RANGES). The cache is never committed; nothing prints a name.
 *
 *   ANTICHEAT_MONTH=2026-04 npx tsx packages/sim/scripts/anticheat-edge/find.ts [procs=4]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { CACHE, fnv1a, sampled, type GameRec } from "../anticheat-real/common.ts";
import { CHUNK, chunkGames, fileSize } from "../anticheat-real/scan.ts";

export const DIR = CACHE + "edge/";
export const kept = (name: string): boolean => !sampled(name) && fnv1a(name.toLowerCase()) % 4 === 1;
/** A kept game, its range and its place there. */
export type Kept = [rec: GameRec, c: number, seen: number];

async function rows(k: number, of: number): Promise<void> {
  const size = fileSize();
  const n = Math.min(Number(process.env.RANGES ?? 1e9), Math.ceil(size / CHUNK));
  for (let c = k; c < n; c += of) {
    const file = DIR + `games-${c}.jsonl.gz`;
    if (existsSync(file)) continue;
    for (let attempt = 0; ; attempt++) {
      const out: Buffer[] = [];
      let games = 0;
      try {
        await chunkGames(c, size, DIR + `raw-${process.pid}.zst`, (r, _at, seen) => {
          games++;
          out.push(Buffer.from(JSON.stringify([r, c, seen]) + "\n"));
        }, true, kept);
        writeFileSync(file + `.${process.pid}`, gzipSync(Buffer.concat(out), { level: 1 }));
        renameSync(file + `.${process.pid}`, file);
        console.log(`${new Date().toISOString().slice(11, 19)} range ${c} of ${n}: ${games} games kept`);
        break;
      } catch (e) {
        console.error(`range ${c}: ${String(e)}`);
        if (attempt >= 3) throw e;
      }
    }
  }
}

if (process.argv[1]?.endsWith("anticheat-edge/find.ts")) {
  const [a, b] = process.argv.slice(2);
  mkdirSync(DIR, { recursive: true });
  if (b !== undefined) await rows(Number(a), Number(b));
  else {
    const procs = Number(a ?? 4);
    const codes = await Promise.all(Array.from({ length: procs }, (_, k) => new Promise<number>((r) => spawn("npx", ["tsx", new URL(import.meta.url).pathname, String(k), String(procs)], { stdio: "inherit" }).on("exit", (c) => r(c ?? 1)))));
    console.log(`exit codes ${codes.join(" ")}`);
    process.exit(Math.max(...codes));
  }
}
