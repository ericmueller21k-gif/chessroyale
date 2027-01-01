/**
 * The hardest honest people, step 2: what each candidate's games say about how they play (time, openings, recaptures), from their first 45
 * games and, for somebody climbing, 45 from the climb on. One line a person, kept in the cache; prints nothing about anybody.
 *
 *   npx tsx packages/sim/scripts/anticheat-edge/features.ts <sides dir> <out dir> <shard 0-3>
 */
import { createReadStream, createWriteStream, readdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { Chess } from "chess.js";
import { isTheory } from "../../../chess/src/theory.ts";
import { fnv1a } from "../anticheat-real/common.ts";

export interface Game { n: number; ns: number; side: 0 | 1; rating: number; opp: number; diff: number | null; score: number; ts: number; tc: string; speed: string; then: number | null; term: string; san: string; clk: number[]; f: F }
/** What one game shows of the player: own moves timed, played within a second, at once (0 s), middle think over the base, clock left at move 20, theory plies, its first 16 plies, recaptures' seconds. */
export interface F { own: number; quick: number; zero: number; mid: number; left: number | null; theory: number; open: number; rec: number[]; sharp: number }
export interface Person { k: string; title: string; games: Game[] }

const MOVE = /\d+\.(?:\.\.)? (\S+?)[?!]* \{ (?:\[%eval [^\]]+\] )?\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\] \}/g;
const CALM: Record<string, number> = { bullet: 10, blitz: 20, rapid: 40 };
const dest = (s: string) => /([a-h][1-8])(?:=[QRBN])?[+#]?$/.exec(s)?.[1];
const med = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]! : 0);

interface Node { fen: string; on: boolean; next: Map<string, Node> }
const root: Node = { fen: new Chess().fen(), on: true, next: new Map() };
/** theoryPlies over SAN, each position worked out once. */
function theory(san: string[]): number {
  let at = root;
  for (let i = 0; i < san.length; i++) {
    let to = at.next.get(san[i]!);
    if (!to) {
      const c = new Chess(at.fen);
      c.move(san[i]!);
      const fen = c.fen();
      at.next.set(san[i]!, (to = { fen, on: isTheory(fen), next: new Map() }));
    }
    if (!to.on) return i;
    at = to;
  }
  return san.length;
}

export function features(san: string[], clk: number[], side: 0 | 1, tc: string, speed: string): F {
  const [base, inc] = tc.split("+").map(Number) as [number, number];
  const t: number[] = [];
  const rec: number[] = [];
  let quick = 0;
  let zero = 0;
  let sharp = 0;
  let mine = 0;
  for (let i = side; i < san.length; i += 2) {
    if (i >= 8 && i < 60) mine++, /[x+#]/.test(san[i]!) && sharp++;
    if (i < 2) continue;
    const s = clk[i - 2]! - clk[i]! + inc;
    if (i < 16 || clk[i - 2]! < CALM[speed]!) continue;
    t.push(s);
    if (s <= 1) quick++;
    if (s <= 0) zero++;
    if (san[i]!.includes("x") && san[i - 1]!.includes("x") && dest(san[i]!) === dest(san[i - 1]!)) rec.push(s);
  }
  const at = 38 + side;
  return { own: t.length, quick, zero, mid: med(t) / base, left: at < clk.length ? clk[at]! / base : null, theory: theory(san), open: fnv1a(san.slice(0, 16).join(" ") + side), rec, sharp: mine ? sharp / mine : 0 };
}

if (process.argv[1]?.endsWith("anticheat-edge/features.ts")) {
  const [dir, out, p] = process.argv.slice(2) as [string, string, string];
  const by = new Map<string, Person>();
  for (const f of readdirSync(`${dir}/p=${p}`))
    for await (const l of createInterface({ input: createReadStream(`${dir}/p=${p}/${f}`) })) {
      const o = JSON.parse(l) as Record<string, never> & { k: string; n: number; ns: number; side: 0 | 1; rating: number; opp: number; diff: number | null; score: number; title: string | null; ts: number; tc: string; speed: string; then50: number | null; term: string; mt: string };
      const san: string[] = [];
      const clk: number[] = [];
      for (const m of o.mt.matchAll(MOVE)) san.push(m[1]!), clk.push(+m[2]! * 3600 + +m[3]! * 60 + +m[4]!);
      if (san.length < 24) continue;
      let x = by.get(o.k);
      if (!x) by.set(o.k, (x = { k: o.k, title: "", games: [] }));
      x.title ||= o.title ?? "";
      // (Its own copy of the text: a slice of the line would keep the whole line.)
      x.games.push({ n: o.n, ns: o.ns, side: o.side, rating: o.rating, opp: o.opp, diff: o.diff, score: o.score, ts: o.ts, tc: o.tc, speed: o.speed, then: o.then50, term: o.term, san: Buffer.from(san.join(" ")).toString(), clk, f: features(san, clk, o.side, o.tc, o.speed) });
    }
  const w = createWriteStream(`${out}/people-${p}.jsonl`);
  for (const x of by.values()) {
    x.games.sort((a, b) => a.n - b.n);
    w.write(JSON.stringify(x) + "\n");
  }
  await new Promise<void>((r) => w.end(r));
  console.log(`shard ${p}: ${by.size} people`);
}
