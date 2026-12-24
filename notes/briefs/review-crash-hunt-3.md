# Independent review: the crash hunt, part 3 (`claude/crash-hunt`, sha de9c496392839f9d2f9c707206c08fa00aed1f76)

Full lane (the server's turn and what a match pays). Read-only: you change no code on that branch. Read `notes/briefs/rules-common.md` and
`notes/briefs/wave2-common.md` first (branch `claude/director-notes`), then the PR text `notes/pr-body-crash-hunt-3.md`, the decision note
`docs/decisions/2026-12-23-late-boss-answers.md` and `docs/areas/bosses.md` + `engine.md` on the branch.

Check these, each with a failing case you ran if it's wrong:
1. **A boss's turn always ends, once.** Every device silent, slow, leaving and returning, the server's search refused, failing or never
   answering, a lobby waking or restarting in the middle: one move lands, never two, never none. A late answer from an earlier turn or another
   battle is never played. A late answer is checked to be a legal move or power, whoever sends it.
2. **The server's search:** at the boss's own strength and level, one per stuck turn, inside the matches' daily budget; what happens when it's spent.
3. **What the match pays:** "unvouched" exactly when the move came from a late answer or no engine; say what that changes for coins, XP, crates,
   the tower's floor and the Hidden Boss, before and after. Can one player make a match vouched or unvouched on purpose, and gain by it?
4. **The reload fix** (the God King's strike, the Crystal Ball): the board, clock, item count and turn are the same as a page that stayed open, for
   players, party members and spectators. An old open page against the new server, and the app rolled back a version, lose nothing.
5. **Timber's woodpecker:** no drawing work added per frame; nothing drawn outside his strip.
6. **The new hunts:** the online hunt's 12 runs in CI are seeded, fast and can't flake; the browser hunt never runs in CI.
7. **With `claude/engine-fixes`** (98cdb82ce, also `lobby.ts`): merge the two in a scratch copy (only `docs/areas/engine.md` conflicts) and run both
   branches' lobby, judge and boss tests. Say anything git merges cleanly but wrongly: `scoreTimeout`, `pickHost`, the wake and restart code.
8. The changed checks in the PR text: none loosened without a reason.

Break the two most important guards on purpose, and check that a test fails for each. Run only the touched packages' tests and
`e2e/timber.spec.ts`, not the whole suite.

**Report** by one message to the director (session_01JuCWRvS8s1R844zXALBNfq): MERGE or FIX FIRST, findings ranked with the failing case and a fix
each, and what you didn't check. A weakness that works on the live game today goes in that message only, never in a file (the repo is public).
Push nothing. About 45 minutes. Then wait: a delta review and the held seats (`claude/load-2`) may follow.
