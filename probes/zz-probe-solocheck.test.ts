/**
 * Review probe (review/fable-bosses): honest boss battles (the kit's own driver), longer and over more seeds than CI plays, sent
 * through the server's replay check (checkSoloLog) exactly as solo-check.test.ts sends them. Records every honest game it refuses.
 *   PROBE_SEEDS=10 PROBE_OUT=/tmp/solocheck.json npx vitest run packages/chess/test/zz-probe-solocheck.test.ts
 */
import { writeFileSync } from "node:fs";
import { afterAll, beforeAll, it } from "vitest";
import { checkSoloLog, type BoardState, type MatchRunner, type SoloLog } from "../src/index.ts";
import { KIT_OPENING, KIT_STRESS, kitBosses, quickSearches, runBattle, type KitBattle } from "./boss-kit-lib.ts";

const SEEDS = Number(process.env.PROBE_SEEDS ?? 8);
const SHARD = Number(process.env.PROBE_SHARD ?? 0);
const SHARDS = Number(process.env.PROBE_SHARDS ?? 1);
const OUT = process.env.PROBE_OUT ?? "probe-solocheck.json";
let undo: () => void;
beforeAll(() => {
  undo = quickSearches();
});
afterAll(() => undo?.());

async function kitLog(battle: KitBattle) {
  const seen = new Map<number, BoardState>();
  const done: BoardState[] = [];
  let runner: MatchRunner | null = null;
  const note = (r: MatchRunner) => {
    runner = r;
    for (const [id, b] of r.boards) {
      const was = seen.get(id);
      if (was && was !== b && !(b.history.length >= was.history.length && was.history.every((m, i) => b.history[i] === m))) done.push(was);
      seen.set(id, b);
    }
  };
  const turns: [string, string | null][] = [];
  const run = await runBattle(battle, null, note, (r, fen, move) => {
    note(r);
    turns.push([fen, move]);
  });
  if (runner) note(runner);
  const boards = [...done, ...seen.values()].map((b) => ({ history: b.history, ...(b.bases?.length ? { bases: b.bases } : {}) }));
  const side = (runner as MatchRunner | null)?.boss?.crowdSide ?? battle.side;
  return { log: { turns, boards, side } as SoloLog, result: run.result, failures: run.failures };
}

it("honest battles through the server's replay check", async () => {
  const refused: unknown[] = [];
  let played = 0;
  const all: KitBattle[] = [];
  for (const d of kitBosses())
    for (let k = 0; k < SEEDS; k++) {
      const tests = [d.powers!.passive, d.powers!.ultimate, ""];
      all.push({ boss: d.id, seed: 7000 + 13 * k, side: k % 2 ? "b" : "w", test: tests[k % 3]!, triggerFrom: 1 + ((k * 5) % 9), strikes: [3, 9, 17, 30], maxMoves: 60, opening: k % 4 === 3 ? KIT_STRESS : KIT_OPENING });
    }
  for (const k of all.filter((_, i) => i % SHARDS === SHARD)) {
    const name = `${k.boss} seed=${k.seed} side=${k.side} test=${k.test || "-"} trig=${k.triggerFrom} open=${k.opening.id}`;
    try {
      const { log, result, failures } = await kitLog(k);
      played++;
      const check = checkSoloLog(log, { mode: "boss", won: result === "crowd", ms: null });
      const short = check.ok && check.turns !== log.turns.length;
      if (!check.ok || short || failures.length) refused.push({ name, result, check, turns: log.turns.length, kitFailures: failures.slice(0, 2), log: check.ok && !short ? undefined : log });
    } catch (e) {
      refused.push({ name, crash: e instanceof Error ? `${e.message}\n${(e.stack ?? "").split("\n").slice(1, 6).join("\n")}` : String(e) });
    }
    writeFileSync(OUT, JSON.stringify({ played, refused }, null, 1));
  }
  writeFileSync(OUT, JSON.stringify({ done: true, played, refused }, null, 1));
}, 3_600_000);
