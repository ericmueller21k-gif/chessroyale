# Fixes: boss phase 1 job A (#1081, `claude/boss-phase1a`). Opus, xhigh, alone. About 1 hour.

xhigh: the match runner and the boss kit; a slip here hangs or breaks a match.

Read `notes/briefs/rules-common.md`, the review (`git show origin/claude/boss-phase1a-review:REVIEW.md`), the PR body (#1081) and
`docs/decisions/2026-11-29-boss-steps-as-data.md`. Work on `claude/boss-phase1a` (check it out from origin; main is merged in).
Fix, in the same PR:
1. Should-fix 1: `runBattle` fails when a step never clears (the same kind offered again right after it played, the Dodge's rounds
   excepted by `results.length`, or the cap hit), at his turn and at the crowd's. Export `KIT_TURN_STEPS`; the parity lib and the
   three sims import it instead of a hard-coded 12. Prove it: a sheet step whose `apply(null)` doesn't clear fails the kit.
2. Should-fix 2: `passGuard` per kind, defined as "the request's `pass`": every sheet matches `lobby.ts`'s `pass` set exactly
   (fusion, carrots, queen lock; not Alfil's Slam or cast, not the watering). Add a kit check that ties the sheets to that set.
   `wholeTurn` the same way if it's also per kind on Alfil (check it against what the lobby does).
3. Should-fix 3: a two-boss dark case in `hollow-bulbs.test.ts` (Hollow dealt first and second, with the engine and with a failing
   one), as the review's scratch test did.
4. Nits: the `stepOf(kind)!` aliases don't throw with another boss in focus (do what the old method did: a no-op or null);
   `playQueenLock` returns `null`; the `RUNNER_STEPS` null set is exact in the test; the decision note to about 120 words.
   Leave the `darkForcedDue` nit and the two pre-existing ones: the director carries them to job B.
Prove it with typecheck, the chess and server unit tests, and the PR's trace (`boss-steps-trace.ts`) still identical to main's
(sha256 `cf67f2c3ccc33514…`) unless a fix is meant to change it (then say why). No e2e run needed unless you touch the app.
Update the PR body's "Changed checks" in `.pr-body.md` (at most 40 lines). Push with `.done` (one line); check `git ls-remote`; stop.
No PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
