/**
 * The learned case reader as one command, for the exam:
 *   npx tsx packages/sim/scripts/case-reader-b/read.ts <players.jsonl> <out.jsonl> --share <s> --weights <file> [--games N]
 * In: the shared game-side lines or CasePlayer lines. Out: one line a player. `--share`: the share of players taken to be engine users.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parseWeights, readCase } from "../../../anticheat/src/case-reader-b/net.ts";
import { playersIn } from "../case-reader/lines.ts";

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: { share: { type: "string" }, weights: { type: "string" }, games: { type: "string" } } });
const [from, to] = positionals;
const share = Number(o.share);
if (!from || !to || !o.weights || !(share > 0 && share < 1)) throw new Error("read.ts <players.jsonl> <out.jsonl> --share <between 0 and 1> --weights <file>");
const file = readFileSync(o.weights);
const w = parseWeights(file);
const out: string[] = [];
const r4 = (x: number) => Math.round(x * 10_000) / 10_000;
let ms = 0;
for await (const player of playersIn(from)) {
  const p = o.games ? { ...player, games: player.games.slice(0, Number(o.games)) } : player;
  const t = performance.now();
  const c = readCase(p, w, share);
  ms += performance.now() - t;
  out.push(JSON.stringify({ p: p.id, games: c.games, engine: r4(c.engine), stories: Object.fromEntries(Object.entries(c.stories).map(([k, x]) => [k, r4(x)])), enough: c.enough, flag: c.flag, weight: r4(c.weight), weighed: c.weighed.map((m) => ({ ...m, weight: r4(m.weight) })) }));
}
writeFileSync(to, out.join("\n") + "\n");
console.log(`${out.length} players, ${(ms / Math.max(1, out.length)).toFixed(0)} ms each; weights ${createHash("sha256").update(file).digest("hex").slice(0, 16)}`);
