import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error: the drawing script is plain JavaScript (scripts/pieces/build.mjs).
import { pieceFiles } from "../../../scripts/pieces/build.mjs";

const ROOT = new URL("../../../", import.meta.url);
const DIR = new URL("../src/board/pieces/", import.meta.url);
const files = readdirSync(new URL("hunchess/", DIR)).filter((f) => f.endsWith(".svg")).sort();
const drawn = pieceFiles() as Record<string, string>;

describe("the pieces (HunChess's own: board/pieces/, drawn by scripts/pieces/build.mjs)", () => {
  it("are the twelve, each drawn by pieces.css", () => {
    expect(files).toHaveLength(12);
    const css = readFileSync(new URL("../src/board/pieces.css", import.meta.url), "utf8");
    for (const f of files) expect(css).toContain(`./pieces/hunchess/${f}`);
    for (const role of ["pawn", "knight", "bishop", "rook", "queen", "king"]) for (const c of ["white", "black"]) expect(css).toContain(`piece.${role}.${c} {`);
  });

  it("every piece file, and the stars' shapes, are exactly what the script draws (change the script, not a file)", () => {
    expect(Object.keys(drawn)).toHaveLength(12 + 2 + 8 + 1);
    for (const [rel, text] of Object.entries(drawn)) expect(readFileSync(new URL(rel, ROOT), "utf8"), rel).toBe(text);
  });

  it("the pawn's outline is the same everywhere it's drawn (the items and the town carry it as PAWN_PATH)", () => {
    const d = /<path d="([^"]+)"/.exec(drawn["packages/app/src/board/pieces/hunchess/wp.svg"]!)![1]!;
    for (const f of ["../src/components/Items.tsx", "../src/town/render.ts"]) expect(readFileSync(new URL(f, import.meta.url), "utf8"), f).toContain(`"${d}"`);
    // (And its base's edges, PAWN_BASE in town/render.ts, are the outline's widest: its points, an arc's radii left out.)
    const xs = [...d.replace(/A [\d.]+,[\d.]+ -?[\d.]+ [01] [01] /g, "").matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((m) => Number(m[1]));
    expect(readFileSync(new URL("../src/town/render.ts", import.meta.url), "utf8")).toContain(`PAWN_BASE: readonly [number, number] = [${Math.min(...xs)}, ${Math.max(...xs)}]`);
  });

  it("are plain drawings: no scripts or outside references", () => {
    for (const [rel, text] of Object.entries(drawn)) if (rel.endsWith(".svg")) expect(text, rel).not.toMatch(/<script|\son[a-z]+\s*=|foreignObject|href=/i);
  });

  it("no one else's piece art is left (the cburnett set is gone, Dec 1, 2026)", () => {
    expect(readdirSync(DIR)).not.toContain("cburnett");
    expect(readFileSync(new URL("../public/licenses/third-party.txt", import.meta.url), "utf8")).not.toMatch(/pieces\.txt|Burnett/);
    for (const f of ["../internal/faq-content.ts", "../src/handbook/content.ts"]) expect(readFileSync(new URL(f, import.meta.url), "utf8"), f).not.toMatch(/Burnett|pieces\.txt/);
  });
});
