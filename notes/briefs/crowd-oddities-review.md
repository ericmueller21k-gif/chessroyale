# Review: 50 v 50, round one (`claude/crowd-oddities`), read-only

Read CLAUDE.md, `notes/briefs/rules-common.md`, `docs/areas/match.md`, `docs/rules/eric.md` and `notes/pr-body-crowd-oddities.md`. Then the diff against
origin/main. You didn't write it: find what's wrong with it. About 45 minutes. No commits, no pull requests; don't wait on CI.

Prove or disprove by running, not by reading alone:
1. **Coming back** (`boardBefore`, `net.ts`'s reveal, `lobby.ts` `resendTo`): during a pick, a reveal, a vote, a cut, the 1 v 1, the results; twice in a row;
   after sleeping through several rounds; as White and as Black; after a takeback, a castle, a promotion, en passant. Is the board drawn ever one move
   off, or a move played twice? Boss raids, Squads and Classic use the same code: do they still come back as before?
2. **`voted`**: does it stay in the lobby's record into the next match of the same lobby (Play again), or into a restarted one? Can it carry anything a
   player shouldn't know, or let a page's settings part from the server's? Its size in the record for a full lobby.
3. **`slots` in the results**: who gets it, how big, and does every reader of `results` cope (raids, solo, an old page)?
4. **"Why was I cut?" and the match's screens**: open it, then let the cut, the next round, the results, a leave and Play again come. Back closes it and
   stays in the match (check the page never reloaded: `historyGo` in e2e/helpers.ts). Can it cover a button or stay over the next match?
5. **The « row** at the 8 key sizes, light and dark: nothing moves, nothing is cut; the way back to live is plain to someone who has never seen it.
6. **Names** shrunk on the tags and in the pile: measured with GitHub's letters too (`scripts/github-letters/playwright.config.ts`). Does measuring 50 names cost a phone a slow
   frame at the reveal?
7. **Words**: the new English lines against `docs/rules/writing.md`; the five translations for sense.
8. The new checks: does each fail on the old code, and can any pass or fail by luck on a slow machine?

Anything about fair play, accounts or coins that a player could abuse goes to the director by message only, never into a file.
Report by message to the director: MERGE or NOT YET, each finding with how to see it, its weight (must fix / should / nit), and what you didn't check.
