# Brief: timeouts can't be abused (one allowance, then random, then out)

Model Opus, effort xhigh (rules in every mode; a bug here breaks matches). Targeted lane. Work ON branch `claude/timeout-move`
(PR #1183, not merged yet; it holds the safe mid-tier `timeoutMove` picker): commit there, push at each real step. Don't open PRs or wait on CI.
Read CLAUDE.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/ pages you touch, and the branch's
docs/decisions/2026-12-02-timeout-move.md, 2026-12-03-timeout-move-floor.md, 2026-12-03-timeout-move-gap.md, reports/timeout-move.md.

## Why
Eric (Dec 3), after hearing the safe timeout move still loses only 3.3 points on average (a 900 player's own move: 6.1):
"Well, then we have to do something about timeout modes. Either just make it so after a certain amount you just get, has to
either just become random or you take a loss or something. Because we have some allowance for it, but it can't be abused."

## The rule (director's call; one rule in every mode that uses `timeoutMove`)
Per player, per game (count every timed-out / missed move of yours):
1. The first `TIMEOUT_MOVE.safeAllowed` (= 2) timeouts: the safe mid-tier move, as today.
2. Every timeout after that: a uniformly random legal move (no safety check; it may blunder). That's the cost.
3. More than `CROWD_MISSES.allowed` (= 3, today's 50 v 50 rule: the 4th miss) misses: removed for being away, a loss
   (today's LeftHow "afk"). 50 v 50 already does this; extend the same rule (same setting, one place) to every other mode where
   a person's own timeout plays a move for them: boss battles with a move clock (Dash's flag, solo and online), Squads, and any
   other caller you find. Where removal makes no sense in a mode (say so), the random stage alone applies; record why.
- A turn nobody on a team picked (50 v 50 team turns): count those per team the same way (2 safe, then random). Players who
  missed still each get their own miss as today (worst teammate's score, removal at the 4th).
- 50 v 50 misses already score the worst real pick on the team; keep that. The pick shown to a missed player follows the stage.
- Bots never time out. Boss raids where the boss's rule plays a nobody-picked turn: unchanged.
- Settings in packages/core/src/settings.ts only (`TIMEOUT_MOVE.safeAllowed`, reuse `CROWD_MISSES.allowed`). Random from the
  match seed where the mode is seeded (replays and the server must agree).

## Nothing hidden (Eric's standing rule)
The player must see the count before it bites: the existing time's-up notice gains the stage in plain words, e.g.
"Time ran out: a safe move was played for you (1 of 2)." / "Time ran out again: a random move was played." /
"Next time you run out of time you leave the match." Follow docs/rules/writing.md. Update the players' Handbook
(packages/app/src/handbook/content.ts) and the internal handbook generator (packages/app/internal/faq-content.ts;
`npm run handbook:internal`), and each touched area page in docs/areas/.

## Tests (helper budget: about an hour)
- Unit: per stage per mode (safe, random, removed), the per-team count, seeded determinism. One focused e2e check in an
  existing spec only if a notice changed (no new spec file). Map any new file in e2e/areas.json.
- Typecheck and the unit tests of the packages you touch, the boss kit. No sims (the stage-1 numbers are unchanged).
- A decision note docs/decisions/2026-12-03-timeout-limit.md (about five lines: Eric's words, the rule, any call made).
- Append a "Timeout limit" section to the PR body: write it to `notes/pr-body-timeout-limit.md` on branch
  `claude/director-notes` (NOT on claude/timeout-move), with player-visible changes and checks changed old → new.
Report: what changed per mode, any mode you left out and why, the head commit.
