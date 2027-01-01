/**
 * Fair play beyond the moves: how people's moves get worse with only seconds left, by rating, from public games that carry Lichess's own
 * evaluations (no engine of ours). Somebody passing moves along by hand has no time for it there, so they play at their own strength.
 *   - `scan <range>`: a stretch of the month; every counted move as [rating band, seconds left before it, a position's phase and balance,
 *     loss], and every run of three own moves in a row with BURST seconds or less left before each. Cached, never committed, no names
 *     (people are numbered by a hash).
 *   - `read`: by rating, a move's loss with 2, 3 and 5 seconds left beside slower moves, the same kinds of positions and the same people;
 *     then how many bursts of three tell a weaker player from the 2200 they act, at 1 honest 2200 in 1,000.
 * A move counts from ply 16 on, in a position not decided (the mover's expected score 0.05 to 0.95); losses are in points (hundredths of a
 * game), at most 50. Time left is known to the second. Time trouble isn't a surprise burst: see the page (notes/anticheat/beyond-moves.md).
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-beyond/clocks.ts scan 150 | read
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { zstdDecompressSync } from "node:zlib";
import { mulberry32 } from "@chessroyale/core";
import { CACHE, evalCp, expectedOfCp, fnv1a } from "../anticheat-real/common.ts";
import { CHUNK, download, fileSize } from "../anticheat-real/scan.ts";
import { mean, quantile, sd } from "../anticheat-real/stats.ts";

const DIR = CACHE + "beyond/";
mkdirSync(DIR, { recursive: true });
const NAMES = [1200, 1400, 1600, 1800, 2000, 2200, 2400];
const bandOf = (r: number) => NAMES.findIndex((x) => Math.abs(r - x) < 100);
/** Seconds left before the move: at most 2, 3, 5, 10, 20, 60, more. */
const LEFT = [2, 3, 5, 10, 20, 60, Infinity];
const LABEL = ["2 s or less", "3 s", "4 to 5 s", "6 to 10 s", "11 to 20 s", "21 to 60 s", "over 60 s"];
/** [person, band, left's place, kind of position, loss] and runs [person, band, slowest left's place, three losses]. */
type Move = [number, number, number, number, number];
type Run = [number, number, number, number[]];
/**
 * The same seconds a move without time trouble: one-minute games (1+0, 1+1) from ply 16 on with 15 s or more left, each move played within
 * PACE seconds: a run of three is kept with `PACED` in place of the slowest clock, a move with LABEL.length. Ratings are bullet ratings there.
 */
const PACED = 9;
const PACE = 3;
const MOVE = /\[%eval ([^\]]+)\] \[%clk (\d+):(\d+):(\d+)\]/g;

