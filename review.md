# Ranked, reviewed cold (Dec 3, 2026; main at 02758e7)

Read: the two area pages, the rating math, recording, Rank Protection, the queue, the matchmaker, the game object and room, the
ladder, the 1 v 1 routes, the Handbook and the legal page. Not read in depth: the mode ranks (off for players), the app's
screens, fair play's detection. No e2e run. The three tests in `probes/` were run and fail today; `probes/farm-estimate.ts` gives
the numbers quoted. "Not probed" means from reading only.

## 1. The gaping issues, worst first

**1. Two reports freeze anyone's rank, and a frozen account pays out rank points forever.** `probes/held-feeder.probe.test.ts`
- Two signed-in throwaways reporting "Cheating" put a 1 v 1 player in review. No shared match is needed (`fairplay.ts:722`). The
  threshold is 2 for anyone with under 10 `results` rows, and 1 v 1 writes none, so every 1 v 1-only player counts as new
  (`fairplay.ts:761-763`, `settings.ts:5733-5737`).
- In review the account still queues and meets everyone (`fairplay.ts:326-330` refuses only `banned`). `recordDuel` skips every
  write for the held side and pays the other side in full (`ranked.ts:132`, `153`).
- As a weapon: a rival's wins stop counting and are never given back if they are cleared, they leave the ladder, and they earn no
  play coins (`xp.ts:308`) until a person looks.
- As a faucet: the held side's hidden rating never falls, so the winner's expected score never catches up. In the probe a Paragon V
  player takes 50 thrown games from one held 2400 account and reaches ladder 2868, past the top tiers' floor. The held row is
  untouched, and a later ban takes nothing back from the winner.
- Not probed: the feeder needs no real rank. With no row it is read as `newRankedRecord(users.rating)` every game
  (`ranked.ts:41-42`), and `users.rating` is the last counted 50 v 50's engine-loss estimate, capped at 2400. By core's math a new
  account that wins its five placements against it is placed at Radiant V, the cap.

**2. A free dodge after seeing the opponent.** `probes/free-dodge.probe.test.ts`
- `POST /api/1v1/play?town=1` makes any game a town game from the query alone (`index.ts:616`, `matchmaker.ts:406`).
- A town game takes any signed-in watcher, its own players included (`index.ts:663`, `duel-do.ts:277-285`). The watcher's hello is
  answered with both players' names, ranks and ids (`duel-room.ts:242`).
- The player never says hello on a player socket, then presses Cancel. "Never connected" is excused (`duel-room.ts:411`, `306`):
  no fee, no mark, no lockout, as often as they like inside the 10-second join window. They choose their opponents.

**3. Nothing limits rank points between the same two accounts, or from throwaways.** Core only, not a failing test.
- `pairUp` remembers no recent opponents and `rankedGame` has no cap. From Paragon V, beating fresh 1500 accounts four games each
  reaches Radiant IV in 400 wins; fresh 2400-seeded ones, Radiant II in 100.
- The core test "a rank can't be farmed" covers one weaker opponent whose losses are recorded, never a supply of fresh ones.
  In a busy queue the new-account pairing rule delays this until a feeder has 10 games. In a quiet one, nothing does.

**4. One account can be in two ranked games at once.** `probes/two-games.probe.test.ts`
- `enqueue` keeps one ticket per account only while it is in line or being seated (`queue.ts:150-163`). Once placed, a second
  device's first ask is a new ticket, and `/api/1v1/play` never asks whether a game is open (`index.ts:593-620`). The writes are
  safe; the leave rules and fair play assume one game.

**5. No message limit on a game's socket (not probed).** Each `hello` costs three D1 reads and a storage write, as often as it is
sent (`duel-do.ts:322-350`). Moves are timed as they are processed, so a flood from one player may also cost the other clock time.

**What held up.** I found no way to lose coins or be paid twice. The game row, both ranks, the fees and the give-backs are each
guarded by a nonce in one batch, XP and coins are keyed by the game, and a failed recording retries for 24 hours.

## 2. Promised, not done

- **"1 v 1 is normal chess against one person"** (`handbook/content.ts:204`), and the terms forbid playing with bots
  (`Legal.tsx:471`). Residents are programs on ordinary accounts in the ranked queue. They take rank points, sit on the ladder and
  count toward the top 100 and 500 (`ranked-schema.ts:138-141`); a pooled player meets nobody else. No page a player reads says
  so. The area page's own rule, "bots never move a rank," is false too.
- **"You get every point back"** from a confirmed cheater (`support.ts:21`). Only a person's ban pays (`rank-protection.ts:5`,
  `119`). The usual outcome is the silent pool, where the file says most stay "pooled, unbanned" (`:23-24`), so their earlier
  victims get nothing. The hidden rating is never restored.
- **"Both are ranked"** for 50 v 50 and Squads (`content.ts:165`). `MODE_RANKS_LIVE` is false for both (`settings.ts:4080`).
- **"Never two accounts on one device"** (area page). It is a cookie the browser sends (`index.ts:612-613`).
- **"Matched with someone near your strength."** The range is 1,000 points after 90 seconds (`settings.ts:3925`). A delayed-queue
  ticket's wait counts from its first press, so it leaves its 2 to 5 minute penalty already at full range (`queue.ts:55`, core
  `ranked.ts:398`): the penalty lands on whoever meets the leaver.
- **"Season 1."** Nothing stores, ends or decays a season. A top-100 place is kept by never playing again.

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- **The hold in `recordDuel`.** It causes issue 1 and protects nothing: `LEFT_OUT` already hides a reviewed player from the
  ladder, and Rank Protection already repays their victims on a ban.
- **Town watching and seating inside the ranked game and the matchmaker's batch** (`matchmaker.ts:418-425`). A cosmetic holds
  every pair in the batch for up to `seatWaitMs`, and it opened issue 2.
- **Points back as built.** 290 lines, Glicko re-written in SQLite to match core forever (`rank-protection.ts:77`), pool
  snapshots patched as it pays (`:169`), a re-listing cron: all for the rare path that pays.
- **Six writers of `ranked_1v1.ladder`** (the game, the dodge, the give-back, the pool's release, a resident's label, a guest's
  merge) and nothing that checks a ladder against its games' stored points.

Missing:
- A daily cap on rank points between the same two accounts, and from accounts with few games.
- "Already in a game" at the queue, and a per-socket message limit in `DuelGame`.
- A cheating report that counts only from someone who shared a match with the target.
- A nightly check that each ladder equals its placement plus its games' points, fees and give-backs.
- A season's end or inactivity decay, before a top tier means anything.

## 4. The one change first

Delete the hold from `recordDuel`: a reviewed player's games move both ranks like anyone's. They stay off the ladder (`LEFT_OUT`),
a ban still repays their victims, and a cleared player keeps the games they played. It is less code, it closes the faucet, and it
takes the rank damage out of report-bombing. In the same PR, count a cheating report only from an account that shared a match
with the target.
