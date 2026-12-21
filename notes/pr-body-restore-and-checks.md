Restoring the database, checks that tell the truth, and link previews

**Lane:** light (docs, scripts, page tags). `packages/app/index.html` is a shared file, so CI runs the whole e2e suite.

**What changed**
- **Database restore.** `RUNBOOK.md` has numbered steps: stop the damage, find the minute, dry run, restore, check, undo, put right what the restore undid, bring the game back. `scripts/restore-db.ts` does the work. It only reads unless given `--go`. For the live game it also needs the exact name `hunchess`, every part paused, and a line typed in a terminal. It prints the line that undoes the restore and keeps a record on that machine.
- **"Is the site up?" now reads `/api/status`** in RUNBOOK, DEPLOY and the launch checklist. `/api/live` has answered 403 to signed-out callers since #1415. No other check was found broken by the guest lockdown.
- **The uptime check** (`uptime.yml`) asks for every 5 minutes. GitHub ran it every 8.2 hours on average from Dec 4 to 21 (longest gap 20.5 hours). The docs say so, and `DEPLOY.md` ("Alerts to set", item 4) has the steps for a free outside monitor, UptimeRobot.
- **`robots.txt`** keeps search engines out of `/api/` and `/admin/`.
- **Share tags with a picture**, so a link pasted in Discord shows the game. The picture is `packages/app/public/share.jpg`, made by `scripts/share-picture.mjs`.

**What players see:** the preview of a pasted link, once Cloudflare Access is off the site. Nothing in the game changes.

**Changed checks (old → new):** none changed or removed. New: `restore-db.test.ts` (6) and `share-tags.test.ts` (2). `e2e/areas.json` lists the two new public files as needing no spec.

**Not tried**
- The restore has never run against a real database. It ran against real SQLite in the tests, and the real wrangler ran a restore against a stand-in for Cloudflare. The undo ran only in the tests. The staging drill waits for Eric's yes.
- The monitor's steps come from UptimeRobot's and Cloudflare's own pages. Nobody signed up.
- The link preview can't be seen in Discord while Access guards the site.

**Expect one test line in Eric's Discord:** a PR that changes `uptime.yml` posts it. It pings nobody.

Decision: `docs/decisions/2026-12-21-restore-and-checks.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuC6yzR9JuPW6JvZEF
