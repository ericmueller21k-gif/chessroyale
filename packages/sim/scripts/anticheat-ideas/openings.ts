/**
 * A game's first five moves, for the opening question (read.ts OPEN=1 puts them beside each game, opening.ts reads them): whose move left
 * the game's opening theory and when, and how much the player's own first five moves gave away (points of expected score).
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-ideas/openings.ts <slot> <slots>    scores the positions, a slot each
 * Scores are kept by position in the cache (never committed).
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { createNodeEngine } from "@chessroyale/chess/node";
import { duelPositions, theoryPlies } from "@chessroyale/chess/duel";
import { fnv1a } from "../anticheat-real/common.ts";
import type { Side } from "../anticheat-real/judge.ts";
import { DIR } from "./data.ts";

/** Own moves looked at, and the search budget: the sum of five moves, not each move, is what's read. */
const OWN = 5;
const NODES = 15_000;
const id = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
const plies = (s: Pick<Side, "side">) => Array.from({ length: OWN }, (_, k) => 2 * k + (s.side === "w" ? 0 : 1));

export interface Opening {
  /** The player's own move (1 to 5) that left theory; 0: they didn't in five moves, or the other player did first. */
  left: number;
  /** Points their own first five moves gave away (null: a position not scored). */
  lost: number | null;
}
const scores = new Map<string, number>();
export function loadScores(): void {
  for (const f of readdirSync(DIR).filter((x) => /^open-\d+\.txt$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n").filter(Boolean)) {
      const [k, v] = l.split("\t");
      scores.set(k!, Number(v));
    }
}
export function openingOf(s: Pick<Side, "side" | "moves">): Opening {
  const t = theoryPlies(s.moves);
  const own = plies(s);
  const k = own.indexOf(t);
  const fens = duelPositions(s.moves.slice(0, 2 * OWN + 1)).map(id);
  let lost: number | null = 0;
  for (const p of own) {
    const a = scores.get(fens[p] ?? "");
    const b = scores.get(fens[p + 1] ?? "");
    if (a === undefined || b === undefined) lost = null;
    else if (lost !== null) lost += Math.max(0, (a - (1 - b)) * 100);
  }
  return { left: k + 1, lost };
}

if (process.argv[1]?.endsWith("openings.ts")) {
  const [slot, slots] = process.argv.slice(2).map(Number) as [number, number];
  const seen = new Set(JSON.parse(readFileSync(DIR + "seen-first.json", "utf8")) as string[]);
  const judged = new Set<string>();
  for (const f of readdirSync(DIR).filter((x) => /^judged-\d+\.jsonl$/.test(x)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n").filter(Boolean)) {
      const o = /^\{"key":"([^"]*)","g":"([^"]*)"/.exec(l);
      if (o) judged.add(o[1] + ":" + o[2]);
    }
  const want = new Set<string>();
  for (const l of readFileSync(DIR + "sides.jsonl", "utf8").split("\n").filter(Boolean)) {
    const s = JSON.parse(l) as Side;
    if (seen.has(s.key) || !judged.has(s.key + ":" + s.g)) continue;
    for (const f of duelPositions(s.moves.slice(0, 2 * OWN + 1)).slice(0, 2 * OWN + 1)) if (fnv1a(id(f)) % slots === slot) want.add(f);
  }
  const file = DIR + `open-${slot}.txt`;
  if (existsSync(file)) loadScores();
  const todo = [...new Map([...want].filter((f) => !scores.has(id(f))).map((f) => [id(f), f])).values()];
  console.log(`slot ${slot}: ${todo.length} positions`);
  const engine = await createNodeEngine({ nodes: NODES, hashMb: DEFAULT_SETTINGS.engineHashMb });
  const t = Date.now();
  let buf = "";
  for (const [i, f] of todo.entries()) {
    const top = await engine.topMovesAt(f, 1, NODES);
    if (top[0]) buf += `${id(f)}\t${top[0].expected.toFixed(4)}\n`;
    if (i % 200 === 199 || i === todo.length - 1) (appendFileSync(file, buf), (buf = ""));
    if (i === 199) console.log(`slot ${slot}: ${((Date.now() - t) / 200).toFixed(0)} ms each`);
  }
  console.log(`slot ${slot}: done in ${((Date.now() - t) / 60000).toFixed(1)} min`);
  process.exit(0);
}
