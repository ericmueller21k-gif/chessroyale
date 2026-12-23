# Review: two-player Auto Chess, the start screen and the game (Dec 23)

Read: `claude/autochess-pvp-screen` at **c3bb05f07**, `git diff ef6df9246...c3bb05f07`. One pass, read only.

**Verdict: MERGE AFTER FIXES** (1 to 3 below, all small). Only admins can reach 1 and 2. I found nothing wrong with live 1 v 1 or the live bot game.

## Fix before merging

**1. A game that closes while you're in it freezes the screen, and nothing says why.**
- Where: `screens/AutoChess.tsx`, `AutoChessPeople.join`: `game.gone` is read only while `game.view.you` is missing. `AcOnline.notice` doesn't read `gone`, and a closed link doesn't count as `down`.
- Seen in the browser: I closed a running game's socket with the server's own code (4000). 12 s later the screen still showed the buy step, "Locked 0:00", with no message and no more tries to connect.
- When: a phone asleep for over about 6 minutes (60 s away loses, then `keepMinutes` 5 closes the game), or a second "HunChess has been updated" within a minute (`reloadOnce` says no).
- Fix: when `gone` is set and the game has no `end`, go to the start with `gone` as its note, or show it in the message's place. Add a test.

**2. Tapping the opponent's name does nothing, and then leaving opens their profile instead of home.**
- Where: `screens/AutoChess.tsx:1603` uses `PlayerName`, which calls `openProfile`. The app's `/autochess` branch (`App.tsx:3115`) draws no profile, as 1 v 1's and Squads' do (`overlayD`, `overlayS`).
- Seen in the browser: a tap changed nothing on screen. Leave then landed on `/profile/<their id>`.
- Fix: draw the profile over the game as 1 v 1 does, or show the name as plain text.

**3. Two guards on the new meeting deal can break with every Auto Chess server test passing.** The code is right today. Add a test for each:
- Buying during the meeting (`autochess-room.ts`, `act`: the `r.phase !== "buy"` check). I let the meeting through and all 39 tests passed.
- The reveals counting from the buying's start (`startBuying`, `round.at`). Without that line, round 1's first reveal came after 2 s instead of 3 s, and all 39 passed.

## Follow-up (before `live`)

**4. "Opponent found…" can leave a phone with no way out.** All four buttons are greyed and a phone has no side menu. Seen with an account that isn't in the game (`/autochess?game=CODE`): the socket is refused, `statusOf` says the game is open, so it tries again for good. Someone signed out since would get the same. A lost connection holds it there until it returns. Allow Back after a few seconds, and stop on a refusal.

**5. A phone that slept can show too much time left.** `AcOnline.show` sets a step's start once, from `performance.now()`, which stops during sleep on some devices. In a test with that clock stopped for 15 s, the step was 20 s old and the screen counted 5 s, reconnect included. Taps after the real end are refused, and a fight plays late and is cut off by its result. Set the start again on a new connection. Likewise, if the device's clock is moved ahead 60 s during a connection, each new step looks 60 s old, so buying is locked until a reconnect. 1 v 1 takes a fresh sample after 5 minutes (`OFFSET_KEEP_MS`); this keeps the first best one.

**6. Quick double taps say the wrong thing.** The server does the right thing each time.
- A card tapped twice within the round trip buys once, then says "That didn't go through." (seen in the browser with 80 ms each way).
- The second player's double tap on Next round is refused the same way as the new round starts (seen in the room's test; the words follow from `onMessage`).

**7. Leave can be lost.**
- Pressed while "Reconnecting…", it isn't sent (`MatchLink.send` drops it). The other player waits out the 60 s, and the leaver's next Find a player inside that time puts them back in the game.
- Leaving by the side menu at "Opponent found…" sends nothing either, so the other waits up to `joinSeconds` (20 s) before searching again.

**8. The idle warning is hidden while the other player is away** (`AcOnline.notice` shows one line). An idle player still loses as gone then, to someone who isn't there (tested in the room). Show the idle line first.

**9. A game #1692 stored in its meeting can't go on.** It has no `round`, so `startBuying` throws, and so does every message after it, Leave included (tested). #1692 has no screen, so it takes a game made by hand within 10 s of the deploy. One line fixes it: at the meeting's end, deal the round if there is none.

**10. More that can break without a unit test failing** (I ran the online, film and duel tests for the app; the room, object and route tests for the server):
- App: the server's clock offset ignored, or the latest sample used instead of the quickest; `hereIn` kept over a reconnect; a muted player's line shown; `goneNow` never called for a refused or outdated game; an abandoned round's result shown; the film's end after the fight; the film's timer left on after leaving; Cancel without `keepalive` or without the pool.
- Server: the other side's win streak sent as yours; the shop sent only while buying.
- Leave sending nothing also passes them, but `e2e/autochess-online.spec.ts` checks that one.

## Notes

- An address with `?game=` shows the start stage to anyone, not only to admins. The server still refuses their search.
- A search whose first ask is still out when the tab closes has no ticket to cancel. It can be paired for up to 15 s (`ticketTtlMs`), and that opponent waits 20 s more. 1 v 1 has always worked this way.

## Checked and right

- **1 v 1:** the same requests as before, but for `quick` (test switches only), and Cancel's `pool` (test switches only) and `keepalive`. The server reads Cancel's pool as it reads a search's. An Auto chess search never writes or clears 1 v 1's saved search; breaking either was caught. `PlayerName`'s other uses give the same markup as before.
- **The bot game:** the steps, purchases and Leave question are the old code whenever `online` is missing. By reading: an address with a query now also waits for the account, and every failed load ends that wait, guests included. I did not run the bot game's browser specs.
- **The meeting:** a buy, hold, sale, reroll, Buy XP, move, take-back or Next round sent in it changes nothing. The other side's view has only HP, level, XP, king and an empty bench. The king is new there, and both players see both.
- **What is sent:** `wins`, `losses` and the shop are your own in every step. Sending the other's shop as yours, or their gold, shop or streaks beside their name, was caught.
- **The search:** one line per account, so two tabs share a ticket and get the same game. If one tab cancels, the other asks afresh. A match found at the moment of Play a bot sends the other back to searching (the browser spec); Cancel and Back go through the same `cancel()`.
- **The idle rule:** a refused `here` shows nothing and goes again on the next tap. A reconnect asks for it again.
- **After leaving:** the link, its timers and the film's timer stop. A search's last request may still be out for a few seconds; its answer only cancels its ticket.
- **The film:** redrawn from the start for every message, a 104-move fight cost 66 ms in all, 11 ms at most at once.

**Run:** the 81 unit tests in the seven Auto Chess and duel files pass, `tsc` for the app and server is clean, and `e2e/autochess-online.spec.ts` passes on the phone project (4 of 4, one run). Its browser was this machine's own Chromium, not the project's pinned one. No other browser spec was run.
