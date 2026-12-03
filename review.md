# Review: PR #1221, the day streak (head 64a216bb)

**Verdict: FIX FIRST.** The once-a-day ledger guard is sound: replays, a second game, rooms at once, a retry of the paying game and delete/rejoin all pay once (the 14 unit tests pass here). Three things block the merge:

1. The branch predates #1204 and conflicts with main in 6 files.
2. Once merged, the streak would pay keys and boss crates on device games, which #1204 closed.
3. On most phones the strip loses its words and your pawn disappears, which is wider than the PR body says.

Reviewed read-only. Probes were run locally and not committed. Line numbers are at 64a216bb.

## Must

**M1. Device games (#1204's `soloPay`) would pay the streak's key and boss crate pick.** `packages/server/src/xp.ts:436`
The prize goes in beside any daily reward that this attempt writes. #1204 (merged into main, not into this branch) keeps the daily reward on device games ("XP, the daily reward and quests as ever") and withholds keys, crates and boss picks from them (levels wait).

After the merge, a script can post one legal made-up solo game a day (15 own moves, 3 minutes of server time; the solo check passes made-up legal games, per `2026-12-03-solo-check.md`). That earns a crate key and a free boss crate every week with no room game. This is the farm #1204 closed (its S2 was about device days turning into boss crate picks, and its e2e shows "the daily's crate locked with no key"). It also goes against Eric's Dec 3 "Option 2": solo pays no coins, crates, keys or tokens past a small cap.

Fix:
- Add the prize only when `!game.soloPay`. A device game still counts the day for the streak.
- The simplest rule is that a device game's day 3 or day 7 pays no prize. If the director prefers, it can wait like levels instead.
- The note and the Handbook then say that a device game keeps your streak, but the key and the boss crate come only with games that earn coins.
- Test: 7 days of `soloPay: "device"` games give a streak of 7 and no `reason = 'streak'` rows.

**M2. The PR doesn't merge.** GitHub reports `mergeable: false` (dirty). A trial merge of `origin/main` (fad5b393) conflicts in six files:
- `core/src/xp.ts`
- `server/src/rewards.ts`
- `server/src/xp.ts`
- `app/components/RewardBox.tsx` (#1204's waiting-levels line)
- `app/internal/faq-content.ts`
- `docs/internal/handbook.md`

The resolution is in the money path, so it needs the full lane's delta review. M1 belongs in the same resolution.

**M3. The pawn and the strip's words disappear on ordinary phones, not only at 360×640, so Eric needs to make the call.** `packages/app/src/styles.css:12090-12112`
I measured with the dev build and `?streak=`. The card heights match the base without the strip, because the strip takes the pawn's room.

| Viewport | Card height | Pawn on main | Pawn with this PR |
|---|---|---|---|
| 360×640 | 73 px | 51 px | hidden |
| 375×667 | 95 px | 73 px | hidden |
| 360×740 | 139 px | 117 px | hidden |
| 360×780 | 179 px | (not measured) | hidden |
| 390×844 | 239 px | 167 px | 123 px |

On every viewport below 390×844 in that table, the following are also `display: none`:
- the line under the days (today's reward, and "You missed yesterday, and your streak was saved.");
- the words "-day streak", "Start a streak today" and "Sign in to keep a streak";
- the day names and the ⓘ.

What players see there: a guest gets a grey flame and seven grey boxes with no words, and a tap opens sign-up. A player with no streak gets a flame with no number. The saved notice never shows. Mobile Safari with its toolbars gives most iPhones a viewport of about 390×660, so most phone-browser players would see the compact strip. Your dressed pawn and ride go too; Eric asked on Nov 1 to see his ride on home.

The PR body and the decision note say "Under 200 px (360 × 640)", which understates the scope. eric.md's "Nothing hidden" says that exceptions are Eric's to name. Two ways forward:
- Keep the words, the line and a small pawn in the compact layout. For example, replace the 7 cells with "🔥 4 · Day 5 of 7" and keep the line.
- Or take these numbers to Eric and correct "360 × 640" in the note and the PR body.

Either way, add 375×667 to `e2e/home-layout.spec.ts` "the day streak", which checks only 390×844 and 1440×900.

## Should

**S1. A late write for an earlier XP day pays a second prize for the same streak day.** `packages/server/src/rewards.ts:99`
Lobby results are granted with `now = PendingResult.at` ("its XP's day") and retried every 60 s for up to 24 h (MATCH_SAVE). Squads also passes its `at`.

Suppose a lobby game ends before 08:00 UTC, its write fails, and the player's next game is granted first (a duel uses `Date.now()`). Then both grants compute the same streak day.

Probe: days 0–5 played; the day-6 lobby result is delayed (`now` 07:59 UTC); the day-7 duel is granted first. The ledger paid `streak:<D7>` (boss pick, "Day 7") and then `streak:<D6>` (boss pick, "Day 7"): two boss crates for one 8-day streak.

Fix: in `streakOp`, return null when `days.some((d) => d > xpDayStart(now))`. A daily already paid for a later day means this one is late, and its streak number has already been used. Keep the probe as a test.

**S2. The text says "one full game", which isn't the rule.** `packages/app/src/components/StreakStrip.tsx:91`, `:136`, `:139`, `:142`
- A solo or boss game alone also needs 3 minutes of our server's time (`XP.dailySoloMinMinutes`). A 20-move bot game won in 2 minutes keeps nothing, while the player believes they played "one full game".
- After M1, a device game's prize day pays no prize, and the note must say so.
- "Day 3 of each week" reads as a calendar week. The Handbook says "of your streak".
- writing.md: ", once a week." is a tag-on fragment.

Suggested wording: "Play a game with at least 15 moves of your own each day to keep your streak going. A game against bots or a boss on your own must also last 3 minutes." and "You can miss one day a week and keep your streak, but missing two days in a row starts it again." The home line could say "Play a game today:".

**S3. Pausing rewards ends everyone's streak.** `packages/server/src/xp.ts:399`
A paused grant writes no daily op, so a day with PAUSE_REWARDS on counts as missed for every player. Two paused days end every streak. One paused day uses up that week's forgiveness. Either count paused XP days as played, or at least add this cost to the kill switch's line in `docs/areas/ops.md`.

**S4. `bestStreak` is quadratic and runs on every `/api/me` and every public profile view.** `packages/core/src/streak.ts:61-66`
It walks once per paid day, and each walk rebuilds the Set. Measured in Node:

| Paid days | CPU per call |
|---|---|
| 365 | 14 ms |
| 730 | 33 ms |
| 1,500 | 131 ms |

Only a run's last day can hold the best streak, because a paid next day always adds 1. So build the Set once and walk only from paid days whose next day isn't paid. That is one walk for an unbroken run.

**S5. Nothing in e2e goes through the real server.** The new check sets `?streak=`. Nothing plays a counted game and then sees home read "1-day streak" and "Tomorrow:" from `/api/me`. One check in `e2e/xp-rewards.spec.ts`, which already plays counted games, would cover the wiring. This is the full lane.

## Nit

- **N1.** `packages/app/src/public-profile.ts:48-52`: `streakLine` sits between `levelLine`'s doc comment and `levelLine`, so that comment now documents `streakLine`.
- **N2.** `packages/server/src/accounts.ts:1587`: uses `Date.now()` where `publicProfile` has `now`.
- **N3.** `e2e/home-ranked.spec.ts:630`: when only one of admin/player has the part, `admin[sel]![d]` throws a TypeError instead of failing with the message.
- **N4.** A guest's strip shows the ⓘ, but a tap opens sign-up, not the note. A too-young device (guest-only) reads "Sign in to keep a streak", which matches "Sign in for quests".
- **N5.** If home stays open over 08:00 UTC, the strip goes stale (it still says "Tomorrow:" after the day turns) until the profile is read again.
- **N6.** `role="button"` wraps an `<ol aria-label>`. A button's children are presentational, so the week's label is lost to screen readers.
- **N7.** `Streak.forgivenRecently` is sent and read, but nothing shows it.

## Checked and fine

- **Once per account per day.** The op is `streak:<XP day>:<ledger id>` (ON CONFLICT DO NOTHING) and is guarded on this attempt's own daily row and nonce, in the same batch after the daily. Replays, a second game, a next-day retry of the paying game, and three rooms at once pay one prize (tests). A lost answer's retry pays nothing and answers the same, because `gameRewards` reads by source.
- **A game spanning 08:00 UTC.** The daily and the prize use the same `now`, so the same XP day. Rooms use the end or queue time, duels `Date.now()`, solo the request time. The one exception is S1.
- **Delete and rejoin** (same email or device) gets a new ledger id and starts at day 1 (test). A guest merge drops the guest's ledger id, and its daily ops don't follow (guests earn none where sign-in is set up).
- **The ledger reconciles.** `ledgerMismatches` is clean in all six tests. The keys and boss-pick legs write the wallet as the level rewards' do. No reason whitelist elsewhere needs "streak". The `ledger_reason` index (account, reason, created_at) serves the new reads.
- **Farming the forgiven miss.** Misses add nothing to the count; only one is forgiven in any 7 days, and the day before it must have been played. Breaking on purpose (play 3, miss 2) raises keys from 1 per 7 days to 1 per 5, but loses every boss pick and 2 of every 5 daily rewards, so it isn't worth it.
- **Banned accounts** get no XP, so no daily and no streak, and the public profile hides `bestStreak`. Held (review) and pooled accounts are paid as the daily and level rewards already pay them; this PR doesn't change that.
- **Guests** get no streak where sign-in is set up; the strip is greyed. **Too-young devices** get the same strip as the other sign-in buttons.
- **Clock skew.** Only server time counts. The note shows 08:00 UTC in the device's local time, which stays correct under client skew.
- **Privacy.** `/api/me` returns only the caller's own streak. The public profile adds only `bestStreak`, a count with no dates, which is null when banned. Nothing private leaks.
- **360×640 fits** with no scroll. 320×568 scrolls 72 px in the API-less dev build with and without this PR, so that isn't from this PR.
