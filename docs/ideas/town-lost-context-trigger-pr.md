# Town test: lose the context at the loading card's step, not on a sampled frame

**What changed.** A test change only, with nothing a player sees. In `e2e/town-street-render.spec.ts`, the test "the WebGL context lost while the town loads, at either step of its loading screen" no longer looks for its moment once a frame. A MutationObserver on the loading card checks every write of the card's line and bar, and loses the context the first time the line names the step (and the bar is past 15% for "Loading"). It's back 400 ms later, as before.

**The cause.** On a cached load (the test's second and third loads), the files land quickly. On CI's software GPU, frames are about 100 ms apart, so "Loading…" with the bar past 15% could begin and end between two frames. No sampled frame met both conditions, the load finished undisturbed, and `expect(got.lostAt).toContain("Loading")` got null (PR #1349's run, Dec 11). With the observer, the step can't be missed: the loader waits on the fonts while "Loading the fonts…" is up and the bar is at 31%, and "Building the town…" lasts its uploads.

**Proof (local, phone project, `/opt/pw-browsers/chromium`):**
- The old trigger, with its frames 100 ms apart: failed 1 of 5 on `lostAt` null at line 439, the same failure as on CI.
- The new trigger: passed 10 of 10 (`--repeat-each 10`). It passed 10 of 10 again with every frame on the page delayed 100 ms. In those runs, every "Loading" loss landed mid-files (a district's line) and every "Building" loss landed during the uploads.

**Changed checks (old → new).**
- The trigger: the first sampled frame where the card names the step → the first write of the card where it names the step. The assertions (`lostAt` contains the step; the load then equals an undisturbed one) are unchanged.
- This test doesn't guard a rule in `docs/rules/eric.md`. That rule's guard in this file is "the street town's WebGL context lost: …", which is untouched.

Also adds one lesson line (`.claude/LESSONS.md`, street-town tests on CI) and a decision note.

**Lane:** light (a test only). CI runs `e2e/town-street-render.spec.ts` and the smoke set.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsVooNdDcJCrK9WtKM
