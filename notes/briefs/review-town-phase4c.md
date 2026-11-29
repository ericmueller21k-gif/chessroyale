# Review: town phase 4, job C (PR #1073, `claude/town-phase4c`). Opus, high, read-only. About 45 minutes.

Read `notes/briefs/rules-common.md` (load first, then show), the PR body (#1073), `docs/ideas/town-districts.md` and the decision notes
on the branch, and job B's review (`REVIEW.md` on `claude/town-phase4b-review`). Review `git diff origin/main...origin/claude/town-phase4c`.
Look hardest at: the card never lifting with a district in reach lacking both its full page and its far copy; loads between frames never
inside one; the swap (a page let go only out of reach; never a picture drawn from a freed page; far-copy texel mapping `w/2`); the removed
fallback ("pages the painter can't take whole are kept one by one" → the Retry card): can a real phone (an iPhone 13 mini / 15, iOS
Safari's MAX_TEXTURE_SIZE and texture-array limits; read from the code) hit "no room" and get Retry where it used to load?; manifest v5
with an old tab or v4 files cached; a lost context mid-walk; rooms and the Colosseum. Write `REVIEW.md` (blockers, should-fix, nits with
file:line and a failing case; Checked; Not reached) on `claude/town-phase4c-review`; commit AND push with `.done` (`git add -f`), check
`git ls-remote`, stop. No code fixes, no PRs, no comments. Commits end ONLY with `Claude-Session:` and your link.
