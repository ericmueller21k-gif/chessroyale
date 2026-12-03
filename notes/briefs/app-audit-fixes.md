# App code health fixes (Fable round 2, Dec 3): review/fable-app

Read the review (`git show origin/review/fable-app:review.md`) and its probes (`probes/`: load.cjs, blip.cjs, chunk-fail.cjs,
layouts.cjs, entry-contents.mjs). Five PRs, in this order. PR 1 starts after #1194 merges (it shares net.ts and the lobby's messages).

## The director's calls
- **The cause of issue 1 is four hand-written socket clients** (net.ts, duel.ts, squads.ts twice), each with its own connect, backoff and
  silent `send`. One shared client is the fix, not a fourth retry added to three of them.
- "Reconnecting…" is new on screen: a mockup first (one still per platform), in a place reserved on every match screen so nothing shifts.

## PRs
1. **One socket client** (`claude/app-one-socket`, xhigh, full lane: online sync): pings and treats a few seconds of silence as a drop;
   `send()` never drops silently (queues or refuses visibly); keeps the last unanswered pick and sends it again on the way back (as the
   1 v 1 does); "Move in" only once the server's `moved` names you; "Reconnecting…" on every match screen. `blip.cjs` becomes an e2e spec
   staging a silent connection (no spec does today). Measure: a pick made on a silent socket counts after the connection returns.
2. **Never wait forever** (`claude/app-timeouts`, high, targeted): the service worker's page request gives up after about 3 s and uses its
   kept copy; `api()` gets a default time limit; the splash's auth wait is short; a match chunk that fails to load says so and offers a
   retry instead of reloading to home silently (`stale.ts:130`). `load.cjs` and `chunk-fail.cjs` become checks.
3. **A broken piece costs only that piece** (`claude/app-boundaries`, high, targeted): an error boundary per screen and around cosmetics
   (rides, chat lines, icons), so a live ranked game survives; engine workers ended after every battle and the pool capped on phones
   (measure memory before and after); `immutable` cache headers for `/assets/*`; a size budget for the entry's JS and CSS in `check`
   (today's size plus a margin; the build's raised warning restored).
4. **Boss battle at rest lays out 61 times a second** (`claude/app-boss-idle-layout`, high): find the cause with a trace and fix it;
   frame rate measured before and after (`npm run frames:boss`, the `@perf` specs).
5. **Dead weight** (`claude/app-dead-code`, medium): bake-only drawings move beside their bake script; leftovers deleted (`tower-banter.ts`,
   `screens/Tower.tsx`, `skipReveal`/`continueFromBreak`); unused CSS classes removed (checked by grep against every source file); the
   Spectate button sends what it says or reads what's true. The promises in the Handbook and LESSONS.md made true by 1-3.
Not now: splitting `App()` (2,737 lines) and `styles.css` (31,519 lines), and moving bosses' rules out of the first load: worth doing,
but large and risky before launch; a design note for each after 1-5.

Push at each step; `notes/pr-body-app-<n>.md` on claude/director-notes; report in 5 lines. Commits end only with a `Claude-Session:` line.
