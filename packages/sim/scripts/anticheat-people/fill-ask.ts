/**
 * fill.ts's numbers and, in the same batch, what two-games-mixed-ask.ts asks: Stockfish 19 (full network) and Stockfish 16's (as on a phone)
 * choices in every position of a side that isn't lost (the judge's best over 3%), with our judge's score of those outside its own top 8. Two
 * sealed files a shard, one line a side: `people-<plan>-<k>.sealed` ({p, n, plies}; none for a plan whose prices are done) and
 * `people-<plan>-asked-<k>.sealed` ({p, n, at, more}: AskedGame; none for a game past Maia's range). On the plans branch only (its engine
 * questions are claude/way-out's own, with `screen` exported). The log holds counts alone, and the games that failed by p and n.
 *   npx tsx packages/sim/scripts/anticheat-people/fill-ask.ts <plan>      # SHARD=i/N PEOPLE_PUB=…
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { duelPositions } from "@chessroyale/chess/duel";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../../src/maia-process.ts";
import { ROOT } from "../anticheat-real/common.ts";
import { PRE_DECIDED, PRE_NODES, judgePly, toUci } from "../anticheat-real/judge.ts";
import { Sealed } from "../anticheat-real/seal.ts";
import { screen, type AskedGame, type Choice } from "../anticheat-real/two-games-mixed-ask.ts";
import { fillSide, type FillRow } from "./fill.ts";
import { gamesOf } from "./score.ts";

/** fill.ts's row, the side's counted plies (already priced), and whether the engines are asked about it (not past Maia's range). */
type Row = [...FillRow, counted: number[], ask: 0 | 1];
const LOST = 0.03;

const [name, [k, n]] = [process.argv[2]!, (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number]];
const pub = process.env.PEOPLE_PUB;
if (!pub || pub.includes(",")) throw new Error("PEOPLE_PUB must be one public key");
const plan = JSON.parse(gunzipSync(readFileSync(ROOT + `packages/sim/data/anticheat-real-batch/people-${name}.json.gz`)).toString("utf8")) as { shards: number; prices: boolean; rows: Row[] };
if (plan.shards !== n) throw new Error(`the plan is for ${plan.shards} shards, this run has ${n}`);
// Ubuntu 24.04's Stockfish 16 (16-1build1, net nn-5af11540bbfe), the 1 v 1 helper's own, by its checksum: a runner's own package is whatever
// its Ubuntu has (26.04: Stockfish 17, which stopped the first try).
const dir = mkdtempSync(tmpdir() + "/sf16-");
execFileSync("curl", ["-sSf", "--retry", "5", "--retry-all-errors", "-o", dir + "/sf.deb", "http://archive.ubuntu.com/ubuntu/pool/universe/s/stockfish/stockfish_16-1build1_amd64.deb"]);
execFileSync("dpkg-deb", ["-x", dir + "/sf.deb", dir]);
const SF16 = dir + "/usr/games/stockfish";
const sum = createHash("sha256").update(readFileSync(SF16)).digest("hex");
if (sum !== "00628bd9c9855c1b7ff93d7f8d51b413586cdc6336fe637f9a14a61531a05aca") throw new Error(`not that Stockfish 16: ${sum}`);
const out = ROOT + "reports/anticheat-people/";
mkdirSync(out, { recursive: true });
const prices = plan.prices ? new Sealed(out + `people-${name}-${k}.sealed`, pub) : null;
const choices = new Sealed(out + `people-${name}-asked-${k}.sealed`, pub);
const mine = plan.rows.filter((r) => r[0] === k);
const recs = await gamesOf(mine, k);
console.log(`shard ${k}/${n}: ${recs.size} of ${mine.length} sides found`);
const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
const engines = { "Stockfish 19, full network": await screen([process.execPath, STOCKFISH_FULL_BUILD], 3, 60_000), "Stockfish 16, phone": await screen([SF16], 5, 250_000) };
const t0 = Date.now();
const count = { done: 0, priced: 0, asked: 0, lost: 0, failed: [] as string[] };
for (const r of mine) {
  const { p, n: at, level } = r[4];
  const moves = recs.has(r) ? toUci(recs.get(r)![11].split(" ")) : null;
  if (!moves) {
    count.failed.push(`${p}|${at}`);
    prices?.line(JSON.stringify({ p, n: at, error: "missing" }));
    if (r[8]) choices.line(JSON.stringify({ p, n: at, error: "missing" }));
    continue;
  }
  const filled = prices ? await fillSide(moves, level, r[5], r[6], engine, maia) : [];
  prices?.line(JSON.stringify({ p, n: at, plies: filled }));
  count.priced += filled.length;
  if (r[8]) {
    const fens = duelPositions(moves);
    const asked: AskedGame = { p, n: at, at: {}, more: {} };
    for (const ply of [...r[5], ...r[6], ...r[7]].sort((a, b) => a - b)) {
      const fen = fens[ply]!;
      let j = filled.find((x) => x.ply === ply && (x.lost || x.scores));
      if (!j && r[5].includes(ply)) {
        const e = (await engine.topMovesAt(fen, 1, PRE_NODES))[0]?.expected;
        if (e !== undefined && e <= 1 - PRE_DECIDED) j = { ply, lost: true };
      }
      j ??= (await judgePly(moves, fen, ply, engine)) ?? undefined;
      if (!j) {
        count.failed.push(`${p}|${at}|${ply}`);
        continue;
      }
      if (j.lost || Math.max(...j.scores!.map((x) => x[1])) <= LOST) {
        count.lost++;
        continue;
      }
      const show: Record<string, Choice[]> = (asked.at[ply] = {});
      for (const [e, s] of Object.entries(engines)) show[e] = await s.choices(fen);
      if (Object.values(show).some((x) => !x.length)) count.failed.push(`${p}|${at}|${ply}`);
      const missing = [...new Set(Object.values(show).flat().map((x) => x[0]))].filter((m) => !j.scores!.some((x) => x[0] === m));
      if (missing.length) asked.more[ply] = (await engine.scoreMoves(fen, missing)).map((x) => [x.move, Math.round(x.expected * 1e4) / 1e4]);
      count.asked++;
    }
    choices.line(JSON.stringify(asked));
  }
  if (++count.done % 10 === 0) console.log(`shard ${k}/${n}: ${count.done} of ${mine.length} sides, ${((Date.now() - t0) / 1000 / count.done).toFixed(1)} s a side`);
}
console.log(`shard ${k}/${n} done: ${count.done} of ${mine.length} sides; plies priced ${count.priced}, asked ${count.asked}, lost ${count.lost}; failed (p|n|ply) ${count.failed.length}: ${count.failed.join(" ")}`);
process.exit(0);
