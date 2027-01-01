/**
 * The plain-answers Reader (packages/anticheat/src/plain-answers.ts: taking back, and only moves, against a person's own quickest) on the
 * hardest honest people, with clocks in hundredths of a second. Totals only.
 *
 *   npx tsx packages/sim/scripts/anticheat-edge/plain-edge.ts packages/sim/data/anticheat-edge
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { mulberry32 } from "@chessroyale/core";
import { PLAIN, ownQuickest, plainAnswers, plainEvidence, plainKind, plainStep } from "../../../anticheat/src/plain-answers.ts";
import type { DuelMove } from "@chessroyale/anticheat";
import { toUci } from "../anticheat-real/judge.ts";
import { exchange, look, play, sq, start } from "../anticheat-decoy/board.ts";

interface Line { k: string; kind: string; sp: "bullet" | "blitz" | "rapid"; games: { at: number; side: 0 | 1; san: string; clk: number[]; base: number; inc: number; r: number }[] }
const dir = process.argv[2]!;
/** RAW=1: as it was read before (the increment counted even where the player gave it up). */
const BERSERK = !process.env.RAW;
type G = { at: number; speed: Line["sp"]; moves: DuelMove[] };
const people = gunzipSync(readFileSync(`${dir}/clocks.jsonl.gz`)).toString("utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Line).map((x) => ({ kind: x.kind, sp: x.sp, rating: x.games[0]?.r ?? 0, games: x.games.flatMap((g): G[] => {
  const uci = toUci(g.san.split(" "));
  if (!uci || uci.length < 24) return [];
  const b = start();
  const s = g.side ? -1 : 1;
  // A tournament's "berserk": half the clock and no increment. Counting one anyway makes every premove look like a wait of exactly that long.
  const inc = BERSERK && g.clk[g.side]! <= g.base * 55 ? 0 : g.inc;
  const moves: DuelMove[] = [];
  let took = 0;
  uci.forEach((u, i) => {
    if (i % 2 === g.side && i >= 12 && g.clk[i] !== undefined) {
      const { legal } = look(b, s);
      const back = took > 0 && sq(u.slice(2)) === sq(uci[i - 1]!.slice(2)) && exchange(b, sq(u.slice(2)), s).gain > 0;
      moves.push({ ply: i, move: u, best: u, legal, recapture: back, thinkMs: Math.max(0, (g.clk[i - 2]! - g.clk[i]!) * 10 + inc * 1000), clockMs: g.clk[i - 2]! * 10 } as DuelMove);
    }
    took = play(b, u);
  });
  return [{ at: g.at, speed: x.sp, moves }];
}) }));
const q = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))] ?? NaN;
const ev = (p: (typeof people)[number], from: number, to: number) => plainAnswers(p.games.slice(from, to))?.evidence ?? null;
console.log("| Kind | people | read | evidence after 30 games: middle / 90 in 100 / highest | over 1 / 2 / 3 | premoved answers, share |\n|---|---|---|---|---|---|");
for (const kind of [...new Set(people.map((p) => p.kind)), "everybody"]) {
  const g = people.filter((p) => kind === "everybody" || p.kind === kind);
  const e = g.map((p) => ev(p, 0, 30)).filter((x): x is number => x !== null);
  const plain = g.flatMap((p) => p.games.flatMap((x) => x.moves.filter((m) => m.ply >= PLAIN.fromPly && plainKind(m) === "plain")));
  console.log(`| ${kind} | ${g.length} | ${e.length} | ${q(e, 0.5).toFixed(1)} / ${q(e, 0.9).toFixed(1)} / ${Math.max(...e).toFixed(1)} | ${[1, 2, 3].map((b) => e.filter((x) => x > b).length).join(" / ")} | ${Math.round((100 * plain.filter((m) => m.thinkMs < PLAIN.premoveMs).length) / plain.length)}% |`);
}
// The rule tried: an answer premoved is an answer nobody asked an engine for, so it counts for them (as the quickest step) instead of being left out.
const withPremoves = (p: (typeof people)[number]): number | null => {
  const mv = p.games.slice(0, 30).flatMap((g) => g.moves.filter((m) => m.ply >= PLAIN.fromPly && m.clockMs! >= PLAIN.clock[p.sp] * 1000));
  const quickest = ownQuickest(mv.filter((m) => plainKind(m) === "ordinary" && m.thinkMs >= PLAIN.premoveMs).map((m) => m.thinkMs));
  const plain = mv.filter((m) => plainKind(m) === "plain");
  if (quickest === null || plain.length < PLAIN.minAnswers) return null;
  return plainEvidence(plain.map((m) => (m.thinkMs < PLAIN.premoveMs ? 0 : plainStep(m.thinkMs, quickest))), PLAIN.ratios[p.sp]);
};
console.log("\nA premoved answer counted as the quickest one: over 1 / 2 / 3, highest");
for (const kind of [...new Set(people.map((p) => p.kind)), "everybody"]) {
  const e = people.filter((p) => kind === "everybody" || p.kind === kind).map(withPremoves).filter((x): x is number => x !== null);
  console.log(`| ${kind} | ${e.length} | ${[1, 2, 3].map((b) => e.filter((x) => x > b).length).join(" / ")}, ${Math.max(...e).toFixed(1)} |`);
}
// What the rule costs: the same people passing a share of their moves along by hand (ASSUMED: 4 s in the middle, spread 0.35 in logs, every move asked about, no premove then).
const byHand = (p: (typeof people)[number], share: number, rnd: () => number): (typeof people)[number] => ({ ...p, games: p.games.slice(0, 30).map((g) => ({ ...g, moves: g.moves.map((m) => (rnd() < share ? { ...m, thinkMs: 4000 * Math.exp(0.35 * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())) } : m)) })) });
console.log("\nBy hand (made-up times), over 3: the Reader as it is / with premoves counted, of the people it reads");
for (const kind of ["premove", "everybody"])
  for (const share of [1, 0.5, 0.25]) {
    const rnd = mulberry32(11);
    const v = people.filter((p) => kind === "everybody" || p.kind === kind).map((p) => byHand(p, share, rnd));
    const a = v.map((p) => ev(p, 0, 30)).filter((x): x is number => x !== null), b = v.map(withPremoves).filter((x): x is number => x !== null);
    console.log(`| ${kind}, ${share * 100}% of moves | ${a.filter((x) => x > 3).length} of ${a.length} | ${b.filter((x) => x > 3).length} of ${b.length} |`);
  }
