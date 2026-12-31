import { RUSH } from "@chessroyale/core";
import { newBattle, step, type Command, type PieceId } from "@chessroyale/chess/rush";
import { ALL_PIECES } from "./ways.ts";

/** What an attack costs, and the least that stops it: one piece alone up a file, answered `late` steps after it set out by one piece of any wind. */

export interface Stop { piece: PieceId; price: number; late: number; answer: PieceId | null; cost: number; net: number }

export function crossNotches(p: PieceId): number {
  const d = RUSH.pieces[p];
  const pace = p === "king" ? (d.speed * RUSH.king.walk) / (RUSH.king.walk + RUSH.king.rest) : d.speed;
  return Math.min(d.notches, Math.ceil(7700 / (pace * d.windPerNotch)));
}

/** Points up and down once everything has gone, the answer's side being 1. */
function out(piece: PieceId, wound: number, answer: PieceId, notches: number, late: number, seed: number): [number, number] {
  const b = newBattle(seed, [[], []]);
  for (let t = 1; t < 700; t++) {
    const cmds: Command[] = [];
    const go = (side: 0 | 1, p: PieceId, n: number): void => {
      b.sides[side].winding = { piece: p, notches: n, since: b.tick };
      // A bishop is met on the file it will be on, as a person who has seen it bounce does: tried on its own file here.
      cmds.push({ side, do: "aim", file: 3 }, { side, do: "send" });
    };
    if (t === 1) go(0, piece, wound);
    if (t === 1 + late + notches * RUSH.notchSteps) go(1, answer, notches);
    step(b, cmds);
  }
  return [b.sides[0].points, b.sides[1].points];
}

/** `spare`: notches the attack goes out with beyond what an empty file takes. */
export function stops(late: number, spare: number, seeds = 6): Stop[] {
  return ALL_PIECES.map((piece) => {
    const wound = Math.min(RUSH.pieces[piece].notches, crossNotches(piece) + spare);
    let best: Stop = { piece, price: wound * RUSH.pieces[piece].notchCost, late, answer: null, cost: Infinity, net: 0 };
    for (const answer of ALL_PIECES)
      for (let n = 1; n <= RUSH.pieces[answer].notches; n++) {
        const cost = n * RUSH.pieces[answer].notchCost;
        if (cost >= best.cost) break;
        let [through, net] = [0, 0];
        for (let s = 1; s <= seeds; s++) {
          const [a, c] = out(piece, wound, answer, n, late, s);
          if (a > 0) through++;
          net += c;
        }
        // Stopped in at least five of six.
        if (through <= seeds / 6) best = { ...best, answer, cost, net: net / seeds };
      }
    return best;
  });
}
