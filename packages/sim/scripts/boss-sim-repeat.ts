/**
 * The boss sim repeats itself: one short raid run twice at once (its timings left out: patch.noTimes), the two runs' rows
 * compared byte for byte (but for each run's tag). Exits 1 if they differ. About a minute.
 *
 *   npx tsx packages/sim/scripts/boss-sim-repeat.ts [<boss,ids> <games> <seed> <strikes>]     (default: smudgy 1 7 4)
 */
import { spawn } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const [bosses = "smudgy", games = "1", seed = "7", strikes = "4"] = process.argv.slice(2);
const tags = ["repeat-a", "repeat-b"];
const file = (tag: string) => root + `reports/boss-sim/raid-${tag}.jsonl`;
const runOnce = (tag: string) =>
  new Promise<void>((resolve, reject) => {
    rmSync(file(tag), { force: true });
    const child = spawn(process.execPath, ["--import", "tsx", root + "packages/sim/scripts/boss-sim.ts", "raid", bosses, games, seed, strikes, tag, JSON.stringify({ noTimes: true })], { stdio: ["ignore", "ignore", "inherit"] });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`run ${tag} exited ${code}`))));
  });
await Promise.all(tags.map(runOnce));
// (Each run's rows name its own tag: that one difference taken out.)
const [a, b] = tags.map((t) => readFileSync(file(t), "utf8").replaceAll(`"tag":"${t}"`, '"tag":""'));
tags.forEach((t) => rmSync(file(t), { force: true }));
if (a === b && a) console.log(`identical: raid ${bosses} ${games} ${seed} ${strikes}, ${a.split("\n").filter(Boolean).length} rows`);
else {
  console.error(`DIFFERENT: raid ${bosses} ${games} ${seed} ${strikes}\n--- a\n${a}\n--- b\n${b}`);
  process.exit(1);
}
