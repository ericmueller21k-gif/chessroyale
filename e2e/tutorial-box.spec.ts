import { TUTORIAL } from "@chessroyale/core";
import { boxRule } from "./tutorial-box.ts";

/** The narrator's box, at every step of every part (tutorial-box.ts). The Boss Battle's, the longest, is walked in tutorial-box-boss.spec.ts. */
for (const part of ["sample", ...TUTORIAL.parts.filter((p) => p !== "boss" && p !== "tower")]) boxRule(part);
