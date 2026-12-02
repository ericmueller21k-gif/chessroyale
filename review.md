# Review: #1129, Squads picks recorded for fair play (`claude/anticheat-squads` @ 861cd363)

Read-only, full lane. **Verdict: fix M1 and M2 before merging (a line or two each); the minors can follow.** Both majors were
reproduced with a throwaway test on the PR's own fixture (`pairsLobby`, `device`), not pushed.

## Findings

**M1 (major): unscorable picks outside the top are dropped, so honest records skew strong.** `squads-lobby.ts:1964-1968`
(noteFair) with `squads-fair.ts:104-105`. Repro A: on a Pairs board p picks the top move and q a move outside the 8; the
position-after job gets no answer in `answerMs` (a locked phone, a disconnect, or a disagreement with no server or referee),
so q's pick is never recorded while p's is (loss 0). Over a lobby a player's misses go missing more often than their finds:
lower `avgLoss`, higher `perf` and `jump`. Fix: for a pick outside the top with no trusted after-score, use the top list's
lowest expected (`after[move] ??= Math.min(...top.map((m) => m.expected))`), a lower bound on its loss that is never a find.

**M2 (major): trust is read after the fact, so a late answer from the picker's own party changes it.** `trustedFor`
(`:1917`) reads `job.answers`, which `lateTop` (`:2595`) still writes after settling; askFair's reuse (`:1875`) shares the bot
job's `answers` object too. Repro B: two parties up, the top job asked of Sol and a device of p's party; Sol answers, the party's
device waits past `answerMs`, the job settles `one` on Sol, then the party's device answers. Both p's and q's picks are dropped.
A cheater's own device can drop its owner's picks on any board still waiting on an after-job. With only two parties up and no
engine server, a wrong answer from it vetoes them outright (`fallback`). Fix: set `job.by` (the devices answered) in settle's
`done()` and have `trustedFor` read it; also leave the pickers' own parties out of `fairDevices` (pass them as `exclude`, and
count `up` without them), since their answers can never count for them.

**m1: fair work can bench a device from the bots' work.** Strikes from fair jobs (`:2551`, `:2596`, `:2656`) count toward
`botWork.strikes` (2). A device that differs twice on fair-play positions is no longer `deviceUp`: it does no bot work, and
`noteAlone` may then find no other party up and unvouch a squad. Fair work roughly doubles each device's jobs. Fix: no strikes
from `job.fair` jobs; stop only that device's fair work.

**m2: a device holding a fair job still takes bot work** (busy 1 < cap 2 or 4), and on a one-engine pool (two cores or fewer:
`app/src/engine.ts:66`) the bot's job waits behind the fair search in `runWork`'s queue. Fix: in `pickDevices`' sort key
(`:2353`), put devices holding fair work after the rest.

**m3: reused bot work that `follows` a twin is trusted for anyone** (`:1874`; a follows job has no `devices`). With "same
opening" every board starts on one FEN, so the first half's twin in another match may have been settled `one` by the picker's
own device (outside that match, so ranked first). Fix: `&& !own.follows` in askFair's reuse test.

**m4: teammate ties skip both picks.** `squads-fair.ts:68` uses `<=`. Workers' clock is frozen between I/O, so two messages
handled back to back can share a millisecond, and two accomplices sending together hide both picks. Fix: `<`.

**m5: `fair` is never trimmed.** Picks stay after their row is written, and the whole blob is rewritten on every half that adds
picks: about 0.5 MB in a typical lobby, about 1.6 MB if every board runs to the 120-move cap. That fits the SQLite DO's 2 MB value
limit, but an oversized put would fail the whole persist. Guests' picks are judged and stored for nothing (`writeReward` stops at
`!r.userId`). Fix: `delete rec.fair[r.playerId]` (and bump `fairV`) once its reward is written; record only `this.r.accounts[id]`
in resolve's `record` (`:1699`).

## The brief's questions

1. **The game:** no result changes, `noteAlone` is skipped for fair jobs, and bot twins never follow one. Idle-only holds only
   at send time (m2), and strikes leak into bot work (m1).
2. **Trust:** a forged or replayed answer can't land (the device must be in `job.devices`, once; ids are per match). Nothing is
   sent to players: `r.fair` and `lm.fair` only go to storage (`save()`). The own-party rule leaks through late answers (M2) and
   twins (m3).
3. **Skips:** token (`placedAssists` by board and `shownTo`), blocks, admins and test lobbies are all right, and Squads has no
   premoves. **The `teammate` skip is right:** a pick copied from a teammate's screen is the teammate's find (50 v 50 records
   nothing from a party's battle for the same reason, `lobby.ts:4408`), and including bots is right because a bot's pick is engine
   help the game showed. Only the tie needs fixing (m4). Party mates talking by voice are outside any on-screen rule, as in 50 v 50.
4. **Storage:** its own key, written only when `fairV` moves, back after a restart (the constructor), no leak. Unbounded per
   lobby (m5).
5. **The known gap:** the reward is queued in the same `resolve` that ends the match (`matchOver` → `placeNew`, `:2058`) and
   written at once (`squads-do.ts:215`). The last half's asks need one or two device round trips of up to 4 s each. So the losing
   squad, both squads in the final, and anyone who resigns (`:2218`) lose their last half's picks and sometimes the one before:
   0 to 2 of the 25 to 35 picks a person gets in a match (3 to 6%), mostly decided positions the score skips anyway. Fix: in
   `writeRewardQueue`, hold a reward while its person has an open ask (a core `fairOpen(id)`), at most 3 × `answerMs` after it was
   queued (a `queuedAt`). The ask settling persists, and persist writes the queue. XP and coins arrive up to 12 s later.
