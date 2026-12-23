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

# Second read: the fixes (Dec 23)

Read: `c3bb05f07..d1e30dbea` on `claude/autochess-pvp-screen`: 56267a89, 4775549d, d1e30dbe and the merge of main (a8274112, no hand-made changes in it).

**Verdict: MERGE**, once CI is green (still running as I wrote this). Findings 1 to 9 are fixed. One new follow-up, A, should be in before `live`.

## Follow-up

**A. Back or the side menu, just after a reload in the middle of a game, loses the game without asking.**
- Where: `screens/AutoChess.tsx`, `AutoChessPeople.drop`: `if (!online.current?.view?.you) online.current?.leave()`. After a reload `view` is empty until the server answers, so a running game looks like one that hasn't begun. `exit.current` is null then too, so the side menu doesn't ask.
- Seen in the browser: I reloaded in round 1 with the line held up. The stage said "Opponent found…", Back worked after 4 s with no question, and the other player got "You win the match! Player left." On a computer the side menu can do it with no 4 s wait (by reading).
- Before this fix the same steps only left you away, with 60 s to come back.
- Fix: leave without asking only for a game this page's search has just made. For a code from the address, or one the queue gave `back`, ask first.

## What I looked hard at

- **4, the 403:** only the game's two accounts are told it is open. Anyone else, signed out included, gets the 403 and the app stops, with the reason on the start. A failed account read isn't taken for "not yours": `accountOf` throws, which isn't a 401 or 403, so the app tries again (by reading, and the app's test covers a 500).
- **7, the kept link:** a Leave pressed with no connection goes right after the next hello. The link is put down when the game's end arrives, when it is refused or closed, or after 60 s. It shows nothing meanwhile and starts no film. If the leaver searches again and gets that same game back before the old link has reconnected, the late Leave still ends it. They did press Leave, so I'd accept that.
- **Challenge and Invite:** the profile's Challenge is greyed (the browser spec). On a computer the friends list redraws on its own refresh, not when the game starts or ends, so Invite can show, or stay gone, until then. It is harmless: `invitePlayer` checks again at the tap and says "Finish your match first, then invite them." (by reading).
- **The profile over the game** also covers the bot game, which is live. A friend's name tapped there on a computer now opens their profile at once. Before, nothing showed until you left (by reading).
- **1 v 1:** its only change is that `OFFSET_KEEP_MS` is now exported.
- **56267a89:** the new width applies only to Auto chess's two names. The podium shares `Fit.tsx` but doesn't use it.

## Guards

I broke 18, one at a time. The new unit tests caught 14, both of finding 3's among them. Four still pass the app's online tests, all small: `hereIn` kept over a reconnect, a muted player's line shown, the film's end after the fight, and an abandoned round's result shown.

**Run:** the 90 unit tests in the seven Auto Chess and duel files pass, and `tsc` for the app and server is clean. On the phone project, one run with this machine's Chromium: all 5 online specs, and the bot game's name and Settings specs, pass. I did not run the rest of the bot game's or 1 v 1's browser specs.

# Third read: the combined push (Dec 23), filed by the director from the reviewer's message

Read at 79e87446c: 65bfa8cd3, c4ad21eb2, c57aef017, b4c1c6b31, 7a3d1cb6a, 891c808d5, 41e03409d and the three merges. **MERGE AFTER fixes 1 and 2.** Neither makes live worse than today.

1. **Accepting a friend's Battle Tower invite leaves a running Auto chess game without asking.** `packages/app/src/App.tsx:2923`: the `kind === "tower"` branch returns before the
   question at 2929. Seen in the browser (phone): no question, `/town`, the opponent read "Player is away and loses in 53 s." Fix: the same question before the tower's join, `taken()` only after Leave.
2. **A late cancel can still end the next search's game after a reload, or with a second tab.** `packages/server/src/queue.ts:195` and `:203`: a ticket keeps the name of the search that made
   it, so `replaces` sees two tabs. Rare, but a ranked game. Seen in a Matchmaker test and two queue tests. Fix tried: a first ask that joins a ticket, in line or being seated, puts its own name
   on it, unless the ticket already has a newer name from the same tab.

**Tests to add** (22 lines broken, 18 caught): `matchmaker.ts:154` (the call to `joinPlaying`); `index.ts:910` (1 v 1's cancel passing the name: the browser test's late cancel names a ticket already gone);
`duel.ts:1112` (`back`). 1 v 1's play passing the name has only the browser test: enough. The side menu's question after a reload (`AutoChess.tsx:598`) has none: small.

**Looked hard at and found right:** made-up or repeated names (a name only ever makes a cancel do nothing); late, double, early and missing cancels; an old app against the new server and the reverse; who
gets in (the queue's door asks the tester table every time, the socket only its two players; a removed tester's ticket can stay up to 15 s); no address in any answer, log or error; `/api/me` unchanged for
ordinary players, no extra read; the merges.
**Left as is:** PLAY again just after the canceled search was paired: the late cancel ends that game, as live does today. The side menu asks "Leave this game?" of an Auto chess game that's over (there before).
**Nit:** `duel.ts`, `TAB` and `searches` sit between `DuelQueue`'s comment and its class.
**Run:** all unit tests of server and app (7,749 passed, 4 skipped), typecheck clean; phone browser: the Auto chess online spec and the two new 1 v 1 specs. Not run: testers, home, friends, desktop.

# Fourth read: the third read's fixes (Dec 23), filed by the director from the reviewer's message

Read: faa3d4eae, 101f18d25 and 61a0f20f8's hand-made conflict fixes, up to 57a2cdabe. **MERGE, once CI is green.** Fixes 1 and 2 and the missing tests are in.

**A ticket remembers each tab's newest search** (better than the one name suggested):
- Growth: no cap, and none needed. A name goes in only with a first ask (40 a minute a session) and goes with its ticket. 200,000 made-up names on one ticket: about 17 MB, 0.2 s; at 40 a minute, over 80 hours.
- Two tabs, both canceled and begun again: no late cancel touches the game, in either order. One begun again: the other tab's own Cancel still ends the search or game, as it always did.
- A deploy: tickets are in memory only; the app asks afresh, and a late cancel can't end an open game (tested on a new instance).
- A search resumed after a reload, then canceled and begun again at once, keeps its place in line: no one gains by it.

**The Battle Tower invite** asks first, and Cancel keeps the game and the invite. Leave tried in the browser: the player lands in the tower's lobby, the opponent wins at once, the invite is gone.
**The merges** are right. **Guards:** 11 lines broken one at a time, all caught; the side menu's line too.
**Run:** typecheck; 164 unit tests in nine files; phone: the Auto chess cancel and invite test, the two new 1 v 1 tests; computer: the side menu test. Not the full unit suite, nor other browser specs.
