Fixes the flake on main at 32b3c182: `e2e/town-street-render.spec.ts` "only what's near" (phone) returned -1 for 20 s at its first poll.

**Cause:** the check needed more than 3 frames in 500 ms of wall time. CI's phone page draws 4 to 5 frames a second, and each `__townGrid()` call blocks the page for 300 to 600 ms (the retry's trace), so many windows held 3 frames or fewer. The frame loop never stops at rest, so the app was not at fault.

**Fix (test only):** the check now counts re-plans across six drawn frames, waiting for them however long they take (`waitForFunction` on `frame`, 30 s per try, 60 s poll).

**Proof:**
- Loaded locally (4 workers, 8x CPU slowing, 4 busy loops): the old check failed 6/8 with -1, and the new one passed 8/8 at 1 to 2 fps.
- With `planInputsSame` broken, the new check fails: it read 8 re-plans.
- The real test passes, and typecheck passes.

**Player-visible changes:** none.

**Changed checks (old → new):** `town-street-render.spec.ts:~92` "re-plans over 500 ms, needing >3 frames" → "re-plans over 6 drawn frames".

Lane: light (test only). Decision: `docs/decisions/2026-12-03-flake-town-rest.md`.
