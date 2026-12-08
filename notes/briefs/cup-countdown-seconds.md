# The Weekly Cup countdown stops at seconds (Haiku, effort medium)

Effort medium: one small UI change with a clear fix, plain steps.

**Eric, Dec 7 (~8:10 p.m. Central):** "I shouldn't have said milliseconds ... we don't need the milliseconds, just all the way through
till seconds is fine on the weekly cup window that pops up."

Work on branch `claude/cup-countdown-seconds` from `origin/main`. Steps, in order:
1. `packages/app/src/events.ts`, `countParts` (about line 324): return only four parts: days, hours, minutes, seconds. Remove the
   milliseconds part. Fix its doc comment to "Days, hours, minutes and seconds, each a tile's digits."
2. `packages/app/src/events/EventsUI.tsx`:
   - `TILES` (about line 238): `["Days", "Hrs", "Min", "Sec"]`.
   - Rename `MsCountdown` to `Countdown` (and its one use, about line 401). Replace its body's timers with one `setInterval` every
     1000 ms that writes `countParts(at - serverNow())` into the tiles, cleared on unmount. Remove the `requestAnimationFrame` loop, the
     `odd` flag and the reduced-motion branch (a once-a-second tick needs none). Keep writing the digits straight into the spans.
   - Remove the `i === 4 ? " ms" : ""` class.
   - Fix the comments that say "to the millisecond" (the file's top comment, about line 3; the one above the countdown; about line 303)
     to say the countdown runs to the second.
3. `packages/app/src/events/events.css`: `.ev-ms` grid becomes `grid-template-columns: repeat(4, minmax(0, 1fr));`. Delete the two
   `.ev-tile.ms .ev-tile-d` rules (about lines 291 and the later one). Keep the class names `.ev-ms` and `.ev-ms-label` as they are.
4. `docs/areas/events.md` (about line 95): "the countdown to the millisecond" becomes "the countdown to the second".
5. Search for anything else that expects five tiles or a milliseconds tile: `git grep -n -E "Ms\"|ev-tile|countParts" -- e2e packages`.
   Fix what you find to four tiles and list each change (old -> new) in the PR body.
6. Checks: `npm run typecheck` and `npx vitest run packages/app` (only the app's unit tests). If a unit test checks `countParts`, update
   it to four parts. Then the events e2e spec only: `node e2e/ci-select.mjs files packages/app/src/events/EventsUI.tsx` names it; run
   that one spec with `--project phone --trace off`.
7. One still of the cup pop-up on a phone (390 x 844) under `notes/assets/cup-countdown-seconds/` (never under docs/).
8. A decision note `docs/decisions/2026-12-07-cup-countdown-seconds.md`, about five lines, with Eric's words.
9. PR body (under 15 lines: what changed, what a player sees, checks old -> new, the still's path) in `notes/pr-body.md` on your branch.
   Commit, push to `claude/cup-countdown-seconds`, and stop. Don't open a PR.

Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By line. American English.
