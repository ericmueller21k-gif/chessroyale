Title: No art paints as it loads: the lazy-art test counts what each art module runs, and 52 files paint on first use

**Cause.** Nov 10's rule (art made on first use) was tested by counting `lazyAnim` builds only, so parts, masks and frame lists painted at import slipped past: 52 files (sidekicks, effects, Ginger, Folio, the God King, Clown, Tiger's pump, the rank set, ...). The match's code spent 0.85-1.1 s evaluating at 4x CPU, most of it art no battle used; #1362 split it into tasks but still painted all of it.

**Change.**
- `test/lazy-art-paint.test.ts` (new): imports every art module (characters/, effects/, sidekicks/ and what they import) one at a time, each after its imports, and counts the code it runs with V8's precise coverage (exact call and block counts, the same on every run). Over 2,000 steps fails, naming the file. On main it names the 52 files.
- The 52 files paint on first use: `lazyParts`, new `partsOnUse({ name: () => part })` and `onUse(() => value)` (sprite.ts), `lazyAnim` for frame lists, `lazyTable` for exported points (`KING_TIP`, `SUPER_BLAST_FROM`, Hollow's intro tables). Two points that painting computed are now worked out from the geometry (Grex's candle pivot, Tiger's plunger). `hitAnims` makes each hit on first use. Dash's `DASH_RUN` is now `dashRun()` (DashRush.tsx).
- Pixel-identical: every export of every art module and every animation's frames (`frameKeys`) hashed on main and on the branch, importing forward and in reverse: 2,270 animations, none changed (`stills/eager-art`, tools/).
- Load first, then show: the battle's warm-up (`BossCharacter`, and `prewarmBoss` on the raid screen) now also paints the parts each animation draws (`artSteps`, `paintAnim`), in the same 4 ms slices, so no part paints the first time a pose shows.
- `match-load.ts`: its `FIGURES` pieces are gone (no figure paints at import now); the effects stay pieces.
- Docs: decision `2026-12-11-eager-art.md`; bosses.md and hub.md in place; the lesson (history + LESSONS.md).

**Measured** (phone, 4x CPU, #1362's trace; main 36bedacf vs branch, `stills/eager-art` results/):
- Module evaluation on the way into a match: home 847-1,047 → 188-267 ms; party reload 1,098-1,099 → 257-337 ms.
- Longest task on the way in: main 108-181 ms (boss-blitz, folio, game-screens) → 102-161 ms (game-screens or Chandy's compile; no art file). Without FIGURES the screens' task carries the figures' compile: 102-161 ms vs 81-130 with them, about main's own screens task (80-163). Restoring the list would trim 20-30 ms; I kept it simple.
- Raid entrance (Ginger, Folio; 2 runs each): in the first 4 s of play, worst gap 83-183 ms vs main 83-117, one ~100 ms task in both; loading gaps Folio 533 vs 800-1,100 ms, Ginger 350-450 vs 383.
- `frames:boss` on Ginger and Folio: every frame once, in order; full stills show both figures, the God King and Ginger's ice whole.

**Player-visible changes:** none intended (same pixels; a shorter load). No new text.

**Changed checks (old → new):** `test/lazy-boss-art.test.ts`: a comment line naming the new test; no assertion changed. New: `test/lazy-art-paint.test.ts`. No e2e spec changed. No Eric guard test touched.

**Tests.** `npm run typecheck`; locally the 23 unit tests the impact map starred (351 passed) and the boss kit; `ci-select unmapped` passes. CI hasn't run (no PR yet).

**Lane:** boss lane; `match-load.ts` is a shared foundation, so the PR's e2e runs every spec. Heads-up: `claude/solo-first-render` also changes `BossCharacter.tsx`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt4KeJ4Qyk92cVtx4Z
