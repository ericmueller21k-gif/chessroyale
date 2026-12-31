# 50 v 50: a double tap on "Skip to your result" no longer starts a new game

On top of `claude/sweep-duel` (the 1 v 1's part): merge that one first.

**What a player notices**
- Cut from a 50 v 50 against bots, with at least one move of yours judged: on a 390 × 844 phone, Play again comes up exactly where "Skip to your result" was. A second tap there started a new game, and the result was gone. That page's two buttons now take no tap for their first 0.6 s, as the 1 v 1's. They look the same.

**Measured on the old build** (real games against bots, one run a size)
- 390 × 844: Skip at y 444 to 494, Play again at 451 to 497. A second tap 183 ms after the first started a new game.
- 430 × 932: Skip at 488 to 538, Home at 503 to 549. 360 × 640: Skip at 360 to 410, Play again at 402 to 448.
- With no move judged the page is short and centered, and nothing is under Skip at any phone size.
- No overlap at 390 × 844, so left alone: Auto chess's end (its question stays open, and its buttons are at 591 and lower), Squads' final end (565 and lower), a resigned 50 v 50 (558 and lower with nothing judged, 496 and lower in the scene with judged moves; its question's buttons end at 475).

**How:** `useTapReady` moved from `duel-game.tsx` to `hooks.ts`, unchanged. `Results.tsx` uses it only for a player who was cut and left; every other end page there is as it was.

**Lane:** light. No layout, text or color changed, so there are no stills.

**Tests**
- New: one in `e2e/resign.spec.ts` (phone). It fails with the old `Results.tsx`.
- Changed checks, old → new: none.
- resign.spec on both projects and the 1 v 1's tap test: 13 passed, 2 skipped. App, server and core unit tests: 10546 passed, 4 skipped, none failed. Typecheck passes.

**Not checked:** a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRtkwfBto41QYM97TY4
