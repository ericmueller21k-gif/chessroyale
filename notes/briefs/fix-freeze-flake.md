# Fix: boss-powers.spec.ts:158 (the gingerbread man's Freeze) flaky on desktop

Effort: high (boss power timing; find the cause, not a longer wait). Lane: boss (targeted; the boss kit). Branch: `claude/fix-freeze-flake` from origin/main.

**What fails.** `e2e/boss-powers.spec.ts:158` "the gingerbread man (Freeze): the rage warning, the blizzard…, then a frozen piece",
desktop project. It flaked twice on Dec 18 (on #1509 and on #1525, neither touching boss powers); passed on retry both times. Error:
line 281, `expect(banner(page, "FREEZE!")).toBeVisible({ timeout: 30_000 })` → element not found, after
`await playBest(page, false, freezeCanCome)` (line 279: "As the seventh turn begins, the quiet over: FREEZE!; the clock waits for it").
On main a test that passes only on retry turns the run red, so this must be fixed at its cause (CLAUDE.md "Fix the cause").

**Do.**
1. Read CLAUDE.md, `docs/areas/` (bosses / the God King pages), `.claude/LESSONS.md`; `node scripts/impact.mjs` on what you touch.
2. Find why FREEZE! sometimes never shows within 30 s on desktop: the game (the freeze's trigger, its "quiet" condition, a race with
   the 7th turn or the boss's move) or the test (playBest's moves leaving no piece freezable, `freezeCanCome`'s condition, a banner
   that came and went before the check). Use CI's trace if useful (`gh api` the run's artifacts), and run the test locally in a loop
   (`npx playwright test e2e/boss-powers.spec.ts:158 --project desktop --trace off --retries 0 --repeat-each 10`, under the shared e2e lock).
3. If it is the game: fix the game. If it is the test: make it wait for the real condition (never a bigger timeout alone).
4. Show it: fails (or can fail) before, 10/10 after. A five-line decision note; a lesson if the cause is new.
5. Push, then report with send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head sha, the cause in two lines,
   a short PR body (what changed, player-visible, checks changed old → new).

**Don't.** Edit a guard test listed in `docs/rules/eric.md` without saying so in your report; open PRs; wait on CI; force-push; print env
vars or read auth files. Commits end only with your `Claude-Session:` line. American English.