async function scan(c: number): Promise<void> {
  const size = fileSize();
  const tmp = tmpdir() + `/beyond-clocks-${c}.zst`;
  await download(c * CHUNK, Math.min(size, (c + 1) * CHUNK), tmp);
  const buf = readFileSync(tmp);
  rmSync(tmp);
  const head = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 4, 0, 0, 0]);
  const moves: Move[] = [];
  const runs: Run[] = [];
  let games = 0;
  for (let at = buf.indexOf(head); at >= 0 && at + 12 <= buf.length; ) {
    const n = buf.readUInt32LE(at + 8);
    if (at + 12 + n > buf.length) break;
    for (const g of zstdDecompressSync(buf.subarray(at + 12, at + 12 + n)).toString("utf8").split("\n\n[Event ")) {
      if (!g.includes("[%eval") || g.includes('Title "BOT"')) continue;
      const h = (k: string) => {
        const i = g.indexOf(`[${k} "`);
        return i < 0 ? "" : g.slice(i + k.length + 3, g.indexOf('"', i + k.length + 3));
      };
      const [base, inc] = h("TimeControl").split("+").map(Number) as [number, number];
      if (!(base >= 60) || base + 40 * inc >= 1500) continue;
      const ev: number[] = [];
      const clk: number[] = [];
      for (const m of g.matchAll(MOVE)) {
        ev.push(expectedOfCp(evalCp(m[1]!)));
        clk.push(Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4]));
      }
      if (ev.length < 30) continue;
      games++;
      for (const side of [0, 1] as const) {
        const b = bandOf(Number(h(side ? "BlackElo" : "WhiteElo")));
        if (b < 0) continue;
        const who = fnv1a(h(side ? "Black" : "White").toLowerCase());
        let run: number[] = [];
        let worst = 0;
        let paced: number[] = [];
        for (let p = 16 + side; p < ev.length; p += 2) {
          const was = side ? 1 - ev[p - 1]! : ev[p - 1]!;
          const now = side ? 1 - ev[p]! : ev[p]!;
          const left = clk[p - 2]!;
          const k = LEFT.findIndex((x) => left <= x);
          if (was < 0.05 || was > 0.95) {
            run = [];
            paced = [];
            worst = 0;
            continue;
          }
          const loss = Math.round(Math.min(50, Math.max(0, (was - now) * 100)) * 10) / 10;
          // (A kind of position: how far into the game, and how level.)
          const kind = (p < 30 ? 0 : p < 50 ? 1 : p < 80 ? 2 : 3) * 3 + (Math.abs(was - 0.5) < 0.1 ? 0 : Math.abs(was - 0.5) < 0.25 ? 1 : 2);
          if (base === 60 && left >= 15 && left - clk[p]! + inc <= PACE) {
            moves.push([who, b, LABEL.length, kind, loss]);
            paced.push(loss);
            if (paced.length === 3) {
              runs.push([who, b, PACED, paced]);
              paced = [];
            }
          } else paced = [];
          // (Slow moves are plenty: one in eight is kept.)
          if (k < 5 || (fnv1a(h("Site") + p) >>> 9) % 8 === 0) moves.push([who, b, k, kind, loss]);
          if (k <= 2) {
            run.push(loss);
            worst = Math.max(worst, k);
            if (run.length === 3) {
              runs.push([who, b, worst, run]);
              run = [];
              worst = 0;
            }
          } else {
            run = [];
            worst = 0;
          }
        }
      }
    }
    at = buf.indexOf(head, at + 12 + n);
  }
  writeFileSync(DIR + `clocks-${c}.json`, JSON.stringify({ moves, runs }));
  console.log(`range ${c}: ${games} games with evaluations, ${moves.length} moves, ${runs.length} bursts`);
}

