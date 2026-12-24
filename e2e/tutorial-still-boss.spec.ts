import { stillRule } from "./tutorial-box.ts";

/** The narrator's box on a computer through the Boss Battle's tutorial, in the same three pieces as its other rule (tutorial-box-boss.spec.ts). */
stillRule("boss", { until: "hollow" });
stillRule("boss", { from: "hollow", until: "watch" });
stillRule("boss", { from: "watch" });
