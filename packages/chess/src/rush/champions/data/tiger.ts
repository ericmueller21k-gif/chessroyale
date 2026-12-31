import { s } from "../seconds.ts";
import type { ChampionDef } from "../types.ts";

/** Babur. The numbers are a first try. */
export const TIGER: ChampionDef = {
  id: "tiger",
  name: "Babur",
  cost: 5,
  passive: {
    name: "Balloon", text: "He sends up a balloon that either pops or lands as a pawn or a knight of yours.", every: s(7),
    parts: [
      { do: "field", look: "balloon", place: { at: "squares", ranks: [2, 4], near: 2 }, size: [450, 450], steps: s(2), then: [{ do: "oneOf", of: [[4, null], [4, { do: "send", place: { at: "here" }, kinds: ["pawn"] }], [2, { do: "send", place: { at: "here" }, kinds: ["knight"] }]] }] },
    ],
  },
  ult: {
    name: "Hoops", text: "2 burning hoops hold and burn the pieces of theirs inside them.", fills: s(16),
    parts: [
      { do: "field", look: "hoop", place: { at: "piece", pick: { who: "theirs", by: "edge" } }, count: 2, size: [900, 900], steps: s(4), who: "theirs", every: s(1), each: [{ do: "status", status: "stuck", steps: s(1) }, { do: "damage", amount: 18 }] },
    ],
  },
};
