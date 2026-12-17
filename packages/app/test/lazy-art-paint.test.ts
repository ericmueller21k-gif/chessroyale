// Importing an art module paints nothing (Nov 10's rule, docs/decisions/2026-11-10-lazy-boss-art.md): its parts are made when first
// drawn (lazyParts), its frames when first read (lazyAnim). lazy-boss-art.test.ts counts animations made; this watches the code each
// module runs as it loads, so a part, a frame list or a pixel buffer made at import fails too (Dec 11: 52 files painted at
// import and slipped past the animation count; docs/decisions/2026-12-11-eager-art.md). Nothing may be imported above this test:
// V8 counts only code first run after counting starts.
import { readFileSync, readdirSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/**
 * Steps a module may run as it loads: V8's count of function calls and blocks run (a loop's body once per turn), in its own code and
 * in what it calls. A module's tables and lazy wrappers run a few hundred. (Straight-line code counts once, so a paint costs far fewer
 * steps than it looks: the two checks below catch one, Dec 11 review.)
 */
const STEPS = 2000;
/** paint.ts's pixel buffers: every part it paints starts as one of these (`canvas`, `fromGrid`) or is one (`flame`). None at import. */
const BUFFERS = ["canvas", "fromGrid", "flame"];
/**
 * Turns a loop may take in one call as a module loads. A part painted by hand, pixel by pixel, turns once a pixel (Smudgy's gallery
 * owner's 19 x 15 smock: 285); a module's tables, its palettes and its lazy animations a name each (the most: Don Dough's timers, 155).
 */
const TURNS = 200;
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const ART = resolve(SRC, "characters");

it(`every art module (characters/, effects/, sidekicks/ and what they import) paints nothing as it loads: no pixel buffer, no loop over ${TURNS} turns, under ${STEPS} steps`, async () => {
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
      const name = relative(SRC, file);
      let steps = 0;
      for (const script of result)
        if (script.url.includes("/packages/app/src/"))
          for (const fn of script.functions) {
            const calls = fn.ranges[0]!.count;
            for (const r of fn.ranges) steps += r.count;
            if (calls && script.url.endsWith("/characters/paint.ts") && BUFFERS.includes(fn.functionName)) over.push(`${name}: paint.ts ${fn.functionName} x${calls}`);
            // (A function's first range is the whole function, run once a call; the rest are its blocks.)
            const turns = calls ? Math.max(0, ...fn.ranges.slice(1).map((r) => r.count / calls)) : 0;
            if (turns > TURNS) over.push(`${name}: a loop of ${fn.functionName || "its own"} turns ${Math.round(turns)} times`);
          }
      if (steps > STEPS) over.push(`${name}: ${steps} steps`);
    }
  } finally {
    await session.post("Profiler.stopPreciseCoverage");
    session.disconnect();
  }
  // Paint parts through lazyParts or partsOnUse, frames in lazyAnim (sprite.ts); numbers worked out from poses in a lazyTable or onUse.
  expect(over).toEqual([]);
}, 120_000);
