/**
 * The plain moments of one side of a game, as the decoy lane finds them (anticheat-decoy/moments.ts): a piece taken back where that's
 * clearly right, and an only legal move. From the moves and clocks alone, so any lane's judged games can give them.
 */
import { VAL, exchange, inCheck, look, play, sq, start } from "../anticheat-decoy/board.ts";

/** [0 taken back / 1 only move, ply, whole seconds taken (30 at most)]: past the opening, 15 s and a fifth of the clock left. (Whole seconds can't tell a premove from a quick answer: both count as quick.) */
export type Plain = [0 | 1, number, number];
export function plain(x: { side: "w" | "b"; moves: string[]; think: number[]; clock: number[]; tc: string }): Plain[] {
  const out: Plain[] = [];
  const b = start();
  const s = x.side === "w" ? 1 : -1;
  const base = Number(x.tc.split("+")[0]);
  let took = 0;
  x.moves.forEach((u, i) => {
    const mine = (i % 2 === 0 ? 1 : -1) === s;
    const left = x.clock[i];
    const t = x.think[i];
    if (mine && i >= 12 && left !== undefined && t !== undefined && left >= 15 && left > base * 0.2) {
      const to = sq(x.moves[i - 1]!.slice(2));
      const sec = Math.min(30, Math.round(t / 1000));
      if (look(b, s).legal === 1) out.push([1, i, sec]);
      else if (!inCheck(b, s) && took >= 3 && VAL[Math.abs(b[to]!)]! >= 3 && sq(u.slice(2)) === to && exchange(b, to, s).gain >= 2.5) out.push([0, i, sec]);
    }
    took = play(b, u);
  });
  return out;
}
