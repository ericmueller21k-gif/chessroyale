# Brief: the Abominable Snowman: his battle kit, his wall and his side quest, in the holiday dungeon

**Eric, Dec 21:** "why isn't the snowman built his art is in already, just start doing this". His plan (Dec 19, recorded in
`docs/decisions/2026-12-19-holly-and-the-snowman.md`, read it word for word):
- He waits behind a wall. When you walk up to it, he goes wild: jumping, roaring, rattling at the wall.
- Breaking the wall takes "one of each boss token": the boss tokens from your account ("So it'll actually cost you something to have
  to unlock him, but it'll be worth it if you beat him"). Once broken, it stays broken.
- Beating him gives a reward worth the trouble.
- His match is about 3 minutes. It needs fair-play checks (the engine judge or the server), as close as we can get.
- He gets powers of his own, probably snowballs or freezing.

**What exists:** his maze figure (PR #1504, merged); his battle art, lines and kit in open PR #1517 (branch
`claude/dungeon-snowman-kit`, by a helper that has since shut down; mergeable). Today he stands in the maze as a side boss at Maia 1800
in front of the golden present and fights as the stand-in (`DUNGEON_TOKENS.standIn`) because he has no kit.

**Read first:** `docs/areas/dungeon-tokens.md`, `dungeon-minions.md`, `dungeon-santa.md`, `santa-match.md` (a refereed match on the
server: the model for his fair-play), `bosses.md` / the boss template (powers), `docs/areas/fairplay.md`, the boss tokens on an account
(find where Boss Battle drops them and where the account keeps them), CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`,
`docs/rules/eric.md`. Run `node scripts/impact.mjs <files>` before you start and `--diff` before each push.

**What to build, in this order, each step pushed:**
1. **His kit:** bring #1517 up to date with main (merge main into it; never rebase), review it, fix what's wrong, wire
   `abominable-snowman` as his own battle figure in place of the stand-in (the `TODO(#1513)` notes), and pass the boss kit tests
   (`packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts`).
2. **His powers:** one or two, in the snowball/freeze family, built on the existing boss-power template (reuse an existing freeze or
   throw effect before drawing new ones). Your design call, recorded.
3. **The wall:** a wall in the maze in front of him (where the maze can take it without blocking the main way to Santa). Walking up:
   he goes wild behind it (a jump/roar/rattle animation from his kit, the maze's line says what it costs). Breaking it spends one of
   each boss token the account holds kinds of (you decide and record what "each" means: every boss kind the game has, or every kind the
   player has ever earned; pick the one that is fair and clear, and the wall's words say exactly what it takes). Spent on the server,
   once, atomically; broken stays broken for the account (stored). A guest can't break it.
4. **His match:** about 3 minutes (a clock in settings), refereed on the server as Santa's is (`santa-match.ts` pattern), with his powers.
5. **The reward:** worth the trouble. Your design call within what the game already grants (coins, a crate, an icon or board), recorded;
   granted once by the server on a refereed win.

**Lane:** full (it spends account tokens and grants a reward: stored data and wallets). Add the `full-e2e` label note in your report;
I open the PR, add the label and run an independent review. Checks: typecheck; unit tests for every rule (the cost, the spend once, the
grant once, refusals); server tests for the spend and grant; the boss kit; one focused e2e for the wall and his match start in
`e2e/dungeon-tokens.spec.ts` or the Santa arrival spec's pattern. Every key size for the wall scene and his match (`node
scripts/key-sizes.mjs`; serve with `npx wrangler dev --var TEST_SWITCHES:1 --port 8787 --enable-containers=false`, stop it after); check
each cell by eye; don't commit images. If a D1 migration is needed, add it the way existing migrations are added and say so.

**Rules:** American English. Decision note(s) in `docs/decisions/2026-12-21-*.md`, each under 250 words. Update the area pages.
Commits end only with your `Claude-Session:` line, no Co-Authored-By. Work on branch `claude/snowman-quest` from origin/main (bring
#1517's commits in by merging its branch), push at each real step. Never force-push, push empty commits or rebase a pushed branch.
Never list processes, inspect /proc or the environment, print env vars, read auth/config files, or call session/agent tools other than
the final report. Never touch Cloudflare settings or secrets. Don't open a PR. Effort: xhigh (stored data, wallets, the server, fair
play).

**Report** with send_message to session_id "@parent": what you built, the design calls, the checks run, anything unsure, and the PR
body (what changed, player-visible, checks changed old -> new, lane).

**Added by Eric, Dec 21 (sent to the helper):** "You have to beat the snowman in 3 minutes, it's a timer that never stops running, there
are no turn timers ... after 3 min he freezes all your pieces left at once in a blizzard and says an epic line about frozen forever or
something, then they all crack and shatter and you lose". One 3-minute match clock, never paused, no turn timers; win inside it or the
blizzard freezes and shatters your pieces and you lose; the server's clock decides.

**Changed by Eric, Dec 21 (sent to the helper):** "Make the cost to fight him actually 5 random boss tokens, winning gives you a
something we can figure out later or whatever it is now is fine". The wall costs 5 boss tokens picked at random by the server from the
account's own, spent once; fewer than 5 can't break it. The reward stays as the helper designs it.
