# Delta review: PR #1322, the review's fixes (abc763ee..da9ccffa)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Time box about 30 minutes. PR:
https://github.com/ericmueller21k-gif/chessroyale/pull/1322, branch `claude/recluse-slow-moves`. The review:
`notes/review-recluse-slow-moves.md`; the fix brief `notes/briefs/recluse-slow-moves-fixes.md`; the fixer's note `notes/fixes-1322.md`
(all on `claude/director-notes`).

Check, from `git diff abc763ee da9ccffa`:
1. Each finding (M1, m1's three wirings, m2, m3, n1) fixed at its cause, each with a test that fails without it.
2. **M1:** `EXPECTED_DECIDED` and `cpFromExpected` share the bounds; `hisChoices` gives the best alone at or past either bound and the
   window off them; nothing else that reads `cpFromExpected` (fair play, the judge, other bosses) changes behavior.
3. **m3:** the fixer kept the shortcut out of the shared `at` so the bots' random draws stay as before. Is that right, and does `full`
   now match the old code exactly?
4. What the fixes could break; the changed checks (the note lists them old → new). No guard test of Eric's rules may change.

Write `notes/delta-review-recluse-slow-moves.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE
AFTER FIXES / BLOCK), findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with
a short report. American English. Commits end with `Claude-Session: <your session URL>`, no Co-Authored-By.
