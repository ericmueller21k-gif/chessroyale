# Review: PR #1409, Birdie's softer Train (Opus, high, read-only, about 30 minutes)

Boss lane: one quick read-only review pass. No fuzz marathons, no sims, no pushing code. Branch `claude/birdie-train-softer` (head b6569f8d,
main merged in). Read the PR body (gh api repos/ericmueller21k-gif/chessroyale/pulls/1409 --jq .body), CLAUDE.md, docs/areas/bosses.md
(Birdie), .claude/LESSONS.md, docs/rules/writing.md (for the new lines). Diff: `git diff origin/main...origin/claude/birdie-train-softer`.

Eric's asks behind it: the Train too strong; a warning on his queen he couldn't escape. The change: trainEvery 5 -> 7; about a third of
warnings on an empty rank/file (no sign, a dock line, nothing hit); a piece is warned only if it has a legal move off the line.

Look for real bugs only: solo vs online agreeing (seeded rolls, restore mid-battle), the empty line when you then move a piece onto it,
the judge/power-turn bookkeeping on an empty warning, events with square/piece "" reaching code that expects a square (sounds, banners,
the dock, PowerParts, the fall), the test switches, the new lines' wording (American English, writing.md), and that no guard test
changed. Run only the touched unit tests if you need to (chess birdie, app birdie).

Report to the director with send_message: findings ranked, each with file:line, a concrete failing case and a suggested fix; or "clean".
Don't push. Don't open or comment on the PR.
