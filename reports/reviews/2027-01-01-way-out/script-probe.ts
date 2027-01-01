/**
 * Made-up sealed files for way-out-unseen.ts (no real people). Each case's `check` output says whether the script sees the hole.
 *   npx tsx reports/reviews/2027-01-01-way-out/script-probe.ts <work folder>      # ONLY=<cases>; CHECK=1: no `read`, seconds instead of two minutes
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { Sealed, makeKeys } from "../../../packages/sim/scripts/anticheat-real/seal.ts";
import { rndOf } from "../../../packages/sim/scripts/anticheat-real/release-options.ts";

const W = process.argv[2]!;
const E = ["Stockfish 19, full network", "Stockfish 16, phone"];
const MOVES = "abcdefghij".split("").map((x) => `${x}1${x}2`);
type Case = { name: string; lostSpot?: boolean; unscored?: boolean; errorAsked?: boolean; read?: boolean };
function build(c: Case) {
  const dir = `${W}/${c.name}/`;
  rmSync(dir, { recursive: true, force: true });
  for (const d of ["prices", "asked", "out"]) mkdirSync(dir + d, { recursive: true });
  const pub = makeKeys(dir);
  const people = new Sealed(dir + "people.sealed", pub);
  const prices = new Sealed(dir + "prices/x.sealed", pub);
  const asked = new Sealed(dir + "asked/x.sealed", pub);
  const rnd = rndOf(5);
  for (let p = 0; p < 20; p++) for (let n = 0; n < 12; n++) {
    const plies: unknown[] = [], fill: unknown[] = [];
    const a: { p: number; n: number; at: Record<string, unknown>; more: Record<string, unknown> } = { p, n, at: {}, more: {} };
    for (let i = 0; i < 20; i++) {
      const ply = 12 + 2 * i;
      const won = i >= 14;
      const top = won ? 0.995 : 0.4 + 0.3 * rnd();
      const scores = MOVES.slice(0, 8).map((m, k) => [m, Math.round(1e4 * (top - k * (won ? 0.0004 : 0.02) * (0.5 + rnd()))) / 1e4]).sort((x, y) => (y[1] as number) - (x[1] as number));
      const at = Math.min(7, Math.floor(rnd() ** 2 * 8));
      const own = scores[at]![0] as string;
      const maia = MOVES.map((m) => [m, m === own ? 0.35 : 0.07]);
      const e = scores.map((s) => s[1] as number);
      const m = { ply, move: own, best: scores[0]![0], loss: 100 * (e[0]! - e[at]!), rank: at + 1, bestExp: e[0], gap: 100 * (e[0]! - e[1]!), near: 2, legal: 25, place: at, ties: 1, sound: 5, classes: { near: [], good: [] } };
      if (won) { plies.push({ ply, decided: true }); fill.push({ ply, m, scores, maia }); } else plies.push({ ply, m, scores, human: [0.45, 0.35], maia: [maia] });
      const extra = c.unscored && p < 6;
      a.at[ply] = Object.fromEntries(E.map((x) => [x, extra ? [["h7h8q", 40]] : scores.slice(0, 3).map((s, k) => [s[0], 40 - 5 * k])]));
    }
    if (c.lostSpot && p === 0 && n === 0) {
      // A lost position the first quick look called decided, which the second called not quite lost: fill.ts judges and prices it; fill-ask.ts skips it (the judge's best at 0.03 or under).
      const scores = MOVES.slice(0, 8).map((m, k) => [m, 0.006 - k * 0.0005]);
      plies.push({ ply: 90, decided: true });
      fill.push({ ply: 90, m: { ply: 90, move: MOVES[0], best: MOVES[0], loss: 0, rank: 1, bestExp: 0.006, gap: 0.05, near: 8, legal: 25, place: 0, ties: 1 }, scores, maia: MOVES.map((m) => [m, 0.1]) });
    }
    people.line(JSON.stringify({ p, n, level: 1600, above: false, lv: [1600], plies }));
    prices.line(JSON.stringify({ p, n, plies: fill }));
    asked.line(JSON.stringify(c.errorAsked && p === 0 && n === 0 ? { p, n, error: "missing" } : a));
  }
  const run = (step: string) => {
    try { return execFileSync("npx", ["tsx", "packages/sim/scripts/anticheat-real/way-out-unseen.ts", step, dir + "people.sealed", dir + "prices", dir + "asked", dir + "key.pem", dir + "out"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { const x = e as { stdout: string; stderr: string }; return `STOPPED\n${x.stdout}${x.stderr.split("\n").filter((l) => /Error/.test(l)).join("\n")}`; }
  };
  console.log(`\n=== ${c.name}\n${run("check")}`);
  if (c.read) console.log(run("read").split("\n").filter((l) => /^\| (best move always|any of|Who|best half|everybody)|^FAIL|^PASS|STOPPED|Error/.test(l)).join("\n"));
}
for (const c of ([{ name: "whole", read: true }, { name: "lost-spot", lostSpot: true }, { name: "unscored-choice", unscored: true, read: true }, { name: "asked-error-line", errorAsked: true }] as Case[]).filter((c) => !process.env.ONLY || process.env.ONLY.split(",").includes(c.name))) build({ ...c, read: c.read && !process.env.CHECK });
