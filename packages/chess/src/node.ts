/** Node-only: runs the WebAssembly Stockfish build in a child process. */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { UciEngine, type EngineOptions, type UciTransport } from "./uci.ts";

const require = createRequire(import.meta.url);

/** The single-threaded lite build: the same file the browser loads. */
export const STOCKFISH_BUILD = join(dirname(require.resolve("stockfish/package.json")), "bin", "stockfish-19-lite-single.js");

/** The full-network build (about 100 MB): far stronger, too big for phones; used as a reference in simulations. */
export const STOCKFISH_FULL_BUILD = join(dirname(require.resolve("stockfish/package.json")), "bin", "stockfish-19-single.js");

/** The preload that pins a Stockfish process's clock (nodeTransport's `clock`). */
const PIN_CLOCK = join(dirname(fileURLToPath(import.meta.url)), "node-clock.cjs");

/**
 * `clock` (sims only): the Stockfish process's clock pinned at that many ms (not 0), so UCI_LimitStrength's draw, which
 * Stockfish seeds from the clock, repeats run to run (searches go by nodes, never by time). Omitted: its real clock.
 */
export function nodeTransport(build = STOCKFISH_BUILD, clock?: number): UciTransport {
  const args = clock === undefined ? [build] : ["--require", PIN_CLOCK, build];
  const env = clock === undefined ? process.env : { ...process.env, STOCKFISH_CLOCK: String(Math.max(1, Math.floor(clock))) };
  const child = spawn(process.execPath, args, { stdio: ["pipe", "pipe", "inherit"], env });
  // (A process that died: a write to it is dropped, never an error that ends this program. Whoever asked stops waiting on their own.)
  child.on("error", () => undefined);
  child.stdin.on("error", () => undefined);
  let buffer = "";
  const listeners: ((line: string) => void)[] = [];
  child.stdout.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    let i: number;
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      for (const l of listeners) l(line);
    }
  });
  return {
    send: (c) => child.stdin.write(c + "\n"),
    onLine: (l) => listeners.push(l),
    close: () => child.kill(),
  };
}

export async function createNodeEngine(options: EngineOptions, build = STOCKFISH_BUILD, clock?: number): Promise<UciEngine> {
  const engine = new UciEngine(nodeTransport(build, clock), options);
  await engine.init();
  return engine;
}
