# A new player's first hour, PR 1 (2026-12-03)

From the first-hour review (`review/fable-first-hour`) and the director's brief (`notes/briefs/first-hour-fixes.md`). Not here, as
they're Eric's calls: the landing's order, guests in the town, a first game straight into a boss, cutting the walkthrough's slides.

- **The landing's FAQ says what's true.** A guest plays bots, the first 3 bosses and one 50 v 50 a day (from `GUEST`); coins are earned
  and can be bought (worded for `PAYMENTS.live`: "you'll also be able to buy them" while it's off); we send account and fair-play emails,
  and anything else only if its box was ticked at sign-up, as the privacy policy says.
- **The walkthrough's OK and Skip close it for good.** The call: keep Eric's last slide as he set it (Nov 7: OK with "Don't show me this
  again" under it) and start the box ticked, so OK closes it for good and a player can still untick it. Skip saves too. Settings' "Show
  the walkthrough again" brings it back. Nothing moves on the slide.
- **Home's pop-ups wait for a first finished game, then one per home visit** (`packages/app/src/first-games.ts`). The ones that open by
  themselves are the Welcome Crate's notice, Daily Quests and the Weekly Cup. A finished game is this device's count (any game that
  reached its result here, `hunchess.gamesFinished`) or the account's (`locker.welcome.games`), whichever is more. A visit is a mount
  of home. The first to open takes the visit; the others keep their own "due" and open on a later visit. Taps always open theirs. The
  call: chat moderation's, Rank Protection's and a chargeback's notices aren't held, as they're rare and about the account; nor is the
  sign-up prompt after a guest's first game (a guest gets none of the three). The first Welcome Crate is still given on the first visit
  (Eric, Nov 27); only its notice waits for the first game.
- **The Weekly Cup's pop-up opens by itself only for an account that can enter** (the list's `refusal` is null), and its button reads
  "Enter" (it opens the event's page, whose Register stays).
- **Bots vote Strong and Normal in a player's first 3 games with no other people** (`FIRST_HOUR.steadyBotGames`). The call: both the
  Bots game (solo) and an online Solo queue that only bots filled, since a guest's first 50 v 50 is usually the Solo queue. The app says
  `firstGames` in its hello (an optional field); a lobby steers its bots only when every person in it said so, so nobody else's game
  changes. The clock vote is left as it was. The bots still vote at their own random moments, and a person's vote still counts.
- **The live line's count shows only from 50 games today** (`LIVE_LINE.minGames`). Below it the line reads "You can start a game any
  time", which is true because bots fill any empty seat, in the same box.
- **`firstGames` is the app's word, and that's enough** (the director's question, Dec 3). A player who keeps sending it gets only Strong
  and Normal from the bots in a lobby with no other people. Neither vote changes what anyone is paid: the pick vote sets how both teams'
  moves are chosen, each player still scores against the engine's best, a game with one person is unranked, and XP, coins and quests
  don't read either vote. A person could vote Strong and Normal themselves anyway. So the server doesn't check it against a stored count.
