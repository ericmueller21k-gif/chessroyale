# The sweep of every chess mode: waits on the engine, dropped frames, and coming back

Eric, Dec 31: "Is it possible these engine and frame changes also exist in other game modes like squad? Should we just do another full sweep and look for similar on every chess mode".
Two helpers went over 50 v 50 today (#1983, #1985) and found real faults. You look for the same kinds in ONE other mode (your prompt names it).
Read first: `notes/briefs/rules-common.md`, CLAUDE.md, your mode's page in `docs/areas/`, `docs/areas/engine.md`, `.claude/LESSONS.md`. Run `node scripts/impact.mjs` on what you'll change.

## What was found in 50 v 50: look for each of these
**A. Waits**
1. The engine server silent: solo asked it again at every close call and waited 9 s each time, then searched itself (about 11 s a turn). Being fixed in `packages/app/src/engine.ts` (two late answers, then this device for the
   rest of the game): solo modes get it from there. Any OTHER call that waits on a server or another player's device with no limit, or a long one again and again?
2. A Stockfish worker that dies or goes silent never rejects: `engine.ts` only logs `onerror`, and `UciEngine` waits for "bestmove" with no limit. What does your mode do then? Does a turn, a score or the end page hang?
3. A wait that isn't needed (solo 50 v 50 waited over a second for bots' marks nobody was watching).
4. Words that aren't true during a wait ("Waiting for other players" when all have picked and the move is being scored). Eric: words mustn't flash either; a line that shows under about 1 s is worse than none.
**B. Drawing**
1. One redraw of the whole match for each small thing that arrives (each bot's mark, each pick, each chat line): 992 redraws where 260 did.
2. `:has()` rules the browser checks against the whole page at every change of a class: a plain class instead, where the change happens often during play.
3. Dropped frames: animations of `left`/`top`/size in the busiest moments; something that grows over a long match (listeners, elements, memory: play a long one).
**C. Coming back and looking back**
1. Reload, or a lost connection, in the middle of a game, during a reveal or an animation, and at the end: the right board at once, no whole-game replay while the clock runs, no "Connecting…" over an empty board, the end page still
   says how it ended.
2. A window that closes by itself or lets the next tap through to the game under it. « and » moving anything. A long move ("dxb1=Q+") or name touching what's beside it, at the 8 key sizes, in all six languages where it's translated.
3. End page and results words that aren't true (left or removed; the score; the move number).

## How
- Play WHOLE games on the real build on your local server (`npx wrangler dev`, rules-common), with real taps, at 390x844 and 1366x768, solo and online with two or more pages where the mode has it. Normal speed and the CPU slowed 4x.
- Force the bad cases: `page.route` that never answers; a `Worker` wrapped so that it goes silent, or ends, in the middle of a search; the connection dropped and back.
- Measure before you change anything: redraws a turn, frames over 20 ms, the time from the last pick to the move. Numbers you give are measured, never guessed; say how many runs.
- Compare with what 50 v 50 does now rather than inventing a second way. Simple beats flashy: a fix that saves half a second and adds risk isn't worth it. Say so and leave it.

## What you may change
- Small, certain fixes, one commit each, each with a test that fails on the old code. Nothing about how it looks unless it's a plain fault.
- NEVER without the director's word first: what a move scores, who judges, clocks, ranks, rewards, fair play, the protocol, stored data, a guard test, a rule in `docs/rules/eric.md`. Report those with the evidence. Anything somebody could
  abuse goes to the director by message only, never in a file or commit (the repo is public).
- The shared engine code (`packages/app/src/engine.ts`, `packages/chess/src/uci.ts`, `runner*.ts`) belongs to the BOSS helper alone: the others report what they need there. `Play.tsx`, `BossDock.tsx`: the boss helper too. `App.tsx`,
  `styles.css`: smallest possible edits.
- Classic (8 boards) is out: Eric will redesign it.

## Hand back
After about an hour, a first message: the table of A1 to C3 for your mode (fine / fault, with how you know), and what you mean to fix. Go on without waiting for an answer unless I send one.
At the end: the sha, the PR body (40 lines at most: what a player notices, measured before → after, changed checks old → new), what you did NOT check, stills of anything that looks different (before/after, 390 and 1366).
Typechecks and the unit tests of the packages you touched; your mode's specs on both projects. Don't open a PR, don't wait on CI. About three hours in all.
