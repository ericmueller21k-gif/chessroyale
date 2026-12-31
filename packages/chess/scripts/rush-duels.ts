/** Rush: each tray piece against each other one for the same bar, on one file. For tuning: npx tsx packages/chess/scripts/rush-duels.ts */
import { PIECES } from "../src/rush/index.ts";
import { duel, notchesFor, priceOf } from "../test/rush-duel.ts";

const SEEDS = 8;
console.log("piece   notches price");
for (const p of PIECES) console.log(p.padEnd(8), notchesFor(p), priceOf(p));
console.log("\npoints up:down" + PIECES.map((p) => p.padStart(9)).join(""));
for (const up of PIECES)
  console.log(up.padEnd(14) + PIECES.map((down) => {
    let [u, d] = [0, 0];
    for (let s = 1; s <= SEEDS; s++) {
      const [a, c] = duel(up, down, s);
      u += a;
      d += c;
    }
    return `${(u / SEEDS).toFixed(1)}:${(d / SEEDS).toFixed(1)}`.padStart(9);
  }).join(""));
