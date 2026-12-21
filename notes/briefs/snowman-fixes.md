# Brief: the Snowman quest's fix round (branch claude/snowman-quest, head 578d4056c)

The first helper built the quest (his kit, Snowball/Avalanche, the wall, his refereed match, the golden present; report summarized
below) but missed two changes Eric made while it worked. Make them on the same branch, then report. Read first: `docs/areas/snowman-quest.md`,
the three notes `docs/decisions/2026-12-21-snowman-*.md`, `packages/server/src/snowman-quest.ts`, `santa-match.ts` (now `RefereedMatch`),
`packages/chess/src/bosses/snowman.ts`, CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/rules/eric.md`. Run
`node scripts/impact.mjs --since` style checks before pushing.

**1. The wall's cost (Eric, Dec 21, verbatim):** "Make the cost to fight him actually 5 random boss tokens, winning gives you a something
we can figure out later or whatever it is now is fine". Today it costs one token of every live boss (`wallBosses()`). Change to: 5 boss
tokens picked at random by the server from the tokens the account holds (any bosses, repeats allowed if that's how tokens are held; your
call, recorded), spent in one atomic, idempotent ledger op as today (a replay spends nothing). Fewer than 5: refused (409 with how many
you have), the card says "Breaking it costs 5 boss tokens. You have N." with Break greyed. After it breaks, the card or line shows which
5 were taken. The number is a setting. The reward stays as built.

**2. His clock (Eric, Dec 21, verbatim):** "You have to beat the snowman in 3 minutes, it's a timer that never stops running, there are
no turn timers ... after 3 min he freezes all your pieces left at once in a blizzard and says an epic line about frozen forever or
something, then they all crack and shatter and you lose". One 3-minute clock for the whole match, running through both sides' turns,
never paused; no per-move or per-side clock (check the boss clock settings his match uses and take out any turn timer). The server's
clock decides the time-out. At 0:00: a blizzard over the board (reuse Santa's blizzard or an existing snow effect), every one of your
remaining pieces freezes at once (reuse the ice overlay), he says one epic line about being frozen forever (his voice; writing.md), then
they all crack and shatter (reuse a piece-break or shatter effect if one exists; else the simplest crack-and-fade), and the result is a
loss. The device fallback uses the same 3-minute rule (it still wins nothing). The clock shows plainly on screen the whole match.

**3. Smaller:** "Abominable S…" is cut off in the smallest phone's boss bar: make his name fit (as other long names do). Leave
`packages/app/test/banners.test.ts` (a guard test) as the first helper changed it: I'm asking Eric for his OK; don't change it further.

**Checks:** unit tests for the new cost (random 5, spend once, refusal under 5, replay) and the clock (one clock, time-out is a loss,
the scene's order); extend the wall e2e for the new card words; one e2e for the time-out scene with a test switch for a short clock
(e.g. 10 s) if one is easy to add. Key sizes for the card and the time-out scene, checked by eye, no images committed (`npx wrangler dev
--var TEST_SWITCHES:1 --port 8787 --enable-containers=false`, stopped after). Update the area page and decision notes (each under 250
words).

**Rules:** American English. Commits end only with your `Claude-Session:` line, no Co-Authored-By. Push to `claude/snowman-quest`
at each real step. Never force-push, push empty commits or rebase a pushed branch. Never list processes, inspect /proc or the
environment, print env vars, read auth/config files, or call session/agent tools other than the final report. Never touch Cloudflare
settings or secrets. Don't open a PR. Effort: xhigh (wallets, the server's clock).

**Report** with send_message to session_id "@parent": what changed, checks run, anything unsure, and the PR body updated in full
(the first helper's body with these changes folded in: what changed, player-visible, checks changed old -> new, lane full).
