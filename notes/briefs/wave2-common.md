# The second wave (Eric, Dec 23): how every job in it works

Eric: "I want to keep our usage cranking … What can we build? What can we audit? What can we refine?" Each job is its own session, Opus at `high`, started by the director (session_01JuCWRvS8s1R844zXALBNfq).
Read first: `CLAUDE.md`, `notes/briefs/rules-common.md` (on `claude/director-notes`), your area's page in `docs/areas/`, `.claude/LESSONS.md` for anything a player sees, and `docs/rules/writing.md` for any words.

- Check `git log origin/main` and the open PRs before you start. Drop anything already done and say so.
- Work only on your own named branch. Push as you go. **You don't open PRs or merge**: send the director the sha, with the PR text at `notes/pr-body-<name>.md` on `claude/director-notes`. Report by `send_message` in a few lines.
- **An audit job changes no game code** unless its brief says so. Prove each finding by running it (a failing test, a number before and after), say which are only read, and rank them: what a player would notice first.
- **The repo is public. A weakness someone could use today (cheating, coins, accounts) goes to the director by message only**, never in a branch, a note, a commit or a PR.
- Local machine only: nothing against the live site, staging, the live database or any Cloudflare resource, and nothing that costs money. Never print a secret.
- A change that breaks a rule in `docs/rules/eric.md` or edits its guard test needs Eric: bring it to the director. Adding a line to a guard is fine.
- Send the director a first message within about 30 minutes: what you found already done, your plan, anything unclear. Go on without waiting.
