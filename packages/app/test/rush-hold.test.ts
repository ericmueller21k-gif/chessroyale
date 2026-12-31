import { expect, it } from "vitest";
import type { Command } from "@chessroyale/chess/rush";
import { HOLD_MS, Winder } from "../src/rush/controls.ts";

/** Holding a piece in Rush (rush/controls.ts). */

it("a piece held before the bar has its first notch starts to wind once it does, and goes when it's let go", () => {
  const said: Command["do"][] = [];
  const w = new Winder((c) => said.push(c.do));
  w.down("rook", 1, 0);
  w.frame(HOLD_MS - 1, true);
  expect(said).toEqual([]);
  w.frame(HOLD_MS);
  expect(said).toEqual(["wind"]);
  // (The rules said no: the bar was short.)
  w.frame(500, false);
  expect(said).toEqual(["wind"]);
  w.frame(900, true);
  w.frame(916, false);
  w.up(1);
  expect(said).toEqual(["wind", "wind", "send"]);
});
