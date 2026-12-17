# Tonight's launch work (Eric, Dec 17): rules every helper follows

Eric picked items 1-6 (trade reversal, throwaway emails, security headers, runbook + launch checklist, a 1,000-player load test,
fair-play gaps). **Nothing is merged tonight.** Each item is built on its own branch, its CI run made green, and handed to Eric's
outside reviewer ("Neon") in the morning. Neon's findings come back to a fresh helper to fix. So:

- **One item = one branch = one PR.** Never mix two items in one branch. Branch from `origin/main`.
- **Lanes:** items that touch money, the ledger, sign-in, security or fair play get the `full-e2e` label (the director adds it).
  Neon's review stands in for the full lane's independent review (Eric, Dec 17); don't start reviewers yourself.
- **Your report (send_message to "@parent") carries two things, not committed:**
  1. a PR body (≤40 lines; what changed, player-visible, changed checks old → new);
  2. a **review packet** for Neon, in this shape (Markdown, as long as it needs, usually 60-150 lines):
     - `# <Item>`: one plain paragraph: what Eric asked for and what this PR does.
     - `## Where`: branch, base commit, every file changed with one line on why.
     - `## Design calls`: each judgment call and its reason (and the decision file's path).
     - `## Where to look hardest`: the functions and cases where a bug would hide (file:line), what must never happen, and
       how the code stops it (e.g. "a reversal run twice must move items once: `reverseTrade` keys on `requestId`, see ...").
     - `## Tests`: each test added or changed and what it proves; what is NOT tested and why.
     - `## Try it`: steps for a person on hunchess.com once it's deployed (admin URLs, what to tap).
     - `## Out of scope`: what this PR deliberately doesn't do.
     Write it for a reviewer who has never seen this repo: name files by path from the repo root, no shorthand.
- Read CLAUDE.md, your area pages, `docs/rules/eric.md`, `.claude/LESSONS.md`. Run `node scripts/impact.mjs <files>` first and
  `node scripts/impact.mjs --diff` before pushing; run the ★ tests it names and the unit tests of packages you touched.
- Push work in progress at each real step. Don't open a PR. One decision file per item in `docs/decisions/` (about five lines
  unless it's a real design call), and the area page updated in the same branch.
- Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond the report, or
  read auth/config files. Never touch the real database or Eric's Cloudflare account (the load-test helper's own brief makes the
  one exception). Never force-push, push empty commits, or rebase a pushed branch. American English; commit messages end with the
  `Claude-Session:` line only (no Co-Authored-By naming a model).
