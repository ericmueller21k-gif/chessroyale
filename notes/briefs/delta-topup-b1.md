# Delta re-review: the judge top-up's B1 fix (claude/fairplay-judge-topup, 05611062 over dd7e577)

You are a fresh, read-only reviewer for HunChess (repo ericmueller21k-gif/chessroyale). Full lane, Opus, xhigh. Change and push nothing.
Read CLAUDE.md, docs/areas/fairplay.md, and the top-up's decision note (`git log` on the branch names it).

Context: the branch is stacked on #1508 (`claude/fairplay-flat-unvouch`, e5051c05). A review of dd7e577 found one blocker, B1: a device
turning ineligible inside one `judgeTick` (`mayJudge` inside `mayReturn`, which `armJudgeTimer` uses) could leave a job waiting only on
it with no timer, so a Classic public match froze in scoring. The fix (05611062): `armJudgeTimer` gives an open job with nothing to time
the time `now`, and `judgeTick` then settles it. The fixer's argument it ends: each extra tick comes from another job settling, so at
most as many as there are jobs; after any `settleTask` an open job always has a server, pending judges, a `mayReturn` window or
`waitUntil`. New test: judges-audit.test.ts, "B1 (the top-up's review): …". Nits n1/n2/n5/n6 folded into docs and the body; n3/n4 accepted.

Review only `git diff dd7e577 05611062` (and the code it relies on):
1. Does B1 hold fixed on every path that can make a device ineligible mid-scoring (judgeTick's own settles, `fallback` → `unaudit`, an
   audit timeout → `owe` → `uncheck`, `loneScored(null)` → `useAlone`, async `serverScored`, a strike, a leave)?
2. Can `now` for an untimed job cause an alarm loop (a timer re-armed at or before now, repeatedly) or settle a job too early (a judge
   whose window is still open, a lone check or referee still out)? Try to construct one.
3. Does the test fail without the fix and pin the scenario (not pass for another reason)?
4. Known pre-existing issue the fixer found, NOT in scope to fix: a lone answer's judge struck before its grace (`waitUntil`) ends makes
   `armJudgeTimer` re-arm in the past and spin. Say whether 05611062 makes it worse, better or no different; nothing more.

Run: typecheck, and `npx vitest run` on the server's judges-audit, judges and lobby tests. No sims, no e2e. About 45 minutes.
Never print env vars, inspect /proc or auth files.

Report to the director with send_message (session_id "@parent"): BLOCKER / SHOULD-FIX / NIT lists (file:line, a concrete scenario for
each), what you checked and found OK, and test results. Then stop.
