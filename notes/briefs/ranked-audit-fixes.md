# Brief: fix the ranked audit's findings (Fable, Dec 3)

Model Opus, effort xhigh (ratings, ranks, fair play, stored data: full lane). New branch `claude/ranked-audit-fixes` from main. Push at
each real step; don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/areas/ranked.md, matchmaking.md, fairplay.md. The audit: `git show origin/review/fable-ranked:review.md`; probes in `probes/` (three
failing tests, `farm-estimate.ts`): each fix makes its probe pass as a real test (say where you disagree).

Fix, in this order, committing each:
1. **The hold in `recordDuel` (issue 1, the audit's first change).** Delete it: a reviewed player's games move both ranks like anyone's;
   they stay off the ladder (`LEFT_OUT`), a ban still repays their victims, a cleared player keeps their games. A cheating report counts
   only from an account that shared a match with the target (any mode), and 1 v 1 games count toward "new" (so 1 v 1-only players aren't
   all "new"). A player with no ranked row is never read at `users.rating` as a fresh opponent's seed: use the same new-account seed for all.
2. **The free dodge (issue 2).** `?town=1` can't be set by the player (the server decides a town game), a game's own players can't watch
   it as spectators, and a player who never connects after a watcher hello is a dodge like any other (or watchers learn nothing before
   both players have connected: pick the simplest that closes it, record why).
3. **Farming between accounts (issue 3, and the online audit's issue 6).** A daily cap on rank points between the same two accounts
   (settings.ts), the same pair more than a few times a day plays unranked, and a new account's games move the other side's rank less
   until it has N games (or a stated simpler rule). Numbers in settings.ts; estimate with `farm-estimate.ts` before and after.
4. **One game at a time (issue 4).** `/api/1v1/play` refuses (with a plain line) while the account has an open ranked game.
5. **Socket limits in `DuelGame` (issue 5).** A per-socket rate and size cap; a flood can't cost the other player clock time. If the
   online-audit helper's branch `claude/online-audit-fixes` already has a shared limiter, reuse it (fetch and look; don't duplicate).
6. **Promises (section 2), the code fixed where a rule says so:** residents (programs on accounts) never move a real player's rank and are
   off the ladder and the top 100/500 counts (ranked.md's rule "bots never move a rank"). "You get every point back": the support line says
   what's true (repaid when a person bans them). "Both are ranked": leave to the online-audit PR (it fixes that Handbook line). "Never two
   accounts on one device": the area page says what's true. A delayed-queue ticket's wait counts from when its penalty ends. "Season 1":
   the Handbook says what's true today (seasons aren't stored yet); note season end and decay for Eric as a design call.
7. Skip the clean-ups in section 3 except a nightly ladder check (each ladder equals placement plus its games' points, fees and
   give-backs; a mismatch logged as one error on /admin/ops), if it's under about 100 lines.

Tests: typecheck, server/core unit tests, the probes as tests, the touched e2e (ranked, queue). Map new files in e2e/areas.json. Decision
notes about five lines each; ranked.md, matchmaking.md, fairplay.md follow; Handbook and support text per docs/rules/writing.md. PR body to
`notes/pr-body-ranked-audit.md` on `claude/director-notes` (lane full, label full-e2e; player-visible changes; checks changed old -> new;
what needs Eric). Report in 5 lines.
