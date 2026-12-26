# Review and ship Eric's evening notes (Dec 26)

Read `rules-common.md` first, then CLAUDE.md. Branch: `claude/evening-notes`. Lane: **full** (one stored column), so your job is the
independent review. You didn't write this: read it as a stranger.

1. `git fetch origin claude/director-notes; git show FETCH_HEAD:notes/briefs/evening-notes.patch.md > /tmp/e.patch; git am -3 /tmp/e.patch` on
   the latest main, and push at once (the director opens the PR so the checks start while you read). Conflicts: solve them, say which.
2. Review the whole diff once, with the decision notes in it (`2026-12-26-*.md`):
   - Hide puzzles: `users.puzzles_off` (schema step on a live table, the download and the deletion of an account, an older server or app,
     a guest, a save that fails, two quick changes, the versus moment with puzzles hidden, town tables untouched);
   - the feet line (`soleRows`, `--rd-sole`, `--gk-sole`): every boss's end page, a raid's and a tower party's end page, two boards;
   - the champion's button during the Stranger's storm: online and party too;
   - the Handbook telling of a boss only once unlocked: signed out, a guest, a search, a deep link;
   - Squads' little boards, "your champion" words, the AntiCheat words (never "banned automatically"; terms and privacy keep theirs).
3. Fix what's real yourself, one commit per finding, with the check that would have caught it. Run only the specs and unit tests you touch.
4. Push, then message the director: findings (each: fixed or why not), the head's sha, what you didn't check.

No new features, no reworded lines beyond a mistake. Guard tests in docs/rules/eric.md: adding is fine, changing one needs Eric.
A fair-play or money weakness never goes in the repo: message only.
