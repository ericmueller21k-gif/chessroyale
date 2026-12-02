# AntiCheat: a new account can't dodge the pool, and nobody sits pooled forever (Fable 1.4 and 2). Opus, xhigh (fair play; full lane)

Branch `claude/anticheat-evasion` from main. Fable's whole look: `git fetch origin review/fable-anticheat-whole:refs/remotes/origin/review/fable-anticheat-whole
&& git show origin/review/fable-anticheat-whole:review.md` (1.4 and 2). Read CLAUDE.md and `docs/areas/fairplay.md` (open items).
1. **Fable 1.4, a new account when pooled:** the pool follows the account; the device cookie is checked only against banned accounts. Make
   a new account (or guest) on a pooled account's device cookie or the kept identities start at watch with the deep check at its highest
   tier, and pool it on the first review-level read (not two); ranked 1 v 1 opens only after N unranked games for such an account if that's
   simple (setting; say if not). Network (IP) is weak evidence: use it only as a tiebreak or not at all (say which and why; privacy: hashed).
   No tell: nothing on screen differs for the new account.
2. **Fable 2, pooled with no end:** a pooled player with no lock after `pool.personAfterDays` (propose, e.g. 14) goes to the top of the
   person's review list with "pooled N days, no lock"; the digest counts them. Don't auto-release (a person decides).
Tests that fail without each (a pooled account's new account starts at watch and pools on one review; an honest new account on a new
device is untouched; the 14-day list order). Update fairplay.md (close the open items), decision note (five lines each). Typecheck +
anticheat and server tests; any sim on Actions via batch.yml (GitHub Actions is partly down now: dispatch works). Push at each real step;
`notes/pr-body.md` (full lane; checks changed old → new); four-line report. Don't open a PR or wait on CI.
Commits end only with `Claude-Session: <your session URL>`. American English.
