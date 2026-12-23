import { boxRule } from "./tutorial-box.ts";

/** The narrator's box at every step of the Boss Battle's tutorial, in three pieces: the town (slow to draw on CI), the fight, then Lights Out (at its real speed) to the end. */
boxRule("boss", { until: "hollow" });
boxRule("boss", { from: "hollow", until: "watch" });
boxRule("boss", { from: "watch" });
