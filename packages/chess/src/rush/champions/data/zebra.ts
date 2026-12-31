import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Don Dough. The numbers are a first try. */
export const ZEBRA: ChampionDef = {
  id: "zebra",
  name: "Don Dough",
  cost: 5,
  passive: {
    name: "Dough", text: "He sets down a lump of dough, and it rises into a pawn of yours if nobody steps on it.", every: s(6),
    parts: [
      { do: "field", look: "dough", place: { at: "squares", ranks: [2, 4], near: 2 }, size: [450, 450], steps: s(3), who: "theirs", uses: 1, then: [{ do: "send", place: { at: "here" }, kinds: ["pawn"] }] },
    ],
  },
  ult: {
    name: "Gold Plate", text: "He plates your best piece in gold, and it can't be hurt or turned for 6 seconds.", fills: s(16),
    parts: [
      { do: "touch", look: "gold", pick: { who: "yours", by: "worth" }, each: [{ do: "status", status: "shielded", steps: s(6) }] },
    ],
  },
};
