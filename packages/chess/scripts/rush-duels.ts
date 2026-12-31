/** Rush: each tray piece sent alone against each other one, same file, enough wind for both. For tuning: npx tsx packages/chess/scripts/rush-duels.ts */
import { newBattle, PIECES, step, unitDef, type Command } from "../src/rush/index.ts";

const cell = (up: (typeof PIECES)[number], down: (typeof PIECES)[number]): string => {
  let points = 0;
  const seeds = 10;
  for (let seed = 1; seed <= seeds; seed++) {
    const b = newBattle(seed, [[], []]);
    b.sides[0].bar = b.sides[1].bar = 99999;
    const send = (tick: number): Command[] => {
      const out: Command[] = [];
      for (const [side, piece] of [[0, up], [1, down]] as const) {
        if (tick === 1) out.push({ side, do: "aim", file: side === 0 ? 3 : 3 }, { side, do: "wind", piece });
        if (tick === 1 + 4 * (unitDef(b, side, piece).notches - 1)) out.push({ side, do: "send" });
      }
      return out;
    };
    for (let t = 1; t < 700 && !b.over; t++) step(b, send(t));
    points += b.sides[0].points - b.sides[1].points;
  }
  return (points / seeds).toFixed(1).padStart(8);
};
console.log("up\\down".padEnd(8) + PIECES.map((p) => p.padStart(8)).join(""));
for (const up of PIECES) console.log(up.padEnd(8) + PIECES.map((down) => cell(up, down)).join(""));
