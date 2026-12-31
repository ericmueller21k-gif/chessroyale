import { RUSH } from "@chessroyale/core";
import { newBattle, step, type Command, type PieceId } from "@chessroyale/chess/rush";
import { ALL_PIECES } from "./ways.ts";

/** What an attack costs, and the least that stops it: one piece alone up a file, answered `late` steps after it set out by one piece. */

export interface Stop { piece: PieceId; price: number; late: number; answer: PieceId | null; cost: number; net: number }

/** Points up and down once everything has gone, the answer's side being 1. */
function out(piece: PieceId, answer: PieceId, late: number, seed: number): [number, number] {
  const b = newBattle(seed, [[], []]);
  for (let t = 1; t < 700; t++) {
    const cmds: Command[] = [];
    const go = (side: 0 | 1, p: PieceId): void => {
      b.sides[side].bar = RUSH.bar.max;
      // A bishop is met on the file it will be on, as a person who has seen it bounce does: tried on its own file here.
      cmds.push({ side, do: "aim", file: 3 }, { side, do: "send", piece: p });
    };
    if (t === 1) go(0, piece);
    if (t === 1 + late) go(1, answer);
    step(b, cmds);
  }
  return [b.sides[0].points, b.sides[1].points];
}

export function stops(late: number, seeds = 6): Stop[] {
  return ALL_PIECES.map((piece) => {
    let best: Stop = { piece, price: RUSH.pieces[piece].cost, late, answer: null, cost: Infinity, net: 0 };
    for (const answer of ALL_PIECES) {
      const { cost } = RUSH.pieces[answer];
      if (cost >= best.cost) continue;
      let [through, net] = [0, 0];
      for (let s = 1; s <= seeds; s++) {
        const [a, c] = out(piece, answer, late, s);
        if (a > 0) through++;
        net += c;
      }
      // Stopped in at least five of six.
      if (through <= seeds / 6) best = { ...best, answer, cost, net: net / seeds };
    }
    return best;
  });
}
