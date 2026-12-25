import { expect, it } from "vitest";
import { BOSS_CRATES, CLAUS_CRATE, CRATES, MYTHIC_CRATE, itemChance } from "@chessroyale/core";
import { pct } from "../src/screens/Crates.tsx";

/** A crate page's chances (Dec 24): the Claus Crate's 32.5% items read "33%", and a box of three's 13.3% each "13%". */
it("a chance of 10% or more shows its tenth, unless it's whole", () => {
  expect([0.325, 2 / 15, 1 / 3, 0.38, 0.1, 1].map(pct)).toEqual(["32.5%", "13.3%", "33.3%", "38%", "10%", "100%"]);
  expect([0.05, 0.02, 0.008].map(pct)).toEqual(["5.0%", "2.0%", "0.80%"]);
  for (const c of [...CRATES, MYTHIC_CRATE, CLAUS_CRATE, ...BOSS_CRATES])
    for (const def of [...c.items, ...(c.riders ?? [])]) expect(Math.abs(parseFloat(pct(itemChance(c, def))) / 100 - itemChance(c, def)), `${c.id} ${def}`).toBeLessThanOrEqual(0.0005 + 1e-9);
});
