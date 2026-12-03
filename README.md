# A day streak on home: mockup stills (Dec 3)

This is a mockup for Eric to approve before it's built. The code is on branch `claude/day-streak` (commit 7f7f69ef), behind the test
switch `?streak=`. Without the switch, home is unchanged. The stills show a guest's card in the dev build with a made-up streak; a
signed-in card also has its level ring.

## What it does

- **The count.** Your streak is the days in a row you earned the daily reward: your first full game of the day (15 moves of your own) pays
  +200 XP and a crate. One missed day in any week is forgiven, and the streak goes on without counting it. Two missed days in a row end it.
- **The day** turns at 08:00 UTC for everyone, which is midnight in California. It's the same day the daily reward, the quests and the
  win caps already use.
- **On home**, the top of your card shows a flame with "4-day streak", today's reward before you've earned it ("Today +200 XP" and its
  crate, key or boss crate), and a strip of 7 days. Each day is greyed until you play it, today has a gold ring, and a played day has a
  check. Day 8 starts the next week in the same 7 places, numbered 8 to 14. Once today is played, the line shows tomorrow's reward.
- **Prizes (a proposal for Eric):** every day pays the daily reward as now. Day 3 of each week adds a crate key, and day 7 adds a boss
  crate of your choice (a pick, like a level's). The keys matter once the Crate Key sale for coins (`claude/keys-for-coins`) is in.

## What it costs on home

Nothing outside your card moves: the card keeps its size and place, and RANKED, PLAY and Chess Town stay exactly where they are (measured
at 390 × 844, 360 × 640 and 1440 × 900, with no scrolling). The room comes from your pawn. On a 390 × 844 phone the pawn is 130 px tall
where it was 167, and your name sits beside it, as it already does on shorter phones. On a computer the pawn keeps its full size.

## The server change (for the build)

- `/api/me` gains `streak` (days, today, the week and today's place in it). It's one read of the ledger's daily ops
  (`SELECT DISTINCT op_id FROM ledger WHERE account = ? AND reason = 'daily' AND created_at >= ?`, on the existing `ledger_reason` index),
  and `dayStreak` (core) does the rest. There's no new table and no migration.
- The prizes are one more op beside the daily reward's, in the same grant (`streak:<XP day>:<ledger id>`, a key or a boss crate pick),
  guarded as the daily op is so it's paid once.
- Guests earn no daily reward where sign-in is set up, so they have no streak to carry over when they sign up.

## Stills

| | |
|---|---|
| `01-phone-dark-before.png` | Home as it is today |
| `02-phone-dark-after-day5-to-play.png` | A 4-day streak, today (day 5) still to play |
| `03-phone-light-day3-played-key.png` | Day 3 played today: its key is earned, and the line shows tomorrow's reward |
| `04-phone-dark-day7-played-boss-pick.png` | Day 7 played: the week is full and the boss crate pick earned |
| `05-phone-light-week2-day10-to-play.png` | Week 2: days 8 to 14, today is day 10 (its key is in today's reward) |
| `06-phone-dark-no-streak-yet.png` | No streak yet: "Start a streak today" |
| `07-phone-light-guest-greyed.png` | A guest: the same box, greyed, "Sign in to keep a streak" |
| `08-phone-small-360x640-compact.png` | The shortest phone: one row with the number and the 7 days |
| `09-computer-dark-before.png` | A computer's home today |
| `10-computer-dark-after.png` | A computer, a 4-day streak |
| `11-computer-light-after-day3-played.png` | A computer in light mode, day 3 played |

## Open questions for Eric

1. **The prizes.** Is a crate key on day 3 and a boss crate pick on day 7, every week, right? Another option is a bigger prize on day 7 of
   the first week only, so a long streak doesn't keep paying boss crates.
2. **The forgiven miss.** Should the card say when it saved your streak (for example "You missed yesterday, and your streak was saved")?
   Right now nothing shows; the streak just goes on.
3. **The day's start.** It turns at midnight California time for everyone, which is 9 am in London and 4 pm in Tokyo. Keeping one clock
   means nobody can gain a day by changing their time zone. Keep it, or use each player's own midnight?
4. **The shortest phones (360 × 640).** The one-row strip leaves the pawn about 40 px tall, and it runs 6 px past the card's foot. Keep the
   row there, drop the pawn on those phones, or leave the streak off them?
5. **Losing a streak.** Should the profile keep your best streak?
6. **A tap on the strip.** It opens nothing now. Should it open the Quests card, or a short note about how the streak works?
7. **The 15-move rule.** The strip doesn't say that a day needs a full game of 15 moves of your own. Should the "Today" line say
   "Play one full game: +200 XP"?
