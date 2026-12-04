# Brief: a tower party floor that never ends (tower-party.spec.ts:244), Dec 4

Opus, effort xhigh: the lobby's pick handling and a boss power on the server; a bug here can stall a real match.

**What's known** (from the flake helper, session archived; its notes are in `docs/decisions/2026-12-04-flakes-dec4-evening.md` on
`claude/flakes-dec4`, PR #1250):
- `e2e/tower-party.spec.ts:244` [phone], "friends in your solo climb (Eric, Dec 4)": `[data-tower-result="won"][data-tower-party]` never
  shows (tower-party.spec.ts:214). Flaky on #1248 (run 47398654170). The helper reproduced it in about 2 of 30 local runs.
- Temporary server logs showed the 🏆 applied and both picks reaching the server while the clock ran, yet the floor didn't end on both
  pages within 120 s. Two different failures:
  1. one pick wasn't counted and nothing resolved (like CI);
  2. the move was played but the 🏆's win didn't happen.
- Every failing floor 3 had two bosses.

**Job:** find the cause in the server (lobby pick counting, the 🏆 power with two bosses, the tower floor's end) and fix it there. Treat
it as a game bug first: could a real party's floor stall the same way? Add a unit test that fails before the fix (packages/server or
packages/chess), then show the spec passing 30 of 30 locally (`--repeat-each 30 --retries 0`, under the shared e2e lock). Never loosen
the spec's checks. Local e2e: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers.

Branch `claude/tower-party-pick` from main. Push at each real step. PR body to `notes/pr-body-tower-party-pick.md` on
`claude/director-notes`. Commits end with only `Claude-Session:`. Don't open a PR or wait on CI.
