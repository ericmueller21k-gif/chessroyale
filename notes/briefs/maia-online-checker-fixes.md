# Fixes: the online Maia raid's checker (#1087, `claude/maia-online-checker`). Opus, xhigh, alone. About 1 hour.

xhigh: who checks the boss's moves online (fair play, and whether a match pays as solo).

Read `notes/briefs/rules-common.md`, the review (`git show origin/claude/maia-online-checker-review:REVIEW.md`), the PR body (#1087) and
its decision note. Work on `claude/maia-online-checker` (check it out from origin; main is merged in). Fix, in the same PR:
1. S1 and P1, one rule: no device is told to load Maia to check once his moves are over: from the Hidden Boss's fall into phase 2 (its
   record set by `startPhase2`'s `begin`), through phase 2, the boss-kill hold and results. Both the new top-up in `speed()` and the
   rejoin re-tell (`lobby.ts` ~1248) use it. A unit test each where it's practical (the review couldn't build a Crowd-final Hidden Boss
   in its time box: if you can't either, say so and test the rule's function directly).
2. S2, the director's call: count only told devices still connected when topping up (`BOSS_CHECK.loaders` means "at a time"). Its unit
   test: the review's case (A and B told, both gone, a late computer is told at its speed check; his first move vouched).
3. N1 and N2: the intro's comment and `BOSS_CHECK.loaders`'s doc in settings.ts say the late speed check's top-up and "at a time".
   Leave N3 (optional).
Prove it with typecheck, the server unit tests, and `e2e/maia.spec.ts`'s online raid locally (desktop). Update `.pr-body.md` (at most 40
lines; "Changed checks" old → new) and the decision note. Push with `.done` (one line); check `git ls-remote`; stop. No PRs, no comments.
Never name the Hidden Boss in player-facing text (in code and notes his id is `recluse`). Commits end ONLY with `Claude-Session:` and your link.
