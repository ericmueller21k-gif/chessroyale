/**
 * way-out-unseen.ts sorts our judge's list by score before it finds a cheater's own move's place (`list` in share()); live (judge.ts `place`:
 * scores.indexOf) and two-games-mixed.ts's won positions keep the judge's order, a move outside its top 8 last. How often that changes the
 * place's class (settings duel.odds.places) for a move outside the top 8 in a won position: made-up games, no real people.
 *   npx tsx reports/reviews/2027-01-01-way-out/order-probe.ts <seed>
 */
import { Chess } from "chess.js";
import { DEFAULT_SETTINGS, FAIRPLAY } from "../../../packages/core/src/index.ts";
import { createNodeEngine } from "../../../packages/chess/src/node.ts";
import { kept, type Score } from "../../../packages/sim/scripts/anticheat-real/two-games-raw.ts";
import { rndOf } from "../../../packages/sim/scripts/anticheat-real/release-options.ts";
const rnd = rndOf(Number(process.argv[2] ?? 1));
const e = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
const cls = (i: number) => FAIRPLAY.duel.odds.places.filter((x) => i >= x).length;
const until = Date.now() + 50_000;
const c = { won: 0, outside: 0, moved: 0 };
while (Date.now() < until) {
  // White plays one of the engine's best 4, Black any legal move: won positions of every sort.
  const g = new Chess();
  while (!g.isGameOver() && g.history().length < 90 && Date.now() < until) {
    if (g.turn() === "b") { const v = g.moves(); g.move(v[Math.floor(rnd() * v.length)]!); continue; }
    const quick = await e.topMovesAt(g.fen(), 4, 4000);
    if (quick[0]!.expected >= 0.97 && g.moves().length > 8) {
      const top = await e.topMoves(g.fen(), 8);
      const rest = g.moves({ verbose: true }).map((m) => m.lan).filter((m) => !top.some((t) => t.move === m));
      const mv = rest[Math.floor(rnd() * rest.length)]!;
      const own = (await e.scoreMoves(g.fen(), [mv]))[0]!;
      c.won++;
      // (A move a person would play there: still clearly winning.)
      if (own.expected >= 0.9) {
        const r = (x: number) => Math.round(x * 1e4) / 1e4;
        const list: Score[] = [...top, own].map((x) => [x.move, r(x.expected)]);
        const [a, b] = [list, [...list].sort((y, z) => z[1] - y[1])].map((l) => cls(kept(20, mv, l, [], 30)!.place!));
        c.outside++;
        if (a !== b) c.moved++;
      }
    }
    g.move(quick[Math.floor(rnd() * quick.length)]!.move);
  }
}
console.log(JSON.stringify(c));
process.exit(0);
