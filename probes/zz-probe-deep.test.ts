/**
 * Review probe (review/fable-bosses): the boss kit's own driver and invariants, run longer and wider than CI runs them, with every throw
 * caught and recorded as a crash. Changes no code under review. Run from the repo root:
 *   PROBE=solo|pairs|threes PROBE_SHARD=0 PROBE_SHARDS=3 PROBE_OUT=/tmp/out.json npx vitest run packages/chess/test/zz-probe-deep.test.ts
 */
import { writeFileSync } from "node:fs";
import { afterAll, beforeAll, it } from "vitest";
import { KIT_OPENING, KIT_STRESS, StockfishMoves, kitBosses, kitPairs, kitThrees, quickSearches, runBattle, type KitBattle } from "./boss-kit-lib.ts";

const MODE = process.env.PROBE ?? "solo";
const SHARD = Number(process.env.PROBE_SHARD ?? 0);
const SHARDS = Number(process.env.PROBE_SHARDS ?? 1);
const SEEDS = Number(process.env.PROBE_SEEDS ?? 4);
const MAX = Number(process.env.PROBE_MAX ?? 60);
const OUT = process.env.PROBE_OUT ?? "probe-out.json";

let sf: StockfishMoves;
let undo: () => void;
beforeAll(async () => {
  undo = quickSearches();
  sf = new StockfishMoves();
  await sf.init();
}, 30_000);
afterAll(() => {
  sf?.close();
  undo?.();
});

function battles(): KitBattle[] {
  const out: KitBattle[] = [];
  if (MODE === "solo") {
    for (const d of kitBosses())
      for (let k = 0; k < SEEDS; k++) {
        const tests = [d.powers!.passive, d.powers!.ultimate, ""];
        out.push({ boss: d.id, seed: 5000 + 31 * k, side: k % 2 ? "b" : "w", test: tests[k % 3]!, triggerFrom: 1 + ((k * 5) % 9), strikes: [3, 9, 17, 30], maxMoves: MAX, opening: k % 4 === 3 ? KIT_STRESS : KIT_OPENING });
      }
  } else {
    const sides = MODE === "pairs" ? kitPairs() : kitThrees(Number(process.env.PROBE_THREES ?? 60));
    for (const bosses of sides) for (let k = 0; k < SEEDS; k++) out.push({ boss: bosses[0]!, bosses, seed: 9000 + 17 * k + bosses.join("").length, side: "w", test: "", triggerFrom: 2 + k, strikes: [4, 11, 19, 33], maxMoves: MAX, opening: KIT_OPENING });
  }
  return out.filter((_, i) => i % SHARDS === SHARD);
}

it("deep fuzz", async () => {
  const report: { name: string; seed: number; result: string | null; steps: number; crash?: string; failures: string[] }[] = [];
  const results: Record<string, number> = {};
  for (const k of battles()) {
    const name = `${k.bosses ? k.bosses.join("+") : k.boss} seed=${k.seed} side=${k.side} test=${k.test || "-"} trig=${k.triggerFrom} open=${k.opening.id}`;
    try {
      const run = await runBattle(k, sf);
      results[String(run.result)] = (results[String(run.result)] ?? 0) + 1;
      if (run.failures.length) report.push({ name, seed: k.seed, result: run.result, steps: run.steps, failures: run.failures.slice(0, 3) });
    } catch (e) {
      report.push({ name, seed: k.seed, result: null, steps: -1, crash: e instanceof Error ? `${e.message}\n${(e.stack ?? "").split("\n").slice(1, 7).join("\n")}` : String(e), failures: [] });
    }
    writeFileSync(OUT, JSON.stringify({ results, report }, null, 1));
  }
  writeFileSync(OUT, JSON.stringify({ done: true, results, report }, null, 1));
}, 3_600_000);
