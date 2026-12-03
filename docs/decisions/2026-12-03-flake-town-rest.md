# The town's "plans kept at rest" check counts drawn frames (Dec 3, 2026)

- **What happened:** main's run at 32b3c182 went red. `town-street-render.spec.ts` "only what's near" (phone) returned -1 for 20 s: it asked for more than 3 frames in half a second of wall time.
- **Cause:** the check, not the app. The frame loop runs at rest. On CI the phone project draws 4 to 5 frames a second, and each `__townGrid` call holds the page for 300 to 600 ms (the retry's trace), so half a second often held 3 frames or fewer.
- **Fix:** the check reads the count of plans worked out across six drawn frames, however long they take (`waitForFunction` on `frame`). It still fails when frames re-plan: with the plans' key broken it read 8.
- **Proof:** with 4 workers, 8x CPU slowing and 4 busy loops, the old check failed 6 of 8 times (-1) and the new one passed 8 of 8 at 1 to 2 fps.
