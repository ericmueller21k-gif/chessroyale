Title: Five guard tests fixed at the causes of their second tries (needs Eric's OK)

Nothing a player sees changes. The test files guard Eric's rules, so **this waits for his OK.** The rules stay word for word, and no
existing `expect` is loosened.

**Five guard causes, and what changed (old → new)**
- **The Freeze** (`boss-powers.spec.ts`): in some positions no move makes sure the freeze can come on turn 7. The test stopped there → it plays
  the engine's best, checks that no freeze came if only the king could move, and looks for it on the next turn. `bossMoves` 7 → 12.
- **Languages, Chess Town** (`languages-guard.ts`): a boss or kid could speak in the town chat while a page was measured → they can't.
- **Languages, Crates** (`languages-guard.ts`): a boss token without its picture wasn't waited for → it counts as still loading.
- **The coach marks on three boards** (`squads-three-boards.spec.ts`): the test named the wait it holds one step after it began holding, so
  it could hold one of the page's own timers → the wait is known from the start.
- **Languages, the Weekly Cup and eight more entries** (`languages-guard.ts`): a page could be measured before the account answered, without
  the chat column's "Turn on chat" and more → every screen first waits for `data-account-in`, a new mark on `<html>` that the app sets once
  the account is known (`main.tsx`). One new check: that the mark comes within 15 s.

**Proof:** each cause was forced. The old test failed and the new one passed.
- Weekly Cup, `/api/me` held 9 s in German: old 0 of 2, with CI's own three elements; new 5 of 5. As it is, all languages: 3 of 3.
- The eight others under the same force (home, Handbook, Boss, Ladder, Soundtrack, both Settings, a champion's pop-up): old 0 of 8, new 8 of 8.
- The whole languages guard as it is, in French: 91 of 91. CI runs the other languages.
- Coach marks, on phone: old 0 of 2 forced, new 5 of 5; as it is 3 of 3. The Freeze passed once as it is, on phone and desktop.

**Tests:** typecheck; all of app, server and core (10,312 passed, 4 skipped).
**Lane:** targeted. `main.tsx` is shared, so CI runs every spec. Reasons: `docs/decisions/2026-12-30-five-guard-causes.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbsXWv4pDyWUX8u1
