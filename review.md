# The 50 v 50, from queue to results: an outside review

Read at `main` 1327cd4 (Dec 3): `server/src/lobby-do.ts`, `lobby.ts`, the runner, core's scoring, votes and settings, the
Handbook, `crowd.md`, `matchmaking.md`. Not read closely: the matchmaker's queue, payments, the app's screens. Nothing was run
on the real Workers runtime. The probes in `probes/` go in `packages/server/test/`; all five fail on main, which is the finding.

## 1. The gaping issues, worst first

**1. One chat setting in flight un-plays a move (anyone signed in; one message).** `Lobby.webSocketMessage` builds its
`LobbyCore` (lobby-do.ts:705, the runner restored from the stored snapshot) and then, for `{t:"chatPrefs",typed:true}`, awaits
a D1 read (770-771) before `persist` (780). A D1 read doesn't hold the object's input gate, so the alarm (lock, scores, cut) or
another message runs meanwhile on its own core and stores a newer runner. The first handler resumes and `save()` (lobby.ts:856)
writes its old runner over it. The reveal has gone out, the phase says "reveal", and the stored match no longer has the move,
its scores or its cut. Sent in a loop it can rewind every event of a match of 100 (the loop itself is read from the code, not run). A player turning chat on at the wrong moment
does it by accident. Probe: `review-probe-stale-core.test.ts` (the real `Lobby` class; history 1 → 0).

**2. The first judge to answer decides the round alone.** After one answer the lobby waits `JUDGES.graceMs`, 150 ms
(settings.ts:3763), then uses it (`settleTask`, lobby.ts:4093-4109). The late honest answer is compared for blame only: "the
scores used stand" (4400). The match isn't marked `unvouched`, so it pays and ranks in full. A report is checked for shape, not
truth (judge.ts:337). In Strong mode the judge's "best" is also the move played, so a judge on one team can choose the other
team's move from its top three. The cost is one strike of two; with two devices and no engine server, none. Probe:
`review-probe-judges.test.ts`, finding 2 (a 29-point blunder revealed as loss 0, strikes 0, `unvouched` unset).

**3. Two devices that tell the same lie are the truth.** Agreement is accepted unchecked (4081). Speed and device class are
the app's word (3828, 1323), and guests judge too: a guest is a fresh cookie (lobby-do.ts:642), so accounts are free. The
settings' own estimate is both seats 2.9% of rounds for two accounts among 62 phones (settings.ts:3776); over a match's 75 or
so rounds that is about 9 matches in 10 with at least one owned round, and in a quiet lobby (two accounts, 98 bots) every
round. An owned round sets scores, cuts, the move played, so the winner, the XP win, the coin bonus and the 50 v 50 rank.
Probe: same file, finding 3.

**4. Two silent devices hold a match in "scoring" for good.** With under two judging devices the host scores.
`scoreTimeout` (lobby.ts:3531-3540) hands the request to the other connected device every 15 s and never reaches "nobody can
score" while two are connected. Two old or backgrounded tabs do it; so do two scripts. Probe:
`review-probe-lobby.test.ts`, finding 4 (ten minutes, still scoring).

**5. A hello's `device` is stored as sent.** lobby-do.ts:740 passes `msg.device` to `connect`, which stores it
(lobby.ts:1323). The whole record is one storage value. Two hellos of about 1 MB each (guests may sit in a public 50 v 50) put
it past the 2 MiB a value may hold; `store` then throws before `armAlarm` (lobby-do.ts:314-316), so the lobby stops while the
queue keeps seating people in it. The probe shows the 1.5 MB record; the storage failure is read from the code, not run. No
socket has a message budget either, and every message, valid or not, rewrites the record (780).

**6. A game's XP and coins are dropped after 30 minutes of ledger trouble.** `writeResult`'s `soft` (lobby-do.ts:963-985)
writes the result row with `xp: null` once `MATCH_SAVE.strictMinutes` has passed and takes the entry off the queue, though the
lobby would wait 24 hours for the row itself. Nothing pays that game later. Read, not probed.

Not found: a double payment. Every write I followed is keyed by lobby and start (results, XP, coins, tokens).

## 2. Promised, not done

- **"If you come back within 2 minutes, your seat is still yours"** (Handbook, content.ts:344). In 50 v 50 the 4th miss
  removes you first: by the settings about 80 s in Bullet and 100 s in Blitz, the default, for someone whose connection
  dropped. It is recorded as abandoned. (Arithmetic from the clocks and reveal times, not run.)
- **"A banned player can't come back with a new account"** (content.ts:174). The door checks the account, its email or
  Google identity and a device cookie (fairplay.ts:326). A new email and cleared cookies get in.
- **A guest's "one 50 v 50 a day"** is one per cookie, and a claim that fails to read lets them in (lobby-do.ts:693).
- **"Ratings are computed on the server from its own record, never from a browser"** (matchmaking.md:127), and the
  Handbook's "scoring is built so the strongest players rise to the top". The record's numbers are browsers' (findings 2, 3).
- **judges.test.ts:215**, "a cheater on one of two judges never changes the result", holds only when the honest judge
  answers within 150 ms.

## 3. What doesn't earn its place, and what's missing

- **Many judges** (lobby.ts:3737-4524: pairs, classes, referees, late answers, spot checks, deep checks, strikes). It is the
  most intricate part of the lobby and still its weakest point. A 50 v 50 is one position a move: about 100 searches a
  match on an engine server that is already deployed. CLAUDE.md's own rule sends a check "beyond any player's reach" to the
  server; the move played and the cut are that check.
- **A core rebuilt from a snapshot for every event, and the whole record rewritten for every message** (lobby-do.ts:141,
  381). It is the cause of finding 1 and writes up to 150 KB for a chat line.
- **Dead paths inside the trust boundary:** the old endings (unreached since C2), Classic (frozen), `augmentVotes` (off),
  `CROWD_PRE_REWORK`, and eleven bosses' flows share `lobby.ts`'s 5,059 lines with the mode that carries rank.
- **Extra time:** its own deadlines, message, resend and lock extension for one option of one vote.
- **Missing:** limits at the door (`atTheDoor` checks only `scores`); a test that runs two handlers at once (every object
  test awaits one message at a time); a hard end for "scoring"; any consequence for a match once its judge is struck.

## 4. The one change first

Close finding 1 at its cause: no handler holds a core across an await that isn't storage. Move the `chat_on` read above
`this.core()` with the other reads, and have `persist` refuse a core built from an older record (a version number on the
record, bumped on every store), so the next such await fails loudly in a test instead of rewinding a match. It is a few
lines and it protects every mode. Second, and larger: in a ranked 50 v 50 the engine server names the best move and scores
the picks, and the devices only prefetch.
