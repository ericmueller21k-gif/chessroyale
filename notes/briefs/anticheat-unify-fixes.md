# HunChess AntiCheat (#1139): the review's fixes. Opus, xhigh (fair play, matchmaking, stored data). About 2-3 hours

Read the review: `git fetch origin review/anticheat-unify && git show FETCH_HEAD:review.md`. Branch `claude/anticheat-unify` (the PR's;
push there). Merge origin/main in first (no rebase). Fix M1-M3, m1-m6 and the nits, each with a test that fails without it. The director's
calls:
- **M1 + the design gap together:** store the mode that pooled them on `anticheat_pool` (`mode`); 1 v 1's `poolRead` releases only `1v1`
  rows; a case in review stays in review (1 v 1 pools only from none or watch). The crowd and Squads release their own rows
  automatically with the pool tab's existing `looksHuman` check on a first pooling (`reports/fairplay-release.md`), and a pool match at
  their ban level again locks them (today only a note). Eric's goal is every PvP mode; the lock stays any-mode.
- **M2:** read the newest 10 *solid* games together, skipping short ones instead of letting them block. Take the short-game share from
  the real-games job's Lichess data if it's on `claude/anticheat-real-games` (or Lichess's own numbers you can measure cheaply), and
  rerun the pool sim on GitHub Actions through batch.yml (on main) with realistic short games; report the honest release time.
- **M3:** a pooled ticket's resident wait drawn per ticket from the normal wait range (about 2-8 s), settings only; the e2e asserts no
  tell (a pooled search's wait within the normal range).
- **m1:** `DELETE … RETURNING` first; restore and write events only when a row came back; a test with two releases at once.
- **m2:** Rank Protection (#1143, `claude/rank-protection`, not merged yet) lists victims from its own `rank_protection` table at the
  ban; check whether pool games are covered there (it skips silent-pool games because a release restores them, but a *ban* of a pooled
  player must pay those pool games' victims). Fix whichever side needs it, and tell the director what #1143 needs in your report.
- **m3:** double `step` too, or document; pick the one the pool sim supports. **m4:** keep sending the judge job for a locked player and
  ignore the answer (no socket tell). **m5:** delete the unused standard-record types and functions (simple beats flashy) unless a mode
  adapter can use them in one line; update the area page. **m6:** the two indexes. **Nits:** both.
Typecheck; the fair play, anticheat and duel suites; `fairplay.spec.ts` (the silent pool) locally on both projects. Update
`notes/pr-body.md` (start from `gh api repos/ericmueller21k-gif/chessroyale/pulls/1139 --jq .body`) with the changed checks and the new
pool numbers. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 5 lines.