function read(): void {
  const all = readdirSync(DIR).filter((x) => /^clocks-\d+\.json$/.test(x)).map((f) => JSON.parse(readFileSync(DIR + f, "utf8")) as { moves: Move[]; runs: Run[] });
  const moves = all.flatMap((x) => x.moves);
  const runs = all.flatMap((x) => x.runs);
  console.log(`${moves.length} moves, ${runs.filter((r) => r[2] < PACED).length} bursts of three with 5 s or less before each, ${runs.filter((r) => r[2] === PACED).length} at a one-minute game's pace`);
  console.log("\nPoints lost a move (moves), by seconds left before it:");
  console.log(`| Rating | ${LABEL.join(" | ")} |\n| --- |${" --- |".repeat(LABEL.length)}`);
  const at = (b: number, k: number) => moves.filter((m) => m[1] === b && m[2] === k);
  const grid = NAMES.map((_, b) => LABEL.map((_, k) => at(b, k)));
  const paced = NAMES.map((_, b) => at(b, LABEL.length));
  const per = (v: Move[]) => mean(v.map((m) => m[4]));
  grid.forEach((row, b) => console.log(`| ${NAMES[b]} | ${row.map((v) => `${per(v).toFixed(1)} (${v.length})`).join(" | ")} |`));
  console.log(`\nOne-minute games, 15 s or more left, each move within ${PACE} s: ${paced.map((v, b) => `${NAMES[b]}: ${per(v).toFixed(1)} (${v.length}; 10+ lost ${((100 * v.filter((m) => m[4] >= 10).length) / v.length).toFixed(0)}%)`).join("; ")}`);
  console.log("\nTimes worse than the same rating's moves with over 60 s left in the same kinds of positions; in brackets, the same people's (people with 10+ such moves and 10+ slow ones):");
  for (const [b, row] of grid.entries()) {
    const slow = new Map<number, number>();
    for (let k = 0; k < 12; k++) slow.set(k, per(row[6]!.filter((m) => m[3] === k)));
    const own = new Map<number, number[]>();
    for (const m of row[6]!) own.set(m[0], [...(own.get(m[0]) ?? []), m[4] / slow.get(m[3])!]);
    const cells = [0, 1, 2, 3].map((k) => {
      const v = row[k]!.filter((m) => slow.get(m[3])! > 0);
      const like = per(v) / mean(v.map((m) => slow.get(m[3])!));
      const fast = new Map<number, number[]>();
      for (const m of v) fast.set(m[0], [...(fast.get(m[0]) ?? []), m[4] / slow.get(m[3])!]);
      const pairs = [...fast].filter(([w, x]) => x.length >= 10 && (own.get(w)?.length ?? 0) >= 10).map(([w, x]) => [mean(x), mean(own.get(w)!)] as const);
      return `${LABEL[k]}: ${like.toFixed(2)} (${pairs.length < 15 ? `${pairs.length} people, too few` : `${(mean(pairs.map((p) => p[0])) / mean(pairs.map((p) => p[1]))).toFixed(2)}, ${pairs.length} people`})`;
    });
    console.log(`  ${NAMES[b]}: ${cells.join("; ")}`);
  }

  // ---------------- Bursts ----------------
  const CUTS = [1, 3, 6, 12, 25];
  const cls = (l: number) => CUTS.filter((c) => l >= c).length;
  const rnd = mulberry32(7);
  const half = (who: number) => (who >>> 16) & 1;
  for (const [name, upTo] of [["Bursts of three with 5 s or less left before each move", 2], [`Bursts of three at a one-minute game's pace (${PACE} s a move)`, PACED]] as const) {
    const of = (b: number, h: 0 | 1) => runs.filter((r) => r[1] === b && (upTo === PACED ? r[2] === PACED : r[2] <= upTo) && half(r[0]) === h);
    const freq = (b: number, h: 0 | 1) => {
      const n = [1, 1, 1, 1, 1, 1];
      for (const r of of(b, h)) for (const l of r[3]) n[cls(l)]!++;
      const z = n.reduce((t, x) => t + x, 0);
      return n.map((x) => x / z);
    };
    console.log(`\n${name}, to tell who somebody is (weights set on half the people, read on the other half):`);
    for (const act of [5, 6]) {
      const cells = [0, 1, 2, 4].map((real) => {
        const [fa, fr] = [freq(act, 0), freq(real, 0)];
        const say = (r: Run) => r[3].reduce((t, l) => t + Math.log(fr[cls(l)]! / fa[cls(l)]!), 0);
        const [A, R] = [of(act, 1).map((r) => [r[0], say(r)] as const), of(real, 1).map((r) => say(r))];
        if (A.length < 100 || R.length < 100) return `${NAMES[real]}: too few (${A.length}, ${R.length})`;
        // (How much honest people of the acted rating differ beyond luck, from those with 5 bursts or more: added to each honest career.)
        const by = new Map<number, number[]>();
        for (const [w, x] of A) by.set(w, [...(by.get(w) ?? []), x]);
        const many = [...by.values()].filter((x) => x.length >= 5);
        const spread = many.length < 20 ? 0 : Math.sqrt(Math.max(0, sd(many.map(mean)) ** 2 - mean(many.map((x) => sd(x) ** 2 / x.length))));
        const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
        const catchAt = (n: number) => {
          const honest = Array.from({ length: 20_000 }, () => {
            const d = spread * gauss();
            let t = 0;
            for (let i = 0; i < n; i++) t += A[Math.floor(rnd() * A.length)]![1] + d;
            return t;
          });
          const bar = quantile(honest, 0.999);
          let hit = 0;
          for (let i = 0; i < 4000; i++) {
            const d = spread * gauss();
            let t = 0;
            for (let j = 0; j < n; j++) t += R[Math.floor(rnd() * R.length)]! + d;
            if (t > bar) hit++;
          }
          return hit / 4000;
        };
        const sizes = [1, 2, 3, 5, 10, 20, 40, 80, 150, 250, 400];
        const got = sizes.map(catchAt);
        const need = (q: number) => sizes[got.findIndex((x) => x >= q)] ?? "over 400";
        return `${NAMES[real]}: half found by ${need(0.5)} bursts, 9 in 10 by ${need(0.9)} (one burst ${(100 * got[0]!).toFixed(1)}%, five ${(100 * got[3]!).toFixed(0)}%; people differ by ${spread.toFixed(2)}, ${many.length} people; bursts ${A.length} and ${R.length})`;
      });
      console.log(`  acting ${NAMES[act]}:\n    ${cells.join("\n    ")}`);
    }
  }
}
const [mode, a] = process.argv.slice(2);
if (mode === "scan") await scan(Number(a));
else if (mode === "read") read();
else throw new Error("scan <range> | read");
