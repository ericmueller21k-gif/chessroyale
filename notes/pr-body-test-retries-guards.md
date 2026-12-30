Title: Four guard tests fixed at the causes of their second tries (needs Eric's OK)

Tests only: nothing a player sees changes. Each file guards one of Eric's rules, so **this waits for his OK.** The rules stay word for word.

**Four guard causes, and what changed (old → new)**
- **The Freeze** (`boss-powers.spec.ts`): in some positions no move makes sure the freeze can come on turn 7. The test stopped there → it plays
  the engine's best move, checks that no freeze came if only the king could move, and looks for it on the next turn, as the rules give it.
  The battle has room for that: `bossMoves` 7 → 12.
- **The languages guard, Chess Town** (`languages-guard.ts`): a boss or kid could speak in the town chat while one language's page was
  measured → they are kept quiet while it measures.
- **The languages guard, Crates** (`languages-guard.ts`): a page could be measured before the boss tokens' pictures were in → a token without
  its picture counts as still loading.
- **The coach marks on three boards** (`squads-three-boards.spec.ts`): the test holds the jump's timer, but named the wait to hold one step
  after it began holding, so it could hold one of the page's own timers and the jump came too late → the wait is known from the start.
  No `expect` changed.

**Proof:** each cause was forced. The old test failed and the new one passed.
- Coach marks, on phone: the old test failed 2 of 2, the new one passed 5 of 5. As it is, with nothing forced, it passed 3 of 3.
- The other three, as they are, passed once: the Freeze on phone and desktop, Chess Town and Crates in French only. The other languages
  weren't run here.

**Tests:** typecheck; all of app, server and core (10,312 passed, 4 skipped).
**Lane:** light (tests and a decision note). Reasons: `docs/decisions/2026-12-30-four-guard-causes.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbsXWv4pDyWUX8u1
