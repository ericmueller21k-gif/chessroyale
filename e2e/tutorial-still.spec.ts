import { TUTORIAL } from "@chessroyale/core";
import { stillRule } from "./tutorial-box.ts";

/** The narrator's box on a computer, every part played through at three windows (tutorial-box.ts). The Boss Battle's is in tutorial-still-boss.spec.ts. */
for (const part of TUTORIAL.parts.filter((p) => p !== "boss")) stillRule(part);
