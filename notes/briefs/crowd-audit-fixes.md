# Brief: fix the 50 v 50 audit's findings not already in #1194 (Fable, Dec 3)

START ONLY AFTER #1194 (online audit fixes) IS ON MAIN: it already closes the stale core (finding 1), the judges' lone answer and
agreement (2, 3) and socket limits. Model Opus, effort xhigh (crowd scoring, the server, stored data: full lane). New branch
`claude/crowd-audit-fixes` from main. Push at each real step; don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md,
docs/rules/writing.md, .claude/LESSONS.md, docs/areas/crowd.md, matchmaking.md, engine.md. The audit: `git show origin/review/fable-crowd:review.md`;
probes in `probes/` (five): run each on main first; those #1194 closed say so; the rest become real tests that pass.

1. **The record can't go back in time** (the audit's first change, second half): a version on the stored record, bumped on every store;
   `persist` refuses a core built from an older version (fails loudly, logged as an error). Every DO that keeps a core.
2. **"Scoring" ends** (finding 4): a hard end for a round's scoring (seconds in settings.ts): past it the engine server scores, or the round
   counts as unvouched; never a match stuck in "scoring".
3. **A hello's `device` is checked and capped** (finding 5): known fields, short strings, never stored as sent; a store that would pass the
   value limit can't stop the lobby (it fails that message, not the alarm).
4. **XP and coins never dropped** (finding 6): a result written with `xp: null` after `strictMinutes` stays queued for its pay, paid when
   the ledger is back (keyed by the game, never twice).
5. **Promises:** the Handbook's "within 2 minutes your seat is still yours": make it true for a dropped connection in the 50 v 50 (a
   disconnected player's misses don't count while they're within the reconnect window, the timeout move plays for them) or say what's
   true; pick by what the timeout limit decision (docs/decisions/2026-12-03-timeout-limit.md) intends and record why. A guest's "one 50 v 50 a day":
   a claim that fails to read doesn't let them in. matchmaking.md:127: say what's true.
Skip section 3's clean-ups (note them in the PR body as follow-ups for the director).
Tests, notes, PR body (`notes/pr-body-crowd-audit.md` on `claude/director-notes`, full lane, full-e2e) as in the other audit briefs. Report in 5 lines.
