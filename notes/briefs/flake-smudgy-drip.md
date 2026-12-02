# Flake: Smudgy's drip sound, and why main keeps flaking today. Opus, high

On main 74b18a49 (shard job 143303334181: `gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/143303334181/logs`),
`e2e/smudgy.spec.ts:283` `[desktop]` failed once and passed on retry (FLAKY_RED) at :371: `heard(page)` lacked "smudgyDrip" (it had
smudgySwish, Thump, Splash, the moves, bannerStart). Find why the drip can be missing or late: is it played after something the test
doesn't wait for, dropped when sounds overlap, or read before it's logged? If the game can skip the drip (a player would miss it too),
fix the game with a test; otherwise wait on the event that plays it (`expect.poll` on the sound log), never loosen the check.
**Also the pattern (CLAUDE.md: fix the cause, not add a checker):** main has had four different one-off flakes since 03:30 UTC today
(town-chat.spec.ts:1521, autochess-board.spec.ts:559, autochess.spec.ts:1633, this one). Read the four logs (runs on main's pushes
e293eae6, c6e216d9, fdce9247, 74b18a49; `gh api "repos/ericmueller21k-gif/chessroyale/actions/runs?head_sha=<sha>"`) and check for a
shared cause: shards that got slower (compare shard durations with a week ago; the "Slow test file" lines show town-street 8.6-9.9 m),
`TOWN_DOUBLED`, two workers sharing one `wrangler dev` (broken pipes in the logs), a recent change to `e2e/helpers.ts` or the Playwright
config. Report what you find in the PR body with numbers; if there's one cause you can fix safely, fix it in this PR; if it needs a
bigger change (shard count, workers per shard), propose it with its cost and stop there.
Branch `claude/flake-smudgy-drip` from origin/main. Run the Smudgy test 5 times locally on desktop under the e2e lock. Typecheck. PR
body to `notes/pr-body.md`. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English.
Report in 4 lines.
