# Brief: bringing the database back, and checks that look at the right address (Dec 21)

Light lane (docs and scripts). Branch `claude/restore-and-checks` from main. Read rules-common.md, wave-dec21.md (rules 7, 8), notes/launch-check-2026-12-21.md items 2 to 5,
DEPLOY.md, RUNBOOK.md, docs/launch-checklist.md, docs/areas/ops.md.

1. **Restore:** plain steps in RUNBOOK.md that a tired person can follow at 3 a.m., and a script with a dry run, for D1 Time Travel (read Cloudflare's current docs): how to
   find the moment, pause the game first, restore, check it's right, undo a wrong restore, unpause; and what players lose. The script refuses production unless it's
   named and confirmed. Try all you can on a local database. **Touch no Cloudflare resource, staging included:** the drill waits for Eric's yes.
2. **`/api/live` answers 403 to anyone signed out** since #1415. Point every check, doc and script that uses it as proof the site is up at `/api/status`. Look for other
   checks the guest lockdown broke.
3. **The uptime check** (`uptime.yml`) runs about every 6.5 hours, not every 5 minutes. Say so where the docs trust it, and write the steps for one free outside monitor for
   Eric: which, what he clicks, what it watches (current free plans, with links). No sign-ups.
4. **Residents:** ROADMAP and `launch-flags.test.ts` say remove them at launch; the Dec 2 and 3 decisions keep them, and their host runs the judges' replays and the
   1 v 1 deep checks. Report what each option breaks and your recommendation. Change neither the test nor the setting.
5. `robots.txt`, and share tags with a picture, so a link pasted in Discord shows the game.

PR body to notes/pr-body-restore-and-checks.md. About 2 hours.
