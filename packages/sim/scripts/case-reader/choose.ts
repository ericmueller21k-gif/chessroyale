/**
 * The case reader's trust and bar, set on the choose players (never seen while learning): how far its evidence may be taken at its word,
 * so that of the players it calls 90% about 90% are, and the evidence past which a player is flagged.
 *
 *   npx tsx packages/sim/scripts/case-reader/choose.ts <players.jsonl[.gz]> <fit.json> <out.json> <answers…> [--games 30] [--rate 0.6]
 *
 * `--rate`: honest players flagged per 1,000 the bar aims for. The bar comes from the real players' tail and is never under the highest
 * real honest player seen; simulated honest players never set it. Its tables are for the director by message: nothing here is committed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { CASE_ENGINE_STORIES, type CaseStory } from "../../../anticheat/src/case-reader/format.ts";
import { caseTables, storyEvidence, storyLogs, type StoryNumbers } from "../../../anticheat/src/case-reader/stories.ts";
import { answersIn, playersIn } from "./lines.ts";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { games: { type: "string", default: "30" }, rate: { type: "string", default: "0.6" } } });
const [input, fitFile, output, ...answerFiles] = positionals;
if (!input || !fitFile || !output || !answerFiles.length) throw new Error("choose.ts <players> <fit.json> <out.json> <answers…> [--games 30] [--rate 0.6]");
const answers = answersIn(answerFiles);
const { numbers } = JSON.parse(readFileSync(fitFile, "utf8")) as { numbers: StoryNumbers };

/** The trusts tried, and the shares of engine users the percentages must hold at. */
const TRUSTS = [0.15, 0.25, 0.35, 0.5, 0.65, 0.8, 1];
const SHARES = [0.005, 0.02, 0.05];
/** The fewest real honest players a bar may be set on, and the part of them read as the tail. */
const LEAST = 100;
const TAIL = 0.1;

interface Read { engine: boolean; kind: string; evidence: number[] }
const reads: Read[] = [];
for await (const p of playersIn(input)) {
  const a = answers.get(p.id);
  if (a?.set !== "choose" || a.truth === "out") continue;
  const { tables, rd } = caseTables({ games: p.games.slice(0, Number(values.games)) }, numbers);
  const logs = storyLogs(tables, rd, numbers);
  reads.push({ engine: CASE_ENGINE_STORIES.includes(a.truth as CaseStory), kind: a.truth, evidence: TRUSTS.map((trust) => storyEvidence(logs, { ...numbers, trust })) });
}
// (Simulated honest players tell nothing about real ones: left out of both the bar and the trust.)
const honest = reads.filter((r) => r.kind === "real");
const users = reads.filter((r) => r.engine);
console.log(`${honest.length} real honest players, ${users.length} simulated engine users`);
if (honest.length < LEAST || !users.length) throw new Error(`a bar needs ${LEAST} real honest players or more, and some engine users`);

const chance = (evidence: number, share: number) => 1 / (1 + Math.exp(-(evidence + Math.log(share / (1 - share)))));
/** The mean log chance of the truth in a crowd with that share of engine users. */
const told = (t: number, share: number): number => {
  const avg = (rs: Read[], f: (p: number) => number) => rs.reduce((s, r) => s + Math.log(Math.max(1e-12, f(chance(r.evidence[t]!, share)))), 0) / rs.length;
  return share * avg(users, (p) => p) + (1 - share) * avg(honest, (p) => 1 - p);
};
const scores = TRUSTS.map((_, t) => SHARES.reduce((s, share) => s + told(t, share) / -(share * Math.log(share) + (1 - share) * Math.log(1 - share)), 0));
const t = scores.indexOf(Math.max(...scores));
console.log(`trust ${TRUSTS.map((x, i) => `${x}: ${scores[i]!.toFixed(3)}`).join(", ")}; taken: ${TRUSTS[t]}`);

const highest = honest.map((r) => r.evidence[t]!).sort((a, b) => b - a);
const tail = highest.slice(0, Math.max(10, Math.floor(TAIL * highest.length)));
const from = tail[tail.length - 1]!;
const mean = tail.reduce((s, x) => s + (x - from), 0) / (tail.length - 1);
const aimed = from + mean * Math.log(tail.length / highest.length / (Number(values.rate) / 1000));
const bar = Math.max(aimed, highest[0]!);
console.log(`real honest players: highest ${highest.slice(0, 5).map((x) => x.toFixed(2)).join(", ")}; the tail's bar for ${values.rate} per 1,000: ${aimed.toFixed(2)}; taken: ${bar.toFixed(2)}`);

for (const share of SHARES) {
  const rows = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1.0001].slice(0, -1).map((lo, i, a) => {
    const hi = a[i + 1] ?? 1.0001;
    const inside = (rs: Read[]) => rs.filter((r) => chance(r.evidence[t]!, share) >= lo && chance(r.evidence[t]!, share) < hi);
    const [u, h] = [inside(users), inside(honest)];
    const [wu, wh] = [(share * u.length) / users.length, ((1 - share) * h.length) / honest.length];
    const said = [...u.map((r) => [r, share / users.length] as const), ...h.map((r) => [r, (1 - share) / honest.length] as const)].reduce((s, [r, w]) => s + w * chance(r.evidence[t]!, share), 0) / (wu + wh);
    return wu + wh > 0 ? `said ${(100 * said).toFixed(0)}%, was ${((100 * wu) / (wu + wh)).toFixed(0)}% (${u.length} + ${h.length})` : null;
  });
  console.log(`share ${100 * share}%: ${rows.filter(Boolean).join("; ")}`);
}
for (const kind of [...new Set(users.map((r) => r.kind))]) {
  const rs = users.filter((r) => r.kind === kind);
  console.log(`${kind}: ${rs.filter((r) => r.evidence[t]! >= bar).length} of ${rs.length} past the bar`);
}
writeFileSync(output, JSON.stringify({ numbers: { ...numbers, version: `${numbers.version}-choose-${honest.length}`, trust: TRUSTS[t]! }, bar }, null, 1));
console.log(`written to ${output}`);
