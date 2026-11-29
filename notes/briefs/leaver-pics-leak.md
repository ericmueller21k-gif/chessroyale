# A leaver's picture comes back (main red). Opus, high. Targeted lane. About 1 hour. Main is red: this is the next merge.

high: the town's picture service; a small leak, but main is red on it.

Main run 46218396278: `e2e/town-afk.spec.ts:119` (phone, first try) "the pictures made for her (her tag) are let go as she leaves"
polled `__townHere().pics` for 5 s and read 1 throughout. So one of a leaver's pictures (her tag of some size, her outfit or ride) is
made again after Town.tsx `others` let it go (render.ts `forgetTags`/`forgetLook`, #1053), and stays. Likely cause (check it first):
a leaver is still drawn while she fades out (`hasLeft`), and the frame asks the service for her tag (`tagPic`) or look (`lookReady`)
again after `others` dropped it; nothing drops it a second time when she's finally removed. Fix the cause (simplest wins): e.g. never
ask for a picture of someone who has left (draw what's made, ask nothing), or let theirs go when they're finally taken out of the town.
A unit test that fails before the fix; the e2e check as it is (no looser). Read CLAUDE.md, `.claude/LESSONS.md`,
`docs/areas/town-square.md`. Branch `claude/leaver-pics-leak` from origin/main. Commit AND push `.pr-body.md` (at most 25 lines:
cause, fix, changed checks old → new) and `.done` (`git add -f`), check `git ls-remote`, stop. No PRs. Commits end ONLY with
`Claude-Session:` and your link.
