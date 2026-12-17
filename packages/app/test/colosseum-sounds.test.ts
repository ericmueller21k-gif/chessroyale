import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The Colosseum's sounds (docs/areas/colosseum.md): only each floor move's piece sound. The crowd's cheer went on Dec 1 and the
 * ambient crowd on Dec 3 (Eric: "we can just pull the Coliseum crowd noise out completely"; docs/decisions/2026-12-03-no-colosseum-crowd.md).
 */
const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(APP, "../..");
const read = (p: string) => readFileSync(join(APP, p), "utf8");

describe("the Colosseum's sounds", () => {
  it("no crowd: the ambience's file, code, gear row, streaming and credit are gone, and so is the cheer", () => {
    expect(existsSync(join(APP, "public/sounds/colosseum"))).toBe(false);
    expect(existsSync(join(APP, "src/colosseum/ambient.ts"))).toBe(false);
    expect(existsSync(join(ROOT, "packages/server/src/ranged.ts"))).toBe(false);
    expect(read("src/colosseum/Colosseum.tsx")).not.toMatch(/Ambient|ambient|colosseumCheer|COLOSSEUM_CHEER/);
    expect(read("src/sound.ts")).not.toMatch(/mediaGain|colosseumCheer|cheer\.mp3/);
    expect(read("sw-template.js")).not.toContain("STREAMED");
    expect(readFileSync(join(ROOT, "wrangler.jsonc"), "utf8")).not.toContain("/sounds/colosseum/");
    for (const f of ["internal/faq-content.ts", "src/handbook/content.ts", "public/licenses/third-party.txt"]) expect(read(f), f).not.toMatch(/sounds\/colosseum|arena ambience|Quendel|free-crowd-cheering/i);
  });
});
