**What was wrong:** the follow-up to #1661. Puddles' board layer (`GardenLayer`) woke itself as a plant's last leaves had fallen, but drew by its parent's older `now`, so the plant waited for the your-turn screen's next draw (every 200 ms).

**Player-visible change:** a plant that has left is cleared on time, up to 200 ms sooner. No layout, size or text change, so no key-sizes sheet.

**The fix:** the layer reads its own clock, as Babur's does.

**Other bosses:** read through every self-waking part in `components`, `screens` and `dungeon`. No other boss layer wakes itself and draws by its parent's `now`.

**Tests:**
- New: `packages/app/test/garden-layer.test.ts` draws the layer, takes the plant away and lets only its own timers run. It fails on the old code.
- The stand-in page for it and `tiger-layer.test.ts` moved to `packages/app/test/fake-page.ts`. No check in `tiger-layer.test.ts` changed.
- The 99 Babur and garden unit tests and the typecheck pass.
- `e2e/gardener.spec.ts`, phone and desktop: 12 passed, 4 skipped (each runs on the other project only).

**Checks changed:** none.

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt7Nh8jUpHdaTGDfrf
