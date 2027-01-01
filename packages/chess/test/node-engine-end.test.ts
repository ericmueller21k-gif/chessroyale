import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { HumanUciEngine, START_FEN } from "../src/index.ts";
import { createNodeEngine, nodeTransport } from "../src/node.ts";

/** An engine's process that ends (or never starts) is heard at once: whoever asked it is refused, never left waiting (UciTransport.onEnd). */
const dir = mkdtempSync(join(tmpdir(), "engine-end-"));
afterAll(() => rmSync(dir, { recursive: true }));
const options = { nodes: 1000, hashMb: 16 };
/** A stand-in engine: ready, then its process ends when a line starts with `at`, or `ms` after it's ready. */
function build(name: string, at: string, ms = 0): string {
  const file = join(dir, `${name}.cjs`);
  writeFileSync(
    file,
    `require("readline").createInterface({ input: process.stdin }).on("line", (l) => {
       if (${JSON.stringify(at)} && l.startsWith(${JSON.stringify(at)})) process.exit(3);
       if (l === "uci") console.log("uciok");
       if (l === "isready") { console.log("readyok"); ${ms ? `setTimeout(() => process.exit(3), ${ms});` : ""} }
     });`,
  );
  return file;
}

describe("an engine whose process ends", () => {
  it("before it's ready: createNodeEngine rejects", async () => {
    await expect(createNodeEngine(options, build("start", "uci"))).rejects.toThrow("Stockfish ended (code 3)");
  });

  it("in a search, the search rejects, and so does the next", async () => {
    const e = await createNodeEngine(options, build("search", "go"));
    await expect(e.scoreMoves(START_FEN, ["e2e4"])).rejects.toThrow("Stockfish ended");
    await expect(e.topMoves(START_FEN, 1)).rejects.toThrow("Stockfish ended");
    e.close();
  });

  it("idle, the next search rejects", async () => {
    const e = await createNodeEngine(options, build("idle", "", 50));
    await new Promise((r) => setTimeout(r, 1000));
    await expect(e.topMoves(START_FEN, 1)).rejects.toThrow("Stockfish ended");
    e.close();
  });

  it("the human-like engine: failed once its process ends, loaded or not", async () => {
    const early = new HumanUciEngine(nodeTransport(build("human-start", "uci")));
    expect(await early.init(5000)).toBe(false);
    expect([early.failed(), early.error]).toEqual([true, "Stockfish ended (code 3)"]);
    const e = new HumanUciEngine(nodeTransport(build("human-idle", "", 50)));
    let failed = 0;
    e.onFail = () => failed++;
    expect(await e.init(5000)).toBe(true);
    await new Promise((r) => setTimeout(r, 1000));
    expect([e.ready(), failed]).toEqual([false, 1]);
    expect(await e.candidates(START_FEN, 1500, null, { temperature: 0, topP: 1, multipv: 1 })).toBeNull();
  });
});
