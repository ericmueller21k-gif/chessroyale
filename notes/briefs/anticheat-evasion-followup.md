# AntiCheat follow-up to #1169: a deleted pooled account's links end; the delta's S2. Opus, xhigh (fair play, retention). About 1 h

The delta review of #1169 (no Musts; #1169 merges as is): `git fetch origin review/anticheat-evasion-delta:refs/remotes/origin/review/anticheat-evasion-delta
&& git show origin/review/anticheat-evasion-delta:review.md` (probes in `probes/zz-delta-probe.test.ts`). Branch
`claude/anticheat-evasion-followup` from origin/main once #1169 has merged (check `git log origin/main`), else from `claude/anticheat-evasion`
and merge main later.
- **S1 (a):** a link to an account deleted while pooled ends after `personAfterDays`: `LINK_LIVE` and `linkPooled` require the named
  account still exists or its `account deleted` line is under `personAfterDays` old. D1 becomes a test (it must fail without the fix).
  Also give a deleted pooled or in-review account's kept identity and device markers an end date (the retention gap #1169's PR body
  deferred): pick it, write it in the decision note and the privacy page's deletion line, purge in the existing daily purge.
- **S2:** do what the delta asks, if it's a few lines; else write it as an open item in fairplay.md with the reason.
- Nits: the cheap ones.
Tests that fail without each fix; fairplay.md; decision note (five lines). Typecheck + server and anticheat tests. Push;
`notes/pr-body.md` (full lane; checks changed old → new); three-line report. Don't open a PR or wait on CI.
Commits end only with `Claude-Session: <your session URL>`. American English.
