# Brief: fix the online-play audit's findings (Fable, Dec 3)

Model Opus, effort xhigh (online sync, the server, fair play: full lane). New branch `claude/online-audit-fixes` from main. Push at each
real step; don't open PRs or wait on CI. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/engine.md
("hybrid"), crowd.md, ops.md, fairplay.md. The audit: `git show origin/review/fable-online:review.md`; probes in `probes/` on that branch
(four failing tests): each fix makes its probe pass (move them into packages/server/test as real tests; say where you disagree).

Fix, in this order, committing each:
1. **The stale core (issue 1, the worst: honest matches rolled back, no cheater needed).** `lobby-do.ts`: no core is held across an
   await that isn't storage. Read `chat_on` before `this.core()` as the hello and chat paths do, and look for every other path that
   builds a core and then awaits D1, KV or fetch before `persist`: fix each the same way. Add the test the audit asks for: one that
   fails when an object holds a core across a non-storage await (a probe like `probe-stale-core` per path you found).
2. **Socket limits (issue 4).** Every Durable Object's `webSocketMessage`: a size cap and a per-socket rate (a token bucket, numbers in
   settings.ts), the excess dropped (and a socket that keeps flooding closed); `Lobby` skips the record write when a message changed
   nothing, as `DuelGame.change` does. Move the engine container's wake after the guest and ban checks.
3. **Judges two accounts can steer (issues 2 and 3).** Eric's computing priorities: rule 1 (never compromise the game) outranks rule 2
   (devices first), and rule 3 sends to our servers "a check that must be beyond any player's reach". So:
   - the engine server audits a random share of agreed jobs in public matches (a setting, start at a share that the engine costs page
     says we can afford; record the math), and a failed audit writes to each judge's fair-play record (not a console.log) and re-scores
     the round from the server's answer;
   - a lone answer past the grace no longer stands for full pay: it goes to the engine server (or the round counts as one device's word,
     as engine.md promises: pays as solo and isn't ranked). Pick the simplest that keeps play smooth and record why;
   - a strike reaches the account (the fair-play record), not a log line;
   - two judges are never the same pair job after job when others exist, and a device's claimed speed is replaced by the lobby's own
     measure of its time on jobs.
   Keep `MODE_RANKS_LIVE.crowd` false. Sims: one run of the judge sim/fairplay sim at one setting if one exists; else unit tests.
4. **Promises (section 2).** The Handbook's "Chess first": say only what's true (50 v 50 and Squads aren't ranked yet). "A banned player
   can't come back with a new account": say what's true. ranked.md:297: a replayed recording reads the game's row for the points so both
   result screens show the rank change (fix the code, not the page).
5. **Clean-up that earns it:** remove `TOP_CACHE` (never written). Leave `deepOnDevices` (note it as a follow-up).
Not here: issue 5 (solo pay: the money fixes, #1192) and issue 6 (1 v 1 repeat pairings: the ranked audit's fix). The public repo's
fair-play details: Eric's call (noted for him), don't change.

Tests: typecheck, the server/core/chess unit tests you touch, the probes as tests, the touched e2e (lobby, crowd, judges). Map new files in
e2e/areas.json. Decision notes about five lines each; area pages (engine.md, crowd.md, fairplay.md, ops.md) follow; Handbook text per
docs/rules/writing.md. PR body to `notes/pr-body-online-audit.md` on `claude/director-notes` (lane full, label full-e2e; player-visible
changes; checks changed old -> new). Report in 5 lines.
