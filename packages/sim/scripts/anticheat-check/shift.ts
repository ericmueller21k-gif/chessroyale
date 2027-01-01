/**
 * Checker: the same honest people read as if their rating were off by SHIFT points (our ratings and Lichess's can mean different things).
 * Only Maia's chances are asked again, at their level + SHIFT; the judge's scores stay. Writes a set of its own, ideas-<IDEAS_SET><SHIFT>.
 *   ANTICHEAT_MONTH=2026-06 IDEAS_SET=checker npx tsx shift.ts <shift> <slot> <slots> [games a person=6]
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { DEFAULT_SETTINGS, FAIRPLAY } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelPositions } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { priceSide } from "../../../../scripts/residents/human-price.ts";
import { CACHE, fnv1a } from "../anticheat-real/common.ts";

const [shift, slot, slots] = process.argv.slice(2, 5).map(Number) as [number, number, number];
const games = Number(process.argv[5] ?? 6);
const from = CACHE + `ideas-${process.env.IDEAS_SET}/`;
const to = CACHE + `ideas-${process.env.IDEAS_SET}${shift}/`;
mkdirSync(to, { recursive: true });
const H = FAIRPLAY.duel.human;
const lines = (f: string) => readFileSync(f, "utf8").split("\n").filter(Boolean);
const sides = lines(from + "sides.jsonl").map((l) => JSON.parse(l)).filter((s) => s.n < games && !s.above);
const at = (l: number) => Math.max(H.levelMin, Math.min(H.levelMax, l + shift));
if (slot === 0) {
  writeFileSync(to + "sides.jsonl", sides.map((s) => JSON.stringify({ ...s, level: at(s.level) })).join("\n") + "\n");
  writeFileSync(to + "labels.json", readFileSync(from + "labels.json"));
}
const judged = new Map<string, any>();
for (const f of readdirSync(from).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
  for (const l of lines(from + f))
    try {
      const o = JSON.parse(l);
      judged.set(o.key + ":" + o.g, o);
    } catch {
      // (Still being written.)
    }
const out = to + `judged-${slot}.jsonl`;
const done = new Set(existsSync(out) ? lines(out).map((l) => ((o) => o.key + ":" + o.g)(JSON.parse(l))) : []);
const maia = new HumanUciEngine(maiaProcess());
if (!(await maia.init(180_000))) throw new Error(`Maia didn't load: ${maia.error}`);
const engine = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const t0 = Date.now();
let n = 0;
for (const s of sides.filter((x) => (fnv1a(x.key + ":" + x.g) >>> 8) % slots === slot)) {
  const o = judged.get(s.key + ":" + s.g);
  if (!o || done.has(s.key + ":" + s.g)) continue;
  const level = at(s.level);
  const ms = o.plies.filter((j: any) => j.m);
  const said = new Map<string, any>();
  const once = { candidates: async (fen: string, r: number, a: any, x: any) => { if (!said.has(fen)) said.set(fen, await maia.candidates(fen, r, a, x)); return said.get(fen); } };
  const full = (j: any) => j.m.classes.near.length + j.m.classes.good.length >= H.fullTop && j.m.legal > H.fullTop;
  const plies = ms.map((j: any) => ({ ply: j.ply, near: j.m.classes.near, good: j.m.classes.good, ...(full(j) ? { best: j.m.bestExp } : {}) }));
  const prices = await priceSide(once, { game: "", side: s.side, moves: s.moves, level, plies }, engine);
  const fens = duelPositions(s.moves);
  for (const j of ms) {
    j.human = prices[String(j.ply)];
    j.maia = (said.get(fens[j.ply]!)?.moves ?? []).map((c: any) => [c.move, r4(c.p)]);
  }
  appendFileSync(out, JSON.stringify(o) + "\n");
  if (++n % 10 === 0) console.log(`shift ${shift} slot ${slot}: ${n} sides, ${((Date.now() - t0) / 1000 / n).toFixed(1)} s a side`);
}
console.log(`shift ${shift} slot ${slot} done: ${n}`);
process.exit(0);
