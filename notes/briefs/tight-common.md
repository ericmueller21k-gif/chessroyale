# The tight week-end: rules for every job in tight-jobs.md (Eric, Dec 24)

Eric: "run like 20 agents or even more to just basically be like, hey, go look at something specific and like test it ... trying to make the game just as tight as possible so it feels really non-AI."

Read `CLAUDE.md`, `notes/briefs/rules-common.md`, `notes/briefs/wave2-common.md`, then your job in `notes/briefs/tight-jobs.md`. Here, a finding you can prove and fix small, you fix; the rest you report.

- **Know what's known.** Before you report or fix something, search `notes/STATUS.md`, `notes/SMALL.md`, `docs/rules/eric.md`, `docs/decisions/`, `docs/history/` and the code's own comment. If Eric asked for it or chose it, it stays and isn't a finding. If it's a known limit we accepted, leave it.
- **Go past the earlier checks**, never over them again: `reports/payments-audit-2026-12-23.md`, `reports/engine-audit-2026-12-23.md`, `reports/fresh-eyes-2026-12-23.md`, the crash hunts (`notes/pr-body-crash-hunt*.md`), `layout/AUDIT.md` on `claude/layout-audit`. Say in your first message what they covered and what you add.
- **Fix** when it's small and plainly right: the test that fails first, then the cause. One branch, `claude/tight-<your job's name>`, and one PR in all (two at most), so 24 helpers don't bury the test machines. A rules, balance, price or design question, or anything big: to the director, not built.
- **A weakness someone could use today** (coins, items, accounts, cheating) goes to the director by message only: not in a branch name, commit, test title, note or PR. Say what it is and your fix; the director answers how it goes in.
- **Money, coins, odds, stored data, sign-in, ranks, fair play:** never merged without a second reader. Say "full lane" in your report.
- **Sign-up (#1762), the phone's end pages (#1790), the champions' loading (#1798), the Shopkeeper and chat (#1795) and languages (#1783)** are in flight. Don't change what they change; look at `git diff origin/main...origin/<branch>` when unsure.
- New or changed words follow `docs/rules/writing.md`, go in the English files, and are listed in your PR text, before and after.
- Your own machine only. Nothing against the live site, staging, the live database or any Cloudflare or Stripe resource. No paid service.
- **Clock:** push as you go. Send what you have by **02:15 UTC** (Dec 25): the sha, the PR text (`notes/pr-body-tight-<name>.md`), and a short list: found and fixed, found and not fixed (worst first, what a player notices), checked and fine. Finished early: say so and stop; don't look for filler. No findings is a fine answer.
- **A lesson's story goes in your own decision note tonight, never at the end of `docs/history/lessons.md`** (Dec 24: three PRs open at once all added to that file's end, and each merge put the others in conflict). The rule still goes in `.claude/LESSONS.md`, in its topic's place and not at the file's end, linking to your note. The director moves the stories over later.
