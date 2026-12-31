import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { duelAnchor } from "@chessroyale/anticheat";
import { chunkGames, fileSize } from "../anticheat-real/scan.ts";
import { speedOf, type GameRec } from "../anticheat-real/common.ts";
import { engines, judgeLine } from "./judge.ts";
const [dir, slot] = [process.argv[2]!, Number(process.argv[3])];
if (!existsSync(dir + "/recs.json")) {
  const recs: GameRec[] = [];
  const count: Record<number, number> = {};
  await chunkGames(100, fileSize(), dir + "/try.zst", (r) => { const b = Math.floor(r[5] / 300); if (r[12].length >= 24 && (count[b] = (count[b] ?? 0) + 1) <= 10) recs.push(r); }, true, (_n, _t, seen) => seen < 20000);
  writeFileSync(dir + "/recs.json", JSON.stringify(recs));
  console.log(recs.length, "games");
  process.exit(0);
}
const recs = (JSON.parse(readFileSync(dir + "/recs.json", "utf8")) as GameRec[]).filter((_, i) => i % 4 === slot);
const e = await engines();
const t0 = Date.now();
for (const [i, r] of recs.entries()) {
  if (Date.now() - t0 > Number(process.argv[4]) * 1000) break;
  const a = duelAnchor({ r: r[5], rd: 60 }, null);
  const lv = [...new Set([a.level - 400, a.level, a.level + 400].map((x) => Math.max(1000, Math.min(2600, x))))].sort((x, y) => x - y);
  const t = Date.now();
  const l = await judgeLine({ p: i, n: 0, day: 0, tc: r[2], speed: speedOf(r[2]) ?? "bullet", side: "w", rating: r[5], opp: r[6], score: r[9], rd: 60, then: null, ...a, lv }, r, e);
  appendFileSync(dir + `/try-${slot}.jsonl`, JSON.stringify({ s: (Date.now() - t) / 1000, line: l }) + "\n");
}
process.exit(0);
