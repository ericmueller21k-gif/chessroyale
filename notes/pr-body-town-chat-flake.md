Title: town-chat: the scroll-back test holds the page's clock and reads each scroll at rest (flake at :394)

**Cause.** The test said a line 4 minutes old, which has a minute left, before its slow steps. On a starved runner that minute ran out, or the 5 s polls of the line's place ran out while the page was still answering earlier reads. #1376's error had no "Received", so the predicate never returned. Locally, under 4 workers and 4 CPU burners, all 20 runs failed: the line expired mid-test in 13 and the 5 s polls timed out in 6. The app's touch scroll was right in every run: one swipe reached the top each time, and the box was never picked up.

**Fix (test only, e2e/town-chat.spec.ts:357).** The page's clock is held from the first line to the last scroll, so a line goes only when the test moves the clock. Each scroll is read once it has come to rest (`settled`) instead of polled for 5 s. Then the clock runs one second of the town's frames before the map and walking checks, and time flows again for the computer's wheel-zoom check.

**Changed checks (old → new), same claims:**
- "ALMOST GONE" gone: real wait of up to 15 s → clock moved 3 s, then count 0.
- "it scrolled back": 5 s poll → read once the scroll is at rest, > 40.
- "the 4 minute old line is in view": 5 s poll → read once at rest after up to 5 swipes.

Guard note: impact.mjs flags town-chat.spec.ts as the guard of eric.md:183 (typing). That rule's checks are untouched.

**Runs.** After the fix, under the same load: 20 phone + 20 desktop, 40 of 40 passed (with `--retries 0`). Over 50 more phone runs, there was one miss at the earlier "a touch on the stream's empty part" check: `elementFromPoint` hit a DIV. I couldn't get it again in 30 runs with logging, and that check is unchanged. Lane: light (a test-only change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrLShszHEHDa6tkqwH
