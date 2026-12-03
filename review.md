# Retention, with fresh eyes

Read at `main` 0a3ca68d (Dec 3). I ran the built app on a local server as one new signed-in account on a phone (390 × 844), finished
one boss battle and took the stills. What day 2 to day 30 look like is read from the code and `settings.ts`; I didn't play them. The
game has no players yet, so the order below is a designer's judgment and no data backs it. The economy review's findings (coins
buy nothing, padlocked crates, one crate, levels) are taken as read.

**The verdict.** A session is good: the end screen pays XP and coins, moves two quest bars and offers Play again (still 03). The
game has nothing that carries from one day to the next. It can't reach a player who has left, it keeps no count of the days they
came, and its two long goals (rank and the Weekly Cup) have no finish line most players can see.

## 1. What a player feels, worst first

1. **The game can't call anyone back.** There is no push notice, no email and no calendar entry. Nothing in `packages/app/src` uses
   `PushManager` or `Notification`, the server mails only sign-in codes and fair-play and account notices, and the install card is
   inside
   Settings (`Settings.tsx:285`). The Weekly Cup asks a player to remember Saturday at 2 PM New York time and a 15-minute check-in
   by
   themselves. A player who closes the tab comes back only if they happen to think of HunChess.
2. **Nothing counts the days.** There is no streak. The daily reward (+200 XP and a crate, `XP.dailyBonus`, `XP.dailyCrates`) is
   shown nowhere before it's paid, and home's only daily number is the site's "1 game played today" (still 01, `Home.tsx`).
   Unfinished dailies carry over, so quests have no deadline either. Skipping a week costs nothing, and home on day 30 looks like
   home on day 2.
3. **Every daily prize is XP, and XP ends in one crate.** Four of the six dailies pay only +300 XP and the weekly is always
   "Complete 10 games" (`QUESTS`, settings.ts:5647; still 02). XP buys levels, and levels pay the 14-item Winter Crate, mostly
   padlocked (the economy review's 2, 3 and 6). After about three weeks the daily loop pays copies. Four of the six dailies also
   name a mode ("Play 2 Squads games"), which is a chore for a 1 v 1 player, and the reroll exists to dodge them.
4. **Ranked has no season.** "Season 1" is a label (`LADDER.season`, settings.ts:4096; ranked.md: "No seasons are stored"). Nothing
   ends, resets, decays or pays. Rank is what keeps chess players for years, and here Gold II in December is Gold II in June with
   nothing to defend or finish. The ladder lists the top 200 and one line for you (still 06), so most players have no rival near
   them.
5. **The Cup invites players and then turns them away, one reason at a time.** Its pop-up opens over a new account's home with a
   gold "Sign up" (still 04), and the page answers "Your account can enter once it's 7 days old" (still 05). On day 7 the line
   becomes "Play 10 ranked 1 v 1 games to enter (0 of 10)", because `entryRefusal` gives one reason at a time (`weekly-cup.ts:499`).
   Outside the US and Canada it never opens, and those players have no event at all. Everyone below 8th place leaves with nothing.
6. **Friends is a list.** It shows who is online and sends invites that last 10 minutes (`FRIENDS.inviteMinutes`; still 08). There
   is no news of what a friend did, no friends' ladder, no club, and no way to reach a friend who is offline. A game built on
   100-player crowds and squads of 4 has no lasting group.
7. **The long games are out of sight.** The tower saves a 99-floor climb and a best floor (`tower_best`), and the bosses are the
   game's best content. Neither shows as progress: a boss tile has no mark for a win or its difficulty (`Home.tsx`'s boss menu,
   `BossSelect.tsx`), and the
   profile has no tower floor (still 07). Progress a player can't see doesn't bring them back.

## 2. Ideas worth doing

- **A day streak on home (small).** Count the XP days in a row that have a `daily:` ledger op; no new tracking is needed. Show a
  flame and a number in the hero and a fixed strip of 7 days, each greyed until earned, with a key on day 3 and a boss crate pick
  on day 7. Forgive one missed day a week. Duolingo and Chess.com both run a streak, and Brawl Stars pays a drop for the day's
  first wins.
- **The Cup's requirements as progress (small).** Show all of them at once on the page and the pop-up: "Account 2 of 7 days.
  Ranked games 3 of 10." A refusal becomes a first-week goal. Open the pop-up by itself only for players who can enter.
- **A season with an end and a prize (medium).** Six to eight weeks, "Season 1 ends in 23 days" where "Season 1" already stands, a
  soft reset of rank points, and one item colored by the highest rank held for 10 wins. Rocket League pays season rewards this way
  and Clash Royale resets its ladder every month.
- **Web push and one email (medium).** Send three messages only: the Cup's check-in is open, your streak ends tonight, a friend
  invited you. Ask after the third finished game, never on first load. An iPhone needs the app installed for push, so offer the
  install on the result screen after a first win.
- **Weekly leagues of 30 (medium).** Thirty players near your level, points for this week's games and wins, and the top 7 move
  up. Chess.com's Leagues and Duolingo's work this way. It gives a rival and a weekly finish to players far below the top 200,
  and the quests already reset on Mondays.
- **Boss of the day (small).** One boss, one opening and one counted try, the same for everyone, with friends' results beside
  yours. Chess.com's daily puzzle is the model. The bosses and the server's solo check already exist.
- **Friends' news and a Friends tab on the ladder (small each).** "Sam reached Gold II." "Sam beat Babur on Hard."
- **A mark on each beaten boss and the best floor on the profile (small).** A line for the tower on home is Eric's call (Nov 19:
  no home card).
- **Quests that fit any mode and pay keys or coins (small).** "Win 2 games" and "Play 3 games" in the mode a player likes.
- **A key for finishing all of a Cup's rounds (small).** Today 9th place and below get nothing for an hour and a half of play.
- **Clubs (big, later).** A group of up to 50 with a chat, a weekly club score and a club raid. Clash Royale's clans, Brawl Stars'
  clubs and Lichess's teams hold players longer than any reward does.

## 3. Built, and players won't miss it

- **The quests card opening by itself after a game.** The end screen has just shown the same bars moving (still 03). The Quests
  button is enough.
- **The reroll,** once dailies stop naming a mode.
- **The Auto chess card on home.** It is a shelved demo that records and pays nothing (`autochess.md:4`), and it holds a third of
  the Other modes row.
- **"N games played today."** It is the site's count in the place where the player's own streak belongs.
- **The Cup pop-up's five countdown boxes with milliseconds** for a start two days away (still 04).
- **"Season 1" on the profile and the ladder,** until a season exists.

## 4. The one change I'd make first

The day streak on home. It reuses the daily ledger op, so the server change is a count. It makes the daily reward visible for the
first time, gives tomorrow a cost, and gives keys a steady faucet for the padlocks the economy review found. It also gives push
something worth saying when push is built. It should ship with or right after that review's key card, so the streak's keys and
crates open something.

## Stills (phone, 390 × 844)

`01` home on a return visit · `02` the quests card · `03` the end screen · `04` the Cup's pop-up on a new account · `05` the Cup's
page for that account · `06` the ladder · `07` the profile · `08` friends.
