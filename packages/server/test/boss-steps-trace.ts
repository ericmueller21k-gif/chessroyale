/**
 * The boss battles before and after a change to the runner's steps (the boss architecture's phase 1, Nov 29): every battle the boss
 * kit plays (each boss's, boss-kit.test.ts; every pair and the threes, boss-kit-side.test.ts) and the parity test's (online and
 * solo, one boss and several), written to a file, one line a battle: each crowd turn's deal and each move of his (the position, the
 * moves, the bases, the view's events, a hash of the whole match), then the result, the events seen and the steps played. Run it on
 * the old code and the new, and compare the two files (`cmp`, or `diff` for where they part):
 *
 *   BOSS_STEPS_TRACE=before.txt npx vitest run --config packages/server/test/boss-steps-trace.config.ts
 *
 * Not part of `npm test` (its own config): a check by hand, for a change meant to move nothing.
 */
import { afterAll, beforeAll, it } from "vitest";
import { writeFileSync } from "node:fs";
import type { MatchRunner } from "@chessroyale/chess";
import { hash, kitBattles, kitBosses, kitPairs, kitThrees, quickSearches, runBattle, sideBattle, type KitBattle } from "../../chess/test/boss-kit-lib.ts";
import { PARITY_SIDE_CAP, online, paritySides, solo } from "./boss-kit-parity-lib.ts";

const OUT = process.env.BOSS_STEPS_TRACE ?? "boss-steps-trace.txt";
const lines: string[] = [];

let undoSearches: () => void;
beforeAll(() => {
  undoSearches = quickSearches();
});
afterAll(() => {
  undoSearches?.();
  writeFileSync(OUT, lines.join("\n") + "\n");
});

/** One point of a battle: who is about to move, the position, its moves and bases, the view's events, the whole match's hash. */
const point = (r: MatchRunner, who: string) => {
  const b = r.boards.get(r.state.boards[0]!)!;
  const events = r.sideBosses().flatMap((x) => x.powers?.events ?? []);
  return `${who} ${b.fen} | ${b.history.join(" ")} | ${JSON.stringify(b.bases ?? [])} | ${JSON.stringify(events)} | ${hash(JSON.stringify(r.snapshot())).toFixed(12)}`;
};

async function kit(name: string, k: KitBattle) {
  const points: string[] = [];
  const run = await runBattle(k, null, (r, _fen, who) => points.push(point(r, who)));
  const played = Object.entries(run.played).sort(([a], [b]) => (a < b ? -1 : 1));
  lines.push(`kit ${name} seed ${k.seed} ?power=${k.test || "none"}: result ${run.result} | failures ${run.failures.length} | events ${[...run.events].sort().join(",")} | played ${JSON.stringify(played)}`);
  for (const p of points) lines.push(`  ${p}`);
}

it("the kit's battles: every boss's", async () => {
  for (const def of kitBosses()) for (const k of kitBattles(def, 20)) await kit(def.id, k);
}, 600_000);

it("the kit's battles: every pair and the threes", async () => {
  for (const bosses of [...kitPairs(), ...kitThrees(12)]) await kit(bosses.join("+"), sideBattle(bosses));
}, 600_000);

const trace = (t: { turns: string[]; events: Set<string>; result: string | null }) => `result ${t.result} | ${t.turns.length} turns | events ${[...t.events].sort().join(" ")}\n${t.turns.map((x) => `    ${x}`).join("\n")}`;

it("the parity test's battles: one boss, solo and online", async () => {
  for (const def of kitBosses()) {
    const { trace: net, start } = await online(def.id, def.powers!.ultimate);
    const local = await solo(start);
    lines.push(`parity ${def.id} online ${trace(net)}`, `parity ${def.id} solo ${trace(local)}`);
  }
}, 600_000);

it("the parity test's battles: several bosses, solo and online", async () => {
  for (const bosses of paritySides()) {
    const test = kitBosses().find((d) => d.id === bosses[0])!.powers!.ultimate;
    const { trace: net, start } = await online(bosses[0]!, test, { bossIds: bosses, bossNoStrikes: true, bossMaxMoves: PARITY_SIDE_CAP });
    const local = await solo(start);
    lines.push(`parity ${bosses.join("+")} online ${trace(net)}`, `parity ${bosses.join("+")} solo ${trace(local)}`);
  }
}, 600_000);
