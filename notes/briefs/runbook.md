# RUNBOOK.md and the launch-day checklist (Haiku, xhigh; light lane, docs only)

Read `notes/briefs/tonight-common.md` first. Branch `claude/runbook` from `origin/main`. About two hours.

Write `RUNBOOK.md` at the repo root: what an AI session (or Eric) does when something goes wrong on hunchess.com, and what to check
each day. **Every command, switch, URL path and setting name you write must be checked against the code on main** (grep for it); write
nothing from memory or guesswork. Where something the runbook needs doesn't exist yet, list it in a "Gaps" section at the end instead
of inventing it. Sources: `docs/areas/ops.md` (health, `/admin/ops`, `npm run ops:report`, alerts, kill switches, rollback, CI),
`DEPLOY.md`, `docs/areas/fairplay.md` (bans, reviews), `docs/areas/shop.md` (refunds, trades), `docs/areas/accounts.md`,
`ROADMAP.md` "Launch readiness". Sections:
1. Daily check (what to open, what "normal" looks like, what to bring to Eric).
2. Playbooks, one each, in steps: site down or erroring; a bad deploy (rollback); a mode or boss broken (kill switches); the engine
   server down or over budget; a hacked account; a payment problem or refund; a scam trade; a cheater report; a spike in reports or
   chat abuse; the database (D1) needs a restore.
3. Who does what: steps an AI session can do vs. steps only Eric can do (money, his Cloudflare account, legal).
Then `docs/launch-checklist.md`: the launch-day list in order (the day before, the hour before, go, the first hour, the first day), each
item linking to where it's done, with the items that are Eric's marked. Plain sentences per `docs/rules/writing.md`; American English.
No code changes. The review packet's "Where to look hardest" lists every command and switch with the file:line that proves it exists.
