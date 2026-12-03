# An outside uptime check (Dec 3, 2026)

Eric asked how to get an alert when the site is down. The Discord alerts (`ALERT_WEBHOOK`) come from the Worker itself, so they can't
fire when the Worker or Cloudflare is down. `.github/workflows/uptime.yml` checks the health view from GitHub every 5 minutes through
Access with the ops service token and posts to Discord only when the site goes down (three tries over a minute, @everyone) or comes
back. State is the last scheduled run's result, so nothing new is stored. It costs nothing while the repository is public; at version
1, when it goes private, it moves to every 15 minutes or to an uptime service. Secrets (Eric adds them): `UPTIME_WEBHOOK`,
`CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET`.
