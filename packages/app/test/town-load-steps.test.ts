import { beforeAll, describe, expect, it } from "vitest";
import { loadWords, t } from "../src/i18n/index.ts";
import { LOAD_3D, LOAD_LINES, LOAD_OLD, LoadBar, fileLine } from "../src/town/load-steps.ts";
import { TOWN_FEEL } from "../src/town/feel.ts";

beforeAll(() => loadWords(["town"]));

describe("the town's loading card (Eric, Dec 8: \"make it a smoother load bar and add more lines of what's actually being loaded\")", () => {
  it("moves each piece through its weight, never back, full only when the town is drawn; each line said once", () => {
    const got: [number, string | null][] = [];
    const bar = new LoadBar(["files", "place", "shaders"], (share, line) => got.push([share, line]), { ...TOWN_FEEL.loadWeights, files: 2, place: 1, shaders: 1 });
    bar.say("files");
    bar.part("files", 0.5, "Loading the Park…");
    bar.part("files", 1, "Loading the Park…");
    // (A piece behind the one on: the bar stays.)
    bar.part("files", 0.2);
    bar.part("shaders", 0.5, "Compiling the sky…");
    bar.done();
    expect(got).toEqual([
      [0, t(LOAD_LINES.files)],
      [0.25, "Loading the Park…"],
      [0.5, null],
      [0.5, null],
      [0.875, "Compiling the sky…"],
      [1, null],
    ]);
    expect(bar.times.map((t) => t.piece)).toEqual(["files", "files", "shaders"]);
    expect(bar.times.every((t) => t.ms >= 0)).toBe(true);
  });
  it("a piece not in the load is passed over; the bar is never full before `done`", () => {
    const got: number[] = [];
    const bar = new LoadBar(LOAD_OLD, (share) => got.push(share));
    bar.say("shaders");
    bar.part("gpu", 1);
    expect(got).toEqual([0.995]);
  });
  it("names a file by its district, and every piece of both loads has a weight and a line", () => {
    expect(fileLine({ group: "full", district: "meadow-w" })).toBe("Loading Meadow Street West…");
    expect(fileLine({ group: "full", district: "park-c" })).toBe("Loading the Park…");
    expect(fileLine({ group: "shared", district: "common" })).toBe("Loading the roofs and window lights…");
    expect(fileLine({ group: "sidekick:moo", district: "common" })).toBe("Loading the sidekicks…");
    for (const p of [...LOAD_3D, ...LOAD_OLD]) expect([p, TOWN_FEEL.loadWeights[p] > 0, !!LOAD_LINES[p]]).toEqual([p, true, true]);
  });
});
