# Brief: PR #1587 (the Snowman's quest) review fixes, on branch claude/snowman-quest

The independent review found no blockers. Fix these on the same branch (merge origin/main in first if it moved; never rebase), then
report. Read: `docs/areas/snowman-quest.md`, the notes `docs/decisions/2026-12-21-snowman-*.md`, `packages/server/src/lobby.ts`,
`santa-match.ts`, `snowman-quest.ts`, `packages/core/src/settings.ts` (`SNOWMAN_MATCH`), `docs/areas/fairplay.md`, CLAUDE.md, `.claude/LESSONS.md`.

**S1. Most of his 3 minutes go to the server's own animations, so nearly every real win is held for a person.** The reviewer measured
the real LobbyCore with `snowmanMatchSettings()`: each of your moves costs about 7.2 s of reveal (revealSeconds 2.5 + drawnMoveSeconds
1.5, lobby.ts:4451), his think hold and power banners; at 4 s of your own thinking a move you get 16 moves in 3:00, using 64 s of
thinking. Fair play then counts at most about 8 (3 book skips, 5 Snowball/Avalanche skips), under `minCounted` 8, so a win is held
with `TOO_FEW_JUDGED` (santa-match.ts:103). The device fallback has no reveal, so it gives more moves than the refereed match.
Fix, your call recorded in the clock note: give his one-seat refereed match no reveal hold and no drawn-move hold (as solo Boss alone
has none), keep his own animations short, and fix the "about 30 of your moves" comment (settings.ts:3024) to the measured number. Then
measure again with the same harness (instant engine; 2 s and 4 s per move of yours) and set his fair-play counting so a clean win
usually counts: e.g. don't skip a frozen turn unless the frozen piece held the best move, or a lower `minCounted` for his match only,
whichever is fairer (say why). Report the real thinking budget in seconds and moves, for Eric.

**S2. His late move can be played after 0:00.** `playBoss` (lobby.ts:3204), reached from `hisSearched` (lobby.ts:3599) and a device's
`bossMove` (lobby.ts:2286), doesn't check the clock; only the alarm (lobby.ts:2454) does. An engine answer landing after the clock's end
but before the alarm is played; if it stalemates, `finishBossBattle` calls it a draw and skips his scene. Fix: at the top of `playBoss`,
`if (this.matchClockOut()) return this.matchClockEnd();` (or the equivalent), with a unit test reproducing it (a 10 s clock, his search
answered at end + 50 ms before the alarm: no second ply, lost on time, his scene).

**Nits:**
- N1: snowman-net.ts:46, `wallSay(null)` shows "The wall couldn't be broken. Try again." before any try. Use a line that's true, e.g.
  "The wall can't be broken right now. Try again soon."
- N2: settings.ts:1604 cites a missing `2026-12-21-snowman-prize.md`; it should be `2026-12-21-snowman-match-and-prize.md`.
- N3: e2e/dungeon-tokens.spec.ts:619: count the `.pw-ice` against your pieces in the frozen frames (or soften the comment), and check the
  clock was seen running more than once.
- N4: his defeat line "You earned the present." is said after a device win and after a held win: say it only on a refereed win that
  grants (or pick a line true in every case).
- N5: POST /wall after it's broken: read `wallTaken` first and answer without a ledger write.

**Checks:** typecheck; the touched unit suites (snowman-quest, santa-match, lobby tests, fairplay), the new S2 test; his two e2e tests
locally. Update the area page and notes (each note under 250 words).

**Rules:** American English. Commits end only with your `Claude-Session:` line, no Co-Authored-By. Push to `claude/snowman-quest` at
each real step. Never force-push, push empty commits or rebase a pushed branch. Never list processes, inspect /proc or the environment,
print env vars, read auth/config files, or call session/agent tools other than the final report. Never touch Cloudflare settings or
secrets. Don't open a PR. Effort: xhigh.

**Report** with send_message to session_id "@parent": what changed per item, the measured thinking budget, checks run, and the
"Checks changed" lines to add to the PR body.
