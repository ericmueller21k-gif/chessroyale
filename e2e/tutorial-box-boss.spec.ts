import { boxRule } from "./tutorial-box.ts";

/** The narrator's box at every step of the Boss Battle's tutorial, in two pieces: the town and the fight, then Lights Out (at its real speed) to the end. */
boxRule("boss", { until: "watch" });
boxRule("boss", { from: "watch" });
