# One start-delay hook for timestamp-timed CSS animations (Dec 19, 2026)

- **Asked:** the director, under "fix the cause": the delay bug was fixed one place at a time (Birdie's train Nov 23, the clock's "+10", Santa's thrown piece). Fix it once, with one hook.
- **Cause:** a delay set at every draw (`since - Date.now()`, `at - now`) retimes a running CSS animation. A layer drawn every frame ran at twice its speed: Ginger's ice bolt reached its square in about 100 ms of its 260 and sat there.
- **Changed:** `useStartDelay(since)` and `<Timed at>` (`packages/app/src/components/Timed.tsx`) keep the delay from the first draw and recompute it only for a new `since`. Every site on main uses them: `Flight`, Grex's shots and fireballs, the level mark, WipPreview's pour, the "+10", your pawn's hop, the duel vote's flash, and the frost, teeth, splinters, plank, balloon, limp and seed layers. Birdie's own `Timed` moved here.
- **Call made:** the `- now` sites were the same bug, so they're in too. Sites that already kept their first delay (ResultDuo, MatchChallenges, Queue, Vote, ChandyDodge) are left as they are.
- **Guard:** `e2e/ginger.spec.ts` reads each ice bolt's delay on every frame and checks that it never changes (on the old code it failed with 46 changes).
