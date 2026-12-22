# Restoring the database, and checks that tell the truth (Dec 21, 2026)

- **The restore** is a script with a dry run (`scripts/restore-db.ts`) and steps in `RUNBOOK.md`. The live game needs its exact
  name, every part paused and a typed line, because `wrangler ... restore --json` asks nothing. Untried at Cloudflare: the staging
  drill waits for Eric's yes.
- **No npm command for it:** a line in `package.json` runs the whole e2e suite.
- **"Is it up?" reads `/api/status`.** `/api/live` has answered 403 to signed-out callers since the guest lockdown (#1415).
- **`uptime.yml` isn't an alarm:** GitHub ran it every 8.2 hours on average. `DEPLOY.md` has the steps for a free outside monitor,
  UptimeRobot, chosen because its free plan allows business use and can look for a word on the page.
- **Share tags leave out `og:url`,** so a pasted invite link keeps its own address.
