// Importing an art module paints nothing (Nov 10's rule, docs/decisions/2026-11-10-lazy-boss-art.md): its parts are made when first
// drawn (lazyParts), its frames when first read (lazyAnim). lazy-boss-art.test.ts counts animations made; this counts the code each
// module runs as it loads, so a part, a frame list or a pixel buffer made at import fails too (Dec 11: about 40 files painted at
// import and slipped past the animation count; docs/decisions/2026-12-11-eager-art.md). Nothing may be imported above this test:
// V8 counts only code first run after counting starts.
import { readFileSync, readdirSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/**
 * Steps a module may run as it loads: V8's exact count of function calls and blocks run (a loop's body once per turn), in its own
 * code and in what it calls. A module's tables and lazy wrappers run a few hundred; painting one small part runs thousands.
 */
const STEPS = 2000;
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const ART = resolve(SRC, "characters");

it(`every art module (characters/, effects/, sidekicks/ and what they import) runs under ${STEPS} steps as it loads`, async () => {
  // Every module once, after what it imports, so each is measured alone (`import type` loads nothing).
  const order: string[] = [];
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of readFileSync(file, "utf8").matchAll(/^(?:import|export)\s(?!type\b)[^;]*?\bfrom\s+"(\.{1,2}\/[^"]+\.tsx?)"/gms)) visit(resolve(dirname(file), m[1]!));
    order.push(file);
  };
  for (const dir of ["", "effects", "sidekicks"]) for (const f of readdirSync(resolve(ART, dir)).sort()) if (f.endsWith(".ts")) visit(resolve(ART, dir, f));
  expect(order.length).toBeGreaterThan(150);

  const session = new Session();
  session.connect();
  await session.post("Profiler.enable");
  await session.post("Profiler.startPreciseCoverage", { callCount: true, detailed: true });
  const over: string[] = [];
  try {
    for (const file of order) {
      await session.post("Profiler.takePreciseCoverage"); // (Taking it resets the counts.)
      await import(file);
      const { result } = await session.post("Profiler.takePreciseCoverage");
      let steps = 0;
      for (const script of result) if (script.url.includes("/packages/app/src/")) for (const fn of script.functions) for (const r of fn.ranges) steps += r.count;
      if (steps > STEPS) over.push(`${relative(SRC, file)}: ${steps} steps`);
    }
  } finally {
    await session.post("Profiler.stopPreciseCoverage");
    session.disconnect();
  }
  // Paint parts through lazyParts, frames in lazyAnim (sprite.ts); numbers worked out from poses in a lazyTable or a function.
  expect(over).toEqual([]);
}, 120_000);
