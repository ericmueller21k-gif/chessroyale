import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Wrangler. The numbers are a first try. */
export const PIG: ChampionDef = {
  id: "pig",
  name: "Wrangler",
  cost: 4, wide: 700,
  passive: {
    name: "Lasso", text: "His lasso drags one piece of theirs back 2 squares.", every: s(5),
    parts: [
      { do: "touch", look: "lasso", pick: { who: "theirs", ranks: 5 }, each: [{ do: "shove", squares: 2 }] },
    ],
  },
  ult: {
    name: "Showdown", text: "He takes on the strongest piece of theirs in your half, and he wins 9 times out of 10.", fills: s(16),
    parts: [
      { do: "touch", look: "showdown", pick: { who: "theirs", by: "worth", ranks: 4 }, chance: 90, each: [{ do: "damage", amount: 400 }] },
    ],
  },
};
