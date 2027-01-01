/**
 * ../anticheat-ideas/data.ts's `batch` with every engine of engines.ts beside it, for GitHub's runners (batch.yml, this script as the job) or
 * any Ubuntu box: gets the engines once a machine, then runs the shard. What comes back is sealed, as that batch's is.
 *
 * WON=1: won.ts on the shared games instead (nothing to seal: no names in them).
 *
 *   SHARD=0/32 IDEAS_PUB=… ANTICHEAT_MONTH=2026-09 HALF=1 GAMES=12 STRETCH=2 MINUTES=40 npx tsx packages/sim/scripts/anticheat-engines/batch.ts
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const at = join(tmpdir(), "anticheat-engines");
const sh = (cmd: string): void => {
  const r = spawnSync("bash", ["-euo", "pipefail", "-c", cmd], { stdio: ["ignore", "ignore", "inherit"] });
  if (r.status !== 0) throw new Error(`failed: ${cmd}`);
};
let first = true;
try {
  mkdirSync(at);
} catch {
  first = false; // (Another process of this machine is at it.)
}
if (first) {
  const sudo = process.getuid?.() === 0 ? "" : "sudo ";
  sh(`${sudo}apt-get update -q && ${sudo}apt-get install -yq stockfish ethereal-chess toga2 glaurung`);
  sh(`gcc -shared -fPIC -o ${at}/stub.so ${here}/stub.c && cd ${at} && npm pack stockfish@10.0.2 --silent && tar xzf stockfish-10.0.2.tgz`);
  writeFileSync(at + "/ready", "");
}
for (let i = 0; !existsSync(at + "/ready"); i++) {
  if (i > 300) throw new Error("the engines never came");
  spawnSync("sleep", ["1"]);
}
const env = { ...process.env, MANY: "1", SF10: at + "/package/src/stockfish.js", ETHEREAL_PRELOAD: at + "/stub.so" };
const run = (script: string, args: string[], more: Record<string, string> = {}): void => {
  const r = spawnSync("npx", ["tsx", join(here, script), ...args], { stdio: "inherit", env: { ...env, ...more } });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (process.env.WON) {
  // (won.ts on the shared games: every game from the 3rd with our judge alone, then 3 to 6 with every engine.)
  const slot = (process.env.SHARD ?? "0/1").split("/");
  const FILE = join(here, "../../../../reports/anticheat-many-engines/games.jsonl.gz");
  run("won.ts", slot, { FILE, GAMES: "2", JUDGE: "1" });
  run("won.ts", slot, { FILE, FROM: "2", GAMES: "6" });
} else run("../anticheat-ideas/data.ts", ["batch"]);
