# Brief: what's really left, and what stands between us and launch (Dec 21, read-only)

Change no code. Two lists for the director, both checked against origin/main itself (the code, `git log`, merged PRs), never against a note alone.
Read on claude/director-notes: notes/ASKS.md, RULES.md, SMALL.md, STATUS.md (Dec entries; the file is long, grep it), ERIC-SETUP.md,
launch-roadmap.md, launch-audit.md; and on main ROADMAP.md, DEPLOY.md, docs/areas/.

1. **`notes/queue-check-2026-12-21.md`: every ask not marked done** in ASKS.md and SMALL.md, one line each: **done** (the commit or PR that did it),
   **not done** (what's missing, its size: small, half a day, big), **overtaken**, or **needs Eric** (the one question, in plain words). Many say
   "queued" or "unverified" but shipped long ago. Then the not-done ones that need nothing from Eric, best first, with files that would collide.
2. **`notes/launch-check-2026-12-21.md`: could we go live, and what's in the way?** Each item with proof (file, setting, test) and one of: ready,
   we must build (size), only Eric can do. Cover: payments and `PAYMENTS.live`, legal pages and their blanks, sign-in hardening, security headers, test
   switches and testers-only features, admin pages and Access, monitoring and alerts, backups and a restore drill, load (last tested when, how many
   players), rate limits, moderation, bots and what players are told about them, anything in CLAUDE.md marked pre-launch only, and the repo being
   public. End with the shortest path to a small public beta, in order. Eric's "not yet" and "never raise again" calls in the notes stand.
   **Also: what going private costs.** Eric, Dec 21: the repo is public only because the same compute on a private one costs "thousands a month that I don't
   have", and "there's a way where we could use our own private test or something, and it would be cheaper". Measure our real use (Actions minutes a
   week from the API, 40 at once at peak) and price, from today's official pages with links: a private repo on GitHub's own runners; our own
   runners (self-hosted) on rented servers, any fee GitHub charges for them included; other runner services. Say what each takes to set up and run, and
   the risks. A recommendation, no sign-ups.
3. Fix ASKS.md's lines you proved wrong (commit to claude/director-notes with your proof in the line).

Never print a secret; presence yes or no only. Report the ten lines that matter to the director. About 1.5 hours.
