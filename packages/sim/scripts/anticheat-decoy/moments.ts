/**
 * The decoy move, step 2: each kept player's own moves with their answer times, and the moments their opponent really blundered in the
 * plainest ways: a queen left for nothing, a rook left for nothing, a mate in one allowed (each checked by Stockfish), and plain
 * recaptures. Reads find.ts's cache as it grows, writes `rows-<slot>.jsonl` beside it. Prints totals only.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-decoy/moments.ts run <slot> <slots> | check
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { Chess } from "chess.js";
import { createNodeEngine } from "@chessroyale/chess/node";
import { fnv1a } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { VAL, exchange, inCheck, look, name, play, sq, start, type Board } from "./board.ts";
import { DIR, type Kept } from "./find.ts";

const NODES = Number(process.env.NODES ?? 20_000);
export type Kind = "" | "queen" | "rook" | "mate" | "recapture";
/**
 * One own move: [game, ply, kind, answer time (s), clock before it (s), base (s), increment (s), pieces on the board, legal moves,
 * did they take it (1/0), fresh (the opponent's last move made it, 1/0), in check, the exchange's gain,
 * the chances now with the best move, with the taking move, with the second-best, and before the opponent's blunder (−1: not searched)].
 */
export type Row = [number, number, Kind, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
export interface PlayerRows {
  key: string;
  set: Kept["set"];
  band: number;
  sp: Kept["sp"];
  seen: number | null;
  ratings: number[];
  opps: number[];
  rows: Row[];
}

const L = " PNBRQK";
export function fen(b: Board, s: 1 | -1): string {
  const r: string[] = [];
  for (let y = 7; y >= 0; y--) {
    let o = "";
    let e = 0;
    for (let x = 0; x < 8; x++) {
      const p = b[y * 8 + x]!;
      if (!p) e++;
      else (o += (e || "") + (p > 0 ? L[p]! : L[-p]!.toLowerCase())), (e = 0);
    }
    r.push(o + (e || ""));
  }
  return `${r.join("/")} ${s === 1 ? "w" : "b"} - - 0 1`;
}

async function run(slot: number, slots: number): Promise<void> {
  const engine = await createNodeEngine({ nodes: NODES, hashMb: 16 });
  const done = new Set<string>();
  for (const f of readdirSync(DIR).filter((x) => /^rows-\d+\.jsonl$/.test(x))) for (const l of readFileSync(DIR + f, "utf8").split("\n").filter(Boolean)) done.add((JSON.parse(l) as PlayerRows).key);
  let n = 0;
  let found = { queen: 0, rook: 0, mate: 0, recapture: 0 };
  for (let idle = 0; idle < 20; ) {
    const todo = (existsSync(DIR + "kept.jsonl") ? readFileSync(DIR + "kept.jsonl", "utf8").split("\n").slice(0, -1) : []).map((l) => JSON.parse(l) as Kept).filter((k) => (fnv1a(k.key) >>> 8) % slots === slot && !done.has(k.key));
    if (!todo.length) {
      idle++;
      await new Promise((r) => setTimeout(r, 15_000));
      continue;
    }
    idle = 0;
    for (const k of todo) {
      done.add(k.key);
      const rows: Row[] = [];
      for (const [gi, g] of k.games.entries()) {
        const uci = toUci(g.san.split(" "));
        if (!uci) continue;
        const [base, inc] = g.tc.split("+").map(Number) as [number, number];
        const b = start();
        const s = g.side === "w" ? 1 : -1;
        let took = 0;
        let prev: Board = b.slice();
        for (let i = 0; i < uci.length; i++) {
          const u = uci[i]!;
          const mine = (i % 2 === 0 ? 1 : -1) === s;
          if (mine && i >= 2 && g.clk[i] !== undefined) {
            const clock = g.clk[i - 2]!;
            const t = Math.max(0, clock - g.clk[i]! + inc);
            const last = uci[i - 1]!;
            const to = sq(last.slice(2));
            const check = inCheck(b, s);
            const { legal, mate } = look(b, s);
            let kind: Kind = "";
            let best = 0;
            let at = -1;
            let fresh = 0;
            if (mate) kind = "mate";
            else {
              for (let q = 0; q < 64; q++) {
                const v = b[q]! * -s;
                if (v !== 4 && v !== 5) continue;
                const x = exchange(b, q, s);
                if (x.gain - took > best) (best = x.gain - took), (at = q);
              }
              if (at >= 0 && Math.abs(b[at]!) === 5 && best >= 5.5) kind = "queen";
              else if (at >= 0 && best >= 4.5) kind = "rook";
              else if (took >= 3 && VAL[Math.abs(b[to]!)]! >= 3 && exchange(b, to, s).gain >= 2.5) (kind = "recapture"), (at = to);
            }
            const hit = kind === "mate" ? 0 : kind && sq(u.slice(2)) === at ? 1 : 0;
            let e = [-1, -1, -1, -1];
            let yes = hit;
            if (kind === "mate") {
              fresh = !inCheck(prev, -s as 1 | -1) && look(prev, s).mate ? 0 : 1;
              yes = uci.length === i + 1 && g.san.endsWith("#") ? 1 : 0;
            } else if (kind === "queen" || kind === "rook") fresh = prev[at] === b[at] && exchange(prev, at, s).gain >= best - 0.5 ? 0 : 1;
            if (kind && kind !== "recapture") {
              const top = await engine.topMovesAt(fen(b, s), 2, NODES);
              const before = await engine.topMovesAt(fen(prev, -s as 1 | -1), 1, NODES);
              let cap = top.find((m) => (kind === "mate" ? m.mate === 1 : sq(m.move.slice(2)) === at))?.expected;
              if (cap === undefined && kind !== "mate") {
                const x = exchange(b, at, s);
                cap = x.from < 0 ? 0 : (await engine.topMovesAt(fen(b, s), 1, NODES, [name(x.from) + name(at)]))[0]?.expected;
              }
              e = [top[0]?.expected ?? -1, cap ?? -1, top[1]?.expected ?? -1, before[0] ? 1 - before[0].expected : -1];
            }
            if (kind) found[kind]++;
            rows.push([gi, i, kind, Math.round(t * 100) / 100, clock, base, inc, b.reduce((a, p) => a + (p ? 1 : 0), 0), legal, yes, fresh, check ? 1 : 0, Math.round(best * 10) / 10, ...(e.map((v) => Math.round(v * 1000) / 1000) as [number, number, number, number])]);
          }
          if (!mine) prev = b.slice();
          took = play(b, u);
        }
      }
      appendFileSync(DIR + `rows-${slot}.jsonl`, JSON.stringify({ key: k.key, set: k.set, band: k.band, sp: k.sp, seen: k.seen, ratings: k.games.map((g) => g.rating), opps: k.games.map((g) => g.opp), rows } satisfies PlayerRows) + "\n");
      if (++n % 10 === 0) console.log(`slot ${slot}: ${n} players, ${JSON.stringify(found)}`);
    }
  }
  process.exit(0);
}

/** The small board against chess.js: legal-move counts and mates in one on a few hundred real positions. */
function check(): void {
  const k = readFileSync(DIR + "kept.jsonl", "utf8").split("\n").slice(0, 4).map((l) => JSON.parse(l) as Kept);
  let n = 0;
  let bad = 0;
  let mates = 0;
  for (const g of k.flatMap((x) => x.games.slice(0, 15))) {
    const c = new Chess();
    const b = start();
    for (const m of g.san.split(" ")) {
      const s = c.turn() === "w" ? 1 : -1;
      const r = look(b, s);
      const all = c.moves({ verbose: true });
      const real = all.filter((x) => !x.flags.includes("e") && !x.flags.includes("k") && !x.flags.includes("q") && (!x.promotion || x.promotion === "q"));
      const mate = all.some((x) => x.san.endsWith("#") && (!x.promotion || x.promotion === "q"));
      n++;
      if (real.length !== r.legal || mate !== !!r.mate || c.fen().split(" ")[0] !== fen(b, s).split(" ")[0]) bad++;
      if (mate) mates++;
      const v = c.move(m);
      play(b, v.from + v.to + (v.promotion ?? ""));
    }
  }
  console.log(`${n} positions, ${mates} with a mate in one, ${bad} differ`);
}
if (process.argv[2] === "check") check();
else if (process.argv[1]?.endsWith("moments.ts")) await run(Number(process.argv[3]), Number(process.argv[4]));
