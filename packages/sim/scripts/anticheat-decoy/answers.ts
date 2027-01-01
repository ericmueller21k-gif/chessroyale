/**
 * The decoy move, step 4: each kept player's moves as the live check's record shows them (anticheat DuelMove: a recapture of anything, an
 * only legal move, the time, the clock), to fit and test the Reader `plainAnswers` (packages/anticheat/src/plain-answers.ts). No engine: a
 * recapture counts when it was played and wins material by exchanges, where the live record asks that it's the judge's best move.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-decoy/answers.ts <slot> <slots>
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { fnv1a, splitOf } from "../anticheat-real/common.ts";
import { toUci } from "../anticheat-real/judge.ts";
import { exchange, look, play, sq, start } from "./board.ts";
import { DIR, type Kept } from "./find.ts";

/** [game, ply, 0 ordinary / 1 a recapture / 2 an only move, answer time (s), clock before it (s), legal moves] */
export type Answer = [number, number, 0 | 1 | 2, number, number, number];
export interface Answers { id: number; set: Kept["set"]; gone: boolean; half: 0 | 1; sp: Kept["sp"]; band: number; rating: number; games: number; rows: Answer[] }

if (process.argv[1]?.endsWith("answers.ts")) {
  const [slot, slots] = process.argv.slice(2).map(Number) as [number, number];
  const out = DIR + `answers-${slot}.jsonl`;
  if (!existsSync(out)) writeFileSync(out, "");
  const done = new Set(readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as Answers).id));
  for (const l of readFileSync(DIR + "kept.jsonl", "utf8").split("\n").slice(0, -1)) {
    const k = JSON.parse(l) as Kept;
    const id = fnv1a(k.key + "#answers");
    if ((id >>> 8) % slots !== slot || done.has(id)) continue;
    const rows: Answer[] = [];
    k.games.forEach((g, gi) => {
      const uci = toUci(g.san.split(" "));
      if (!uci) return;
      const inc = Number(g.tc.split("+")[1]);
      const b = start();
      const s = g.side === "w" ? 1 : -1;
      let took = 0;
      uci.forEach((u, i) => {
        if ((i % 2 === 0 ? 1 : -1) === s && i >= 12 && g.clk[i] !== undefined) {
          const clock = g.clk[i - 2]!;
          const to = sq(uci[i - 1]!.slice(2));
          const { legal } = look(b, s);
          const kind = legal === 1 ? 2 : took > 0 && sq(u.slice(2)) === to && exchange(b, to, s).gain > 0 ? 1 : 0;
          rows.push([gi, i, kind, Math.round(Math.max(0, clock - g.clk[i]! + inc) * 100) / 100, clock, legal]);
        }
        took = play(b, u);
      });
    });
    const gone = (k.seen ?? Infinity) < Date.parse("2026-11-01T00:00:00Z");
    appendFileSync(out, JSON.stringify({ id, set: k.set, gone, half: splitOf(k.key), sp: k.sp, band: k.band, rating: k.games[0]!.rating, games: k.games.length, rows } satisfies Answers) + "\n");
  }
}
