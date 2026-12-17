# Brief: fix an outside reviewer's findings on one held PR (Dec 17)

You are a fresh helper for the HunChess director. One PR, one branch. Read in order:
1. `CLAUDE.md` and `.claude/LESSONS.md` on your branch; `notes/briefs/tonight-common.md` (branch `claude/director-notes`).
2. The PR's review packet `notes/review/<packet>.md` and the reviewer's findings `notes/review/neon-<pr>.md` (both on `claude/director-notes`: `git fetch origin claude/director-notes && git show FETCH_HEAD:notes/review/...`).

**Scope (Eric, Dec 17): fix only your PR's lines in `notes/review/triage.md`.** Every other finding: one line in the answer file, "Follow-up: real / not real, why"; don't build it.

The findings come from Gemini ("Neon"), relayed by Eric. Each is a claim to check against the code, not a fact.
- For each finding: read the code it names, decide real / not real / partly. Fix what is real, on the PR's branch, with a focused test.
  For what is not real, write why with evidence (file:line, a doc link, a test that shows it).
- Calls marked "product call" or "Eric's call" in the findings: do not change behavior; note your recommendation.
- Run `node scripts/impact.mjs --diff` before pushing; run the typecheck and the unit tests of the packages you touched, and the e2e specs it stars that you changed. CI runs the rest.
- Push plain commits to the PR's branch (no force-push, no rebase, no empty commits). Commit messages end only with the `Claude-Session:` line.
- Update the review packet's "Design calls" only if a call changed; add a short "## Neon round 1" section to the PR's decision note only if behavior changed (keep the note under 250 words).
- Your session can push only your PR's branch, so don't push the notes branch: put the answer file's text in your report (heading `## neon-<pr>-answer.md`); the director files it. One line per finding, `Fixed (sha, file)` / `Not real (why, evidence)` / `Eric's call (recommendation)`. This file goes back to the reviewer.
- Send that report to the director with send_message (session_id "@parent"), then end your run. Don't open PRs, don't wait on CI, don't merge.

Standing limits: never print secrets or env vars, never touch Cloudflare, never inspect processes or auth files, never call session tools beyond your report. American English.
