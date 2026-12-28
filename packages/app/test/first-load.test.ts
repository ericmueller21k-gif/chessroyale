// What every visitor downloads before home shows (Dec 24; docs/decisions/2026-12-24-load-on-demand.md): champions' drawings, lines and
// sounds had landed in it, 225 kB, each by one import; then two bosses' drawings, 87 kB (Dec 28). Follows the imports from the page's first file, as the build does; `import()` and types don't count.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../src/characters/champion-voices.ts";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?"(\.[^"?]+)"/gm;

/** Every file of the app's that loads with `entry`, and the file that first asked for each. */
function loadedWith(entry: string): Map<string, string> {
  const by = new Map([[entry, ""]]);
  for (const file of by.keys()) {
    if (!/\.tsx?$/.test(file)) continue;
    for (const [, to] of readFileSync(join(SRC, file), "utf8").matchAll(IMPORT)) {
      const path = relative(SRC, join(SRC, dirname(file), to!));
      if (!path.startsWith("..") && !by.has(path) && existsSync(join(SRC, path))) by.set(path, file);
    }
  }
  return by;
}
const ids = Object.keys(CHAMPION_VOICES).filter((id) => id !== DEFAULT_CHAMPION);
const champions = new RegExp(`^characters/(?:champions-all|champion-sounds|(?:champion-)?(?:${ids.join("|")})(?:-(?:fx|lines|sounds))?)\\.tsx?$`);
/** A drawing's file: it makes animations or paints parts (sprite.ts, paint.ts), whoever it draws, or it's a power's effects. */
const drawing = (file: string) =>
  /^characters\//.test(file) && file !== "characters/sprite.ts" && (/^characters\/effects\//.test(file) || /\blazyAnim\(|\blazyParts\(|\bpartsOnUse\(|from "[^"]*\bpaint\.ts"/.test(readFileSync(join(SRC, file), "utf8")));
const drawings = (entry: string) => [...loadedWith(entry)].filter(([file]) => drawing(file)).map(([file, by]) => `${file}, imported by ${by}`);
const found = (entry: string, not: RegExp) => [...loadedWith(entry)].filter(([file]) => not.test(file)).map(([file, by]) => `${file}, imported by ${by}`);

describe("the first load", () => {
  it("is followed from its first file to the shop, the match's loader and the champions' names", () => {
    const files = loadedWith("main.tsx");
    expect(files.size).toBeGreaterThan(300);
    for (const f of ["App.tsx", "screens/Shop.tsx", "champion-load.ts", "characters/champion-voices.ts"]) expect(files.has(f), f).toBe(true);
    expect([...loadedWith("characters/champions-all.ts").keys()].filter((f) => champions.test(f)).length).toBeGreaterThan(ids.length * 4);
  });
  it("has no champion's drawing, effects, lines or sounds", () => {
    expect(found("main.tsx", champions)).toEqual([]);
  });
  it("has no boss's drawing or effects, nor has what draws every board, runs an online match or keeps the Hidden Boss's phase 2: they come with the match (lazy-game.ts)", () => {
    for (const entry of ["main.tsx", "components/Board.tsx", "net.ts", "bramble-show.ts", "recluse-phase2.ts"]) expect(drawings(entry), entry).toEqual([]);
    // (It knows one when it sees one: with the match come every boss's.)
    const match = drawings("characters/kits.ts").map((f) => f.split(",")[0]);
    for (const id of ["alfil", "bigboy", "birdie", "bramble", "chandy", "clown", "dash-figure", "folio", "gardener", "gingerbread", "grex", "hollow", "hopper", "moo", "pig", "recluse", "sawyer", "smudgy", "stranger", "tiger", "timber", "zebra"])
      expect(match, id).toContain(`characters/${id}.ts`);
  });
  it("has not the two-board match nor the trade page", () => {
    expect(found("main.tsx", /^(?:two-boards|two-boards-xp|components\/Trade)\.tsx?$/)).toEqual([]);
  });
});
it("a match's screens and solo play bring no champion either: only the one you wear is loaded (champion-load.ts)", () => {
  expect([...found("screens/game-screens.ts", champions), ...found("solo.ts", champions)]).toEqual([]);
});
