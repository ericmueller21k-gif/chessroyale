/**
 * The case reader (lead's) over a file of players, as the exam runs it: offline, one line out a player.
 *
 *   npx tsx packages/sim/scripts/case-reader/run.ts <players.jsonl[.gz]> <out.jsonl> --share <s> --numbers <file>
 *
 * `--share`: the share of engine users to assume. `--numbers`: the learned numbers and the bar (`{ numbers, bar }`; never committed: with
 * none, the neutral starting values and no flags). `--games <n>`: each player's first n games only.
 */
import { createHash } from "node:crypto";
import { closeSync, openSync, readFileSync, writeSync } from "node:fs";
import { parseArgs } from "node:util";
import { plainReading } from "../../../anticheat/src/case-reader/plain.ts";
import { readCase, STORY_START, type StoryNumbers } from "../../../anticheat/src/case-reader/stories.ts";
import { playersIn } from "./lines.ts";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { share: { type: "string" }, numbers: { type: "string" }, games: { type: "string" } } });
const [input, output] = positionals;
const share = Number(values.share);
const first = values.games === undefined ? Infinity : Number(values.games);
if (!input || !output || !(share > 0 && share < 1) || !(first >= 1)) throw new Error("run.ts <players.jsonl> <out.jsonl> --share <0 to 1> [--numbers <file>] [--games <n>]");

const text = values.numbers ? readFileSync(values.numbers, "utf8") : null;
const learned = text ? (JSON.parse(text) as { numbers: StoryNumbers; bar: number }) : { numbers: STORY_START, bar: Infinity };
if (!text) console.log("no --numbers: the neutral starting values, and nobody is flagged");
else console.log(`numbers ${learned.numbers.version}, sha256 ${createHash("sha256").update(text).digest("hex")}`);

const out = openSync(output, "w");
let players = 0;
let slowest = 0;
for await (const p of playersIn(input)) {
  const t = performance.now();
  const games = p.games.slice(0, first);
  const r = readCase({ games }, share, learned.numbers);
  const line = {
    p: p.id,
    games: games.length,
    engine: r.engine,
    stories: r.stories,
    enough: r.enough,
    flag: r.evidence >= learned.bar,
    evidence: r.evidence,
    weighed: { games: r.weighMost, moves: plainReading({ games }).top.map((m) => [m.game, m.ply]) },
  };
  writeSync(out, JSON.stringify(line) + "\n");
  players++;
  slowest = Math.max(slowest, performance.now() - t);
}
closeSync(out);
console.log(`${players} players read, the slowest in ${Math.round(slowest)} ms`);
